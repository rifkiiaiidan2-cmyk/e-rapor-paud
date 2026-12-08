import { hariIni as hariIniWib } from "@/lib/tanggal";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

/**
 * Tahun ajaran dan semester yang "sedang berjalan" hari ini.
 *
 * Dipakai kaki menu samping (Kerangka) di layar admin langkah 4 (A1, A2, A6) supaya teksnya
 * menyebut semester yang benar-benar berjalan, bukan "Semester belum diatur" padahal tahun
 * ajarannya sudah ada. Perbandingan tanggal memakai tanggal ISO (YYYY-MM-DD) apa adanya:
 * keduanya berasal dari kolom date, jadi tidak ada masalah zona waktu.
 *
 * "Hari ini" = tanggal WIB (lib/tanggal.ts, butir tinjauan T-037), bukan tanggal UTC: pukul
 * 00.00-06.59 WIB tanggal UTC masih kemarin, sehingga semester yang disebut bisa tertinggal.
 *
 * Bila hari ini di luar kedua semester (libur antar semester, atau tahun ajaran lampau),
 * dipakai semester yang terakhir dimulai supaya keterangannya tetap masuk akal.
 */
export function semesterBerjalan(daftar: TahunAjaranTampil[], hariIni = hariIniWib()): {
  tahun: TahunAjaranTampil;
  label: string;
} | null {
  const tahun = daftar.find((t) => t.mulai <= hariIni && hariIni <= t.selesai) ?? daftar.at(-1);
  if (!tahun) return null;

  const cocok = tahun.semester.find((s) => s.mulai <= hariIni && hariIni <= s.selesai);
  const dipakai = cocok ?? tahun.semester.at(-1);
  if (!dipakai) return null;
  return { tahun, label: `${dipakai.number === 1 ? "Semester I" : "Semester II"} ${tahun.nama}` };
}
