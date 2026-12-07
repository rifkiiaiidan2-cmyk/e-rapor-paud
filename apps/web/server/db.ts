import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

/**
 * Satu koneksi PostgreSQL untuk seluruh proses web. Pool dibuat sekali dan dipakai ulang
 * saat pengembangan (hot reload Next.js tidak menumpuk koneksi).
 *
 * DATABASE_URL dibaca dari .env (lihat .env.example). Di CI nilainya dari variabel lingkungan.
 */
export const URL_DATABASE = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";

const simpananGlobal = globalThis as unknown as { __eraporPool?: Pool };

export const pool: Pool = simpananGlobal.__eraporPool ?? new Pool({ connectionString: URL_DATABASE, max: 10 });
if (process.env.NODE_ENV !== "production") simpananGlobal.__eraporPool = pool;

export const db = drizzle(pool, { schema });

export type BasisData = typeof db;

/**
 * Klien di dalam db.transaction(). API kuerinya sama dengan BasisData, hanya saja semua
 * perintah ikut satu transaksi. Dipakai layanan yang menerima `db` dari pemanggil (mis. tes).
 */
export type Transaksi = Parameters<Parameters<BasisData["transaction"]>[0]>[0];

/** BasisData atau Transaksi: keduanya bisa menjalankan select/insert/update/delete. */
export type PangkalanData = BasisData | Transaksi;
