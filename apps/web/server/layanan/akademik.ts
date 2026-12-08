import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import {
  academicYears,
  classes,
  classTeachers,
  curriculumVersions,
  enrollments,
  member,
  semesters,
  students,
  user,
} from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { db, dbApp as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { SkemaTanggal } from "@/server/validasi";
import { TEKS } from "@/messages/id";

/**
 * Tahun ajaran, semester, dan kelas (PRD F02, langkah 4).
 *
 * Keputusan pemilik produk 2026-12-07: tahun ajaran TIDAK diisi saat aktivasi token, melainkan
 * dibuat admin lembaga atau kepala satuan di layar A6 — termasuk MEMILIH VERSI KURIKULUM untuk
 * tahun ajaran itu (PRD F04: satu versi per lembaga per tahun ajaran). Kedua semester lahir
 * bersama tahun ajarannya, jadi tidak ada tahun ajaran setengah jadi.
 *
 * Semua fungsi mengembalikan Hasil ({ ok: true, data } atau galat berformat standar). Hak akses
 * diperiksa authorize() lebih dulu, setiap kueri disaring institution_id dari SESI lewat scoped.ts.
 */

/** Kelompok usia yang dikenal PRD (classes.age_group dan students.admitted_age_group). */
export const KELOMPOK_USIA = ["2-3", "3-4", "4-5", "5-6"] as const;
export type KelompokUsia = (typeof KELOMPOK_USIA)[number];

export const SkemaBuatTahunAjaran = z
  .object({
    /** '2026/2027' */
    nama: z.string().trim().min(4).max(BATAS.namaTahunAjaran),
    mulai: SkemaTanggal,
    selesai: SkemaTanggal,
    /** versi kurikulum yang dipakai tahun ajaran ini (PRD F04) */
    curriculumVersionId: z.string().uuid(TEKS.galat.versiKurikulumTidakAda),
    /**
     * Tanggal kedua semester boleh disebut eksplisit (layar A6 boleh mengisinya). Bila tidak,
     * tahun ajaran dibagi dua sama panjang: semester 1 paruh pertama, semester 2 paruh kedua.
     */
    semester: z
      .array(z.object({ mulai: SkemaTanggal, selesai: SkemaTanggal }))
      .length(2, TEKS.galat.tanggalTahunAjaranSalah)
      .optional(),
  })
  .refine((v) => v.mulai < v.selesai, {
    message: TEKS.galat.tanggalTahunAjaranSalah,
    path: ["selesai"],
  });

export const SkemaBuatKelas = z.object({
  academicYearId: z.string().uuid(TEKS.galat.tahunAjaranTidakAda),
  nama: z.string().trim().min(1).max(BATAS.namaKelas),
  ageGroup: z.enum(KELOMPOK_USIA),
});

export const SkemaUbahKelas = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  nama: z.string().trim().min(1).max(BATAS.namaKelas).optional(),
  ageGroup: z.enum(KELOMPOK_USIA).optional(),
});

export const SkemaAturWaliKelas = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  /**
   * TEPAT SATU wali per kelas (keputusan pemilik produk 2026-12-08, butir tinjauan T-020).
   * Null hanya boleh bila kelas memang dikosongkan (tanpa wali dan tanpa pendamping).
   */
  waliUserId: z.string().min(1).max(BATAS.id).nullable(),
  /** guru pendamping; hak isi sama dengan wali, tetapi namanya tidak tercetak di rapor */
  pendampingUserIds: z.array(z.string().min(1).max(BATAS.id)).max(20).default([]),
});

export type InputBuatTahunAjaran = z.infer<typeof SkemaBuatTahunAjaran>;
export type InputBuatKelas = z.infer<typeof SkemaBuatKelas>;

/* ------------------------------------------------------------------ *
 * Bantu: tanggal semester
 * ------------------------------------------------------------------ */

