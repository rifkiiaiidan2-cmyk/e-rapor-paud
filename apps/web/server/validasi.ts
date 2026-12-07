/**
 * Validasi kecil yang dipakai beberapa layanan.
 *
 * Tanggal di aplikasi ini dikirim sebagai teks 'YYYY-MM-DD' (kolom Drizzle bertipe date), bukan
 * objek Date: tanggal lahir dan tanggal tahun ajaran tidak boleh bergeser karena zona waktu.
 */
import { z } from "zod";
import { TEKS } from "@/messages/id";

const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal 'YYYY-MM-DD' yang benar-benar ada (2026-02-31 ditolak, 2026-02-28 diterima). */
export function tanggalSah(nilai: string): boolean {
  if (!POLA_TANGGAL.test(nilai)) return false;
  const waktu = Date.parse(`${nilai}T00:00:00Z`);
  return !Number.isNaN(waktu) && new Date(waktu).toISOString().slice(0, 10) === nilai;
}

export const SkemaTanggal = z.string().refine(tanggalSah, TEKS.galat.tanggalTidakSah);
