import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { academicYears, auditLogs, enrollments, students } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  buatTokenAktifUji,
  dbPemilik,
  dbSiap,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import {
  bacaAnak,
  bacaAnakUntukLayar,
  daftarAnakKelas,
  hapusAnak,
  kuotaLembaga,
  tambahAnak,
  ubahAnak,
  ubahKeadaanAnak,
  SkemaTambahAnak,
  SkemaUbahAnak,
  type InputTambahAnak,
} from "@/server/layanan/anak";
import { hitungKuotaTerpakai } from "@/server/layanan/token";
import { denganLembaga } from "@/server/rls";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * Rancangan L04-2 keputusan 5: pembantu tingkat rendah tetap diuji di bawah RLS. Panggilan
 * hitungKuotaTerpakai dibungkus denganLembaga (koneksi erapor_app + konteks lembaga), BUKAN
 * dioper dbPemilik yang melewati RLS.
 */
function kuotaTerpakai(institutionId: string): Promise<number> {
  return denganLembaga(institutionId, (tx) => hitungKuotaTerpakai(tx, institutionId));
}

/**
 * Data anak: identitas (F03), batas kuota (F17), dan aturan hapus (keputusan pemilik produk
 * 2026-12-07 di STATUS.md). Tes ini memakai PostgreSQL sungguhan karena kuota dijaga oleh
 * transaksi dan kunci baris, bukan oleh kode di memori.
 */

const ANAK: InputTambahAnak = {
  classId: "",
  fullName: "Naura Zahira",
  nickname: "Naura",
  birthDate: "2021-04-12",
  sex: "P",
  birthPlace: "Cimahi",
  nisn: "0091234567",
  religion: "Islam",
  childOrder: 2,
  admittedAgeGroup: "4-5",
  admittedOn: "2026-07-15",
  fatherName: "Asep Saepudin",
  fatherJob: "Karyawan swasta",
  motherName: "Rina Marlina",
  phone: "0812-3456-7890",
  addressStreet: "Jl. Melati 12",
  addressVillage: "Cibabat",
  addressDistrict: "Cimahi Utara",
  addressCity: "Cimahi",
  addressProvince: "Jawa Barat",
};

async function siapkanLembaga(kuota: number, tambahan = 0) {
  const lembaga = await buatLembagaUji("KB Tunas Melati");
  const tahun = await buatTahunAjaranUji(lembaga);
  const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok A", "4-5");
  const tokenId = await buatTokenAktifUji(lembaga, kuota, tambahan);
  const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });
  return { lembaga, tahun, kelas, tokenId, admin };
}