/** Membagi rentang tahun ajaran menjadi dua semester yang bersambung tanpa celah. */
function bagiDuaSemester(mulai: string, selesai: string): { mulai: string; selesai: string }[] {
  const awal = Date.parse(`${mulai}T00:00:00Z`);
  const akhir = Date.parse(`${selesai}T00:00:00Z`);
  const jumlahHari = Math.floor((akhir - awal) / 86_400_000);
  const tengah = Math.floor(jumlahHari / 2);
  const hariKe = (n: number) => new Date(awal + n * 86_400_000).toISOString().slice(0, 10);
  return [
    { mulai, selesai: hariKe(tengah) },
    { mulai: hariKe(tengah + 1), selesai },
  ];
}

/* ------------------------------------------------------------------ *
 * Tahun ajaran dan semester
 * ------------------------------------------------------------------ */

export interface SemesterTampil {
  id: string;
  number: 1 | 2;
  mulai: string;
  selesai: string;
}

export interface TahunAjaranTampil {
  id: string;
  nama: string;
  mulai: string;
  selesai: string;
  kurikulum: { id: string; nama: string; versi: number };
  semester: SemesterTampil[];
  /** jumlah kelas di tahun ajaran ini, untuk ringkasan layar A6/A1 */
  jumlahKelas: number;
  /**
   * Semester yang sedang dibuka layar ceklis (Rancangan L05-2). PAUD tidak punya tanggal pasti
   * semester, jadi nilai ini DIPILIH admin atau kepala satuan di A1, bukan dihitung dari tanggal.
   * Ini hanya bawaan tampilan: kedua semester tetap boleh diisi.
   */
  semesterAktif: 1 | 2;
}

/** Membaca satu tahun ajaran milik lembaga (dipakai internal sesudah hak akses diperiksa). */
async function bacaTahunAjaran(db: PangkalanData, institutionId: string, id: string): Promise<TahunAjaranTampil> {
  const [tahun] = await db
    .select({
      id: academicYears.id,
      nama: academicYears.name,
      mulai: academicYears.startsOn,
      selesai: academicYears.endsOn,
      kurikulumId: curriculumVersions.id,
      kurikulumNama: curriculumVersions.name,
      kurikulumVersi: curriculumVersions.versionNumber,
      semesterAktif: academicYears.activeSemester,
    })
    .from(academicYears)
    .innerJoin(curriculumVersions, eq(curriculumVersions.id, academicYears.curriculumVersionId))
    .where(and(eq(academicYears.id, id), milikLembaga(institutionId, academicYears.institutionId)));
  if (!tahun) lempar(galat("NOT_FOUND", TEKS.galat.tahunAjaranTidakAda));

  const daftarSemester = await db
    .select({ id: semesters.id, number: semesters.number, mulai: semesters.startsOn, selesai: semesters.endsOn })
    .from(semesters)
    .where(milikLembaga(institutionId, semesters.institutionId))
    .orderBy(asc(semesters.number));

  const semuaKelas = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.academicYearId, id), milikLembaga(institutionId, classes.institutionId)));

  return {
    id: tahun.id,
    nama: tahun.nama,
    mulai: tahun.mulai,
    selesai: tahun.selesai,
    kurikulum: { id: tahun.kurikulumId, nama: tahun.kurikulumNama, versi: tahun.kurikulumVersi },
    semester: daftarSemester
      .filter((s) => s.number === 1 || s.number === 2)
      .map((s) => ({ id: s.id, number: s.number === 1 ? 1 : 2, mulai: s.mulai, selesai: s.selesai })),
    jumlahKelas: semuaKelas.length,
    /* check di database menjamin 1 atau 2; nilai lain tidak mungkin tersimpan. */
    semesterAktif: tahun.semesterAktif === 2 ? 2 : 1,
  };
}

