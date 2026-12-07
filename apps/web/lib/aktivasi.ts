/**
 * Isian aktivasi token (M0 lalu M6-1 dan M6-2), disimpan sementara di perangkat.
 *
 * Server action `aktifkanToken` menerima data lembaga dan akun SEKALIGUS, sedangkan layarnya
 * dua langkah. Karena itu langkah 1 (data PAUD) disimpan di sessionStorage sampai langkah 2
 * selesai; token baru terpakai setelah akun dibuat (lihat catatan gambar M6-1).
 *
 * Bentuk lembaga mengikuti SkemaAktifkanToken di apps/web/server/layanan/token.ts.
 */
export const PROGRAM_PAUD = ["KB", "TK", "TPA", "SPS", "POS PAUD"] as const;
export type ProgramPaud = (typeof PROGRAM_PAUD)[number];

/** Kecamatan di Kota Cimahi (wilayah kerja aplikasi, PRD bagian Ruang lingkup). */
export const KECAMATAN_CIMAHI = ["Cimahi Utara", "Cimahi Tengah", "Cimahi Selatan"] as const;

export interface LembagaAktivasi {
  nama: string;
  program: ProgramPaud;
  npsn?: string;
  alamatJalan?: string;
  kecamatan?: string;
  namaKepala?: string;
}

export interface DataAktivasi {
  kode: string;
  lembaga: LembagaAktivasi;
}

const KUNCI = "erapor.aktivasi";

function sah(nilai: unknown): nilai is DataAktivasi {
  if (typeof nilai !== "object" || nilai === null) return false;
  const isi = nilai as { kode?: unknown; lembaga?: unknown };
  if (typeof isi.kode !== "string" || isi.kode.length === 0) return false;
  if (typeof isi.lembaga !== "object" || isi.lembaga === null) return false;
  const lembaga = isi.lembaga as { nama?: unknown; program?: unknown };
  return typeof lembaga.nama === "string" && typeof lembaga.program === "string";
}

/** Menyimpan isian langkah 1. Diam saja bila peramban menolak penyimpanan (mode privat). */
export function simpanDataAktivasi(data: DataAktivasi): void {
  try {
    sessionStorage.setItem(KUNCI, JSON.stringify(data));
  } catch {
    /* penyimpanan perangkat penuh atau diblokir: langkah 2 akan meminta mulai lagi */
  }
}

export function bacaDataAktivasi(): DataAktivasi | null {
  try {
    const mentah = sessionStorage.getItem(KUNCI);
    if (!mentah) return null;
    const nilai: unknown = JSON.parse(mentah);
    return sah(nilai) ? nilai : null;
  } catch {
    return null;
  }
}

export function hapusDataAktivasi(): void {
  try {
    sessionStorage.removeItem(KUNCI);
  } catch {
    /* tidak ada yang perlu dibersihkan */
  }
}
