/**
 * Isian aktivasi token (M0 lalu M6-1 dan M6-2), disimpan sementara di perangkat.
 *
 * Server action `aktifkanToken` menerima data lembaga dan akun SEKALIGUS, sedangkan layarnya
 * dua langkah. Karena itu langkah 1 (data PAUD) disimpan di sessionStorage sampai langkah 2
 * selesai; token baru terpakai setelah akun dibuat (lihat catatan gambar M6-1).
 *
 * Kode token JUGA disimpan di sini, tidak pernah di URL. Alasannya: alamat halaman tersimpan
 * di riwayat peramban, log server, dan ikut terkirim di header Referer ke situs lain, sehingga
 * kode yang masih berlaku bisa terbaca orang lain. Halaman /aktivasi/data dan /aktivasi/akun
 * membacanya dari perangkat lalu memeriksanya ulang ke server (`cekTokenAction`), dan
 * `aktifkanToken` di server tetap memeriksa kode sekali lagi saat akun dibuat.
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

/** Bentuk mentah di perangkat: kode boleh ada tanpa data lembaga (baru lolos M0). */
interface SimpananMentah {
  kode?: unknown;
  lembaga?: unknown;
}

function bacaMentah(): SimpananMentah | null {
  try {
    const mentah = sessionStorage.getItem(KUNCI);
    if (!mentah) return null;
    const nilai: unknown = JSON.parse(mentah);
    return typeof nilai === "object" && nilai !== null ? (nilai as SimpananMentah) : null;
  } catch {
    return null;
  }
}

function tulisMentah(nilai: SimpananMentah): void {
  try {
    sessionStorage.setItem(KUNCI, JSON.stringify(nilai));
  } catch {
    /* penyimpanan perangkat penuh atau diblokir: halaman berikutnya meminta mulai lagi */
  }
}

/**
 * Menyimpan kode token yang baru lolos pemeriksaan di M0, supaya halaman berikutnya tidak
 * perlu membawanya di URL. Isian lembaga yang sudah ada dipertahankan (mis. pengguna kembali
 * ke M0 lalu memasukkan kode lain).
 */
export function simpanKodeAktivasi(kode: string): void {
  const mentah = bacaMentah();
  tulisMentah({ ...mentah, kode: kode.trim() });
}

/** Membaca kode token dari perangkat; null bila belum pernah lolos M0 di tab ini. */
export function bacaKodeAktivasi(): string | null {
  const kode = bacaMentah()?.kode;
  return typeof kode === "string" && kode.length > 0 ? kode : null;
}

/** Menyimpan isian langkah 1. Diam saja bila peramban menolak penyimpanan (mode privat). */
export function simpanDataAktivasi(data: DataAktivasi): void {
  tulisMentah({ kode: data.kode, lembaga: data.lembaga });
}

/** Membaca isian langkah 1 beserta kodenya; null bila belum diisi atau bentuknya rusak. */
export function bacaDataAktivasi(): DataAktivasi | null {
  const nilai = bacaMentah();
  return nilai !== null && sah(nilai) ? nilai : null;
}

export function hapusDataAktivasi(): void {
  try {
    sessionStorage.removeItem(KUNCI);
  } catch {
    /* tidak ada yang perlu dibersihkan */
  }
}
