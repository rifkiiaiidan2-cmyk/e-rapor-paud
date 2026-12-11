"use server";

import {
  simpanIsianSemester,
  type InputSimpanIsianSemester,
  type IsianUkuranHasil,
} from "@/server/layanan/isian-semester";
import type { Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action data semester (PRD F08, langkah 6, Rancangan L06-1).
 * Pembungkus tipis: konteks dari sesi, lalu layanan memeriksa authorize, memvalidasi Zod, dan
 * menyaring institution_id dari sesi. Dipakai pengirim antrean isian semester (misi 5 dan 6).
 */

/** Menyimpan sekumpulan bidang ukuran/ketidakhadiran; hasilnya per bidang, urutannya sama dengan kiriman. */
export async function simpanIsianSemesterAction(
  input: InputSimpanIsianSemester,
): Promise<Hasil<{ isian: IsianUkuranHasil[] }>> {
  return simpanIsianSemester(await konteksSesi(), input);
}
