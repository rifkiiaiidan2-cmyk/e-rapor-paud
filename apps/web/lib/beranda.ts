import type { PeranLembaga } from "@/server/peran";

/**
 * Halaman pertama setelah masuk untuk tiap peran. Satu tempat saja supaya layar masuk,
 * pilih peran, dan undangan menuju halaman yang sama.
 *
 * Kepala satuan dan admin lembaga mendarat di beranda lembaga (M6-3 di /kelas-anak; A1
 * mengambil alih di langkah 4). Guru mendarat di "/" yang masih berupa keadaan kosong
 * sampai beranda guru (G1) dibangun di langkah 5.
 */
export function berandaPeran(peran: readonly PeranLembaga[]): string {
  if (peran.includes("kepala_satuan") || peran.includes("admin")) return "/kelas-anak";
  return "/";
}
