import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { academicYears, accessTokens, classes, enrollments, quotaChanges, students } from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibAnakTerlihat, wajibKelasTerlihat } from "@/server/scoped";
import { BATAS } from "@/lib/batas";
import { SkemaTanggal } from "@/server/validasi";
import { bacaKuotaLembaga, hitungKuotaTerpakai, type KuotaToken } from "./token";
import { TEKS } from "@/messages/id";

/**
 * Data anak: identitas (PRD F03), keanggotaan kelas per tahun ajaran, batas kuota (F17), dan
 * aturan hapus karena salah input.
 *
 * ATURAN KUOTA (keputusan pemilik produk 2026-12-07, tertulis di STATUS.md):
 * - Satu anak memakai satu kuota sampai lulus.
 * - Anak lulus atau keluar TIDAK mengembalikan kuota: barisnya tetap ada, hanya enrollments.status
 *   yang berubah.
 * - Hapus karena salah input MENGEMBALIKAN kuota, tetapi hanya boleh selama rapor anak itu belum
 *   pernah dicetak. Setelah pernah dicetak, anak hanya bisa ditandai keluar atau lulus.
 * - Kuota habis hanya menahan penambahan anak baru; rapor anak yang sudah terdaftar tidak terkunci.
 *
 * Pemeriksaan kuota dan insert students terjadi di SATU transaksi dengan baris token dikunci
 * (SELECT ... FOR UPDATE), supaya dua admin yang menambah anak bersamaan tidak bisa melewati
 * batas kuota (PRD: "Cek kuota di transaksi yang sama dengan insert students").
 */

/**
 * NISN: tepat 10 angka, boleh dikosongkan (butir tinjauan T-034b).
 *
 * Sebelumnya NISN hanya dibatasi panjangnya (20), sehingga "12345" diterima dan tercetak di
 * halaman 3 rapor. Aturannya sekarang sama dengan POLA_NISN di lib/batas.ts, satu sumber untuk
 * server, layar A3, dan impor Excel.
 *
 * Polanya ditulis /^(?:\d{10})?$/ — sama dengan /^\d{10}$/ untuk isian yang terisi, ditambah
 * satu cabang untuk teks kosong. Cabang itu perlu karena bidang NISN boleh dikosongkan dan
 * layar mengirim teks kosong (bukan undefined) saat admin menghapus isinya.
 */
export const SkemaNisn = z
  .string()
  .trim()
  .max(BATAS.nisn, TEKS.galat.nisnPanjang)
  .regex(/^(?:\d{10})?$/, TEKS.galat.nisnTidakSah);

export const SkemaTambahAnak = z.object({
  /** kelas tempat anak masuk; tahun ajarannya diambil dari kelas, bukan dari klien */
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  /* Wajib menurut F03: nama lengkap, panggilan, tanggal lahir, jenis kelamin, kelas. */
  fullName: z.string().trim().min(2).max(BATAS.namaAnak),
  nickname: z.string().trim().min(1).max(BATAS.panggilanAnak),
  birthDate: SkemaTanggal,
  sex: z.enum(["L", "P"]),
  /* Butir identitas halaman 3 buku; semuanya boleh kosong. */
  nisn: SkemaNisn.optional(),
  nis: z.string().trim().max(BATAS.nis).optional(),
  birthPlace: z.string().trim().max(BATAS.tempatLahir).optional(),
  religion: z.string().trim().max(BATAS.agama).optional(),
  childOrder: z.number().int().min(1).max(20, TEKS.galat.anakKeTidakSah).optional(),
  admittedAgeGroup: z.enum(["2-3", "3-4", "4-5", "5-6"]).optional(),
  admittedOn: SkemaTanggal.optional(),
  fatherName: z.string().trim().max(BATAS.namaOrangTua).optional(),
  fatherJob: z.string().trim().max(BATAS.pekerjaanOrangTua).optional(),
  motherName: z.string().trim().max(BATAS.namaOrangTua).optional(),
  motherJob: z.string().trim().max(BATAS.pekerjaanOrangTua).optional(),
  guardianName: z.string().trim().max(BATAS.namaOrangTua).optional(),
  guardianJob: z.string().trim().max(BATAS.pekerjaanOrangTua).optional(),
  phone: z
    .string()
    .trim()
    .max(BATAS.telepon)
    .regex(/^[0-9 +()-]*$/, TEKS.galat.teleponTidakSah)
    .optional(),
  addressStreet: z.string().trim().max(BATAS.alamatJalan).optional(),
  addressVillage: z.string().trim().max(BATAS.kelurahan).optional(),
  addressDistrict: z.string().trim().max(BATAS.kecamatan).optional(),
  addressCity: z.string().trim().max(BATAS.kota).optional(),
  addressProvince: z.string().trim().max(BATAS.provinsi).optional(),
});

