import { and, eq, inArray, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { classes, enrollments, students } from "@/db/schema";
import { dbApp as dbBawaan, type BasisData } from "./db";
import { galat, lempar } from "./galat";
import type { Konteks } from "./konteks";
import { denganLembaga } from "./rls";
import { TEKS } from "@/messages/id";

/**
 * Penyaring lembaga untuk SEMUA kueri (PRD: "Setiap kueri lewat scoped.ts dengan institution_id
 * dari sesi, dan authorize() lebih dulu. Tidak ada query lintas lembaga").
 *
 * Nilai institution_id selalu diambil dari Konteks (sesi), tidak pernah dari input klien.
 * Pemakaian:
 *   const lembaga = lembagaAktif(ctx);
 *   db.select().from(accessTokens).where(milikLembaga(lembaga, accessTokens.institutionId));
 *
 * Sejak L04-2 ada DUA lapis, dan keduanya wajib. scoped.ts menyaring di kode; RLS di basis data
 * hanya melihat konteks app.lembaga yang dipasang denganLembaga(). Kueri berlembaga di layanan
 * karenanya berjalan di dalam denganLembaga(institutionId, (tx) => ...), sedangkan penjaga di
 * bawah ini menyaring tx yang sama.
 */

/** institution_id dari sesi; melempar FORBIDDEN bila sesi belum terhubung ke lembaga. */
export function lembagaAktif(ctx: Konteks): string {
  if (!ctx.institutionId) lempar(galat("FORBIDDEN", TEKS.galat.tanpaLembaga));
  return ctx.institutionId;
}

/**
 * Syarat `where` yang mengunci kueri pada satu lembaga. Selalu dipakai, juga pada
 * select/update/delete berdasarkan id, supaya id milik lembaga lain tidak pernah tersentuh.
 */
export function milikLembaga(institutionId: string, kolom: PgColumn): SQL {
  return eq(kolom, institutionId);
}

/**
 * Kelas yang boleh dibuka guru pada lembaga aktif.
 * Sejak langkah 4 daftarnya berasal dari tabel class_teachers (diisi server/sesi.ts ke
 * Konteks.kelasGuru). Fungsi ini menjadi satu-satunya sumber penyaringan kelas agar tidak ada
 * kueri yang lupa menyaring.
 */
export function kelasTerlihat(ctx: Konteks): string[] {
  return ctx.kelasGuru;
}

/** Pola uuid, supaya id karangan klien ditolak sebelum sampai ke PostgreSQL. */
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Memastikan sebuah kelas boleh dibuka pemanggil. Dipanggil SETIAP aksi berlingkup kelas,
 * SESUDAH authorize(). Dua pemeriksaan, keduanya wajib:
 *
 * 1. Kelas itu benar milik lembaga di SESI, untuk SEMUA PERAN termasuk admin dan kepala satuan
 *    (butir tinjauan T-003). authorize() tidak bisa memeriksa ini: ia sinkron dan tidak menyentuh
 *    basis data, sedangkan kepemilikan kelas hanya bisa dibuktikan dari tabel classes.
 * 2. Guru hanya boleh membuka kelas yang ditugaskan kepadanya (class_teachers). Admin dan kepala
 *    satuan menjangkau semua kelas lembaganya sendiri.
 *
 * Id yang bukan uuid atau kelas yang tidak ada di lembaga ini dijawab FORBIDDEN yang sama,
 * supaya keberadaan kelas lembaga lain tidak bisa ditebak dari beda pesan galat.
 */
export async function wajibKelasTerlihat(ctx: Konteks, classId: string, db: BasisData = dbBawaan): Promise<void> {
  const institutionId = lembagaAktif(ctx);
  if (!POLA_UUID.test(classId)) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));

  const [kelas] = await denganLembaga(
    institutionId,
    (tx) =>
      tx
        .select({ id: classes.id })
        .from(classes)
        .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId))),
    db,
  );
  if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));

  const menjangkauSemuaKelas = ctx.peran.some((p) => p === "kepala_satuan" || p === "admin");
  if (!menjangkauSemuaKelas && !ctx.kelasGuru.includes(classId)) {
    lempar(galat("FORBIDDEN", TEKS.galat.bukanKelasAnda));
  }
}

