import { eq, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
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
 * class_teachers baru dibuat pada langkah 4; sampai itu, daftar penugasan berasal dari
 * Konteks.kelasGuru (diisi server/sesi.ts). Fungsi ini menjadi satu-satunya sumber
 * penyaringan kelas agar tidak ada kueri yang lupa menyaring.
 */
export function kelasTerlihat(ctx: Konteks): string[] {
  return ctx.kelasGuru;
}

/**
 * Memastikan sebuah kelas termasuk yang boleh dilihat pemanggil.
 * Admin dan kepala satuan menjangkau semua kelas lembaga; guru hanya yang ditugaskan.
 */
export function wajibKelasTerlihat(ctx: Konteks, classId: string): void {
  const luas = ctx.peran.some((p) => p === "kepala_satuan" || p === "admin");
  if (luas) return;
  if (!ctx.kelasGuru.includes(classId)) lempar(galat("FORBIDDEN", TEKS.galat.bukanKelasAnda));
}