/**
 * Identitas anak TANPA kelas: layar A3 mengubah butir identitas saja.
 *
 * Pindah kelas bukan urusan A3. Riwayat kelas disimpan per tahun ajaran (enrollments) dan pindah
 * kelas harus lewat aksi tersendiri, supaya riwayat itu tidak tertimpa tanpa sengaja. Karena itu
 * `classId` dibuang dari skema ubah: klien yang menyelipkannya tidak akan mengubah apa pun
 * (Zod membuang kunci asing), bukan ditolak dengan pesan yang membingungkan.
 */
export const SkemaIdentitasAnak = SkemaTambahAnak.omit({ classId: true });

export const SkemaUbahAnak = SkemaIdentitasAnak.partial().extend({
  studentId: z.string().uuid(TEKS.galat.anakTidakAda),
});

export const SkemaHapusAnak = z.object({
  studentId: z.string().uuid(TEKS.galat.anakTidakAda),
});

export const SkemaUbahKeadaanAnak = z.object({
  studentId: z.string().uuid(TEKS.galat.anakTidakAda),
  status: z.enum(["aktif", "keluar", "lulus"], TEKS.galat.statusAnakTidakSah),
});

export type InputTambahAnak = z.infer<typeof SkemaTambahAnak>;

export interface AnakTampil {
  id: string;
  fullName: string;
  nickname: string;
  nisn: string | null;
  nis: string | null;
  birthPlace: string | null;
  birthDate: string;
  sex: "L" | "P";
  religion: string | null;
  childOrder: number | null;
  admittedAgeGroup: string | null;
  admittedOn: string | null;
  fatherName: string | null;
  fatherJob: string | null;
  motherName: string | null;
  motherJob: string | null;
  guardianName: string | null;
  guardianJob: string | null;
  phone: string | null;
  addressStreet: string | null;
  addressVillage: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressProvince: string | null;
  photoKey: string | null;
  /** keadaan keikutsertaan di kelasnya; keluar dan lulus tetap dihitung dalam kuota */
  status: "aktif" | "keluar" | "lulus";
  /** null bila rapor anak ini belum pernah dicetak */
  printedAt: string | null;
  /** hanya boleh dihapus (salah input) selama rapor belum pernah dicetak */
  bolehDihapus: boolean;
}

interface BarisAnak {
  id: string;
  fullName: string;
  nickname: string;
  nisn: string | null;
  nis: string | null;
  birthPlace: string | null;
  birthDate: string;
  sex: string;
  religion: string | null;
  childOrder: number | null;
  admittedAgeGroup: string | null;
  admittedOn: string | null;
  fatherName: string | null;
  fatherJob: string | null;
  motherName: string | null;
  motherJob: string | null;
  guardianName: string | null;
  guardianJob: string | null;
  phone: string | null;
  addressStreet: string | null;
  addressVillage: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressProvince: string | null;
  photoKey: string | null;
  printedAt: Date | null;
  status: string | null;
}

/** Keadaan satu anak + hak hapusnya, supaya layar tidak menghitung aturan sendiri. */
function keTampil(baris: BarisAnak): AnakTampil {
  return {
    ...baris,
    sex: baris.sex === "P" ? "P" : "L",
    status: baris.status === "keluar" || baris.status === "lulus" ? baris.status : "aktif",
    printedAt: baris.printedAt ? baris.printedAt.toISOString() : null,
    bolehDihapus: baris.printedAt === null,
  };
}

