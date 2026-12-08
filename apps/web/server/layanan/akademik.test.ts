import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { academicYears, classTeachers, classes, curriculumVersions, enrollments, semesters, students } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  buatVersiKurikulumUji,
  dbPemilik,
  dbSiap,
  jadikanAnggotaUji,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { dbApp } from "@/server/db";
import {
  aturWaliKelas,
  buatKelas,
  buatTahunAjaran,
  daftarKelas,
  daftarKurikulumUntukLembaga,
  daftarTahunAjaran,
  hapusTahunAjaran,
  ubahKelas,
} from "@/server/layanan/akademik";

/**
 * Tahun ajaran, semester, dan kelas (PRD F02, langkah 4).
 *
 * Keputusan pemilik produk yang dijaga tes ini:
 * - tahun ajaran dibuat admin/kepala satuan (bukan saat aktivasi) dan MEMILIH versi kurikulum;
 * - kedua semester lahir bersama tahun ajarannya;
 * - guru tidak boleh membuat tahun ajaran atau kelas;
 * - penugasan guru ke kelas = wali kelas, dan penyaring guru per kelas berlaku.
 */

describe.skipIf(!dbSiap)("layanan akademik: tahun ajaran dan kelas", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("buatTahunAjaran membuat dua semester dan menyimpan versi kurikulum pilihan admin", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const versi = await buatVersiKurikulumUji();
    const hasil = await buatTahunAjaran(
      konteksUji({ peran: ["admin"], institutionId: lembaga }),
      { nama: "2026/2027", mulai: "2026-07-01", selesai: "2027-06-30", curriculumVersionId: versi },
    );

    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.nama).toBe("2026/2027");
    expect(hasil.data.kurikulum.id).toBe(versi);
    expect(hasil.data.semester).toHaveLength(2);
    expect(hasil.data.semester.map((s) => s.number)).toEqual([1, 2]);
    /* paruh pertama dan paruh kedua bersambung tanpa celah */
    expect(hasil.data.semester[0]?.selesai).toBe("2026-12-30");
    expect(hasil.data.semester[1]?.mulai).toBe("2026-12-31");
    expect(hasil.data.semester[1]?.selesai).toBe("2027-06-30");

    const barisSemester = await dbPemilik.select().from(semesters).where(eq(semesters.institutionId, lembaga));
    expect(barisSemester).toHaveLength(2);
    expect(new Set(barisSemester.map((b) => b.institutionId))).toEqual(new Set([lembaga]));
  });

  it("tanggal semester boleh diisi sendiri, tetapi harus di dalam tahun ajaran", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const versi = await buatVersiKurikulumUji();
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    const sah = await buatTahunAjaran(admin, {
      nama: "2026/2027",
      mulai: "2026-07-01",
      selesai: "2027-06-30",
      curriculumVersionId: versi,
      semester: [
        { mulai: "2026-07-15", selesai: "2026-12-20" },
        { mulai: "2027-01-05", selesai: "2027-06-20" },
      ],
    });
    expect(sah.ok).toBe(true);
    if (sah.ok) expect(sah.data.semester[0]?.mulai).toBe("2026-07-15");

    const lewatBatas = await buatTahunAjaran(admin, {
      nama: "2027/2028",
      mulai: "2027-07-01",
      selesai: "2028-06-30",
      curriculumVersionId: versi,
      semester: [
        { mulai: "2027-07-15", selesai: "2027-12-20" },
        { mulai: "2028-01-05", selesai: "2028-08-20" },
      ],
    });
    expect(lewatBatas.ok).toBe(false);
  });

  it("tahun ajaran kembar, tanggal terbalik, dan versi kurikulum asing ditolak", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const versi = await buatVersiKurikulumUji();
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });
    await buatTahunAjaran(admin, { nama: "2026/2027", mulai: "2026-07-01", selesai: "2027-06-30", curriculumVersionId: versi });

    const kembar = await buatTahunAjaran(admin, {
      nama: "2026/2027",
      mulai: "2026-07-01",
      selesai: "2027-06-30",
      curriculumVersionId: versi,
    });
    expect(kembar.ok).toBe(false);
    if (!kembar.ok) expect(kembar.code).toBe("CONFLICT");

    const terbalik = await buatTahunAjaran(admin, {
      nama: "2027/2028",
      mulai: "2028-06-30",
      selesai: "2027-07-01",
      curriculumVersionId: versi,
    });
    expect(terbalik.ok).toBe(false);

    const versiAsing = await buatTahunAjaran(admin, {
      nama: "2028/2029",
      mulai: "2028-07-01",
      selesai: "2029-06-30",
      curriculumVersionId: "0b7e6d1a-4d0f-4a43-9b1f-4a1d0e6f6f01",
    });
    expect(versiAsing.ok).toBe(false);
    if (!versiAsing.ok) expect(versiAsing.code).toBe("VALIDATION");
  });

  it("guru tidak boleh membuat tahun ajaran maupun kelas", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const versi = await buatVersiKurikulumUji();
    const tahun = await buatTahunAjaranUji(lembaga);
    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga });

    const buatTahun = await buatTahunAjaran(guru, {
      nama: "2027/2028",
      mulai: "2027-07-01",
      selesai: "2028-06-30",
      curriculumVersionId: versi,
    });
    expect(buatTahun.ok).toBe(false);
    if (!buatTahun.ok) expect(buatTahun.code).toBe("FORBIDDEN");

    const buatKelasGuru = await buatKelas(guru, { academicYearId: tahun.id, nama: "Kelompok A", ageGroup: "4-5" });
    expect(buatKelasGuru.ok).toBe(false);
    if (!buatKelasGuru.ok) expect(buatKelasGuru.code).toBe("FORBIDDEN");
  });

  it("kelas dibuat di tahun ajaran lembaga sendiri; tahun ajaran lembaga lain ditolak", async () => {
    const lembagaA = await buatLembagaUji("KB A");
    const lembagaB = await buatLembagaUji("KB B");
    const tahunA = await buatTahunAjaranUji(lembagaA);
    const tahunB = await buatTahunAjaranUji(lembagaB);
    const adminA = konteksUji({ peran: ["admin"], institutionId: lembagaA });

    const milikSendiri = await buatKelas(adminA, { academicYearId: tahunA.id, nama: "Kelompok B", ageGroup: "5-6" });
    expect(milikSendiri.ok).toBe(true);
    if (milikSendiri.ok) {
      expect(milikSendiri.data.nama).toBe("Kelompok B");
      expect(milikSendiri.data.tahunAjaran).toBe("2026/2027");
      expect(milikSendiri.data.jumlahAnak).toBe(0);
    }

    const lembagaLain = await buatKelas(adminA, { academicYearId: tahunB.id, nama: "Kelompok B", ageGroup: "5-6" });
    expect(lembagaLain.ok).toBe(false);
    if (!lembagaLain.ok) expect(lembagaLain.code).toBe("NOT_FOUND");

    /* nama kelas kembar di tahun ajaran yang sama ditolak, di tahun ajaran lain boleh */
    const kembar = await buatKelas(adminA, { academicYearId: tahunA.id, nama: "Kelompok B", ageGroup: "5-6" });
    expect(kembar.ok).toBe(false);
    if (!kembar.ok) expect(kembar.code).toBe("CONFLICT");
  });

  it("aturWaliKelas menyimpan SATU wali dan pendamping, dan menolak guru dari lembaga lain (T-020)", async () => {
    const lembagaA = await buatLembagaUji("KB A");
    const lembagaB = await buatLembagaUji("KB B");
    const tahunA = await buatTahunAjaranUji(lembagaA);
    const kelasA = await buatKelasUji(lembagaA, tahunA.id, "Kelompok B");

    const wali = await buatPengguna(undefined, "Wali Kelas");
    const pendamping = await buatPengguna(undefined, "Guru Pendamping");
    const orangLain = await buatPengguna();
    await jadikanAnggotaUji(lembagaA, wali, "guru");
    await jadikanAnggotaUji(lembagaA, pendamping, "guru");
    await jadikanAnggotaUji(lembagaB, orangLain, "guru");

    const adminA = konteksUji({ peran: ["admin"], institutionId: lembagaA });
    const hasil = await aturWaliKelas(adminA, {
      classId: kelasA,
      waliUserId: wali,
      pendampingUserIds: [pendamping, wali],
    });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.wali?.userId).toBe(wali);
    expect(hasil.data.guru).toHaveLength(2);
    expect(hasil.data.guru.find((g) => g.userId === wali)?.peran).toBe("wali");
    expect(hasil.data.guru.find((g) => g.userId === pendamping)?.peran).toBe("pendamping");

    const penugasan = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasA));
    expect(penugasan).toHaveLength(2);
    expect(penugasan.filter((p) => p.role === "wali")).toHaveLength(1);

    const dariLain = await aturWaliKelas(adminA, { classId: kelasA, waliUserId: orangLain, pendampingUserIds: [] });
    expect(dariLain.ok).toBe(false);
    if (!dariLain.ok) expect(dariLain.code).toBe("VALIDATION");
    /* penugasan lama tidak berubah saat percobaan gagal */
    expect(await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasA))).toHaveLength(2);

    /* tanpa wali dan tanpa pendamping: semua penugasan dicabut */
    const dicabut = await aturWaliKelas(adminA, { classId: kelasA, waliUserId: null, pendampingUserIds: [] });
    expect(dicabut.ok).toBe(true);
    if (dicabut.ok) {
      expect(dicabut.data.wali).toBeNull();
      expect(dicabut.data.guru).toEqual([]);
    }
  });

  it("dua wali di satu kelas ditolak, termasuk oleh indeks unik parsial di basis data (T-020)", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const guruSatu = await buatPengguna();
    const guruDua = await buatPengguna();
    await jadikanAnggotaUji(lembaga, guruSatu, "guru");
    await jadikanAnggotaUji(lembaga, guruDua, "guru");
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    /* lewat layanan: hanya waliUserId yang berperan wali, pendamping tidak pernah ikut jadi wali */
    const pertama = await aturWaliKelas(admin, {
      classId: kelas,
      waliUserId: guruSatu,
      pendampingUserIds: [guruDua],
    });
    expect(pertama.ok).toBe(true);

    /*
     * Lewat basis data langsung: HAPUS dulu baris pendamping (kunci utama class_id+user_id), lalu
     * masukkan guru itu sebagai wali kedua. Indeks unik parsial class_teachers_satu_wali_idx yang
     * menolak, bukan kode layanan.
     */
    await dbPemilik
      .delete(classTeachers)
      .where(and(eq(classTeachers.classId, kelas), eq(classTeachers.userId, guruDua)));
    await expect(
      dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guruDua, role: "wali" }),
    ).rejects.toThrow(/Failed query/);

    /* peran selain wali/pendamping ditolak check constraint */
    await expect(
      dbPemilik.insert(classTeachers).values({ classId: kelas, userId: await buatPengguna(), role: "ketua" }),
    ).rejects.toThrow(/Failed query/);
  });

  it("wali tetap sama setelah penugasan diulang, tidak bergantung urutan baris (T-020)", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const wali = await buatPengguna(undefined, "Zulaikha Wali");
    const pendamping = await buatPengguna(undefined, "Ahmad Pendamping");
    await jadikanAnggotaUji(lembaga, wali, "guru");
    await jadikanAnggotaUji(lembaga, pendamping, "guru");
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    /* Nama wali sengaja urutan abjadnya SESUDAH pendamping: urutan baris tidak boleh menentukan. */
    for (const urutan of [
      { waliUserId: wali, pendampingUserIds: [pendamping] },
      { waliUserId: wali, pendampingUserIds: [pendamping] },
    ]) {
      const hasil = await aturWaliKelas(admin, { classId: kelas, ...urutan });
      expect(hasil.ok).toBe(true);
      /*
       * email ikut di KelasTampil.wali sejak laporan 018 (kartu wali kelas A2 menampilkan email).
       * Alamatnya dibuat buatPengguna dengan pola uji-<id>@example.invalid.
       */
      if (hasil.ok) {
        expect(hasil.data.wali).toEqual({ userId: wali, nama: "Zulaikha Wali", email: `uji-${wali.slice(0, 8)}@example.invalid` });
      }
    }

    /* ganti wali: yang lama turun jadi pendamping, jumlah wali tetap satu */
    const ganti = await aturWaliKelas(admin, {
      classId: kelas,
      waliUserId: pendamping,
      pendampingUserIds: [wali],
    });
    expect(ganti.ok).toBe(true);
    if (ganti.ok) expect(ganti.data.wali?.userId).toBe(pendamping);

    const baris = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelas));
    expect(baris.filter((b) => b.role === "wali")).toHaveLength(1);
    expect(baris.filter((b) => b.role === "pendamping")).toHaveLength(1);
  });

  it("tahun ajaran yang punya kelas tidak bisa dihapus, yang kosong bisa (T-021)", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kosong = await buatTahunAjaranUji(lembaga, "2027/2028");
    const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    const ditolak = await hapusTahunAjaran(admin, { academicYearId: tahun.id });
    expect(ditolak.ok).toBe(false);
    if (!ditolak.ok) {
      expect(ditolak.code).toBe("CONFLICT");
      expect(ditolak.message).toContain("sudah punya kelas");
    }
    expect((await dbPemilik.select().from(classes).where(eq(classes.id, kelas)))).toHaveLength(1);
    expect((await dbPemilik.select().from(semesters).where(eq(semesters.academicYearId, tahun.id)))).toHaveLength(2);

    /* kunci asing restrict menahan penghapusan langsung, walau layanan dilewati */
    await expect(dbPemilik.delete(academicYears).where(eq(academicYears.id, tahun.id))).rejects.toThrow();

    const boleh = await hapusTahunAjaran(admin, { academicYearId: kosong.id });
    expect(boleh.ok).toBe(true);
    expect(await dbPemilik.select().from(academicYears).where(eq(academicYears.id, kosong.id))).toHaveLength(0);
    expect(await dbPemilik.select().from(semesters).where(eq(semesters.academicYearId, kosong.id))).toHaveLength(0);

    /* guru tidak boleh menghapus tahun ajaran */
    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });
    const olehGuru = await hapusTahunAjaran(guru, { academicYearId: tahun.id });
    expect(olehGuru.ok).toBe(false);
    if (!olehGuru.ok) expect(olehGuru.code).toBe("FORBIDDEN");
  });

  it("daftarKelas: admin melihat semua kelas, guru hanya kelas yang ditugaskan", async () => {
    const lembaga = await buatLembagaUji("KB A");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelasB = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const kelasA = await buatKelasUji(lembaga, tahun.id, "Kelompok A", "4-5");

    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });
    const semua = await daftarKelas(admin, { academicYearId: tahun.id });
    expect(semua.ok).toBe(true);
    if (semua.ok) expect(semua.data.map((k) => k.id).sort()).toEqual([kelasA, kelasB].sort());

    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasA] });
    const milikGuru = await daftarKelas(guru, { academicYearId: tahun.id });
    expect(milikGuru.ok).toBe(true);
    if (milikGuru.ok) expect(milikGuru.data.map((k) => k.id)).toEqual([kelasA]);
  });

  it("daftarTahunAjaran hanya memuat tahun ajaran lembaganya sendiri", async () => {
    const lembagaA = await buatLembagaUji("KB A");
    const lembagaB = await buatLembagaUji("KB B");
    await buatTahunAjaranUji(lembagaA, "2026/2027");
    await buatTahunAjaranUji(lembagaB, "2026/2027");

    const hasil = await daftarTahunAjaran(konteksUji({ peran: ["kepala_satuan"], institutionId: lembagaA }));
    expect(hasil.ok).toBe(true);
    if (hasil.ok) {
      expect(hasil.data).toHaveLength(1);
      expect(hasil.data[0]?.nama).toBe("2026/2027");
    }

    const tanpaLembaga = await daftarTahunAjaran(konteksUji({ peran: ["admin"], institutionId: null }));
    expect(tanpaLembaga.ok).toBe(false);
    if (!tanpaLembaga.ok) expect(tanpaLembaga.code).toBe("FORBIDDEN");
  });

  it("jumlah anak di kelas hanya menghitung anak yang belum dihapus", async () => {
    const lembaga = await buatLembagaUji("KB A");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    await dbPemilik.insert(students).values([
      { institutionId: lembaga, fullName: "Anak Satu", nickname: "Satu", birthDate: "2021-03-04", sex: "L" },
      { institutionId: lembaga, fullName: "Anak Dua", nickname: "Dua", birthDate: "2021-05-06", sex: "P", deletedAt: new Date() },
    ]);
    const daftarAnak = await dbPemilik.select({ id: students.id }).from(students);
    await dbPemilik.insert(enrollments).values(
      daftarAnak.map((a) => ({
        institutionId: lembaga,
        studentId: a.id,
        classId: kelas,
        academicYearId: tahun.id,
        status: "aktif",
      })),
    );

    const hasil = await ubahKelas(admin, { classId: kelas, nama: "Kelompok B1" });
    expect(hasil.ok).toBe(true);
    if (hasil.ok) {
      expect(hasil.data.nama).toBe("Kelompok B1");
      expect(hasil.data.jumlahAnak).toBe(1);
    }
    expect((await dbPemilik.select().from(classes).where(eq(classes.id, kelas)))[0]?.name).toBe("Kelompok B1");
  });
  /**
   * T-028: `daftarKurikulumUntukLembaga` mengisi pemilih "Template kurikulum" di layar A6.
   * Hak aksesnya tahunAjaran.kelola (bukan kurikulum.kelola, yang milik pengelola platform):
   * admin dan kepala satuan boleh, guru tidak. Versi aktif didahulukan karena itulah yang
   * dipilih untuk tahun ajaran baru; versi arsip tetap tampil supaya tahun ajaran lama bisa
   * dibuat ulang dengan versi yang sama.
   */
  it("T-028: daftarKurikulumUntukLembaga memberi admin dan kepala daftar versi, aktif lebih dulu", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const aktif = await buatVersiKurikulumUji();
    const arsip = await buatVersiKurikulumUji();
    /* nomor versi arsip dinaikkan supaya urutan "aktif dulu" tidak lolos hanya karena nomornya
       kebetulan lebih kecil */
    await dbPemilik.update(curriculumVersions).set({ status: "arsip" }).where(eq(curriculumVersions.id, arsip));
    const versiArsip = await dbPemilik
      .select({ nomor: curriculumVersions.versionNumber })
      .from(curriculumVersions)
      .where(eq(curriculumVersions.id, arsip));
    await dbPemilik
      .update(curriculumVersions)
      .set({ versionNumber: (versiArsip[0]?.nomor ?? 0) + 1_000_000 })
      .where(eq(curriculumVersions.id, arsip));

    for (const peran of ["admin", "kepala_satuan"] as const) {
      const hasil = await daftarKurikulumUntukLembaga(konteksUji({ peran: [peran], institutionId: lembaga }));
      expect(hasil.ok).toBe(true);
      if (!hasil.ok) continue;

      const id = hasil.data.map((v) => v.id);
      expect(id).toContain(aktif);
      expect(id).toContain(arsip);
      /* versi aktif berada di depan versi arsip, walaupun nomor versi arsip lebih besar */
      expect(id.indexOf(aktif)).toBeLessThan(id.indexOf(arsip));
      expect(hasil.data.find((v) => v.id === aktif)?.status).toBe("aktif");
      expect(hasil.data.find((v) => v.id === arsip)?.status).toBe("arsip");
    }
  });

  it("T-028: guru tidak boleh melihat daftar versi kurikulum (FORBIDDEN)", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    await buatVersiKurikulumUji();
    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga });

    const hasil = await daftarKurikulumUntukLembaga(guru);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
  });
});

