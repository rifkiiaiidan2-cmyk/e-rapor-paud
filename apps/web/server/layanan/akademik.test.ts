import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { classTeachers, classes, enrollments, semesters, students } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  buatVersiKurikulumUji,
  dbSiap,
  jadikanAnggotaUji,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { db } from "@/server/db";
import {
  aturWaliKelas,
  buatKelas,
  buatTahunAjaran,
  daftarKelas,
  daftarTahunAjaran,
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

    const barisSemester = await db.select().from(semesters).where(eq(semesters.institutionId, lembaga));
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

  it("aturWaliKelas menyimpan penugasan berurutan dan menolak guru dari lembaga lain", async () => {
    const lembagaA = await buatLembagaUji("KB A");
    const lembagaB = await buatLembagaUji("KB B");
    const tahunA = await buatTahunAjaranUji(lembagaA);
    const kelasA = await buatKelasUji(lembagaA, tahunA.id, "Kelompok B");

    const wali = await buatPengguna();
    const pendamping = await buatPengguna();
    const orangLain = await buatPengguna();
    await jadikanAnggotaUji(lembagaA, wali, "guru");
    await jadikanAnggotaUji(lembagaA, pendamping, "guru");
    await jadikanAnggotaUji(lembagaB, orangLain, "guru");

    const adminA = konteksUji({ peran: ["admin"], institutionId: lembagaA });
    const hasil = await aturWaliKelas(adminA, { classId: kelasA, userIds: [wali, pendamping, wali] });
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(hasil.data.waliKelas.map((w) => w.userId)).toEqual([wali, pendamping]);

    const penugasan = await db.select().from(classTeachers).where(eq(classTeachers.classId, kelasA));
    expect(penugasan).toHaveLength(2);

    const dariLain = await aturWaliKelas(adminA, { classId: kelasA, userIds: [orangLain] });
    expect(dariLain.ok).toBe(false);
    if (!dariLain.ok) expect(dariLain.code).toBe("VALIDATION");
    /* penugasan lama tidak berubah saat percobaan gagal */
    expect(await db.select().from(classTeachers).where(eq(classTeachers.classId, kelasA))).toHaveLength(2);

    /* daftar kosong mencabut semua penugasan */
    const dicabut = await aturWaliKelas(adminA, { classId: kelasA, userIds: [] });
    expect(dicabut.ok).toBe(true);
    if (dicabut.ok) expect(dicabut.data.waliKelas).toEqual([]);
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

    await db.insert(students).values([
      { institutionId: lembaga, fullName: "Anak Satu", nickname: "Satu", birthDate: "2021-03-04", sex: "L" },
      { institutionId: lembaga, fullName: "Anak Dua", nickname: "Dua", birthDate: "2021-05-06", sex: "P", deletedAt: new Date() },
    ]);
    const daftarAnak = await db.select({ id: students.id }).from(students);
    await db.insert(enrollments).values(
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
    expect((await db.select().from(classes).where(eq(classes.id, kelas)))[0]?.name).toBe("Kelompok B1");
  });
});