const KOLOM_ANAK = {
  id: students.id,
  fullName: students.fullName,
  nickname: students.nickname,
  nisn: students.nisn,
  nis: students.nis,
  birthPlace: students.birthPlace,
  birthDate: students.birthDate,
  sex: students.sex,
  religion: students.religion,
  childOrder: students.childOrder,
  admittedAgeGroup: students.admittedAgeGroup,
  admittedOn: students.admittedOn,
  fatherName: students.fatherName,
  fatherJob: students.fatherJob,
  motherName: students.motherName,
  motherJob: students.motherJob,
  guardianName: students.guardianName,
  guardianJob: students.guardianJob,
  phone: students.phone,
  addressStreet: students.addressStreet,
  addressVillage: students.addressVillage,
  addressDistrict: students.addressDistrict,
  addressCity: students.addressCity,
  addressProvince: students.addressProvince,
  photoKey: students.photoKey,
  printedAt: students.printedAt,
  status: enrollments.status,
} as const;

/**
 * Satu anak (hidup) di lembaga, beserta keadaan keikutsertaannya.
 * Penyaring institution_id selalu ikut, juga pada pencarian berdasarkan id.
 *
 * Anak yang sudah naik kelompok punya lebih dari satu baris enrollments (satu per tahun ajaran),
 * sedangkan kolom status diambil dari keikutsertaannya. Baris yang dipakai adalah TAHUN AJARAN
 * TERBARU (startsOn terbesar), bukan baris pertama yang dikembalikan PostgreSQL: tanpa urutan
 * yang pasti, keadaan anak bisa berubah-ubah antar pemanggilan. Untuk anak yang baru punya satu
 * keikutsertaan, hasilnya sama saja.
 */
async function bacaSatuAnak(db: PangkalanData, institutionId: string, studentId: string): Promise<AnakTampil> {
  const [baris] = await db
    .select(KOLOM_ANAK)
    .from(students)
    .leftJoin(enrollments, eq(enrollments.studentId, students.id))
    .leftJoin(academicYears, eq(academicYears.id, enrollments.academicYearId))
    .where(and(eq(students.id, studentId), milikLembaga(institutionId, students.institutionId), isNull(students.deletedAt)))
    .orderBy(desc(academicYears.startsOn))
    .limit(1);
  if (!baris) lempar(galat("NOT_FOUND", TEKS.galat.anakTidakAda));
  return keTampil(baris);
}

/** Memastikan kelas milik lembaga di sesi dan mengembalikan tahun ajarannya. */
async function tahunAjaranKelas(
  db: PangkalanData,
  institutionId: string,
  classId: string,
): Promise<{ id: string; academicYearId: string }> {
  const [kelas] = await db
    .select({ id: classes.id, academicYearId: classes.academicYearId })
    .from(classes)
    .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId)));
  if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
  return kelas;
}

/**
 * Menambah satu anak: potong satu kuota, buat baris students, lalu daftarkan anak ke kelas
 * (enrollments) pada tahun ajaran kelas itu.
 *
 * Hanya admin lembaga dan kepala satuan (PRD). Kuota diperiksa di transaksi yang sama dengan
 * insert, dan baris token lembaga dikunci lebih dulu supaya penambahan bersamaan berbaris.
 */
