"use server";

import {
  bacaCeklisAnak,
  bacaRingkasCeklisKelas,
  catatIsiKosongSM,
  type InputCatatIsiKosongSM,
  type RingkasCeklisKelas,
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

/** Banyaknya TP terisi per anak aktif satu kelas (G1). */
export async function bacaRingkasCeklisKelasAction(input: InputBacaPeta): Promise<Hasil<RingkasCeklisKelas>> {
  return bacaRingkasCeklisKelas(await konteksSesi(), input);
}

/** Audit "Isi yang kosong dengan SM" dan urungkannya (G3, Rancangan L05-6 keputusan 7). */
export async function catatIsiKosongSMAction(input: InputCatatIsiKosongSM): Promise<Hasil<{ jumlah: number }>> {
  return catatIsiKosongSM(await konteksSesi(), input);
}

/** Seluruh TP satu anak di satu semester, beserta persen tiap elemen. */
export async function bacaCeklisAnakAction(input: InputBacaCeklisAnak): Promise<Hasil<CeklisAnak>> {
  return bacaCeklisAnak(await konteksSesi(), input);
}