/**
 * Membuat tahun ajaran beserta dua semesternya dan versi kurikulum pilihannya.
 * Hanya admin lembaga dan kepala satuan (PRD: "Kelola tahun ajaran, kelas, guru, anak").
 */
export async function buatTahunAjaran(
  ctx: Konteks,
  input: InputBuatTahunAjaran,
  db: BasisData = dbBawaan,
): Promise<Hasil<TahunAjaranTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "tahunAjaran.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaBuatTahunAjaran.parse(input);

    /*
     * Kurikulum global: tabel tanpa institution_id dan tanpa RLS, dan erapor_app memang boleh
     * membacanya (migrasi 0006), jadi cukup koneksi aplikasi tanpa konteks. T-040: koneksi platform
     * tidak perlu di sini; memakainya hanya memperluas jalan pintas RLS.
     */
    const [versi] = await db
      .select({ id: curriculumVersions.id })
      .from(curriculumVersions)
      .where(eq(curriculumVersions.id, isi.curriculumVersionId));
    if (!versi) {
      lempar(galat("VALIDATION", TEKS.galat.versiKurikulumTidakAda, { curriculumVersionId: TEKS.galat.versiKurikulumTidakAda }));
    }

    const sudahAda = await denganLembaga(
      institutionId,
      (tx) =>
        tx
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(and(milikLembaga(institutionId, academicYears.institutionId), eq(academicYears.name, isi.nama))),
      db,
    );
    if (sudahAda.length > 0) {
      lempar(galat("CONFLICT", TEKS.galat.tahunAjaranGanda(isi.nama), { nama: TEKS.galat.tahunAjaranGanda(isi.nama) }));
    }

    const rentang = isi.semester
      ? isi.semester.map((s) => ({ mulai: s.mulai, selesai: s.selesai }))
      : bagiDuaSemester(isi.mulai, isi.selesai);
    const [semester1, semester2] = rentang;
    if (!semester1 || !semester2) lempar(galat("VALIDATION", TEKS.galat.tanggalTahunAjaranSalah));
    if (!(semester1.mulai <= semester1.selesai && semester1.selesai < semester2.mulai && semester2.mulai <= semester2.selesai)) {
      lempar(galat("VALIDATION", TEKS.galat.tanggalTahunAjaranSalah));
    }
    if (semester1.mulai < isi.mulai || semester2.selesai > isi.selesai) {
      lempar(galat("VALIDATION", TEKS.galat.tanggalTahunAjaranSalah));
    }

    const id = randomUUID();
    await denganLembaga(
      institutionId,
      async (tx) => {
        await tx.insert(academicYears).values({
          id,
          institutionId,
          name: isi.nama,
          startsOn: isi.mulai,
          endsOn: isi.selesai,
          curriculumVersionId: isi.curriculumVersionId,
        });
        await tx.insert(semesters).values([
          { id: randomUUID(), institutionId, academicYearId: id, number: 1, startsOn: semester1.mulai, endsOn: semester1.selesai },
          { id: randomUUID(), institutionId, academicYearId: id, number: 2, startsOn: semester2.mulai, endsOn: semester2.selesai },
        ]);
      },
      db,
    );

    return denganLembaga(institutionId, (tx) => bacaTahunAjaran(tx, institutionId, id), db);
  });
}

