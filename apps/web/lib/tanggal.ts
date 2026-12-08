/**
 * Tanggal "hari ini" menurut WIB (Asia/Jakarta, UTC+7).
 *
 * Butir tinjauan T-037: sebelumnya "hari ini" dihitung dari UTC (new Date().toISOString().slice(0, 10)).
 * Cimahi memakai WIB, jadi antara pukul 00.00 dan 06.59 WIB tanggal UTC masih KEMARIN: semester
 * berjalan, batas tahun ajaran impor, dan pemeriksaan tanggal lahir bergeser 7 jam.
 *
 * Aturan pemakaian:
 *   - hariIni()      untuk membandingkan dengan kolom date (mulai/selesai semester, tanggal lahir).
 *   - tanggalWib(d)  untuk mengubah TIMESTAMP (Date dari basis data) menjadi tanggal WIB.
 * Jangan pakai toISOString() untuk keperluan ini; itu UTC. Hitungan kolom date murni (mis.
 * menambah hari pada tanggal ISO di lib/impor/anak.ts dan server/layanan/akademik.ts) tetap benar
 * dalam UTC dan TIDAK memakai berkas ini.
 *
 * Mulai langkah 5 (simpan ceklis, batas refleksi, tanggal cetak) wajib memakai berkas ini.
 */

/** Zona waktu lembaga: Kota Cimahi memakai WIB, tanpa musim panas, jadi tetap UTC+7 sepanjang tahun. */
export const ZONA_WAKTU = "Asia/Jakarta";

/*
 * en-CA memformat tanggal sebagai YYYY-MM-DD, bentuk yang sama dengan kolom date PostgreSQL,
 * sehingga hasilnya bisa dibandingkan langsung sebagai teks tanpa mengubah tipe.
 */
const FORMAT_TANGGAL = new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_WAKTU });

/** Waktu tertentu sebagai tanggal WIB 'YYYY-MM-DD'. */
export function tanggalWib(waktu: Date): string {
  return FORMAT_TANGGAL.format(waktu);
}

/** Tanggal hari ini menurut WIB, 'YYYY-MM-DD'. */
export function hariIni(): string {
  return tanggalWib(new Date());
}
