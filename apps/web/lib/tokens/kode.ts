import { randomInt } from "node:crypto";

/**
 * Kode token akses (PRD bagian Skema database):
 * 12 karakter huruf besar tanpa tanda hubung, alfabet tanpa O, 0, I, 1 supaya tidak salah baca
 * saat guru mengetik dari kartu token. 32^12 kemungkinan, cukup untuk token yang dibuat manual
 * oleh super admin.
 */
export const ALFABET_TOKEN = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const PANJANG_KODE = 12;

/** Membuat kode token baru yang acak (bukan berurutan, tidak bisa ditebak). */
export function buatKodeToken(panjang = PANJANG_KODE): string {
  let kode = "";
  for (let i = 0; i < panjang; i++) kode += ALFABET_TOKEN[randomInt(ALFABET_TOKEN.length)];
  return kode;
}

/**
 * Menyeragamkan kode yang diketik pengguna: huruf kecil jadi besar, spasi dan tanda hubung
 * dibuang (orang sering menyalin "ABCD-EFGH-JKLM"). Tidak mengubah huruf yang tidak ada
 * di alfabet: kode yang memuat O, 0, I, atau 1 tetap ditolak validator.
 */
export function normalisasiKode(mentah: string): string {
  return mentah
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, PANJANG_KODE);
}

/** Kode sah = panjang tepat 12 dan hanya memakai alfabet token. */
export function kodeSah(kode: string): boolean {
  if (kode.length !== PANJANG_KODE) return false;
  for (const huruf of kode) {
    if (!ALFABET_TOKEN.includes(huruf)) return false;
  }
  return true;
}

/** Jumlah karakter yang masih ditampilkan pada versi samaran. */
export const PANJANG_SAMARAN = 4;

/**
 * Versi samaran kode token untuk log dan pesan galat: 4 karakter pertama lalu "…".
 * Kode token adalah kunci akses satu PAUD; menyimpannya utuh di audit_logs berarti siapa pun
 * yang bisa membaca log bisa memakai token yang belum diaktifkan. Empat karakter awal cukup
 * untuk mencocokkan catatan dengan kartu token saat menelusuri masalah.
 *
 * Kode yang lebih pendek dari 4 karakter disamarkan seluruhnya supaya tidak ada kode utuh
 * yang lolos, dan kode kosong menghasilkan "…".
 */
export function samarkanKode(kode: string): string {
  const bersih = normalisasiKode(kode);
  if (bersih.length === 0) return "…";
  if (bersih.length <= PANJANG_SAMARAN) return "…";
  return `${bersih.slice(0, PANJANG_SAMARAN)}…`;
}