export async function tambahAnak(
  ctx: Konteks,
  input: InputTambahAnak,
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaTambahAnak.parse(input);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    const studentId = randomUUID();

    await denganLembaga(
      institutionId,
      async (tx) => {
      const kelas = await tahunAjaranKelas(tx, institutionId, isi.classId);

      /* Kunci token aktif lembaga: semua penambahan anak lembaga ini berbaris di sini. */
      const [token] = await tx
        .select({ id: accessTokens.id, quota: accessTokens.quota })
        .from(accessTokens)
        .where(and(eq(accessTokens.institutionId, institutionId), eq(accessTokens.status, "aktif")))
        .for("update");
      if (!token) lempar(galat("LOCKED", TEKS.galat.kuotaBelumAktif));

      const sisa = await hitungSisaKuota(tx, institutionId, token.id, token.quota);
      if (sisa < 1) lempar(galat("QUOTA_EXCEEDED", TEKS.galat.kuotaPenuh(sisa), { kuota: TEKS.galat.kuotaPenuh(sisa) }));

      await tx.insert(students).values({
        id: studentId,
        institutionId,
        fullName: isi.fullName,
        nickname: isi.nickname,
        birthDate: isi.birthDate,
        sex: isi.sex,
        nisn: isi.nisn ?? null,
        nis: isi.nis ?? null,
        birthPlace: isi.birthPlace ?? null,
        religion: isi.religion ?? null,
        childOrder: isi.childOrder ?? null,
        admittedAgeGroup: isi.admittedAgeGroup ?? null,
        admittedOn: isi.admittedOn ?? null,
        fatherName: isi.fatherName ?? null,
        fatherJob: isi.fatherJob ?? null,
        motherName: isi.motherName ?? null,
        motherJob: isi.motherJob ?? null,
        guardianName: isi.guardianName ?? null,
        guardianJob: isi.guardianJob ?? null,
        phone: isi.phone ?? null,
        addressStreet: isi.addressStreet ?? null,
        addressVillage: isi.addressVillage ?? null,
        addressDistrict: isi.addressDistrict ?? null,
        addressCity: isi.addressCity ?? null,
        addressProvince: isi.addressProvince ?? null,
      });
      await tx.insert(enrollments).values({
        id: randomUUID(),
        institutionId,
        studentId,
        classId: isi.classId,
        academicYearId: kelas.academicYearId,
        status: "aktif",
      });
      },
      db,
    );

    return denganLembaga(institutionId, (tx) => bacaSatuAnak(tx, institutionId, studentId), db);
  });
}

/** Sisa kuota = (kuota awal token + penambahan) - jumlah anak hidup lembaga. */
async function hitungSisaKuota(
  db: PangkalanData,
  institutionId: string,
  tokenId: string,
  kuotaAwal: number,
): Promise<number> {
  const [tambahan] = await db
    .select({ jumlah: sql<number>`coalesce(sum(${quotaChanges.delta}), 0)::int` })
    .from(quotaChanges)
    .where(eq(quotaChanges.tokenId, tokenId));
  const total = kuotaAwal + (tambahan?.jumlah ?? 0);
  return total - (await hitungKuotaTerpakai(db, institutionId));
}

/**
 * Mengubah identitas anak (F03). Bidang yang tidak dikirim tidak berubah, dan teks kosong
 * dikosongkan (null) supaya butir yang tidak diketahui tidak menyimpan string kosong.
 * Kelas tidak ikut diubah di sini: pindah kelas aksi tersendiri, supaya riwayat kelas per tahun
 * ajaran tidak tertimpa tanpa sengaja.
 */
export async function ubahAnak(
  ctx: Konteks,
  input: z.infer<typeof SkemaUbahAnak>,
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaUbahAnak.parse(input);
    const { studentId, ...bidang } = isi;
    /* Penjaga yang sama dengan bacaAnak (T-019): hak baca berlaku juga untuk hak ubah. */
    await wajibAnakTerlihat(ctx, studentId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [ada] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(eq(students.id, studentId), milikLembaga(institutionId, students.institutionId), isNull(students.deletedAt)),
          );
        if (!ada) lempar(galat("NOT_FOUND", TEKS.galat.anakTidakAda));

        const nilai: Record<string, string | number | null> = {};
        for (const [kunci, nilaiBaru] of Object.entries(bidang)) {
          if (nilaiBaru === undefined) continue;
          nilai[kunci] = nilaiBaru === "" ? null : nilaiBaru;
        }
        if (Object.keys(nilai).length > 0) {
          await tx
            .update(students)
            .set(nilai)
            .where(and(eq(students.id, studentId), milikLembaga(institutionId, students.institutionId)));
        }

        return bacaSatuAnak(tx, institutionId, studentId);
      },
      db,
    );
  });
}

/**
 * Menghapus anak karena SALAH INPUT dan mengembalikan kuotanya.
 *
 * Hanya boleh selama rapor anak itu belum pernah dicetak (keputusan pemilik produk 2026-12-07):
 * map fisiknya belum terpakai, jadi kuotanya wajar kembali. Setelah pernah dicetak, hapus ditolak
 * dan satu-satunya jalan adalah menandai anak keluar atau lulus (kuota tetap terpakai).
 *
 * Baris students TIDAK dihapus permanen (PRD: "Hapus anak memakai deleted_at"), tetapi baris
 * enrollments-nya dihapus supaya daftar anak per kelas tidak menyisakan anak yang sudah dibuang.
 * Log audit "student.delete" ditulis di transaksi yang sama.
 */
