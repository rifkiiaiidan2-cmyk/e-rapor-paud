"use server";

import {
  ubahPengaturanLembaga,
  type InputUbahPengaturan,
  type PengaturanLembaga,
} from "@/server/layanan/lembaga";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action pengaturan lembaga (layar A7). Hak dan penyaringan lembaga ada di layanan
 * (authorize "lembaga.kelola" + scoped.ts), bukan di sini; action hanya meneruskan sesi.
 *
 * Pembacaan untuk layar TIDAK lewat action: halaman /pengaturan adalah server component dan
 * memanggil bacaPengaturanLembaga langsung, supaya halaman tidak pernah membaca tabel sendiri
 * (aturan laporan 006).
 */
export async function ubahPengaturanAction(input: InputUbahPengaturan): Promise<Hasil<PengaturanLembaga>> {
  return ubahPengaturanLembaga(await konteksSesi(), input);
}
