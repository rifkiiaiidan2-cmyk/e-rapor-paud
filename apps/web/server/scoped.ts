import { and, eq, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { classes } from "@/db/schema";
import { db as dbBawaan, type BasisData } from "./db";
import { galat, lempar } from "./galat";
import type { Konteks } from "./konteks";
import { TEKS } from "@/messages/id";

/**
 * Penyaring lembaga untuk SEMUA kueri (PRD: "Setiap kueri lewat scoped.ts dengan institution_id
 * dari sesi, dan authorize() lebih dulu. Tidak ada query lintas lembaga").
 *
 * Nilai institution_id selalu diambil dari Konteks (sesi), tidak pernah dari input klien.
 * Pemakaian:
 *   const lembaga = lembagaAktif(ctx);
 *   db.select().from(accessTokens).where(milikLembaga(lembaga, accessTokens.institutionId));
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

  const [kelas] = await db
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId)));
  if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));

  const menjangkauSemuaKelas = ctx.peran.some((p) => p === "kepala_satuan" || p === "admin");
  if (!menjangkauSemuaKelas && !ctx.kelasGuru.includes(classId)) {
    lempar(galat("FORBIDDEN", TEKS.galat.bukanKelasAnda));
  }
}
