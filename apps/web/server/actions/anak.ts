"use server";

import {
  bacaAnak,
  bacaAnakUntukLayar,
  daftarAnakKelas,
  hapusAnak,
  kuotaLembaga,
  tambahAnak,
  ubahAnak,
  ubahKeadaanAnak,
  type AnakTampil,
  type AnakUntukLayar,
  type InputTambahAnak,
} from "@/server/layanan/anak";
import { type KuotaToken } from "@/server/layanan/token";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action data anak (PRD F03, F17, langkah 4). Layar A1, A2, A3, dan G5 memakainya.
 *
 * Impor Excel (PRD importStudents) BELUM ada di sini: impor dikerjakan pada sesi terpisah.
 * Pasfoto juga belum: penyimpanan berkas (MinIO) ditunda menurut keputusan di STATUS.md, jadi
 * kolom photo_key disiapkan tetapi belum ada aksi unggah.
 */

export async function tambahAnakAction(input: InputTambahAnak): Promise<Hasil<AnakTampil>> {
  return tambahAnak(await konteksSesi(), input);
}

export async function ubahAnakAction(
  input: Partial<InputTambahAnak> & { studentId: string },
): Promise<Hasil<AnakTampil>> {
  return ubahAnak(await konteksSesi(), input);
}

/** Hapus karena salah input; ditolak bila rapor anak sudah pernah dicetak. */
export async function hapusAnakAction(input: { studentId: string }): Promise<Hasil<{ studentId: string; kuota: KuotaToken | null }>> {
  return hapusAnak(await konteksSesi(), input);
}

/** Menandai anak keluar atau lulus; kuota tetap terpakai. */
export async function ubahKeadaanAnakAction(input: {
  studentId: string;
  status: "aktif" | "keluar" | "lulus";
}): Promise<Hasil<AnakTampil>> {
  return ubahKeadaanAnak(await konteksSesi(), input);
}

export async function daftarAnakKelasAction(input: { classId: string }): Promise<Hasil<AnakTampil[]>> {
  return daftarAnakKelas(await konteksSesi(), input);
}

export async function bacaAnakAction(input: { studentId: string }): Promise<Hasil<AnakTampil>> {
  return bacaAnak(await konteksSesi(), input);
}

/** Layar A3: satu anak beserta kelas tempat layarnya dibuka (remah roti dan judul). */
export async function bacaAnakUntukLayarAction(input: {
  classId: string;
  studentId: string;
}): Promise<Hasil<AnakUntukLayar>> {
  return bacaAnakUntukLayar(await konteksSesi(), input);
}

export async function kuotaLembagaAction(): Promise<Hasil<KuotaToken | null>> {
  return kuotaLembaga(await konteksSesi());
}
