import { hariIni as hariIniWib } from "@/lib/tanggal";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

/** Semester yang sedang berjalan, beserta tahun ajarannya. */
export interface SemesterBerjalan {
  tahun: TahunAjaranTampil;
  /** id baris semesters, dipakai layar ceklis sebagai pilihan semester bawaan */
  semesterId: string;
  nomor: 1 | 2;
  /** "Semester II 2026/2027", dipakai kaki menu samping (Kerangka) */
  label: string;
}

/** "Semester I" / "Semester II" menurut nomornya. */
export function namaSemester(nomor: 1 | 2): string {
  return nomor === 1 ? "Semester I" : "Semester II";
}

/**
 * Tahun ajaran dan semester yang "sedang berjalan" hari ini.
 *
 * Dipakai kaki menu samping (Kerangka) di layar admin langkah 4 (A1, A2, A6) dan sebagai bawaan
 * pilihan semester di layar ceklis. Tujuannya supaya teksnya menyebut semester yang benar-benar
 * dibuka, bukan "Semester belum diatur" padahal tahun ajarannya sudah ada.
 *
 * TAHUN AJARAN tetap dipilih menurut tanggal: yang memuat hari ini, atau yang terakhir di daftar
 * bila hari ini di luar semuanya (libur antar tahun ajaran). Perbandingan memakai tanggal ISO
 * (YYYY-MM-DD) apa adanya: keduanya berasal dari kolom date, jadi tidak ada masalah zona waktu.
 *
 * SEMESTER TIDAK lagi dipilih menurut tanggal (Rancangan L05-2, keputusan pemilik produk
 * 2026-12-08): PAUD tidak punya tanggal pasti semester, jadi admin atau kepala satuan memilihnya
 * di A1 dan pilihannya tersimpan di academic_years.active_semester. Tanggal di tabel semesters
 * dibiarkan ada, tetapi tidak dipakai logika ini.
 *
 * "Hari ini" = tanggal WIB (lib/tanggal.ts, butir tinjauan T-037), bukan tanggal UTC: pukul
 * 00.00-06.59 WIB tanggal UTC masih kemarin, sehingga tahun ajarannya bisa tertinggal.
 */
export function semesterBerjalan(daftar: TahunAjaranTampil[], hariIni = hariIniWib()): SemesterBerjalan | null {
  const tahun = daftar.find((t) => t.mulai <= hariIni && hariIni <= t.selesai) ?? daftar.at(-1);
  if (!tahun) return null;

  const nomor = tahun.semesterAktif;
  const semester = tahun.semester.find((s) => s.number === nomor);
  if (!semester) return null;
  return { tahun, semesterId: semester.id, nomor, label: `${namaSemester(nomor)} ${tahun.nama}` };
}
