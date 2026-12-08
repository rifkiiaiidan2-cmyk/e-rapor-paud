import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { URL_DATABASE_APP_BAWAAN, URL_DATABASE_BAWAAN, URL_DATABASE_PLATFORM_BAWAAN } from "@/scripts/konstanta";

/**
 * Koneksi basis data proses web (Rancangan L04-2 bagian C).
 *
 * Proses web TIDAK lagi punya koneksi pemilik tabel. Sejak bagian C:
 *
 *   db          erapor_app, pemilik kebijakan RLS (migrasi 0006). Ini koneksi BAWAAN seluruh
 *               layanan dan pembacaan sesi. Tanpa konteks lembaga ia melihat NOL baris, bukan
 *               semua baris: kueri berlembaga yang lupa dibungkus denganLembaga() gagal
 *               tertutup, bukan bocor. Konteksnya dipasang denganLembaga() (server/rls.ts).
 *   dbPlatform  erapor_platform, BYPASSRLS. HANYA untuk yang memang lintas lembaga: token
 *               (termasuk aktivasi tanpa sesi) dan impor kurikulum.
 *
 * Koneksi pemilik (DATABASE_URL) kini hanya hidup di perkakas tes (db/uji.ts, ekspor untuk fixture)
 * dan di skrip Node; URL-nya tetap diekspor di sini karena keduanya membacanya dari sini.
 *
 * Kedua pool disimpan di globalThis supaya hot reload Next.js tidak menumpuk koneksi.
 */

/** URL pemilik tabel: migrasi, perkakas tes, dan skrip. BUKAN untuk proses web. */
export const URL_DATABASE = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;

/**
 * Dua peran basis data aplikasi (Rancangan L04-1, migrasi 0006; dipakai sejak L04-2). Nilai
 * bawaannya dari scripts/konstanta.ts, satu sumber dengan skrip dan tes.
 */
export const URL_DATABASE_APP = process.env.DATABASE_URL_APP ?? URL_DATABASE_APP_BAWAAN;

export const URL_DATABASE_PLATFORM =
  process.env.DATABASE_URL_PLATFORM ?? URL_DATABASE_PLATFORM_BAWAAN;

const simpanan = globalThis as unknown as { __eraporPoolApp?: Pool; __eraporPoolPlatform?: Pool };

export const poolApp: Pool =
  simpanan.__eraporPoolApp ?? new Pool({ connectionString: URL_DATABASE_APP, max: 10 });
export const poolPlatform: Pool =
  simpanan.__eraporPoolPlatform ?? new Pool({ connectionString: URL_DATABASE_PLATFORM, max: 3 });
if (process.env.NODE_ENV !== "production") {
  simpanan.__eraporPoolApp = poolApp;
  simpanan.__eraporPoolPlatform = poolPlatform;
}

/** Koneksi bawaan proses web: erapor_app, tunduk RLS. */
export const db = drizzle(poolApp, { schema });

/**
 * Nama lain untuk objek yang SAMA dengan `db`. Dipertahankan supaya maksud "koneksi aplikasi,
 * bukan koneksi pemilik" tetap terbaca di tempat pemakaian dan supaya pemanggil lama tidak pecah.
 */
export const dbApp = db;

/** Koneksi lintas lembaga (BYPASSRLS). Lihat daftar pemakaian yang diizinkan di kepala berkas. */
export const dbPlatform = drizzle(poolPlatform, { schema });

export type BasisData = typeof db;

/**
 * Klien di dalam db.transaction(). API kuerinya sama dengan BasisData, hanya saja semua
 * perintah ikut satu transaksi. Dipakai layanan yang menerima `db` dari pemanggil (mis. tes).
 */
export type Transaksi = Parameters<Parameters<BasisData["transaction"]>[0]>[0];

/** BasisData atau Transaksi: keduanya bisa menjalankan select/insert/update/delete. */
export type PangkalanData = BasisData | Transaksi;