/**
 * T-040: fungsi yang dulu membaca lewat koneksi platform kini cukup koneksi aplikasi, tanpa
 * memperluas jalan pintas RLS. Sejak L04-2 bagian C koneksi bawaan server/db.ts SUDAH erapor_app,
 * jadi tes ini mengoper dbApp secara eksplisit hanya supaya maksudnya terbaca: yang diuji adalah
 * jalur koneksi aplikasi, bukan jalur pemilik.
 */
describe.skipIf(!dbSiap)("akademik lewat koneksi erapor_app (T-040)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("buatTahunAjaran membaca kurikulum global dan menulis tahun ajaran + semester dalam konteks lembaga", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const versi = await buatVersiKurikulumUji();

    const hasil = await buatTahunAjaran(
      konteksUji({ peran: ["admin"], institutionId: lembaga }),
      { nama: "2026/2027", mulai: "2026-07-01", selesai: "2027-06-30", curriculumVersionId: versi },
      dbApp,
    );

    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.kurikulum.id).toBe(versi);
    expect(hasil.data.semester).toHaveLength(2);
    expect(hasil.data.jumlahKelas).toBe(0);
    /* Dua semester benar-benar tertulis, bukan hanya terbaca dari hasil fungsi. */
    const tersimpan = await dbPemilik.select({ id: semesters.id }).from(semesters).where(eq(semesters.academicYearId, hasil.data.id));
    expect(tersimpan).toHaveLength(2);
  });

  it("aturWaliKelas memeriksa keanggotaan di transaksi berkonteks dan menolak guru lembaga lain", async () => {
    const lembaga = await buatLembagaUji("KB Tunas Melati");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Kelas");
    await jadikanAnggotaUji(lembaga, guruId, "guru");
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });

    const hasil = await aturWaliKelas(admin, { classId: kelas, waliUserId: guruId, pendampingUserIds: [] }, dbApp);
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (hasil.ok) expect(hasil.data.wali?.userId).toBe(guruId);

    /* Bukan anggota lembaga ini: ditolak, dan penugasan lama tidak ikut terhapus. */
    const orangLuar = await buatPengguna();
    const asing = await aturWaliKelas(admin, { classId: kelas, waliUserId: orangLuar, pendampingUserIds: [] }, dbApp);
    expect(asing.ok).toBe(false);
    if (!asing.ok) expect(asing.code).toBe("VALIDATION");
    const baris = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelas));
    expect(baris).toHaveLength(1);
    expect(baris[0]?.userId).toBe(guruId);
  });
});
