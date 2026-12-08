/**
 * Nilai tetap tentang lembaga yang dipakai layar DAN server.
 *
 * Tempatnya di lib/, bukan di server/layanan/lembaga.ts, karena komponen klien (formulir A7)
 * juga membutuhkannya. Mengimpor nilai dari layanan server ke komponen "use client" menarik
 * seluruh rantai server (drizzle, pg) ke bundel peramban dan membuat halaman gagal dimuat
 * ("Module not found: Can't resolve 'dns'").
 */

/** Program PAUD yang dikenal; sama dengan check institution_profiles_program_check. */
export const PROGRAM_PAUD = ["KB", "TK", "TPA", "SPS", "POS PAUD"] as const;
export type ProgramPaud = (typeof PROGRAM_PAUD)[number];

/** Ukuran kertas cetak; sama dengan check institution_profiles_paper_size_check. */
export const UKURAN_KERTAS = ["A4", "F4"] as const;
export type UkuranKertas = (typeof UKURAN_KERTAS)[number];

/** Apakah nilai dari database/klien termasuk program yang dikenal. */
export function programSah(nilai: string): nilai is ProgramPaud {
  return (PROGRAM_PAUD as readonly string[]).includes(nilai);
}

/** Apakah nilai dari database/klien termasuk ukuran kertas yang dikenal. */
export function ukuranKertasSah(nilai: string): nilai is UkuranKertas {
  return (UKURAN_KERTAS as readonly string[]).includes(nilai);
}
