"use server";

import {
  daftarLewatUndangan,
  terimaUndangan,
  undangGuru,
  type HasilDaftarUndangan,
  type HasilUndangan,
} from "@/server/layanan/undangan";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action undangan (PRD F01). Tautan undangan berlaku 7 hari.
 * `undangGuruAction` dipakai layar M2 (admin/kepala); `daftarLewatUndanganAction` dipakai halaman
 * undangan untuk membuat akun guru (T-016: pendaftaran lewat HTTP dimatikan, akun lahir di sini);
 * `terimaUndanganAction` dipakai pengguna yang sudah punya akun.
 */

/**
 * Membuat undangan guru (layar A5). Sejak T-025 kelasnya ikut dikirim: guru langsung masuk
 * kelas itu begitu undangannya diterima, dengan peran wali atau pendamping di kelas tersebut.
 */
export async function undangGuruAction(input: {
  email: string;
  nama?: string;
  classId?: string;
  peran?: "wali" | "pendamping";
}): Promise<Hasil<HasilUndangan>> {
  return undangGuru(await konteksSesi(), input);
}

export async function terimaUndanganAction(input: {
  invitationId: string;
}): Promise<Hasil<{ institutionId: string; peran: string }>> {
  return terimaUndangan(await konteksSesi(), input);
}

/**
 * Membuat akun guru dari tautan undangan. TANPA sesi: yang menjadi bukti adalah tautannya
 * sendiri. Email akun diambil dari undangan, bukan dari isian klien.
 */
export async function daftarLewatUndanganAction(input: {
  undanganId: string;
  nama: string;
  kataSandi: string;
}): Promise<Hasil<HasilDaftarUndangan>> {
  return daftarLewatUndangan(input);
}