/** Daftar tahun ajaran lembaga, terbaru di atas, beserta semester dan versi kurikulumnya. */
export async function daftarTahunAjaran(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<TahunAjaranTampil[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "tahunAjaran.baca");
    const institutionId = lembagaAktif(ctx);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const baris = await tx
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(milikLembaga(institutionId, academicYears.institutionId))
          .orderBy(asc(academicYears.startsOn));

        return Promise.all(baris.map((b) => bacaTahunAjaran(tx, institutionId, b.id)));
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Semester aktif (A1, Rancangan L05-2)
 * ------------------------------------------------------------------ */

/**
 * Masukan pemilihan semester aktif. Nomor sengaja literal 1 atau 2: nilai lain ditolak
 * VALIDATION, bukan diteruskan ke check database.
 */
export const SkemaAturSemesterAktif = z.object({
  academicYearId: z.string().uuid(TEKS.galat.tahunAjaranTidakAda),
  nomor: z.union([z.literal(1), z.literal(2)], TEKS.galat.semesterAktifTidakSah),
});

export type InputAturSemesterAktif = z.infer<typeof SkemaAturSemesterAktif>;

/**
 * Memilih semester yang dibuka layar ceklis untuk satu tahun ajaran.
 *
 * PAUD tidak punya tanggal pasti untuk semester (keputusan pemilik produk 2026-12-08), jadi
 * semester TIDAK dihitung dari tanggal: admin atau kepala satuan menekan satu tombol di A1 saat
 * pindah semester. Ini hanya BAWAAN tampilan, bukan kunci: kedua semester tahun ajaran tetap boleh
 * diisi (L05-3 menampilkan pilihan semester dengan nilai ini sebagai bawaan).
 *
 * Hak: tahunAjaran.kelola (admin dan kepala satuan), aksi authorize yang sudah ada.
 * Bila nilainya sama dengan yang tersimpan, tidak ada update dan TIDAK ada baris audit.
 * Selain itu update dan audit ditulis dalam satu transaksi yang sama.
 */
export async function aturSemesterAktif(
  ctx: Konteks,
  input: InputAturSemesterAktif,
  db: BasisData = dbBawaan,
): Promise<Hasil<TahunAjaranTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "tahunAjaran.kelola");
    const institutionId = lembagaAktif(ctx);
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaAturSemesterAktif.parse(input);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [tahun] = await tx
          .select({ id: academicYears.id, semesterAktif: academicYears.activeSemester })
          .from(academicYears)
          .where(and(eq(academicYears.id, isi.academicYearId), milikLembaga(institutionId, academicYears.institutionId)));
        if (!tahun) {
          lempar(galat("NOT_FOUND", TEKS.galat.tahunAjaranTidakAda, { academicYearId: TEKS.galat.tahunAjaranTidakAda }));
        }

        /* Sudah semester itu: tidak ada yang berubah, jadi tidak ada audit dan tidak ada update. */
        const dari = tahun.semesterAktif === 2 ? 2 : 1;
        if (dari !== isi.nomor) {
          await tx
            .update(academicYears)
            .set({ activeSemester: isi.nomor })
            .where(and(eq(academicYears.id, isi.academicYearId), milikLembaga(institutionId, academicYears.institutionId)));

          await catatAudit(tx, {
            institutionId,
            actorUserId: penggunaId,
            actorKind: "pengguna",
            action: "academic_year.set_active_semester",
            entity: "academic_year",
            entityId: isi.academicYearId,
            data: { dari, ke: isi.nomor },
          });
        }

        return bacaTahunAjaran(tx, institutionId, isi.academicYearId);
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Menghapus tahun ajaran
 * ------------------------------------------------------------------ */

/**
 * Menghapus tahun ajaran yang SALAH DIBUAT (belum punya kelas, belum punya data).
 *
 * Butir tinjauan T-021: kunci asing semesters, classes, dan enrollments ke academic_years
 * memakai restrict, jadi tahun ajaran yang sudah punya kelas tidak bisa dihapus — dan dengan
 * begitu rapor setahun tidak ikut terhapus. Fungsi ini memeriksa hal yang sama di kode supaya
 * pengguna mendapat pesan yang jelas, bukan galat kunci asing dari PostgreSQL.
 */
