#!/usr/bin/env node
/**
 * Menerapkan migrasi Drizzle ke PostgreSQL:  pnpm db:migrate
 *
 * Memakai db/migrations/ (hasil `pnpm db:generate`). Tidak ada `push`: skema hanya
 * berubah lewat migrasi yang tercatat. Aman dijalankan berulang (drizzle melacak yang sudah jalan).
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { muatEnv, URL_DATABASE_BAWAAN } from "./muat-env.mjs";

muatEnv();
const AKAR = dirname(dirname(fileURLToPath(import.meta.url)));
const FOLDER = join(AKAR, "db", "migrations");

const { drizzle } = await import("drizzle-orm/node-postgres");
const { migrate } = await import("drizzle-orm/node-postgres/migrator");
const { Pool } = await import("pg");

const url = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;
if (!existsSync(FOLDER)) {
  console.log("Belum ada db/migrations/. Jalankan `pnpm db:generate` setelah db/schema.ts diisi.");
  process.exit(0);
}

const pool = new Pool({ connectionString: url });
try {
  await migrate(drizzle(pool), { migrationsFolder: FOLDER });
  console.log("Migrasi selesai.");
} finally {
  await pool.end();
}