describe.skipIf(!dbSiap)("layanan anak: kuota dan aturan hapus", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("menambah anak menyimpan seluruh identitas halaman 3 dan mendaftarkannya ke kelas", async () => {
    const { kelas, tahun, admin, lembaga } = await siapkanLembaga(5);

    const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.fullName).toBe("Naura Zahira");
    expect(hasil.data.nickname).toBe("Naura");
    expect(hasil.data.sex).toBe("P");
    expect(hasil.data.birthDate).toBe("2021-04-12");
    expect(hasil.data.fatherName).toBe("Asep Saepudin");
    expect(hasil.data.addressVillage).toBe("Cibabat");
    expect(hasil.data.status).toBe("aktif");
    expect(hasil.data.bolehDihapus).toBe(true);

    const daftar = await dbPemilik.select().from(enrollments).where(eq(enrollments.studentId, hasil.data.id));
    expect(daftar).toHaveLength(1);
    expect(daftar[0]?.classId).toBe(kelas);
    expect(daftar[0]?.academicYearId).toBe(tahun.id);
    expect(daftar[0]?.institutionId).toBe(lembaga);
    expect(await kuotaTerpakai(lembaga)).toBe(1);
  });

  it("anak ke-6 ditolak saat kuota 5, dengan pesan yang menyebut sisa kuota", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(5);
    for (let i = 0; i < 5; i += 1) {
      const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak " + i, nickname: "A" + i });
      expect(hasil.ok).toBe(true);
    }

    const keenam = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak Enam", nickname: "Enam" });
    expect(keenam.ok).toBe(false);
    if (!keenam.ok) {
      expect(keenam.code).toBe("QUOTA_EXCEEDED");
      expect(keenam.message).toContain("Kuota anak sudah habis");
    }
    /* tidak ada anak yang tercipta, jadi tidak ada kuota yang terbuang */
    expect(await kuotaTerpakai(lembaga)).toBe(5);
  });

  it("penambahan kuota oleh pengelola menaikkan batas, bukan menambah anak", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(1, 1);
    const satu = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(satu.ok).toBe(true);
    const dua = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak Dua", nickname: "Dua" });
    expect(dua.ok).toBe(true);
    const tiga = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak Tiga", nickname: "Tiga" });
    expect(tiga.ok).toBe(false);
    if (!tiga.ok) expect(tiga.message).toContain("Kuota anak sudah habis");

    const kuota = await kuotaLembaga(admin);
    expect(kuota.ok).toBe(true);
    if (kuota.ok) expect(kuota.data).toEqual({ total: 2, terpakai: 2, sisa: 0 });
    expect(await kuotaTerpakai(lembaga)).toBe(2);
  });

  it("anak keluar atau lulus tetap memakai kuota, tidak mengembalikannya", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(2);
    const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    const keluar = await ubahKeadaanAnak(admin, { studentId: hasil.data.id, status: "keluar" });
    expect(keluar.ok).toBe(true);
    if (keluar.ok) expect(keluar.data.status).toBe("keluar");

    expect(await kuotaTerpakai(lembaga)).toBe(1);
    const kuota = await kuotaLembaga(admin);
    if (kuota.ok && kuota.data) expect(kuota.data.sisa).toBe(1);

    /* anak yang sudah keluar masih ada di daftar kelas, dengan keadaannya */
    const daftar = await daftarAnakKelas(admin, { classId: kelas });
    expect(daftar.ok).toBe(true);
    if (daftar.ok) expect(daftar.data.map((a) => a.status)).toEqual(["keluar"]);

    const lulus = await ubahKeadaanAnak(admin, { studentId: hasil.data.id, status: "lulus" });
    expect(lulus.ok).toBe(true);
    expect(await kuotaTerpakai(lembaga)).toBe(1);
  });

  it("hapus anak sebelum rapor dicetak mengembalikan kuota dan menulis log audit", async () => {
    const { kelas, admin: adminTanpaPengguna, lembaga } = await siapkanLembaga(1);
    /*
     * audit_logs.actor_user_id berkunci asing ke "user", jadi aksi yang menulis log audit diuji
     * dengan pengguna sungguhan (konteksUji() bawaan memakai id "uji-pengguna" tanpa baris user).
     */
    const pengguna = await buatPengguna();
    const admin = { ...adminTanpaPengguna, pengguna: { id: pengguna, email: "admin@contoh.id", nama: "Admin Uji" } };
    const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    const habis = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak Kedua", nickname: "Dua" });
    expect(habis.ok).toBe(false);

    const hapus = await hapusAnak(admin, { studentId: hasil.data.id });
    expect(hapus.ok).toBe(true);
    if (hapus.ok) expect(hapus.data.kuota).toEqual({ total: 1, terpakai: 0, sisa: 1 });

    /* kuota kembali, jadi anak baru boleh masuk lagi */
    const lagi = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "Anak Baru", nickname: "Baru" });
    expect(lagi.ok).toBe(true);

    /* baris tidak hilang permanen, hanya deleted_at terisi, dan keanggotaan kelasnya dibuang */
    const baris = await dbPemilik.select().from(students).where(eq(students.id, hasil.data.id));
    expect(baris).toHaveLength(1);
    expect(baris[0]?.deletedAt).not.toBeNull();
    expect(await dbPemilik.select().from(enrollments).where(eq(enrollments.studentId, hasil.data.id))).toHaveLength(0);

    const log = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "student.delete"));
    expect(log).toHaveLength(1);
    expect(log[0]?.entityId).toBe(hasil.data.id);
    expect(log[0]?.institutionId).toBe(lembaga);
    expect(log[0]?.actorUserId).toBe(pengguna);

    /* menghapus ulang anak yang sama ditolak, bukan diam-diam mengembalikan kuota dua kali */
    const ulang = await hapusAnak(admin, { studentId: hasil.data.id });
    expect(ulang.ok).toBe(false);
    if (!ulang.ok) expect(ulang.code).toBe("CONFLICT");
  });

  it("hapus anak yang rapornya sudah pernah dicetak ditolak dan kuotanya tetap terpakai", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(2);
    const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    /* dicetak = printed_at terisi; aksi cetak sungguhan baru ada di langkah 9 */
    await dbPemilik.update(students).set({ printedAt: new Date() }).where(eq(students.id, hasil.data.id));

    const hapus = await hapusAnak(admin, { studentId: hasil.data.id });
    expect(hapus.ok).toBe(false);
    if (!hapus.ok) {
      expect(hapus.code).toBe("LOCKED");
      expect(hapus.message).toContain("sudah pernah dicetak");
    }

    const baris = await dbPemilik
      .select()
      .from(students)
      .where(and(eq(students.id, hasil.data.id), isNull(students.deletedAt)));
    expect(baris).toHaveLength(1);
    expect(await kuotaTerpakai(lembaga)).toBe(1);

    const baca = await bacaAnak(admin, { studentId: hasil.data.id });
    expect(baca.ok).toBe(true);
    if (baca.ok) {
      expect(baca.data.bolehDihapus).toBe(false);
      expect(baca.data.printedAt).not.toBeNull();
    }

    /* jalan yang benar setelah dicetak: tandai keluar, kuota tetap terpakai */
    const keluar = await ubahKeadaanAnak(admin, { studentId: hasil.data.id, status: "keluar" });
    expect(keluar.ok).toBe(true);
    expect(await kuotaTerpakai(lembaga)).toBe(1);
  });

  it("lembaga tanpa token aktif tidak bisa menambah anak", async () => {
    const lembaga = await buatLembagaUji("KB Tanpa Token");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id);
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("LOCKED");

    const kuota = await kuotaLembaga(admin);
    expect(kuota.ok).toBe(true);
    if (kuota.ok) expect(kuota.data).toBeNull();
  });

  it("guru tidak boleh menambah atau menghapus anak", async () => {
    const { kelas, admin } = await siapkanLembaga(3);
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    const guru = konteksUji({ peran: ["guru"], institutionId: admin.institutionId, kelasGuru: [kelas] });
    const tambahGuru = await tambahAnak(guru, { ...ANAK, classId: kelas, fullName: "Anak Guru", nickname: "G" });
    expect(tambahGuru.ok).toBe(false);
    if (!tambahGuru.ok) expect(tambahGuru.code).toBe("FORBIDDEN");

    const hapusGuru = await hapusAnak(guru, { studentId: tambah.data.id });
    expect(hapusGuru.ok).toBe(false);
    if (!hapusGuru.ok) expect(hapusGuru.code).toBe("FORBIDDEN");
  });

  it("guru hanya membuka anak kelasnya sendiri (T-003)", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(5);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasLain] });
    const daftarLain = await daftarAnakKelas(guru, { classId: kelas });
    expect(daftarLain.ok).toBe(false);
    if (!daftarLain.ok) expect(daftarLain.code).toBe("FORBIDDEN");

    const guruSendiri = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });
    const daftarSendiri = await daftarAnakKelas(guruSendiri, { classId: kelas });
    expect(daftarSendiri.ok).toBe(true);
    if (daftarSendiri.ok) expect(daftarSendiri.data.map((a) => a.nickname)).toEqual(["Naura"]);
  });

  it("guru tidak bisa membaca identitas anak kelas lain lewat studentId (T-019)", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(5);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const anakA = await tambahAnak(admin, { ...ANAK, classId: kelas });
    const anakB = await tambahAnak(admin, { ...ANAK, classId: kelasLain, fullName: "Bima Pratama", nickname: "Bima" });
    expect(anakA.ok && anakB.ok).toBe(true);
    if (!anakA.ok || !anakB.ok) return;

    /* guru kelas A menebak studentId anak kelas B di LEMBAGA YANG SAMA */
    const guruA = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });
    const bacaLain = await bacaAnak(guruA, { studentId: anakB.data.id });
    expect(bacaLain.ok).toBe(false);
    if (!bacaLain.ok) {
      expect(bacaLain.code).toBe("FORBIDDEN");
      /* alamat, telepon, dan nama orang tua tidak ikut terkirim dalam pesan galat */
      expect(JSON.stringify(bacaLain)).not.toContain("Jl. Melati");
    }

    /* anak di kelasnya sendiri boleh dibaca lengkap */
    const bacaSendiri = await bacaAnak(guruA, { studentId: anakA.data.id });
    expect(bacaSendiri.ok).toBe(true);
    if (bacaSendiri.ok) {
      expect(bacaSendiri.data.fullName).toBe("Naura Zahira");
      expect(bacaSendiri.data.addressStreet).toBe("Jl. Melati 12");
      expect(bacaSendiri.data.fatherName).toBe("Asep Saepudin");
    }

    /* guru tanpa penugasan kelas tidak boleh membaca anak mana pun */
    const guruTanpaKelas = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [] });
    expect((await bacaAnak(guruTanpaKelas, { studentId: anakA.data.id })).ok).toBe(false);

    /* kepala satuan dan admin menjangkau semua anak lembaganya */
    const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga });
    expect((await bacaAnak(kepala, { studentId: anakB.data.id })).ok).toBe(true);
    expect((await bacaAnak(admin, { studentId: anakB.data.id })).ok).toBe(true);

    /* studentId karangan dijawab FORBIDDEN yang sama, bukan galat basis data */
    const karangan = await bacaAnak(guruA, { studentId: randomUUID() });
    expect(karangan.ok).toBe(false);
    if (!karangan.ok) expect(karangan.code).toBe("FORBIDDEN");
  });

  it("guru juga tidak bisa mengubah, menandai, atau menghapus anak kelas lain (T-019)", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(5);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const anakB = await tambahAnak(admin, { ...ANAK, classId: kelasLain });
    expect(anakB.ok).toBe(true);
    if (!anakB.ok) return;

    const guruA = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });

    const ubah = await ubahAnak(guruA, { studentId: anakB.data.id, nickname: "Diubah" });
    expect(ubah.ok).toBe(false);
    if (!ubah.ok) expect(ubah.code).toBe("FORBIDDEN");

    const keadaan = await ubahKeadaanAnak(guruA, { studentId: anakB.data.id, status: "keluar" });
    expect(keadaan.ok).toBe(false);
    if (!keadaan.ok) expect(keadaan.code).toBe("FORBIDDEN");

    const hapus = await hapusAnak(guruA, { studentId: anakB.data.id });
    expect(hapus.ok).toBe(false);
    if (!hapus.ok) expect(hapus.code).toBe("FORBIDDEN");

    /* tidak ada yang berubah dan kuota tetap utuh */
    expect(await kuotaTerpakai(lembaga)).toBe(1);
    const tetap = await bacaAnak(admin, { studentId: anakB.data.id });
    expect(tetap.ok).toBe(true);
    if (tetap.ok) {
      expect(tetap.data.nickname).toBe("Naura");
      expect(tetap.data.status).toBe("aktif");
    }
  });

  it("anak lembaga lain tidak bisa dibaca, diubah, atau dihapus", async () => {
    const a = await siapkanLembaga(3);
    const b = await siapkanLembaga(3);
    const tambah = await tambahAnak(a.admin, { ...ANAK, classId: a.kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    expect((await bacaAnak(b.admin, { studentId: tambah.data.id })).ok).toBe(false);
    expect((await ubahAnak(b.admin, { studentId: tambah.data.id, nickname: "Diubah" })).ok).toBe(false);
    expect((await hapusAnak(b.admin, { studentId: tambah.data.id })).ok).toBe(false);
    expect(await kuotaTerpakai(b.lembaga)).toBe(0);
  });

  it("ubahAnak mengosongkan butir yang dikirim kosong dan menolak tanggal karangan", async () => {
    const { kelas, admin } = await siapkanLembaga(3);
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    const ubah = await ubahAnak(admin, { studentId: tambah.data.id, religion: "", phone: "0813 1111 2222" });
    expect(ubah.ok).toBe(true);
    if (ubah.ok) {
      expect(ubah.data.religion).toBeNull();
      expect(ubah.data.phone).toBe("0813 1111 2222");
      expect(ubah.data.nickname).toBe("Naura");
    }

    const tanggalSalah = await ubahAnak(admin, { studentId: tambah.data.id, birthDate: "2021-02-31" });
    expect(tanggalSalah.ok).toBe(false);
    if (!tanggalSalah.ok) expect(tanggalSalah.code).toBe("VALIDATION");
  });

  it("anak tidak bisa ditambahkan ke kelas lembaga lain", async () => {
    const a = await siapkanLembaga(3);
    const b = await siapkanLembaga(3);
    const hasil = await tambahAnak(a.admin, { ...ANAK, classId: b.kelas });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
    expect(await kuotaTerpakai(a.lembaga)).toBe(0);
  });
  /**
   * T-031: batas panjang isian ada di SATU tempat (lib/batas.ts) dan dipakai Zod server.
   * Nama anak 121 karakter harus ditolak; 120 karakter harus lolos.
   */
  it("T-031: nama anak lebih dari 120 karakter ditolak, tepat 120 diterima", async () => {
    const { kelas, admin } = await siapkanLembaga(3);

    const terlaluPanjang = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "N".repeat(121) });
    expect(terlaluPanjang.ok).toBe(false);
    if (!terlaluPanjang.ok) expect(terlaluPanjang.code).toBe("VALIDATION");

    /* tepat di batas masih boleh: batasnya 120, bukan 119 */
    const pas = await tambahAnak(admin, { ...ANAK, classId: kelas, fullName: "N".repeat(120) });
    expect(pas.ok).toBe(true);
    if (pas.ok) expect(pas.data.fullName).toHaveLength(120);
  });

  it("T-031: batas Zod sama dengan BATAS di lib/batas.ts, bukan angka kembar", async () => {
    /* Dijaga supaya angka batas tidak diam-diam menyimpang dari satu sumber yang disepakati. */
    expect(BATAS.namaAnak).toBe(120);
    expect(BATAS.panggilanAnak).toBe(40);
    expect(BATAS.email).toBe(254);
    expect(BATAS.sandi).toBe(200);

    const dasar = { classId: "00000000-0000-4000-8000-000000000000", fullName: "Aa", nickname: "Aa", birthDate: "2021-04-12", sex: "P" as const };
    expect(SkemaTambahAnak.safeParse({ ...dasar, nickname: "X".repeat(BATAS.panggilanAnak) }).success).toBe(true);
    expect(SkemaTambahAnak.safeParse({ ...dasar, nickname: "X".repeat(BATAS.panggilanAnak + 1) }).success).toBe(false);
    expect(SkemaTambahAnak.safeParse({ ...dasar, fullName: "X".repeat(BATAS.namaAnak) }).success).toBe(true);
  });

  /**
   * T-034b: NISN harus tepat 10 angka. Sebelum perbaikan ini NISN hanya dibatasi panjangnya,
   * sehingga "12345" tersimpan dan tercetak di halaman 3 rapor.
   */
  it("T-034b: NISN bukan 10 angka ditolak, kosong tetap boleh", async () => {
    const { kelas, admin } = await siapkanLembaga(3);

    for (const nisn of ["12345", "00123456789"]) {
      const hasil = await tambahAnak(admin, { ...ANAK, classId: kelas, nisn });
      expect(hasil.ok, `NISN "${nisn}" seharusnya ditolak`).toBe(false);
      if (!hasil.ok) {
        expect(hasil.code).toBe("VALIDATION");
        /* Dua sebab: kurang dari 10 angka (pola) dan lebih dari 10 angka (batas panjang). */
        expect(hasil.message).toContain("NISN");
      }
    }

    /* 10 angka dengan nol di depan: bentuk NISN yang benar */
    const pas = await tambahAnak(admin, { ...ANAK, classId: kelas, nisn: "0012345678" });
    expect(pas.ok).toBe(true);
    if (!pas.ok) return;
    expect(pas.data.nisn).toBe("0012345678");

    /* bidang boleh dikosongkan: teks kosong berarti "belum diisi", bukan NISN salah */
    const kosong = await ubahAnak(admin, { studentId: pas.data.id, nisn: "" });
    expect(kosong.ok).toBe(true);
    if (kosong.ok) expect(kosong.data.nisn).toBeNull();

    /* aturan yang sama berlaku saat mengubah, bukan hanya saat menambah */
    const salah = await ubahAnak(admin, { studentId: pas.data.id, nisn: "12345" });
    expect(salah.ok).toBe(false);
    if (!salah.ok) expect(salah.code).toBe("VALIDATION");
  });

  /* ------------------------------------------------------------------ *
   * A3 identitas murid (layar /kelas-anak/<kelasId>/anak/<anakId>)
   * ------------------------------------------------------------------ */

  it("A3: layar identitas membuka anak beserta kelas dan tahun ajarannya", async () => {
    const { kelas, tahun, admin } = await siapkanLembaga(3);
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    const hasil = await bacaAnakUntukLayar(admin, { classId: kelas, studentId: tambah.data.id });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.anak.fullName).toBe("Naura Zahira");
    expect(hasil.data.anak.addressStreet).toBe("Jl. Melati 12");
    expect(hasil.data.kelas).toEqual({ id: kelas, nama: "Kelompok A", tahunAjaran: "2026/2027", ageGroup: "4-5" });
    expect(tahun.id).toBeTruthy();
  });

  it("A3: anak yang tidak terdaftar di kelas itu dijawab NOT_FOUND dengan pesan sendiri", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(3);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelasLain });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    /* admin berhak atas lembaganya, jadi yang salah adalah kelas di alamat, bukan izinnya */
    const hasil = await bacaAnakUntukLayar(admin, { classId: kelas, studentId: tambah.data.id });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.code).toBe("NOT_FOUND");
      expect(hasil.message).toBe(TEKS.galat.anakTidakDiKelas);
      /* identitas anak tidak bocor lewat pesan galat */
      expect(JSON.stringify(hasil)).not.toContain("Jl. Melati");
    }
  });

  it("A3: guru hanya membuka identitas anak di kelas yang ditugaskan kepadanya", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(3);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelasLain });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    const guruKelasA = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });
    expect((await bacaAnakUntukLayar(guruKelasA, { classId: kelasLain, studentId: tambah.data.id })).ok).toBe(false);

    const guruKelasB = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasLain] });
    expect((await bacaAnakUntukLayar(guruKelasB, { classId: kelasLain, studentId: tambah.data.id })).ok).toBe(true);
  });

  it("A3: kelas lembaga lain ditolak walau anaknya di lembaga pemanggil", async () => {
    const a = await siapkanLembaga(3);
    const b = await siapkanLembaga(3);
    const tambah = await tambahAnak(a.admin, { ...ANAK, classId: a.kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    expect((await bacaAnakUntukLayar(a.admin, { classId: b.kelas, studentId: tambah.data.id })).ok).toBe(false);
    expect((await bacaAnakUntukLayar(b.admin, { classId: b.kelas, studentId: tambah.data.id })).ok).toBe(false);
  });

  it("A3: ubahAnak tidak menerima classId, jadi pindah kelas tidak terjadi diam-diam", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(3);
    const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    /*
     * Klien menyelipkan classId (disusun lewat variabel supaya tipe masukan tetap jujur):
     * kunci asing dibuang Zod, bukan diterapkan.
     */
    const selipan: Record<string, string> = { classId: kelasLain };
    const ubah = await ubahAnak(admin, { studentId: tambah.data.id, nickname: "Naura R", ...selipan });
    expect(ubah.ok).toBe(true);
    if (ubah.ok) expect(ubah.data.nickname).toBe("Naura R");

    const keanggotaan = await dbPemilik.select().from(enrollments).where(eq(enrollments.studentId, tambah.data.id));
    expect(keanggotaan).toHaveLength(1);
    expect(keanggotaan[0]?.classId).toBe(kelas);
    /* dan skema ubah memang tidak punya kunci classId sama sekali */
    expect(Object.keys(SkemaUbahAnak.shape)).not.toContain("classId");
  });

  it("A3: anak dengan dua keikutsertaan membaca status dari tahun ajaran terbaru", async () => {
    const { lembaga, tahun, kelas, admin } = await siapkanLembaga(3);
    const tambah = await tambahAnak(admin, { ...ANAK, classId: kelas });
    expect(tambah.ok).toBe(true);
    if (!tambah.ok) return;

    /*
     * Tahun ajaran berikutnya, dengan anak yang sama naik kelompok ke kelas B. Tanggal mulainya
     * ditulis eksplisit: helper buatTahunAjaranUji selalu memakai 2026-07-01, sehingga dua tahun
     * ajaran akan sama tanggalnya dan "terbaru" tidak bisa dibedakan.
     */
    const tahunDepan = await buatTahunAjaranUji(lembaga, "2027/2028");
    await dbPemilik.update(academicYears).set({ startsOn: "2027-07-01", endsOn: "2028-06-30" }).where(eq(academicYears.id, tahunDepan.id));
    const kelasDepan = await buatKelasUji(lembaga, tahunDepan.id, "Kelompok B", "5-6");
    await dbPemilik.insert(enrollments).values({
      institutionId: lembaga,
      studentId: tambah.data.id,
      classId: kelasDepan,
      academicYearId: tahunDepan.id,
      status: "aktif",
    });
    /* keikutsertaan tahun lalu sudah ditutup */
    await dbPemilik
      .update(enrollments)
      .set({ status: "lulus" })
      .where(and(eq(enrollments.studentId, tambah.data.id), eq(enrollments.academicYearId, tahun.id)));

    const dibaca = await bacaAnak(admin, { studentId: tambah.data.id });
    expect(dibaca.ok).toBe(true);
    if (dibaca.ok) expect(dibaca.data.status).toBe("aktif");

    /* dibaca berulang kali harus memberi jawaban yang sama (dulu bergantung urutan baris) */
    for (let i = 0; i < 3; i += 1) {
      const ulang = await bacaAnak(admin, { studentId: tambah.data.id });
      expect(ulang.ok && ulang.data.status).toBe("aktif");
    }
  });

  it("T-031: isi butir identitas yang melewati batas ditolak (alamat 201, telepon 31)", async () => {
    const { kelas, admin } = await siapkanLembaga(3);

    const alamat = await tambahAnak(admin, { ...ANAK, classId: kelas, addressStreet: "J".repeat(201) });
    expect(alamat.ok).toBe(false);
    if (!alamat.ok) expect(alamat.code).toBe("VALIDATION");

    const telepon = await tambahAnak(admin, { ...ANAK, classId: kelas, phone: "0".repeat(31) });
    expect(telepon.ok).toBe(false);
    if (!telepon.ok) expect(telepon.code).toBe("VALIDATION");
  });
});