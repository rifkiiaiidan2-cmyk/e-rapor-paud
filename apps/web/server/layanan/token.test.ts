import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { accessTokens, auditLogs, member, quotaChanges } from "@/db/schema";
import { buatPengguna, dbPemilik, dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import {
  aktifkanToken,
  batalkanToken,
  buatToken,
  cekToken,
  tambahKuota,
  type InputAktifkanToken,
} from "@/server/layanan/token";

/**
 * Tes integrasi token dan kuota (PRD F17, syarat selesai langkah 2: "token sekali pakai").
 * Memakai PostgreSQL dari docker-compose; dilewati bila server tidak menyala.
 */

const AKTIVASI: Omit<InputAktifkanToken, "kode"> = {
  lembaga: {
    nama: "KB Tunas Melati",
    program: "KB",
    npsn: "20250001",
    alamatJalan: "Jl. Melati 1",
    kelurahan: "Cibabat",
    kecamatan: "Cimahi Utara",
    telepon: "081200000001",
    namaKepala: "Ratna Sari",
  },
  akun: { nama: "Ratna Sari", email: "ratna@contoh.invalid", kataSandi: "rahasia123" },
  setujuPemrosesanData: true,
};

async function konteksSuperAdmin() {
  const id = await buatPengguna("pengelola@contoh.invalid", "Pengelola");
  return konteksUji({ pengguna: { id, email: "pengelola@contoh.invalid", nama: "Pengelola" }, superAdmin: true });
}

describe.skipIf(!dbSiap)("token akses dan kuota", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("super admin membuat token 12 karakter berkuota", async () => {
    const ctx = await konteksSuperAdmin();
    const hasil = await buatToken(ctx, { kuota: 25, intendedFor: "KB Tunas Melati" });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.kode).toHaveLength(12);
    expect(hasil.data.kode).not.toMatch(/[O0I1]/);
    expect(hasil.data.kuota).toBe(25);

    const [baris] = await dbPemilik.select().from(accessTokens).where(eq(accessTokens.id, hasil.data.id));
    expect(baris?.status).toBe("baru");
    expect(baris?.institutionId).toBeNull();
  });

  it("bukan pengelola platform tidak bisa membuat token", async () => {
    const hasil = await buatToken(konteksUji({ peran: ["kepala_satuan"], institutionId: "lembaga-a" }), { kuota: 10 });
    expect(hasil.ok).toBe(false);
    if (hasil.ok) return;
    expect(hasil.code).toBe("FORBIDDEN");
    expect(await dbPemilik.select().from(accessTokens)).toHaveLength(0);
  });

  it("kuota harus bilangan bulat lebih dari 0", async () => {
    const ctx = await konteksSuperAdmin();
    for (const kuota of [0, -5, 2.5]) {
      const hasil = await buatToken(ctx, { kuota });
      expect(hasil.ok, `kuota ${kuota} seharusnya ditolak`).toBe(false);
      if (!hasil.ok) expect(hasil.code).toBe("VALIDATION");
    }
  });

  it("TOKEN SEKALI PAKAI: aktivasi pertama berhasil, aktivasi kedua ditolak", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 25 });
    expect(dibuat.ok).toBe(true);
    if (!dibuat.ok) return;
    const kode = dibuat.data.kode;

    /* Sebelum aktivasi: token berlaku dan kuotanya terlihat. */
    const cekAwal = await cekToken({ kode });
    expect(cekAwal.ok).toBe(true);
    if (cekAwal.ok) {
      expect(cekAwal.data.berlaku).toBe(true);
      expect(cekAwal.data.kuota).toBe(25);
    }

    const pertama = await aktifkanToken({ ...AKTIVASI, kode });
    expect(pertama.ok, pertama.ok ? "" : pertama.message).toBe(true);
    if (!pertama.ok) return;

    /* Lembaga, profil, akun, dan dua peran sekaligus dibuat. */
    const anggota = await dbPemilik.select().from(member).where(eq(member.organizationId, pertama.data.institutionId));
    expect(anggota).toHaveLength(1);
    expect(anggota[0]?.role).toBe("admin,kepala_satuan");

    const [token] = await dbPemilik.select().from(accessTokens).where(eq(accessTokens.code, kode));
    expect(token?.status).toBe("aktif");
    expect(token?.institutionId).toBe(pertama.data.institutionId);
    expect(token?.activatedAt).not.toBeNull();

    /* Aktivasi kedua dengan token yang sama DITOLAK. */
    const kedua = await aktifkanToken({
      ...AKTIVASI,
      kode,
      akun: { nama: "PAUD Lain", email: "lain@contoh.invalid", kataSandi: "rahasia123" },
    });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("TOKEN_USED");

    /* Tidak ada lembaga kedua yang lahir dari token yang sama. */
    const semuaToken = await dbPemilik.select().from(accessTokens);
    expect(semuaToken).toHaveLength(1);
    const semuaAnggota = await dbPemilik.select().from(member);
    expect(semuaAnggota).toHaveLength(1);

    /* Cek token setelah dipakai: tidak berlaku, tanpa menyebut lembaganya. */
    const cekAkhir = await cekToken({ kode });
    expect(cekAkhir.ok).toBe(true);
    if (cekAkhir.ok) {
      expect(cekAkhir.data.berlaku).toBe(false);
      expect(cekAkhir.data.alasan).toBe("sudah_dipakai");
      expect(cekAkhir.data.intendedFor).toBeNull();
    }
  });

  it("aktivasi bersamaan: hanya satu yang berhasil", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 10 });
    if (!dibuat.ok) throw new Error(dibuat.message);
    const kode = dibuat.data.kode;

    const hasil = await Promise.all([
      aktifkanToken({ ...AKTIVASI, kode }),
      aktifkanToken({ ...AKTIVASI, kode, akun: { nama: "Kedua", email: "kedua@contoh.invalid", kataSandi: "rahasia123" } }),
    ]);

    expect(hasil.filter((h) => h.ok)).toHaveLength(1);
    expect(await dbPemilik.select().from(member)).toHaveLength(1);
  });

  it("token yang dibatalkan tidak bisa diaktifkan", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const batal = await batalkanToken(ctx, { tokenId: dibuat.data.id });
    expect(batal.ok).toBe(true);

    const cek = await cekToken({ kode: dibuat.data.kode });
    expect(cek.ok && cek.data.alasan).toBe("dibatalkan");

    const aktif = await aktifkanToken({ ...AKTIVASI, kode: dibuat.data.kode });
    expect(aktif.ok).toBe(false);
    if (!aktif.ok) expect(aktif.code).toBe("TOKEN_INVALID");
  });

  it("token aktif tidak bisa dibatalkan", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);
    const aktif = await aktifkanToken({ ...AKTIVASI, kode: dibuat.data.kode });
    if (!aktif.ok) throw new Error(aktif.message);

    const batal = await batalkanToken(ctx, { tokenId: dibuat.data.id });
    expect(batal.ok).toBe(false);
    if (!batal.ok) expect(batal.code).toBe("CONFLICT");
  });

  it("kode token yang salah bentuk ditolak sebagai VALIDATION", async () => {
    const hasil = await cekToken({ kode: "ABC" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("VALIDATION");
  });

  it("kode yang tidak ada: tidak berlaku tanpa membocorkan apa pun", async () => {
    const hasil = await cekToken({ kode: "ABCDEFGHJKLM" });
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(hasil.data).toEqual({ berlaku: false, kuota: null, intendedFor: null, alasan: "tidak_ada" });
  });

  it("tambah kuota menambah total dan tercatat di quota_changes", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 20 });
    if (!dibuat.ok) throw new Error(dibuat.message);
    const aktif = await aktifkanToken({ ...AKTIVASI, kode: dibuat.data.kode });
    if (!aktif.ok) throw new Error(aktif.message);

    const tambah = await tambahKuota(ctx, {
      institutionId: aktif.data.institutionId,
      jumlah: 15,
      catatan: "Beli 15 map lagi",
    });
    expect(tambah.ok).toBe(true);
    if (tambah.ok) expect(tambah.data).toEqual({ total: 35, sisa: 35 });

    const perubahan = await dbPemilik.select().from(quotaChanges);
    expect(perubahan).toHaveLength(1);
    expect(perubahan[0]?.delta).toBe(15);
  });

  it("menulis log audit token.create, token.activate, dan quota.add", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);
    const aktif = await aktifkanToken({ ...AKTIVASI, kode: dibuat.data.kode });
    if (!aktif.ok) throw new Error(aktif.message);
    await tambahKuota(ctx, { institutionId: aktif.data.institutionId, jumlah: 3 });

    const log = await dbPemilik.select().from(auditLogs);
    const aksi = log.map((l) => l.action);
    expect(aksi).toContain("token.create");
    expect(aksi).toContain("token.activate");
    expect(aksi).toContain("quota.add");
    /* Aktivasi mencatat lembaga yang lahir, supaya jejaknya bisa ditelusuri. */
    const aktivasi = log.find((l) => l.action === "token.activate");
    expect(aktivasi?.institutionId).toBe(aktif.data.institutionId);
  });

  it("aktivasi yang gagal mencatat token.failed dengan kode SAMARAN, bukan kode utuh", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);
    const kode = dibuat.data.kode;

    /* Gagal karena email sudah dipakai: token tetap berstatus baru dan masih bisa dipakai. */
    await buatPengguna(AKTIVASI.akun.email, "Sudah Ada");
    const gagal = await aktifkanToken({ ...AKTIVASI, kode });
    expect(gagal.ok).toBe(false);

    const log = await dbPemilik.select().from(auditLogs);
    const catatan = log.find((l) => l.action === "token.failed");
    expect(catatan).toBeDefined();

    const tersimpan = JSON.stringify(catatan?.data);
    /* Kode utuh TIDAK boleh ada di mana pun dalam catatan audit. */
    expect(tersimpan).not.toContain(kode);
    expect(tersimpan).not.toContain(kode.slice(4));
    /* Yang tersimpan hanya 4 karakter awal + elipsis. */
    expect(tersimpan).toContain(`${kode.slice(0, 4)}…`);

    /* Token yang gagal diaktifkan memang masih berlaku; itulah alasan kodenya disamarkan. */
    const [token] = await dbPemilik.select().from(accessTokens).where(eq(accessTokens.id, dibuat.data.id));
    expect(token?.status).toBe("baru");
  });

  it("aktivasi menolak email yang sudah dipakai akun lain", async () => {
    await buatPengguna(AKTIVASI.akun.email, "Sudah Ada");
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const hasil = await aktifkanToken({ ...AKTIVASI, kode: dibuat.data.kode });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("CONFLICT");

    /* Transaksi rollback: token tetap belum terpakai. */
    const [token] = await dbPemilik.select().from(accessTokens).where(eq(accessTokens.id, dibuat.data.id));
    expect(token?.status).toBe("baru");
  });

  it("aktivasi tanpa persetujuan pemrosesan data ditolak", async () => {
    const ctx = await konteksSuperAdmin();
    const dibuat = await buatToken(ctx, { kuota: 5 });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const hasil = await aktifkanToken({
      ...AKTIVASI,
      kode: dibuat.data.kode,
      setujuPemrosesanData: false as unknown as true,
    });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("VALIDATION");
  });
});
