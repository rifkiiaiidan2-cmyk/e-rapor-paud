import { TEKS } from "@/messages/id";

/**
 * Membaca isian angka data semester (Rancangan L06-1 keputusan 10).
 *
 * Fungsi MURNI, dipakai layar (saat mengetik) dan boleh dipakai server. Aturannya sengaja sempit
 * supaya tidak ada angka yang salah baca diam-diam:
 *   - koma dan titik sama-sama dianggap pemisah desimal ("18,4" = "18.4");
 *   - paling banyak SATU angka di belakang koma, sesuai kolom `numeric(5,1)`; lebih dari itu
 *     ditolak, TIDAK dibulatkan. Itu juga membuat "1.080" (titik ribuan ala Indonesia) ditolak
 *     alih-alih terbaca 1,08.
 *
 * Yang ditolak di sini hanya yang tidak mungkin disimpan (bukan angka, negatif, melewati
 * kolom). Angka yang janggal tapi sah, misalnya tinggi 1080 cm, lolos dan diperingatkan oleh
 * `periksaRentang` di rentang.ts.
 */

/** Angka ukuran terbesar yang muat di kolom numeric(5,1). */
export const UKURAN_MAKS = 9999.9;

/** Hari tidak hadir terbanyak yang diterima (batas kolom, bukan batas peringatan). */
export const HARI_MAKS = 366;

export type SebabGalatAngka =
  | "bukan_angka"
  | "terlalu_banyak_desimal"
  | "negatif"
  | "terlalu_besar"
  | "bukan_bulat";

export type HasilUrai =
  | { ok: true; nilai: number | null }
  | { ok: false; sebab: SebabGalatAngka; pesan: string };

function galat(sebab: SebabGalatAngka, pesan: string): HasilUrai {
  return { ok: false, sebab, pesan };
}

const POLA_DESIMAL = /^(\d+)(?:[.,](\d))?$/;
const POLA_BANYAK_DESIMAL = /^\d+[.,]\d{2,}$/;
const POLA_NEGATIF = /^-\s*\d/;
const POLA_BULAT = /^\d+$/;

/** Teks bilangan Indonesia: titik ribuan, koma desimal ("1.080", "18,4"). */
export function formatAngka(nilai: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(nilai);
}

/**
 * Ukuran badan: kosong = `null` (belum diisi), selain itu angka 0 sampai UKURAN_MAKS dengan satu
 * desimal. Mengembalikan `ok: false` beserta pesan siap tampil bila tidak sah.
 */
export function uraiAngka(teks: string): HasilUrai {
  const bersih = teks.trim();
  if (bersih === "") return { ok: true, nilai: null };
  if (POLA_NEGATIF.test(bersih)) return galat("negatif", TEKS.dataSemester.galat.negatif);
  if (POLA_BANYAK_DESIMAL.test(bersih)) return galat("terlalu_banyak_desimal", TEKS.dataSemester.galat.terlaluBanyakDesimal);
  if (!POLA_DESIMAL.test(bersih)) return galat("bukan_angka", TEKS.dataSemester.galat.bukanAngka);
  const nilai = Number(bersih.replace(",", "."));
  if (nilai > UKURAN_MAKS) return galat("terlalu_besar", TEKS.dataSemester.galat.terlaluBesar(formatAngka(UKURAN_MAKS)));
  return { ok: true, nilai };
}

/**
 * Hari tidak hadir: kosong dibaca 0 (kolom NOT NULL bawaan 0), selain itu bilangan bulat 0 sampai
 * HARI_MAKS.
 */
export function uraiHari(teks: string): HasilUrai {
  const bersih = teks.trim();
  if (bersih === "") return { ok: true, nilai: 0 };
  if (POLA_NEGATIF.test(bersih)) return galat("negatif", TEKS.dataSemester.galat.negatif);
  if (!POLA_BULAT.test(bersih)) {
    return galat(POLA_DESIMAL.test(bersih) ? "bukan_bulat" : "bukan_angka", TEKS.dataSemester.galat.hariBukanBulat);
  }
  const nilai = Number(bersih);
  if (nilai > HARI_MAKS) return galat("terlalu_besar", TEKS.dataSemester.galat.hariTerlaluBesar(HARI_MAKS));
  return { ok: true, nilai };
}