export async function hapusTahunAjaran(
  ctx: Konteks,
  input: { academicYearId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<{ academicYearId: string }>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "tahunAjaran.kelola");
    const institutionId = lembagaAktif(ctx);
    const academicYearId = z.string().uuid(TEKS.galat.tahunAjaranTidakAda).parse(input.academicYearId);

    await denganLembaga(
      institutionId,
      async (tx) => {
        const [tahun] = await tx
          .select({ id: academicYears.id, nama: academicYears.name })
          .from(academicYears)
          .where(and(eq(academicYears.id, academicYearId), milikLembaga(institutionId, academicYears.institutionId)));
        if (!tahun) {
          lempar(galat("NOT_FOUND", TEKS.galat.tahunAjaranTidakAda, { academicYearId: TEKS.galat.tahunAjaranTidakAda }));
        }

        const [kelas] = await tx
          .select({ id: classes.id })
          .from(classes)
          .where(and(eq(classes.academicYearId, academicYearId), milikLembaga(institutionId, classes.institutionId)))
          .limit(1);
        if (kelas) lempar(galat("CONFLICT", TEKS.galat.tahunAjaranPunyaKelas(tahun.nama)));

        /* Semester ikut terhapus hanya setelah terbukti tidak ada kelas (T-021). */
        await tx.delete(semesters).where(eq(semesters.academicYearId, academicYearId));
        await tx.delete(academicYears).where(eq(academicYears.id, academicYearId));
      },
      db,
    );

    return { academicYearId };
  });
}

/* ------------------------------------------------------------------ *
 * Kelas dan wali kelas
 * ------------------------------------------------------------------ */

/** Satu guru yang ditugaskan ke kelas, beserta perannya di kelas itu. */
export interface GuruKelas {
  userId: string;
  nama: string;
  /** email akun guru; ditampilkan di kartu wali kelas A2 supaya admin tahu siapa yang dihubungi */
  email: string;
  /** 'wali' = namanya tercetak di rapor (tepat satu per kelas); 'pendamping' = hak isi sama */
  peran: "wali" | "pendamping";
}

export interface KelasTampil {
  id: string;
  nama: string;
  ageGroup: KelompokUsia;
  academicYearId: string;
  tahunAjaran: string;
  /**
   * Wali kelas: tepat satu atau null bila belum ditugaskan. Dibaca dari kolom class_teachers.role,
   * BUKAN dari urutan baris (butir tinjauan T-020).
   */
  wali: { userId: string; nama: string; email: string } | null;
  /** semua guru yang ditugaskan, wali lebih dulu lalu pendamping urut nama */
  guru: GuruKelas[];
  jumlahAnak: number;
}

/** Membaca satu kelas milik lembaga, beserta wali kelas dan jumlah anaknya. */
async function bacaKelas(db: PangkalanData, institutionId: string, classId: string): Promise<KelasTampil> {
  const [kelas] = await db
    .select({
      id: classes.id,
      nama: classes.name,
      ageGroup: classes.ageGroup,
      academicYearId: classes.academicYearId,
      tahunAjaran: academicYears.name,
    })
    .from(classes)
    .innerJoin(academicYears, eq(academicYears.id, classes.academicYearId))
    .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId)));
  if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));

  const guru = await db
    .select({ userId: classTeachers.userId, nama: user.name, email: user.email, peran: classTeachers.role })
    .from(classTeachers)
    .innerJoin(user, eq(user.id, classTeachers.userId))
    .where(eq(classTeachers.classId, classId))
    /* urutan TIDAK dipakai untuk menentukan wali (T-020); ia hanya membuat tampilan tetap */
    .orderBy(asc(user.name));

  const anak = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .where(and(eq(enrollments.classId, classId), isNull(students.deletedAt)));

  const kelompok = KELOMPOK_USIA.find((k) => k === kelas.ageGroup) ?? "2-3";

  const daftarGuru: GuruKelas[] = guru.map((g) => ({
    userId: g.userId,
    nama: g.nama,
    email: g.email,
    peran: g.peran === "wali" ? "wali" : "pendamping",
  }));
  const wali = daftarGuru.find((g) => g.peran === "wali") ?? null;

  return {
    id: kelas.id,
    nama: kelas.nama,
    ageGroup: kelompok,
    academicYearId: kelas.academicYearId,
    tahunAjaran: kelas.tahunAjaran,
    wali: wali ? { userId: wali.userId, nama: wali.nama, email: wali.email } : null,
    guru: daftarGuru,
    jumlahAnak: anak.length,
  };
}