export async function hapusAnak(
  ctx: Konteks,
  input: z.infer<typeof SkemaHapusAnak>,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ studentId: string; kuota: KuotaToken | null }>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaHapusAnak.parse(input);
    await wajibAnakTerlihat(ctx, isi.studentId, db);

    const [anak] = await denganLembaga(
      institutionId,
      (tx) =>
        tx
          .select({ id: students.id, printedAt: students.printedAt, deletedAt: students.deletedAt })
          .from(students)
          .where(and(eq(students.id, isi.studentId), milikLembaga(institutionId, students.institutionId))),
      db,
    );
    if (!anak) lempar(galat("NOT_FOUND", TEKS.galat.anakTidakAda));
    if (anak.deletedAt) lempar(galat("CONFLICT", TEKS.galat.anakSudahDihapus));
    if (anak.printedAt) lempar(galat("LOCKED", TEKS.galat.raporSudahDicetak));

    await denganLembaga(institutionId, async (tx) => {
      /*
       * Update bersyarat: bila cetak berjalan bersamaan dan printed_at terisi lebih dulu, update
       * ini tidak mengenai apa pun, sehingga kuota tidak kembali untuk anak yang rapornya sudah
       * dicetak.
       */
      const dihapus = await tx
        .update(students)
        .set({ deletedAt: new Date() })
        .where(
          and(
            eq(students.id, isi.studentId),
            milikLembaga(institutionId, students.institutionId),
            isNull(students.deletedAt),
            isNull(students.printedAt),
          ),
        )
        .returning({ id: students.id });
      if (dihapus.length === 0) lempar(galat("LOCKED", TEKS.galat.raporSudahDicetak));

      await tx
        .delete(enrollments)
        .where(and(eq(enrollments.studentId, isi.studentId), milikLembaga(institutionId, enrollments.institutionId)));

      await catatAudit(tx, {
        institutionId,
        actorUserId: penggunaId,
        actorKind: "pengguna",
        action: "student.delete",
        entity: "student",
        entityId: isi.studentId,
        data: { alasan: "salah input", kuotaKembali: true },
      });
    }, db);

    return { studentId: isi.studentId, kuota: await denganLembaga(institutionId, (tx) => bacaKuotaLembaga(tx, institutionId), db) };
  });
}

/**
 * Menandai anak keluar atau lulus (atau kembali aktif bila salah tanda). Baris students tetap ada,
 * jadi KUOTA TETAP TERPAKAI. Inilah jalan yang benar setelah rapor anak pernah dicetak.
 */
export async function ubahKeadaanAnak(
  ctx: Konteks,
  input: z.infer<typeof SkemaUbahKeadaanAnak>,
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaUbahKeadaanAnak.parse(input);
    await wajibAnakTerlihat(ctx, isi.studentId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [anak] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(eq(students.id, isi.studentId), milikLembaga(institutionId, students.institutionId), isNull(students.deletedAt)),
          );
        if (!anak) lempar(galat("NOT_FOUND", TEKS.galat.anakTidakAda));

        await tx
          .update(enrollments)
          .set({ status: isi.status })
          .where(and(eq(enrollments.studentId, isi.studentId), milikLembaga(institutionId, enrollments.institutionId)));

        return bacaSatuAnak(tx, institutionId, isi.studentId);
      },
      db,
    );
  });
}

/**
 * Daftar anak di satu kelas (layar A2 dan G5). Admin dan kepala satuan melihat semua kelas
 * lembaganya; guru hanya kelas yang ditugaskan (wajibKelasTerlihat, butir T-003).
 */
export async function daftarAnakKelas(
  ctx: Konteks,
  input: { classId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakTampil[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.baca", { classId: input.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, input.classId, db);

    const baris = await denganLembaga(
      institutionId,
      (tx) =>
        tx
          .select(KOLOM_ANAK)
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              eq(enrollments.classId, input.classId),
              milikLembaga(institutionId, enrollments.institutionId),
              isNull(students.deletedAt),
            ),
          )
          .orderBy(asc(students.fullName)),
      db,
    );

    return baris.map(keTampil);
  });
}

