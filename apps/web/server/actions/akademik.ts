"use server";

import {
  aturSemesterAktif,
  aturWaliKelas,
  bacaKelasUntukLayar,
  buatKelas,
  buatTahunAjaran,
  daftarAnggotaLembaga,
  daftarKelas,
  daftarKurikulumUntukLembaga,
  daftarTahunAjaran,
  hapusTahunAjaran,
  ubahKelas,
  type AnggotaLembaga,
  type InputAturSemesterAktif,
  type InputBuatKelas,
  type InputBuatTahunAjaran,
  type KelasTampil,
  type TahunAjaranTampil,
  type VersiUntukLembaga,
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

/**
 * Menugaskan guru ke kelas: TEPAT SATU wali (namanya di rapor) dan guru pendamping.
 * Daftar yang dikirim menggantikan penugasan lama (butir tinjauan T-020).
 */
export async function aturWaliKelasAction(input: {
  classId: string;
  waliUserId: string | null;
  pendampingUserIds: string[];
}): Promise<Hasil<KelasTampil>> {
  return aturWaliKelas(await konteksSesi(), input);
}

export async function daftarKelasAction(input: { academicYearId: string }): Promise<Hasil<KelasTampil[]>> {
  return daftarKelas(await konteksSesi(), input);
}

export async function bacaKelasAction(input: { classId: string }): Promise<Hasil<KelasTampil>> {
  return bacaKelasUntukLayar(await konteksSesi(), input);
}

/**
 * Memilih semester yang dibuka layar ceklis (A1, Rancangan L05-2). Hanya admin dan kepala satuan;
 * guru membuka semester aktif secara bawaan dan tetap bisa beralih di layar ceklis.
 */
export async function aturSemesterAktifAction(input: InputAturSemesterAktif): Promise<Hasil<TahunAjaranTampil>> {
  return aturSemesterAktif(await konteksSesi(), input);
}

/** Menghapus tahun ajaran yang salah dibuat; ditolak bila sudah punya kelas (T-021). */
export async function hapusTahunAjaranAction(input: { academicYearId: string }): Promise<Hasil<{ academicYearId: string }>> {
  return hapusTahunAjaran(await konteksSesi(), input);
}

export async function daftarAnggotaLembagaAction(): Promise<Hasil<AnggotaLembaga[]>> {
  return daftarAnggotaLembaga(await konteksSesi());
}

/** Pilihan "Template kurikulum" di layar A6: versi yang boleh ditunjuk tahun ajaran. */
export async function daftarKurikulumUntukLembagaAction(): Promise<Hasil<VersiUntukLembaga[]>> {
  return daftarKurikulumUntukLembaga(await konteksSesi());
}