/**
 * Membuat kelas di tahun ajaran milik lembaga sendiri. Guru tidak boleh (PRD matriks hak akses).
 * Kelompok usia wajib salah satu dari 2-3, 3-4, 4-5, 5-6.
 */
export async function buatKelas(
  ctx: Konteks,
  input: InputBuatKelas,
  db: BasisData = dbBawaan,
): Promise<Hasil<KelasTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaBuatKelas.parse(input);

    const id = randomUUID();
    return denganLembaga(
      institutionId,
      async (tx) => {
        /* Tahun ajaran harus milik lembaga di sesi, bukan lembaga lain. */
        const [tahun] = await tx
          .select({ id: academicYears.id })
          .from(academicYears)
          .where(and(eq(academicYears.id, isi.academicYearId), milikLembaga(institutionId, academicYears.institutionId)));
        if (!tahun) {
          lempar(galat("NOT_FOUND", TEKS.galat.tahunAjaranTidakAda, { academicYearId: TEKS.galat.tahunAjaranTidakAda }));
        }

        const [sudahAda] = await tx
          .select({ id: classes.id })
          .from(classes)
          .where(and(eq(classes.academicYearId, isi.academicYearId), eq(classes.name, isi.nama)));
        if (sudahAda) {
          lempar(galat("CONFLICT", TEKS.galat.kelasGanda(isi.nama), { nama: TEKS.galat.kelasGanda(isi.nama) }));
        }

        await tx.insert(classes).values({
          id,
          institutionId,
          academicYearId: isi.academicYearId,
          name: isi.nama,
          ageGroup: isi.ageGroup,
        });

        return bacaKelas(tx, institutionId, id);
      },
      db,
    );
  });
}

/** Mengubah nama atau kelompok usia kelas. Tahun ajarannya tidak dipindah. */
export async function ubahKelas(
  ctx: Konteks,
  input: z.infer<typeof SkemaUbahKelas>,
  db: BasisData = dbBawaan,
): Promise<Hasil<KelasTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaUbahKelas.parse(input);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        if (isi.nama) {
          const [kelas] = await tx
            .select({ academicYearId: classes.academicYearId })
            .from(classes)
            .where(and(eq(classes.id, isi.classId), milikLembaga(institutionId, classes.institutionId)));
          if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
          const [namaDipakai] = await tx
            .select({ id: classes.id })
            .from(classes)
            .where(and(eq(classes.academicYearId, kelas.academicYearId), eq(classes.name, isi.nama)));
          if (namaDipakai && namaDipakai.id !== isi.classId) {
            lempar(galat("CONFLICT", TEKS.galat.kelasGanda(isi.nama), { nama: TEKS.galat.kelasGanda(isi.nama) }));
          }
        }

        await tx
          .update(classes)
          .set({ ...(isi.nama ? { name: isi.nama } : {}), ...(isi.ageGroup ? { ageGroup: isi.ageGroup } : {}) })
          .where(and(eq(classes.id, isi.classId), milikLembaga(institutionId, classes.institutionId)));

        return bacaKelas(tx, institutionId, isi.classId);
      },
      db,
    );
  });
}

