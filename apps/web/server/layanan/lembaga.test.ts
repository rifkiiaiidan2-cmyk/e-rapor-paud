import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { accessTokens, auditLogs, institutionProfiles, organization, quotaChanges } from "@/db/schema";
import { buatPengguna, dbSiap, jadikanAnggotaUji, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { db, dbApp } from "@/server/db";
import {
  bacaKeanggotaan,
  bacaNamaLembaga,
  bacaPengaturanLembaga,
  bacaRingkasLembaga,
  ubahPengaturanLembaga,
  type InputUbahPengaturan,
} from "@/server/layanan/lembaga";
import { TEKS } from "@/messages/id";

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
/* ------------------------------------------------------------------ *
 * A7 Pengaturan lembaga
 * ------------------------------------------------------------------ */

/** Profil lembaga seperti hasil aktivasi token (M6). */
async function buatProfil(
  institutionId: string,
  isi: {
    npsn?: string | null;
    paperSize?: "A4" | "F4";
    duplex?: boolean;
    reflectionDeadlineDays?: number;
    headName?: string | null;
  } = {},
): Promise<void> {
  await db.insert(institutionProfiles).values({
    institutionId,
    program: "KB",
    npsn: isi.npsn === undefined ? "69912345" : isi.npsn,
    addressStreet: "Jl. Kenanga No. 5",
    addressVillage: "Cibabat",
    addressDistrict: "Cimahi Utara",
    phone: "0812-3456-7890",
    headName: isi.headName === undefined ? "Ratna Dewi, S.Pd." : isi.headName,
    paperSize: isi.paperSize ?? "A4",
    duplex: isi.duplex ?? false,
    reflectionDeadlineDays: isi.reflectionDeadlineDays ?? 7,
    dataAgreementAt: new Date("2025-07-12T00:00:00Z"),
  });
}

/** Isian A7 yang sah; tiap tes mengubah satu-dua bidang saja. */
function isianA7(ubah: Partial<InputUbahPengaturan> = {}): InputUbahPengaturan {
  return {
    nama: "KB Tunas Melati",
    npsn: "69912345",
    program: "KB",
    kepala: "Ratna Dewi, S.Pd.",
    alamatJalan: "Jl. Kenanga No. 5",
    kelurahan: "Cibabat",
    kecamatan: "Cimahi Utara",
    telepon: "0812-3456-7890",
    ukuranKertas: "A4",
    bolakBalik: false,
    batasRefleksi: 7,
    ...ubah,
  };
}

/** Sesi admin lembaga dengan pengguna SUNGGUHAN (audit_logs.actor_user_id berkunci asing). */
async function sesiAdmin(institutionId: string) {
  const penggunaId = await buatPengguna();
  return konteksUji({
    peran: ["admin"],
    institutionId,
    pengguna: { id: penggunaId, email: "admin@contoh.id", nama: "Admin Uji" },
  });
}

describe.skipIf(!dbSiap)("pengaturan lembaga (A7)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("admin lembaga membaca identitas, setelan cetak, dan perjanjian lembaganya", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    await buatTokenAktif(lembaga, 40);

    const hasil = await bacaPengaturanLembaga(await sesiAdmin(lembaga));
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.nama).toBe("KB Tunas Melati");
    expect(hasil.data.npsn).toBe("69912345");
    expect(hasil.data.program).toBe("KB");
    expect(hasil.data.kepala).toBe("Ratna Dewi, S.Pd.");
    /* alamat mengikuti struktur M6: jalan, kelurahan, kecamatan; kota dan provinsi dari aktivasi */
    expect(hasil.data.alamatJalan).toBe("Jl. Kenanga No. 5");
    expect(hasil.data.kelurahan).toBe("Cibabat");
    expect(hasil.data.kecamatan).toBe("Cimahi Utara");
    expect(hasil.data.kota).toBe("Kota Cimahi");
    expect(hasil.data.provinsi).toBe("Jawa Barat");
    expect(hasil.data.ukuranKertas).toBe("A4");
    expect(hasil.data.bolakBalik).toBe(false);
    expect(hasil.data.batasRefleksi).toBe(7);
    expect(hasil.data.perjanjianDisetujuiPada).toBe("2025-07-12");
    expect(hasil.data.kuota?.total).toBe(40);
  });

  it("kode token sampai ke layar dalam bentuk TERSAMAR, bukan kode utuh", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const tokenId = await buatTokenAktif(lembaga, 10);
    const [token] = await db.select({ kode: accessTokens.code }).from(accessTokens).where(eq(accessTokens.id, tokenId));

    const hasil = await bacaPengaturanLembaga(await sesiAdmin(lembaga));
    expect(hasil.ok).toBe(true);
    if (!hasil.ok || !token) return;
    expect(hasil.data.token?.kodeSamar).toBe(`${token.kode.slice(0, 4)}…`);
    expect(hasil.data.token?.kodeSamar).not.toBe(token.kode);
  });

  it("guru ditolak FORBIDDEN: tidak membaca dan tidak mengubah pengaturan", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga });

    const baca = await bacaPengaturanLembaga(guru);
    expect(baca.ok).toBe(false);
    if (!baca.ok) expect(baca.code).toBe("FORBIDDEN");

    const ubah = await ubahPengaturanLembaga(guru, isianA7({ nama: "KB Diganti Guru" }));
    expect(ubah.ok).toBe(false);
    if (!ubah.ok) expect(ubah.code).toBe("FORBIDDEN");

    /* nama lembaga tidak berubah sedikit pun */
    const [baris] = await db.select({ nama: organization.name }).from(organization).where(eq(organization.id, lembaga));
    expect(baris?.nama).toBe("KB Tunas Melati");
  });

  it("sesi lembaga A tidak mengubah pengaturan lembaga B", async () => {
    const a = await buatLembaga("KB A");
    const b = await buatLembaga("KB B");
    await buatProfil(a);
    await buatProfil(b, { headName: "Kepala B" });

    const hasil = await ubahPengaturanLembaga(await sesiAdmin(a), isianA7({ nama: "KB A Baru", kepala: "Kepala A" }));
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);

    const [namaB] = await db.select({ nama: organization.name }).from(organization).where(eq(organization.id, b));
    expect(namaB?.nama).toBe("KB B");
    const [profilB] = await db
      .select({ kepala: institutionProfiles.headName })
      .from(institutionProfiles)
      .where(eq(institutionProfiles.institutionId, b));
    expect(profilB?.kepala).toBe("Kepala B");
  });

  it("NPSN: 7 dan 9 angka ditolak VALIDATION, 8 angka dan kosong lolos", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const ctx = await sesiAdmin(lembaga);

    for (const salah of ["1234567", "123456789"]) {
      const hasil = await ubahPengaturanLembaga(ctx, isianA7({ npsn: salah }));
      expect(hasil.ok, `NPSN ${salah} seharusnya ditolak`).toBe(false);
      if (!hasil.ok) {
        expect(hasil.code).toBe("VALIDATION");
        expect(hasil.fields?.npsn).toBe(TEKS.galat.npsnTidakSah);
      }
    }

    const delapan = await ubahPengaturanLembaga(ctx, isianA7({ npsn: "12345678" }));
    expect(delapan.ok, delapan.ok ? "" : delapan.message).toBe(true);
    if (delapan.ok) expect(delapan.data.npsn).toBe("12345678");

    /* NPSN opsional: kosong berarti null, bukan string kosong */
    const kosong = await ubahPengaturanLembaga(ctx, isianA7({ npsn: "" }));
    expect(kosong.ok, kosong.ok ? "" : kosong.message).toBe(true);
    if (kosong.ok) expect(kosong.data.npsn).toBeNull();
  });

  it("batas refleksi 0 dan 31 ditolak, 30 diterima", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const ctx = await sesiAdmin(lembaga);

    for (const salah of [0, 31]) {
      const hasil = await ubahPengaturanLembaga(ctx, isianA7({ batasRefleksi: salah }));
      expect(hasil.ok, `batas ${salah} seharusnya ditolak`).toBe(false);
      if (!hasil.ok) {
        expect(hasil.code).toBe("VALIDATION");
        expect(hasil.fields?.batasRefleksi).toBe(TEKS.pengaturan.galat.batasRefleksiTidakSah);
      }
    }

    const batas = await ubahPengaturanLembaga(ctx, isianA7({ batasRefleksi: 30 }));
    expect(batas.ok, batas.ok ? "" : batas.message).toBe(true);
    if (batas.ok) expect(batas.data.batasRefleksi).toBe(30);
  });

  it("menyimpan pengaturan dalam satu transaksi dan menulis audit berisi NAMA kolom, bukan nilainya", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const ctx = await sesiAdmin(lembaga);

    const hasil = await ubahPengaturanLembaga(
      ctx,
      isianA7({ nama: "KB Tunas Melati Baru", ukuranKertas: "F4", bolakBalik: true, batasRefleksi: 14 }),
    );
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.nama).toBe("KB Tunas Melati Baru");
    expect(hasil.data.ukuranKertas).toBe("F4");
    expect(hasil.data.bolakBalik).toBe(true);
    expect(hasil.data.batasRefleksi).toBe(14);

    const log = await db.select().from(auditLogs).where(eq(auditLogs.action, "institution.update"));
    expect(log).toHaveLength(1);
    expect(log[0]?.institutionId).toBe(lembaga);
    expect(log[0]?.actorUserId).toBe(ctx.pengguna?.id);
    expect(log[0]?.data).toEqual({ kolom: ["name", "paper_size", "duplex", "reflection_deadline_days"] });
    /* nilai isian TIDAK ikut tersimpan di log */
    expect(JSON.stringify(log[0]?.data)).not.toContain("Tunas Melati Baru");
  });

  it("menyimpan tanpa perubahan tidak menulis audit baru", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    const ctx = await sesiAdmin(lembaga);

    const hasil = await ubahPengaturanLembaga(ctx, isianA7());
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    expect(await db.select().from(auditLogs).where(eq(auditLogs.action, "institution.update"))).toHaveLength(0);
  });

  it("tautan penjual map hanya dibuat bila KONTAK_PENJUAL_WA diisi", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    await buatProfil(lembaga);
    await buatTokenAktif(lembaga, 10);
    const ctx = await sesiAdmin(lembaga);

    const sebelumnya = process.env.KONTAK_PENJUAL_WA;
    try {
      delete process.env.KONTAK_PENJUAL_WA;
      const tanpa = await bacaPengaturanLembaga(ctx);
      expect(tanpa.ok).toBe(true);
      if (tanpa.ok) expect(tanpa.data.waPenjual).toBeNull();

      process.env.KONTAK_PENJUAL_WA = "62 812-3456-7890";
      const dengan = await bacaPengaturanLembaga(ctx);
      expect(dengan.ok).toBe(true);
      if (dengan.ok) {
        expect(dengan.data.waPenjual).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
        /* pesannya memuat nama lembaga dan kode token tersamar */
        const pesan = decodeURIComponent(String(dengan.data.waPenjual));
        expect(pesan).toContain("KB Tunas Melati");
        expect(pesan).toContain("…");
      }
    } finally {
      if (sebelumnya === undefined) delete process.env.KONTAK_PENJUAL_WA;
      else process.env.KONTAK_PENJUAL_WA = sebelumnya;
    }
  });
});

