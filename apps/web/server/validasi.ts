/**
 * Validasi kecil yang dipakai beberapa layanan.
 *
 * Tanggal di aplikasi ini dikirim sebagai teks 'YYYY-MM-DD' (kolom Drizzle bertipe date), bukan
 * objek Date: tanggal lahir dan tanggal tahun ajaran tidak boleh bergeser karena zona waktu.
 */
import { z } from "zod";
import { BATAS, POLA_NPSN } from "@/lib/batas";
import { TEKS } from "@/messages/id";

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal 'YYYY-MM-DD' yang benar-benar ada (2026-02-31 ditolak, 2026-02-28 diterima). */
export function tanggalSah(nilai: string): boolean {
  if (!POLA_TANGGAL.test(nilai)) return false;
  const waktu = Date.parse(`${nilai}T00:00:00Z`);
  return !Number.isNaN(waktu) && new Date(waktu).toISOString().slice(0, 10) === nilai;
}

export const SkemaTanggal = z.string().refine(tanggalSah, TEKS.galat.tanggalTidakSah);
/**
 * NPSN: tepat 8 angka, boleh dikosongkan (keputusan pemilik produk 2026-12-08, layar A7).
 *
 * Dipakai bersama oleh skema aktivasi M6 (server/layanan/token.ts) dan skema A7
 * (server/layanan/lembaga.ts). Tempatnya di sini, bukan di salah satu layanan, supaya kedua
 * layanan tidak saling mengimpor. Aturan bentuknya satu sumber di lib/batas.ts (POLA_NPSN).
 *
 * Cabang "kosong" perlu karena NPSN boleh dikosongkan dan layar mengirim teks kosong, bukan
 * undefined, saat admin menghapus isinya (pola yang sama dengan SkemaNisn di layanan anak).
 */
export const SkemaNpsn = z
  .string()
  .trim()
  .max(BATAS.npsn, TEKS.galat.npsnTidakSah)
  .refine((nilai) => nilai === "" || POLA_NPSN.test(nilai), TEKS.galat.npsnTidakSah);