/**
 * Menugaskan guru ke kelas (class_teachers). Daftar yang dikirim MENGGANTIKAN penugasan lama.
 *
 * Butir tinjauan T-020 (keputusan pemilik produk 2026-12-08): TEPAT SATU wali per kelas, guru
 * lain pendamping dengan hak isi yang sama. Wali ditentukan oleh kolom class_teachers.role,
 * bukan oleh urutan kiriman atau urutan baris PostgreSQL. Indeks unik parsial
 * class_teachers_satu_wali_idx menjaga aturan ini juga di tingkat basis data.
 *
 * Setiap guru harus benar-benar anggota lembaga ini, supaya penugasan tidak bisa dipakai
 * membuka kelas lembaga lain. Satu guru tidak boleh muncul dua kali (wali sekaligus pendamping).
 */
export async function aturWaliKelas(
  ctx: Konteks,
  input: z.infer<typeof SkemaAturWaliKelas>,
  db: BasisData = dbBawaan,
): Promise<Hasil<KelasTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaAturWaliKelas.parse(input);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    const pendamping = [...new Set(isi.pendampingUserIds)].filter((id) => id !== isi.waliUserId);
    const semua = isi.waliUserId ? [isi.waliUserId, ...pendamping] : pendamping;

    return denganLembaga(
      institutionId,
      async (tx) => {
        /*
         * Kelas kosong tanpa wali dan tanpa pendamping tetap boleh: seluruh penugasan dicabut.
         * Tabel member tidak ber-RLS (milik Better Auth), jadi terbaca di transaksi berkonteks ini
         * apa adanya; yang dijaga adalah organizationId-nya = lembaga di sesi (T-040: dulu dibaca
         * lewat koneksi platform, padahal tx ini sudah benar dan lebih sempit).
         */
        if (semua.length > 0) {
          const anggota = await tx
            .select({ userId: member.userId })
            .from(member)
            .where(and(milikLembaga(institutionId, member.organizationId), inArray(member.userId, semua)));
          if (anggota.length !== semua.length) {
            lempar(galat("VALIDATION", TEKS.galat.waliKelasBukanAnggota, { waliKelas: TEKS.galat.waliKelasBukanAnggota }));
          }
        }

        await tx.delete(classTeachers).where(eq(classTeachers.classId, isi.classId));
        const baris = semua.map((userId) => ({
          classId: isi.classId,
          userId,
          role: userId === isi.waliUserId ? ("wali" as const) : ("pendamping" as const),
        }));
        if (baris.length > 0) await tx.insert(classTeachers).values(baris);
        /* Seluruh penugasan dicabut bila keduanya kosong; kelas tanpa wali tetap sah (wali null). */

        return bacaKelas(tx, institutionId, isi.classId);
      },
      db,
    );
  });
}

/**
 * Daftar kelas lembaga pada satu tahun ajaran. Admin dan kepala satuan melihat semua kelas;
 * guru hanya kelas yang ditugaskan kepadanya (Konteks.kelasGuru, diisi sesi.ts).
 */
export async function daftarKelas(
  ctx: Konteks,
  input: { academicYearId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<KelasTampil[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.baca");
    const institutionId = lembagaAktif(ctx);
    const academicYearId = z.string().uuid(TEKS.galat.tahunAjaranTidakAda).parse(input.academicYearId);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const baris = await tx
          .select({ id: classes.id })
          .from(classes)
          .where(and(eq(classes.academicYearId, academicYearId), milikLembaga(institutionId, classes.institutionId)))
          /*
           * Urut kelompok usia lalu nama (butir tinjauan T-027): TPA (2-3) lebih dulu, lalu 3-4, 4-5,
           * dan 5-6, masing-masing urut nama. Kolom age_group bertipe teks dan nilainya hanya empat
           * di atas, jadi urutan abjadnya sama dengan urutan usianya.
           */
          .orderBy(asc(classes.ageGroup), asc(classes.name));

        const menjangkauSemua = ctx.peran.some((p) => p === "kepala_satuan" || p === "admin");
        const bolehDibuka = menjangkauSemua ? baris : baris.filter((b) => ctx.kelasGuru.includes(b.id));

        return Promise.all(bolehDibuka.map((b) => bacaKelas(tx, institutionId, b.id)));
      },
      db,
    );
  });
}

