import type { CeklisAnakDiKelas, Tingkat } from "@/server/layanan/ceklis";
import { kunciSel } from "../../ceklis/antrean";

/**
 * Aturan murni tab Kokurikuler di G2 (Rancangan L06-2 misi 2). Dimensi kokurikuler hanyalah simpul
 * lain di tabel ceklis yang sama dengan TP, jadi tab ini memakai usePengirimCeklis yang sama; yang
 * khas ada di dua fungsi di bawah. Dipisah dari layar supaya bisa dites di lingkungan node.
 */

/**
 * Nilai awal pengirim ceklis G2: kunci "enrollmentId|nodeId" untuk SEMUA TP dan SEMUA dimensi.
 * Dimensi wajib ikut. Pengirim hanya mengenal kunci yang ada di sini, jadi dimensi yang terlewat
 * tidak punya nilai awal dan isiannya di antrean perangkat tidak punya pembanding saat layar dibuka.
 */
export function awalCeklis(
  anak: Pick<CeklisAnakDiKelas, "enrollmentId" | "elemen" | "kokurikuler">,
): Record<string, Tingkat | null> {
  const peta: Record<string, Tingkat | null> = {};
  for (const elemen of anak.elemen) {
    for (const sub of elemen.subelemen) {
      for (const tp of sub.tp) peta[kunciSel(anak.enrollmentId, tp.id)] = tp.level;
    }
  }
  for (const dimensi of anak.kokurikuler) peta[kunciSel(anak.enrollmentId, dimensi.id)] = dimensi.level;
  return peta;
}

/**
 * Hitungan tab "Kokurikuler n/8": dimensi yang berisi dari NILAI DI LAYAR (termasuk isian yang masih
 * menunggu di antrean perangkat), bukan dari server. Hanya dimensi di daftar yang dihitung, jadi TP
 * tidak pernah ikut walau berbagi pengirim.
 */
export function hitungKokurikuler(
  dimensi: readonly { id: string }[],
  nilai: (nodeId: string) => Tingkat | null,
): { terisi: number; total: number } {
  let terisi = 0;
  for (const d of dimensi) {
    if (nilai(d.id) !== null) terisi += 1;
  }
  return { terisi, total: dimensi.length };
}
