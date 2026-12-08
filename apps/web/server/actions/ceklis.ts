"use server";

import {
  bacaCeklisAnak,
  bacaMatriksCeklis,
  bacaPetaCeklis,
  simpanSelCeklis,
  type CeklisAnak,
  type InputBacaCeklisAnak,
  type InputBacaMatriks,
  type InputBacaPeta,
  type InputSimpanSelCeklis,
  type MatriksCeklis,
  type PetaCeklis,
  type SelCeklisHasil,
} from "@/server/layanan/ceklis";
import type { Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action ceklis TP (PRD F05 dan F06, langkah 5).
 * Pembungkus tipis: konteks dari sesi, lalu layanan memeriksa authorize, memvalidasi Zod, dan
 * menyaring institution_id dari sesi. Layar G1 sampai G3 (L05-2 dan L05-4) memakai aksi ini.
 */

/** Menyimpan sekumpulan sel; hasilnya per sel, urutannya sama dengan urutan kiriman. */
export async function simpanSelCeklisAction(input: InputSimpanSelCeklis): Promise<Hasil<{ sel: SelCeklisHasil[] }>> {
  return simpanSelCeklis(await konteksSesi(), input);
}

/** Matriks TP x anak satu sub-elemen untuk seluruh kelas. */
export async function bacaMatriksCeklisAction(input: InputBacaMatriks): Promise<Hasil<MatriksCeklis>> {
  return bacaMatriksCeklis(await konteksSesi(), input);
}

/** Peta TP satu kelas di satu semester, beserta jumlah anak yang belum terisi per TP (G3). */
export async function bacaPetaCeklisAction(input: InputBacaPeta): Promise<Hasil<PetaCeklis>> {
  return bacaPetaCeklis(await konteksSesi(), input);
}

/** Seluruh TP satu anak di satu semester, beserta persen tiap elemen. */
export async function bacaCeklisAnakAction(input: InputBacaCeklisAnak): Promise<Hasil<CeklisAnak>> {
  return bacaCeklisAnak(await konteksSesi(), input);
}