/**
 * Memastikan identitas seorang anak boleh dibaca pemanggil (butir tinjauan T-019).
 * Dipanggil SESUDAH authorize() oleh SETIAP fungsi yang menerima studentId, dan oleh setiap
 * fungsi yang menerima enrollmentId sebelum barisnya dipakai.
 *
 * Guru hanya boleh membuka anak di kelas yang ditugaskan kepadanya (PRD, tabel hak akses:
 * "kelas yang ditugaskan"). Tanpa penjaga ini, guru mana pun bisa membaca alamat, telepon,
 * nama dan pekerjaan orang tua, serta NISN anak di kelas lain hanya dengan menebak studentId.
 * Admin dan kepala satuan menjangkau semua anak lembaganya.
 *
 * Aturan yang dipakai, sama untuk semua peran:
 * 1. Anak itu harus benar milik lembaga di SESI. Anak yang sudah dihapus (deleted_at terisi) TETAP
 *    lolos di sini, karena aturan "sudah dihapus" dan "sudah pernah dicetak" punya pesan sendiri
 *    di layanan anak (CONFLICT dan LOCKED); penjaga ini hanya menjaga KEPEMILIKAN.
 * 2. Bila peran bukan admin/kepala satuan, anak itu wajib punya enrollment di salah satu kelas
 *    dalam ctx.kelasGuru — tahun ajaran mana pun yang ia ampu, jadi riwayat kelas ikut terbaca.
 *
 * Id yang bukan uuid, anak lembaga lain, dan anak di luar kelas guru dijawab FORBIDDEN yang SAMA,
 * supaya keberadaan anak lembaga lain tidak bisa ditebak dari beda pesan galat (pola yang sama
 * dengan wajibKelasTerlihat).
 */
export async function wajibAnakTerlihat(ctx: Konteks, studentId: string, db: BasisData = dbBawaan): Promise<void> {
  const institutionId = lembagaAktif(ctx);
  if (!POLA_UUID.test(studentId)) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

  const [anak] = await denganLembaga(
    institutionId,
    (tx) =>
      tx
        .select({ id: students.id })
        .from(students)
        .where(and(eq(students.id, studentId), milikLembaga(institutionId, students.institutionId))),
    db,
  );
  if (!anak) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

  const menjangkauSemuaKelas = ctx.peran.some((p) => p === "kepala_satuan" || p === "admin");
  if (menjangkauSemuaKelas) return;

  const kelasGuru = ctx.kelasGuru;
  if (kelasGuru.length === 0) lempar(galat("FORBIDDEN", TEKS.galat.bukanAnakKelasAnda));

  const [milikKelas] = await denganLembaga(
    institutionId,
    (tx) =>
      tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            eq(enrollments.studentId, studentId),
            milikLembaga(institutionId, enrollments.institutionId),
            inArray(enrollments.classId, kelasGuru),
          ),
        )
        .limit(1),
    db,
  );
  if (!milikKelas) lempar(galat("FORBIDDEN", TEKS.galat.bukanAnakKelasAnda));
}

/**
 * Versi wajibAnakTerlihat untuk fungsi yang menerima enrollmentId (mis. data semester dan ceklis
 * di langkah 5). Baris enrollment harus milik lembaga di sesi, lalu anaknya diperiksa dengan
 * aturan yang sama; pemanggil menerima studentId dan classId-nya supaya tidak membaca ulang.
 */
export async function wajibEnrollmentTerlihat(
  ctx: Konteks,
  enrollmentId: string,
  db: BasisData = dbBawaan,
): Promise<{ studentId: string; classId: string }> {
  const institutionId = lembagaAktif(ctx);
  if (!POLA_UUID.test(enrollmentId)) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

  const [baris] = await denganLembaga(
    institutionId,
    (tx) =>
      tx
        .select({ studentId: enrollments.studentId, classId: enrollments.classId })
        .from(enrollments)
        .where(and(eq(enrollments.id, enrollmentId), milikLembaga(institutionId, enrollments.institutionId))),
    db,
  );
  if (!baris) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

  await wajibAnakTerlihat(ctx, baris.studentId, db);
  return baris;
}
