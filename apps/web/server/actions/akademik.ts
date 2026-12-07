"use server";

import {
  aturWaliKelas,
  bacaKelasUntukLayar,
  buatKelas,
  buatTahunAjaran,
  daftarAnggotaLembaga,
  daftarKelas,
  daftarTahunAjaran,
  ubahKelas,
  type AnggotaLembaga,
  type InputBuatKelas,
  type InputBuatTahunAjaran,
  type KelasTampil,
  type TahunAjaranTampil,
} from "@/server/layanan/akademik";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action tahun ajaran, semester, dan kelas (PRD F02, langkah 4).
 * Pembungkus tipis: konteks dari sesi, lalu layanan memeriksa authorize, memvalidasi Zod, dan
 * menyaring institution_id dari sesi. Layar A6, A1, dan A2 memakai aksi di berkas ini.
 */

export async function buatTahunAjaranAction(input: InputBuatTahunAjaran): Promise<Hasil<TahunAjaranTampil>> {
  return buatTahunAjaran(await konteksSesi(), input);
}

export async function daftarTahunAjaranAction(): Promise<Hasil<TahunAjaranTampil[]>> {
  return daftarTahunAjaran(await konteksSesi());
}

export async function buatKelasAction(input: InputBuatKelas): Promise<Hasil<KelasTampil>> {
  return buatKelas(await konteksSesi(), input);
}

export async function ubahKelasAction(input: {
  classId: string;
  nama?: string;
  ageGroup?: "2-3" | "3-4" | "4-5" | "5-6";
}): Promise<Hasil<KelasTampil>> {
  return ubahKelas(await konteksSesi(), input);
}

/** Menugaskan guru ke kelas (wali kelas); daftar yang dikirim menggantikan penugasan lama. */
export async function aturWaliKelasAction(input: { classId: string; userIds: string[] }): Promise<Hasil<KelasTampil>> {
  return aturWaliKelas(await konteksSesi(), input);
}

export async function daftarKelasAction(input: { academicYearId: string }): Promise<Hasil<KelasTampil[]>> {
  return daftarKelas(await konteksSesi(), input);
}

export async function bacaKelasAction(input: { classId: string }): Promise<Hasil<KelasTampil>> {
  return bacaKelasUntukLayar(await konteksSesi(), input);
}

export async function daftarAnggotaLembagaAction(): Promise<Hasil<AnggotaLembaga[]>> {
  return daftarAnggotaLembaga(await konteksSesi());
}