/** Satu anak untuk layar A3 (identitas murid). */
export async function bacaAnak(
  ctx: Konteks,
  input: { studentId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakTampil>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.baca");
    const institutionId = lembagaAktif(ctx);
    const studentId = z.string().uuid(TEKS.galat.anakTidakAda).parse(input.studentId);
    /* Butir tinjauan T-019: guru hanya boleh membuka anak di kelas yang ditugaskan kepadanya. */
    await wajibAnakTerlihat(ctx, studentId, db);
    return denganLembaga(institutionId, (tx) => bacaSatuAnak(tx, institutionId, studentId), db);
  });
}

/** Kelas tempat anak ini dibuka di layar A3, beserta tahun ajarannya (untuk remah roti). */
export interface KelasAnakLayar {
  id: string;
  nama: string;
  tahunAjaran: string;
  ageGroup: string;
}

export interface AnakUntukLayar {
  anak: AnakTampil;
  kelas: KelasAnakLayar;
}

/**
 * Satu anak untuk layar A3 (identitas murid), beserta kelas tempat layar itu dibuka.
 *
 * Rute A3 adalah /kelas-anak/<kelasId>/anak/<anakId>, jadi kelasnya bagian dari alamat. Kelas itu
 * diperiksa dua kali: wajibKelasTerlihat (milik lembaga di sesi, dan untuk guru harus kelas yang
 * ditugaskan) dan keanggotaan anak di kelas tersebut pada tahun ajaran mana pun. Tanpa pemeriksaan
 * kedua, admin bisa membuka anak lewat kelas yang bukan kelasnya dan remah rotinya menyesatkan.
 *
 * Anak yang tidak terdaftar di kelas itu dijawab NOT_FOUND dengan pesan sendiri
 * ("Anak ini tidak terdaftar di kelas itu pada tahun ajaran ini."), bukan FORBIDDEN: pemanggilnya
 * sudah terbukti berhak atas lembaga dan kelasnya, jadi tidak ada yang perlu disembunyikan.
 */
export async function bacaAnakUntukLayar(
  ctx: Konteks,
  input: { classId: string; studentId: string },
  db: BasisData = dbBawaan,
): Promise<Hasil<AnakUntukLayar>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.baca", { classId: input.classId });
    const institutionId = lembagaAktif(ctx);
    const studentId = z.string().uuid(TEKS.galat.anakTidakAda).parse(input.studentId);
    await wajibKelasTerlihat(ctx, input.classId, db);
    await wajibAnakTerlihat(ctx, studentId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [kelas] = await tx
          .select({ id: classes.id, nama: classes.name, ageGroup: classes.ageGroup, tahunAjaran: academicYears.name })
          .from(classes)
          .innerJoin(academicYears, eq(academicYears.id, classes.academicYearId))
          .where(and(eq(classes.id, input.classId), milikLembaga(institutionId, classes.institutionId)));
        if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));

        const [keanggotaan] = await tx
          .select({ id: enrollments.id })
          .from(enrollments)
          .where(
            and(
              eq(enrollments.studentId, studentId),
              eq(enrollments.classId, input.classId),
              milikLembaga(institutionId, enrollments.institutionId),
            ),
          )
          .limit(1);
        if (!keanggotaan) lempar(galat("NOT_FOUND", TEKS.galat.anakTidakDiKelas));

        return {
          anak: await bacaSatuAnak(tx, institutionId, studentId),
          kelas: { id: kelas.id, nama: kelas.nama, tahunAjaran: kelas.tahunAjaran, ageGroup: kelas.ageGroup },
        };
      },
      db,
    );
  });
}

/** Kuota lembaga untuk layar (A1, A4, keadaan X5). Admin lembaga dan kepala satuan saja. */
export async function kuotaLembaga(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<KuotaToken | null>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "token.lihat");
    const institutionId = lembagaAktif(ctx);
    return denganLembaga(institutionId, (tx) => bacaKuotaLembaga(tx, institutionId), db);
  });
}
