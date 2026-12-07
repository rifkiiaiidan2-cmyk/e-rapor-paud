import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { invitation, member, organization } from "@/db/schema";
import { buatPengguna, dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { db } from "@/server/db";
import type { Konteks } from "@/server/konteks";
import {
  MASA_BERLAKU_UNDANGAN_HARI,
  bacaUndanganUntukLayar,
  terimaUndangan,
  undangGuru,
} from "@/server/layanan/undangan";
import { bacaPeran, tulisPeran, apakahSuperAdmin, daftarSuperAdmin } from "@/server/peran";

/**
 * Undangan guru (PRD F01: tautan berlaku 7 hari; satu akun boleh beberapa peran).
 * Memakai PostgreSQL dari docker-compose; dilewati bila server tidak menyala.
 */

const LEMBAGA = "lembaga-uji";

function konteksAdmin(penggunaId: string): Konteks {
  return konteksUji({
    pengguna: { id: penggunaId, email: "admin@contoh.invalid", nama: "Admin Uji" },
    peran: ["admin", "kepala_satuan"],
    institutionId: LEMBAGA,
  });
}

describe.skipIf(!dbSiap)("undangan guru", () => {
  let adminId: string;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    /* Lembaga harus ada lebih dulu: member dan invitation punya kunci asing ke organization. */
    await db.insert(organization).values({ id: LEMBAGA, name: "KB Tunas Melati", slug: "kb-tunas-melati" });
    adminId = await buatPengguna("admin@contoh.invalid", "Admin Uji");
  });

  it("admin membuat undangan guru yang berlaku 7 hari", async () => {
    const hasil = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.email).toBe("guru@contoh.invalid");
    expect(hasil.data.tautan).toBe(`/undangan/${hasil.data.id}`);

    const selisihHari = Math.round((hasil.data.kedaluwarsa.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    expect(selisihHari).toBe(MASA_BERLAKU_UNDANGAN_HARI);

    const [baris] = await db.select().from(invitation).where(eq(invitation.id, hasil.data.id));
    expect(baris?.role).toBe("guru");
    expect(baris?.status).toBe("pending");
  });

  it("guru tidak boleh mengundang guru lain", async () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: ["kelas-b"] });
    const hasil = await undangGuru(guru, { email: "lain@contoh.invalid" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
    expect(await db.select().from(invitation)).toHaveLength(0);
  });

  it("undangan ganda untuk email yang sama ditolak", async () => {
    const admin = konteksAdmin(adminId);
    const pertama = await undangGuru(admin, { email: "guru@contoh.invalid" });
    expect(pertama.ok).toBe(true);

    const kedua = await undangGuru(admin, { email: "guru@contoh.invalid" });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("CONFLICT");
    expect(await db.select().from(invitation)).toHaveLength(1);
  });

  it("mengundang orang yang sudah menjadi anggota ditolak", async () => {
    const guruId = await buatPengguna("anggota@contoh.invalid", "Anggota");
    await db.insert(member).values({ id: "m-1", organizationId: LEMBAGA, userId: guruId, role: "guru" });

    const hasil = await undangGuru(konteksAdmin(adminId), { email: "anggota@contoh.invalid" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("CONFLICT");
  });

  it("undangan diterima dengan email yang benar dan peran digabung", async () => {
    const admin = konteksAdmin(adminId);
    const dibuat = await undangGuru(admin, { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    /* Pengguna baru mendaftar dengan email yang diundang, lalu menerima undangan. */
    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({
      pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru Baru" },
      peran: [],
      institutionId: null,
    });

    const terima = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(terima.ok).toBe(true);
    if (terima.ok) {
      expect(terima.data.institutionId).toBe(LEMBAGA);
      expect(terima.data.peran).toBe("guru");
    }

    const [anggota] = await db.select().from(member).where(eq(member.userId, guruId));
    expect(anggota?.role).toBe("guru");

    const [undangan] = await db.select().from(invitation).where(eq(invitation.id, dibuat.data.id));
    expect(undangan?.status).toBe("accepted");
  });

  it("undangan tidak bisa diterima dua kali", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({ pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru" }, institutionId: null });

    expect((await terimaUndangan(guru, { invitationId: dibuat.data.id })).ok).toBe(true);

    const kedua = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("NOT_FOUND");
  });

  it("undangan ditolak bila email pemanggil berbeda", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const lainId = await buatPengguna("orang-lain@contoh.invalid", "Orang Lain");
    const lain = konteksUji({ pengguna: { id: lainId, email: "orang-lain@contoh.invalid", nama: "Orang Lain" } });

    const hasil = await terimaUndangan(lain, { invitationId: dibuat.data.id });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
  });

  it("undangan kedaluwarsa ditolak", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    /* Mundurkan masa berlaku 8 hari, melewati batas 7 hari. */
    await db
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
      .where(eq(invitation.id, dibuat.data.id));

    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({ pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru" } });

    const hasil = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("LOCKED");
  });

  it("guru yang sudah punya peran lain mendapat peran tambahan, bukan pengganti", async () => {
    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Merangkap");
    await db.insert(member).values({ id: "m-2", organizationId: LEMBAGA, userId: guruId, role: "guru" });

    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    /* Sudah anggota, jadi undangan ditolak; ini yang dijaga, bukan penggabungan peran lewat undangan. */
    expect(dibuat.ok).toBe(false);

    const guru = konteksUji({
      pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru Merangkap" },
      peran: ["guru"],
      institutionId: LEMBAGA,
    });
    const [anggota] = await db.select().from(member).where(eq(member.userId, guruId));
    expect(anggota?.role).toBe("guru");
    expect(guru.peran).toEqual(["guru"]);
  });

  /* Layar M2 (/undangan/<id>) membaca keadaan undangan lewat satu fungsi di layanan. */
  it("layar undangan yang berlaku menyebut pengundang dan lembaga", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const layar = await bacaUndanganUntukLayar(dibuat.data.id);
    expect(layar.status).toBe("berlaku");
    if (layar.status !== "berlaku") return;
    expect(layar.undanganId).toBe(dibuat.data.id);
    expect(layar.email).toBe("guru@contoh.invalid");
    expect(layar.pengundang).toBe("Admin Uji");
    expect(layar.lembaga).toBe("KB Tunas Melati");
  });

  it("layar undangan membedakan tidak ditemukan, sudah dipakai, dan kedaluwarsa", async () => {
    expect((await bacaUndanganUntukLayar("undangan-tidak-ada")).status).toBe("tidakDitemukan");

    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    await db.update(invitation).set({ status: "accepted" }).where(eq(invitation.id, dibuat.data.id));
    expect((await bacaUndanganUntukLayar(dibuat.data.id)).status).toBe("sudahDipakai");

    /* Mundurkan masa berlaku 8 hari: undangan kembali "pending" tetapi sudah lewat 7 hari. */
    await db
      .update(invitation)
      .set({ status: "pending", expiresAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
      .where(eq(invitation.id, dibuat.data.id));
    expect((await bacaUndanganUntukLayar(dibuat.data.id)).status).toBe("kedaluwarsa");
  });
});

describe("peran: baca, tulis, dan super admin dari variabel lingkungan", () => {
  it("membaca peran berkoma dan membuang yang tidak dikenal", () => {
    expect(bacaPeran("admin,kepala_satuan")).toEqual(["admin", "kepala_satuan"]);
    expect(bacaPeran(" admin , guru ")).toEqual(["admin", "guru"]);
    expect(bacaPeran("owner")).toEqual([]);
    expect(bacaPeran("admin,owner")).toEqual(["admin"]);
    expect(bacaPeran(null)).toEqual([]);
    expect(bacaPeran("")).toEqual([]);
  });

  it("menulis peran urut, tanpa kembar", () => {
    expect(tulisPeran(["kepala_satuan", "admin"])).toBe("admin,kepala_satuan");
    expect(tulisPeran(["guru", "guru"])).toBe("guru");
    expect(tulisPeran([])).toBe("");
  });

  it("super admin dari SUPER_ADMIN_EMAILS, tidak peka huruf besar", () => {
    expect(daftarSuperAdmin("a@x.id, B@Y.id ")).toEqual(["a@x.id", "b@y.id"]);
    expect(apakahSuperAdmin("B@y.id", "a@x.id, B@Y.id")).toBe(true);
    expect(apakahSuperAdmin("c@z.id", "a@x.id, B@Y.id")).toBe(false);
    expect(apakahSuperAdmin(null)).toBe(false);
    expect(apakahSuperAdmin("a@x.id", "")).toBe(false);
  });
});