/**
 * T-040: layar M4 (pilih peran) membaca keanggotaan lewat layanan bacaKeanggotaan, bukan lewat
 * kueri di halaman (aturan laporan 006) dan bukan lewat koneksi platform.
 *
 * Selama koneksi bawaan server/db.ts masih koneksi pemilik, RLS belum berlaku; karena itu tes ini
 * memanggil layanan dengan koneksi erapor_app secara eksplisit. Sesudah L04-2 bagian C koneksi
 * bawaannya adalah koneksi yang sama, jadi tes ini tetap menguji hal yang sama tanpa diubah.
 */
describe.skipIf(!dbSiap)("keanggotaan lintas lembaga untuk layar pilih peran (T-040)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("membaca SEMUA keanggotaan satu pengguna dari koneksi aplikasi tanpa konteks lembaga", async () => {
    const a = await buatLembaga("KB Tunas Melati");
    const b = await buatLembaga("TK Bunga Bangsa");
    const c = await buatLembaga("KB Lain");
    const pengguna = await buatPengguna("guru@contoh.invalid", "Guru Dua Lembaga");
    await jadikanAnggotaUji(a, pengguna, "guru");
    await jadikanAnggotaUji(b, pengguna, "admin,kepala_satuan");
    const orangLain = await buatPengguna("lain@contoh.invalid", "Orang Lain");
    await jadikanAnggotaUji(c, orangLain, "guru");

    const baris = await bacaKeanggotaan(pengguna, dbApp);

    /* Dua lembaga terbaca walau konteks lembaga belum ada: member dan organization tanpa RLS. */
    expect(baris.map((k) => k.lembagaId).sort()).toEqual([a, b].sort());
    expect(baris.find((k) => k.lembagaId === a)?.lembaga).toBe("KB Tunas Melati");
    expect(baris.find((k) => k.lembagaId === b)?.role).toBe("admin,kepala_satuan");
    /* Penyaringnya user id dari sesi: keanggotaan orang lain tidak ikut terbaca. */
    expect(baris.some((k) => k.lembagaId === c)).toBe(false);
  });

  it("pengguna tanpa keanggotaan mendapat daftar kosong, bukan galat", async () => {
    await buatLembaga("KB Tunas Melati");
    expect(await bacaKeanggotaan(await buatPengguna(), dbApp)).toEqual([]);
  });
});
