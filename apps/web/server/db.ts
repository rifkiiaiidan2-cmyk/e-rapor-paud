import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

/**
 * Koneksi pemilik basis data (DATABASE_URL). Pool dibuat sekali dan dipakai ulang saat
 * pengembangan (hot reload Next.js tidak menumpuk koneksi).
 *
 * Sejak L04-2 koneksi ini BUKAN yang dipakai layanan web: ia pemilik tabel dan superuser, jadi
 * melewati RLS. Yang dipakai web adalah dbApp dan dbPlatform di bawah.
 *
 * DATABASE_URL dibaca dari .env (lihat .env.example). Di CI nilainya dari variabel lingkungan.
 */
export const URL_DATABASE = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";

/**
 * Dua peran basis data aplikasi (Rancangan L04-1, migrasi 0006; dipakai sejak L04-2). Nilai
 * bawaannya sama dengan scripts/konstanta.ts.
 *   erapor_app       tunduk RLS: tanpa konteks lembaga, tidak melihat baris apa pun.
 *   erapor_platform  BYPASSRLS: pengelola platform dan aktivasi token.
 */
export const URL_DATABASE_APP =
  process.env.DATABASE_URL_APP ?? "postgres://erapor_app:erapor_app@localhost:5432/erapor";

export const URL_DATABASE_PLATFORM =
  process.env.DATABASE_URL_PLATFORM ?? "postgres://erapor_platform:erapor_platform@localhost:5432/erapor";

const simpananGlobal = globalThis as unknown as { __eraporPool?: Pool };

export const pool: Pool = simpananGlobal.__eraporPool ?? new Pool({ connectionString: URL_DATABASE, max: 10 });
if (process.env.NODE_ENV !== "production") simpananGlobal.__eraporPool = pool;

export const db = drizzle(pool, { schema });

/**
 * Koneksi proses web SESUDAH L04-2 (Rancangan L04-2 bagian A).
 *
 * `db` di atas tetap koneksi pemilik: ia dipakai migrasi, perkakas tes (db/uji.ts), dan skrip.
 * Proses web memakai dua koneksi peran di bawah, dan setiap kueri berlembaga berjalan di dalam
 * denganLembaga() (server/rls.ts) supaya kebijakan RLS tahu lembaga mana yang sedang dibuka.
 *
 *   dbApp       erapor_app. Bawaan untuk layanan dan pembacaan sesi. Tanpa konteks lembaga ia
 *               melihat NOL baris, bukan semua baris: kueri yang lupa dipasangi konteks gagal
 *               tertutup, bukan bocor.
 *   dbPlatform  erapor_platform. Melewati RLS, jadi HANYA untuk yang memang lintas lembaga:
 *               keanggotaan Better Auth saat membangun sesi, token, dan impor kurikulum.
 *
 * Keduanya pool kecil dengan penyimpanan global yang sama seperti `pool`, supaya hot reload
 * Next.js tidak menumpuk koneksi.
 */
const simpananPeran = globalThis as unknown as { __eraporPoolApp?: Pool; __eraporPoolPlatform?: Pool };

export const poolApp: Pool = simpananPeran.__eraporPoolApp ?? new Pool({ connectionString: URL_DATABASE_APP, max: 10 });
export const poolPlatform: Pool =
  simpananPeran.__eraporPoolPlatform ?? new Pool({ connectionString: URL_DATABASE_PLATFORM, max: 4 });
if (process.env.NODE_ENV !== "production") {
  simpananPeran.__eraporPoolApp = poolApp;
  simpananPeran.__eraporPoolPlatform = poolPlatform;
}

export const dbApp = drizzle(poolApp, { schema });
export const dbPlatform = drizzle(poolPlatform, { schema });

export type BasisData = typeof db;

/**
 * Klien di dalam db.transaction(). API kuerinya sama dengan BasisData, hanya saja semua
 * perintah ikut satu transaksi. Dipakai layanan yang menerima `db` dari pemanggil (mis. tes).
 */
export type Transaksi = Parameters<Parameters<BasisData["transaction"]>[0]>[0];

/** BasisData atau Transaksi: keduanya bisa menjalankan select/insert/update/delete. */
export type PangkalanData = BasisData | Transaksi;
