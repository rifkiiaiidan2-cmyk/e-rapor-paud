import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { accessTokens, organization, quotaChanges } from "@/db/schema";
import { buatPengguna, dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { db } from "@/server/db";
import { bacaNamaLembaga, bacaRingkasLembaga } from "@/server/layanan/lembaga";

/**
 * Tes integrasi ringkasan lembaga (butir tinjauan T-006).
 *
 * Yang dibuktikan: hak lihat kuota diperiksa authorize("token.lihat"), dan kueri hanya
 * menyentuh lembaga di SESI, bukan lembaga lain. Memakai PostgreSQL dari docker-compose;
 * dilewati bila server tidak menyala.
 */

function kodeToken(): string {
  return randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
}

async function buatLembaga(nama: string): Promise<string> {
  const id = randomUUID();
  await db.insert(organization).values({ id, name: nama, slug: "uji-" + id.slice(0, 8) });
  return id;
}

async function buatTokenAktif(institutionId: string, kuota: number, tambahan = 0): Promise<string> {
  const pembuat = await buatPengguna();
  const [token] = await db
    .insert(accessTokens)
    .values({ code: kodeToken(), quota: kuota, status: "aktif", institutionId, createdBy: pembuat })
    .returning({ id: accessTokens.id });
  if (!token) throw new Error("token uji gagal dibuat");
  if (tambahan > 0) await db.insert(quotaChanges).values({ tokenId: token.id, delta: tambahan, createdBy: pembuat });
  return token.id;
}

describe.skipIf(!dbSiap)("ringkasan lembaga dan kuota", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("kepala satuan membaca nama lembaga dan sisa kuotanya sendiri", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatTokenAktif(lembaga, 25, 5);

    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga }));
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.institutionId).toBe(lembaga);
    expect(hasil.data.nama).toBe("KB Tunas Melati");
    /* total = quota token + quota_changes; terpakai dihitung dari students (langkah 4), di sini 0. */
    expect(hasil.data.kuota).toEqual({ total: 30, terpakai: 0, sisa: 30 });
  });

  it("admin lembaga juga boleh melihat kuota", async () => {
    const lembaga = await buatLembaga("TK Melati");
    await buatTokenAktif(lembaga, 12);

    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["admin"], institutionId: lembaga }));
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(hasil.data.kuota?.total).toBe(12);
  });

  it("guru tidak boleh melihat kuota lembaga", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatTokenAktif(lembaga, 10);

    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["guru"], institutionId: lembaga }));
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
  });

  it("sesi lembaga A tidak membaca kuota lembaga B", async () => {
    const a = await buatLembaga("KB A");
    const b = await buatLembaga("KB B");
    await buatTokenAktif(a, 10);
    await buatTokenAktif(b, 99);

    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["admin"], institutionId: a }));
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.nama).toBe("KB A");
    expect(hasil.data.kuota?.total).toBe(10);
  });

  it("lembaga tanpa token aktif: kuota null, bukan angka karangan", async () => {
    const lembaga = await buatLembaga("KB Baru");

    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga }));
    expect(hasil.ok).toBe(true);
    if (hasil.ok) {
      expect(hasil.data.kuota).toBeNull();
      expect(hasil.data.nama).toBe("KB Baru");
    }
  });

  it("sesi tanpa lembaga ditolak, bukan membaca lembaga mana pun", async () => {
    const hasil = await bacaRingkasLembaga(konteksUji({ peran: ["kepala_satuan"], institutionId: null }));
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
  });

  it("bacaNamaLembaga: semua peran lembaga melihat nama lembaganya sendiri", async () => {
    const a = await buatLembaga("KB A");
    await buatLembaga("KB B");

    const guru = await bacaNamaLembaga(konteksUji({ peran: ["guru"], institutionId: a }));
    expect(guru.ok).toBe(true);
    if (guru.ok) expect(guru.data.nama).toBe("KB A");

    const tanpaLembaga = await bacaNamaLembaga(konteksUji({ peran: ["guru"], institutionId: null }));
    expect(tanpaLembaga.ok).toBe(false);
    if (!tanpaLembaga.ok) expect(tanpaLembaga.code).toBe("FORBIDDEN");
  });
});
