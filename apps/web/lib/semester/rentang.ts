import { TEKS } from "@/messages/id";
import { formatAngka } from "./angka";

/**
 * Peringatan rentang wajar data semester (PRD F08, keputusan pemilik produk 11 Des 2026).
 *
 * Satu rentang LONGGAR untuk semua usia (2 sampai 6 tahun): sengaja lebar supaya jarang salah
 * memperingatkan. Ini hanya PERINGATAN; angka di luar rentang tetap tersimpan. Hanya angka yang
 * tidak mungkin disimpan yang ditolak, dan itu urusan angka.ts. Angkanya satu tempat di sini:
 * mengubah rentang = mengubah berkas ini, tanpa migrasi.
 *
 * Batas pas (7 kg, 40 kg, ...) dianggap aman: peringatan hanya untuk yang LEBIH rendah atau
 * LEBIH tinggi dari batas.
 */

export const RENTANG_WAJAR = {
  berat: { min: 7, max: 40, satuan: "kg" },
  tinggi: { min: 60, max: 140, satuan: "cm" },
  kepala: { min: 40, max: 60, satuan: "cm" },
} as const;

/** Hari sakit, izin, atau tanpa keterangan: lebih dari ini memberi peringatan (per jenis). */
export const HARI_WAJAR_MAKS = 100;

export type BidangUkuran = keyof typeof RENTANG_WAJAR;
export type BidangHari = "sakit" | "izin" | "tanpa_keterangan";
export type BidangRentang = BidangUkuran | BidangHari;

export interface Peringatan {
  bidang: BidangRentang;
  arah: "rendah" | "tinggi";
  nilai: number;
  /** kalimat siap tampil, sudah memuat "Boleh tetap disimpan." */
  pesan: string;
}

function bulatkan(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Tebakan untuk koma yang salah tempat: 1080 untuk tinggi kemungkinan 108, 1840 untuk berat
 * kemungkinan 18,4. Dicoba dibagi 10 lalu 100; yang pertama jatuh di rentang wajar dipakai.
 * Hanya untuk angka yang TERLALU BESAR (salah ketik yang umum), tidak untuk yang terlalu kecil.
 *
 * Saran harus pergeseran koma yang TEPAT satu desimal: 9999 dibagi 100 = 99,99 akan dibulatkan
 * jadi 100, yaitu angka yang tidak pernah diketik guru, jadi tidak disarankan.
 */
export function saranPerbaikan(bidang: BidangUkuran, nilai: number): number | null {
  const { min, max } = RENTANG_WAJAR[bidang];
  if (nilai <= max) return null;
  for (const pembagi of [10, 100]) {
    const calon = bulatkan(nilai / pembagi);
    const tepat = Math.abs(calon * pembagi - nilai) < 1e-6;
    if (tepat && calon >= min && calon <= max) return calon;
  }
  return null;
}

/**
 * Memeriksa satu angka. `null` (belum diisi) tidak pernah diperingatkan; kosong itu urusan
 * hitungan "terisi", bukan rentang.
 */
export function periksaRentang(bidang: BidangRentang, nilai: number | null): Peringatan | null {
  if (nilai === null) return null;

  if (bidang === "berat" || bidang === "tinggi" || bidang === "kepala") {
    const { min, max, satuan } = RENTANG_WAJAR[bidang];
    if (nilai >= min && nilai <= max) return null;
    const saran = saranPerbaikan(bidang, nilai);
    return {
      bidang,
      arah: nilai < min ? "rendah" : "tinggi",
      nilai,
      pesan: TEKS.dataSemester.peringatan.ukuran(formatAngka(nilai), satuan, saran === null ? null : formatAngka(saran)),
    };
  }

  if (nilai <= HARI_WAJAR_MAKS) return null;
  return { bidang, arah: "tinggi", nilai, pesan: TEKS.dataSemester.peringatan.hari(formatAngka(nilai)) };
}
