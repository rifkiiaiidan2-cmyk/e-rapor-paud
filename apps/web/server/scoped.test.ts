import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { academicYears, classes, curriculumVersions } from "@/db/schema";
import { dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { db } from "@/server/db";
import { GalatAksi } from "@/server/galat";
import { kelasTerlihat, lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { organization, accessTokens } from "@/db/schema";

/**
 * Penyaring lembaga (scoped.ts). Aturan PRD: setiap kueri difilter dengan institution_id
 * DARI SESI, dan tidak boleh ada kueri lintas lembaga.
 *
 * Yang diuji: institution_id tidak pernah bisa kosong diam-diam, penyaring memakai nilai sesi,
 * guru tidak bisa menyentuh kelas yang bukan tugasnya, dan (butir tinjauan T-003) kelas milik
 * lembaga LAIN ditolak untuk SEMUA peran, termasuk admin dan kepala satuan.
 */

async function buatLembaga(nama: string): Promise<string> {
  const id = randomUUID();
  await db.insert(organization).values({ id, name: nama, slug: "uji-" + id.slice(0, 8) });
  return id;
}

async function buatVersiKurikulum(): Promise<string> {
  const [versi] = await db
    .insert(curriculumVersions)
    .values({ code: "uji-" + randomUUID().slice(0, 8), name: "Uji", versionNumber: Math.floor(Math.random() * 100000) })
    .returning({ id: curriculumVersions.id });
  if (!versi) throw new Error("versi kurikulum uji gagal dibuat");
  return versi.id;
}

let nomorTahun = 0;

async function buatTahunDanKelas(institutionId: string, namaKelas: string): Promise<string> {
  nomorTahun += 1;
  const [tahun] = await db
    .insert(academicYears)
    .values({
      institutionId,
      /* nama tahun ajaran unik per lembaga, jadi tiap pemanggilan memakai nomor sendiri */
      name: `202${nomorTahun % 10}/202${(nomorTahun % 10) + 1}` + "x".repeat(Math.floor(nomorTahun / 10)),
      startsOn: "2026-07-01",
      endsOn: "2027-06-30",
      curriculumVersionId: await buatVersiKurikulum(),
    })
    .returning({ id: academicYears.id });
  if (!tahun) throw new Error("tahun ajaran uji gagal dibuat");
  const [kelas] = await db
    .insert(classes)
    .values({ institutionId, academicYearId: tahun.id, name: namaKelas, ageGroup: "5-6" })
    .returning({ id: classes.id });
  if (!kelas) throw new Error("kelas uji gagal dibuat");
  return kelas.id;
}

describe("scoped: penyaring lembaga dari sesi", () => {
  it("mengembalikan institution_id sesi", () => {
    expect(lembagaAktif(konteksUji({ institutionId: "lembaga-a" }))).toBe("lembaga-a");
  });

  it("menolak jalan tanpa lembaga di sesi, bukan mengembalikan string kosong", () => {
    expect(() => lembagaAktif(konteksUji({ institutionId: null }))).toThrow(GalatAksi);
    try {
      lembagaAktif(konteksUji({ institutionId: null }));
    } catch (e) {
      expect((e as GalatAksi).galat.code).toBe("FORBIDDEN");
    }
  });

  it("penyaring memakai kolom dan nilai yang diberikan, bukan nilai lain", () => {
    const syarat = milikLembaga("lembaga-a", accessTokens.institutionId);
    /* SQL yang dihasilkan menyebut kolom institution_id dengan parameter bernilai lembaga sesi. */
    expect(syarat.queryChunks.length).toBeGreaterThan(0);
    const teks = JSON.stringify(syarat.queryChunks.map((c) => String((c as { value?: unknown }).value ?? "")));
    expect(teks).toContain("lembaga-a");
  });

  it("guru hanya melihat kelas yang ditugaskan", () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: "lembaga-a", kelasGuru: ["kelas-b"] });
    expect(kelasTerlihat(guru)).toEqual(["kelas-b"]);
  });
});

describe.skipIf(!dbSiap)("wajibKelasTerlihat: kepemilikan kelas (T-003)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("guru diterima untuk kelas tugasnya, ditolak untuk kelas lain di lembaganya", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelasA = await buatTahunDanKelas(lembaga, "Kelompok A");
    const kelasB = await buatTahunDanKelas(lembaga, "Kelompok B");

    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasA] });
    await expect(wajibKelasTerlihat(guru, kelasA)).resolves.toBeUndefined();

    await expect(wajibKelasTerlihat(guru, kelasB)).rejects.toThrow(GalatAksi);
    await expect(wajibKelasTerlihat(guru, kelasB)).rejects.toMatchObject({
      galat: { code: "FORBIDDEN", message: expect.stringContaining("bukan kelas yang ditugaskan") },
    });
  });

  it("admin dan kepala satuan menjangkau semua kelas lembaganya sendiri", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelas = await buatTahunDanKelas(lembaga, "Kelompok A");

    for (const peran of ["admin", "kepala_satuan"] as const) {
      const ctx = konteksUji({ peran: [peran], institutionId: lembaga, kelasGuru: [] });
      await expect(wajibKelasTerlihat(ctx, kelas)).resolves.toBeUndefined();
    }
  });

  it("kepala satuan lembaga A memakai classId lembaga B ditolak FORBIDDEN", async () => {
    const a = await buatLembaga("KB A");
    const b = await buatLembaga("KB B");
    const kelasB = await buatTahunDanKelas(b, "Kelompok B");

    const kepalaA = konteksUji({ peran: ["kepala_satuan"], institutionId: a, kelasGuru: [] });
    await expect(wajibKelasTerlihat(kepalaA, kelasB)).rejects.toMatchObject({
      galat: { code: "FORBIDDEN", message: expect.stringContaining("tidak ada di lembaga Anda") },
    });

    /* admin lembaga A juga tidak lolos, walau perannya menjangkau semua kelas */
    const adminA = konteksUji({ peran: ["admin"], institutionId: a, kelasGuru: [] });
    await expect(wajibKelasTerlihat(adminA, kelasB)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });

    /* guru lembaga B memang boleh membuka kelasnya sendiri */
    const guruB = konteksUji({ peran: ["guru"], institutionId: b, kelasGuru: [kelasB] });
    await expect(wajibKelasTerlihat(guruB, kelasB)).resolves.toBeUndefined();
  });

  it("classId yang bukan uuid atau tidak ada ditolak FORBIDDEN, bukan galat basis data", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga });

    await expect(wajibKelasTerlihat(kepala, "kelas-karangan")).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
    await expect(wajibKelasTerlihat(kepala, randomUUID())).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });

  it("sesi tanpa lembaga tidak bisa memeriksa kelas mana pun", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelas = await buatTahunDanKelas(lembaga, "Kelompok A");
    const tanpa = konteksUji({ peran: ["kepala_satuan"], institutionId: null });

    await expect(wajibKelasTerlihat(tanpa, kelas)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });
});
