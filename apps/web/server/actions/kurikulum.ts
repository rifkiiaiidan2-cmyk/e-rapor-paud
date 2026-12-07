"use server";

import {
  daftarVersiKurikulum,
  imporKurikulum,
  pohonKurikulum,
  type HasilImpor,
  type InputImporKurikulum,
  type PohonKurikulum,
  type VersiKurikulum,
} from "@/server/layanan/kurikulum";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action template kurikulum (PRD bagian "API dan server actions": `importCurriculum`).
 * Pembungkus tipis: konteks diambil dari sesi, lalu layanan memeriksa authorize
 * ("kurikulum.kelola", hanya pengelola platform), memvalidasi Zod, menulis log audit
 * `curriculum.import`, dan mengembalikan hasil berformat standar.
 *
 * Layar P3 (super admin) memakai ketiga aksi ini: daftar versi untuk tabel, pohon untuk
 * isi versi yang dibuka, dan impor untuk berkas JSON baru.
 */

/** Mengimpor isi berkas JSON kurikulum menjadi versi template baru. */
export async function imporKurikulumAction(input: InputImporKurikulum): Promise<Hasil<HasilImpor>> {
  return imporKurikulum(await konteksSesi(), input);
}

/** Daftar versi template, terbaru di atas. */
export async function daftarVersiKurikulumAction(): Promise<Hasil<VersiKurikulum[]>> {
  return daftarVersiKurikulum(await konteksSesi());
}

/** Pohon satu versi; tanpa versionId dipakai versi aktif terbaru. */
export async function pohonKurikulumAction(input: { versionId?: string }): Promise<Hasil<PohonKurikulum>> {
  return pohonKurikulum(await konteksSesi(), input);
}