/** Membaca satu kelas untuk layar A2. Guru hanya kelasnya sendiri (wajibKelasTerlihat). */
export async function bacaKelasUntukLayar(
  ctx: Konteks,
  input: { classId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<KelasTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.baca", { classId: input.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, input.classId, db);
    return denganLembaga(institutionId, (tx) => bacaKelas(tx, institutionId, input.classId), db);
  });
}

/** Anggota lembaga yang bisa ditugaskan sebagai wali kelas (layar A2/A5). */
export interface AnggotaLembaga {
  userId: string;
  nama: string;
  email: string;
  peran: string;
}

export async function daftarAnggotaLembaga(ctx: Konteks): Promise<Hasil<AnggotaLembaga[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kelas.kelola");
    const institutionId = lembagaAktif(ctx);

    /*
     * Tabel member dan user milik Better Auth tidak ber-RLS, jadi koneksi aplikasi membacanya tanpa
     * konteks lembaga; penyaringnya organizationId di sini (T-040).
     */
    const baris = await db
      .select({ userId: member.userId, nama: user.name, email: user.email, peran: member.role })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(milikLembaga(institutionId, member.organizationId))
      .orderBy(asc(user.name));

    return baris;
  });
}

/* ------------------------------------------------------------------ *
 * Versi kurikulum yang boleh dipilih tahun ajaran (layar A6)
 * ------------------------------------------------------------------ */

/** Satu versi template kurikulum yang boleh ditunjuk tahun ajaran. */
export interface VersiUntukLembaga {
  id: string;
  nama: string;
  versi: number;
  status: "aktif" | "arsip";
}

/**
 * Daftar versi kurikulum untuk pemilih "Template kurikulum" di layar A6.
 *
 * Ini BUKAN pengelolaan template (itu kurikulum.kelola, milik pengelola platform): admin lembaga
 * hanya perlu MELIHAT versi mana yang dipakai tahun ajarannya (PRD F04: satu versi per lembaga
 * per tahun ajaran). Karena itu hak aksesnya tahunAjaran.kelola, bukan kurikulum.kelola.
 *
 * Versi aktif didahulukan karena itulah yang dipilih untuk tahun ajaran baru; versi arsip tetap
 * ditampilkan supaya tahun ajaran lama bisa dibuat ulang dengan versi yang sama.
 */
export async function daftarKurikulumUntukLembaga(ctx: Konteks): Promise<Hasil<VersiUntukLembaga[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "tahunAjaran.kelola");

    /*
     * Kurikulum adalah data GLOBAL tanpa institution_id dan tanpa RLS, dan erapor_app hanya boleh
     * MEMBACANYA (migrasi 0006). Koneksi aplikasi tanpa konteks sudah cukup, jadi pemilih template di
     * layar A6 tidak kosong dan tidak perlu jalan pintas koneksi platform (T-040).
     */
    const baris = await db
      .select({
        id: curriculumVersions.id,
        nama: curriculumVersions.name,
        versi: curriculumVersions.versionNumber,
        status: curriculumVersions.status,
      })
      .from(curriculumVersions)
      /*
       * Aktif lebih dulu (T-028), baru nomor versi terbaru: itulah versi yang dipakai kalau admin
       * membuat tahun ajaran baru. Sebelumnya hanya nomor versi yang diurutkan, sehingga versi
       * arsip bernomor lebih besar tampil di atas versi aktif dan bertentangan dengan komentar
       * fungsi ini. Dua kunci supaya urutannya pasti, bukan bergantung urutan baris PostgreSQL.
       */
      .orderBy(sql`case when ${curriculumVersions.status} = 'aktif' then 0 else 1 end`, desc(curriculumVersions.versionNumber));

    return baris.map((b) => ({ ...b, status: b.status === "aktif" ? "aktif" : "arsip" }));
  });
}
