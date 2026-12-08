#!/usr/bin/env node
/**
 * Menerapkan migrasi Drizzle ke PostgreSQL:  pnpm db:migrate
 *
 * Memakai db/migrations/ (hasil `pnpm db:generate`). Tidak ada `push`: skema hanya
 * berubah lewat migrasi yang tercatat. Aman dijalankan berulang (drizzle melacak yang sudah jalan).
 *
 * Sesudah migrasi, kata sandi peran erapor_app dan erapor_platform dipasang dari DATABASE_URL_APP
 * dan DATABASE_URL_PLATFORM (Rancangan L04-1). Migrasi hanya membuat perannya; kata sandinya tidak
 * pernah ditulis di berkas migrasi.
 */
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  URL_DATABASE_APP_BAWAAN,
  URL_DATABASE_BAWAAN,
  URL_DATABASE_PLATFORM_BAWAAN,
} from "./konstanta.ts";
import { muatEnv } from "./muat-env.mjs";

muatEnv();
const AKAR = dirname(dirname(fileURLToPath(import.meta.url)));
const FOLDER = join(AKAR, "db", "migrations");

const { drizzle } = await import("drizzle-orm/node-postgres");
const { migrate } = await import("drizzle-orm/node-postgres/migrator");
const { Pool } = await import("pg");
const { aturSandiPeran } = await import("./peran-db.ts");

const url = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;
const urlApp = process.env.DATABASE_URL_APP ?? URL_DATABASE_APP_BAWAAN;
const urlPlatform = process.env.DATABASE_URL_PLATFORM ?? URL_DATABASE_PLATFORM_BAWAAN;
if (!existsSync(FOLDER)) {
  console.log("Belum ada db/migrations/. Jalankan `pnpm db:generate` setelah db/schema.ts diisi.");
  process.exit(0);
}

const pool = new Pool({ connectionString: url });
try {
  await migrate(drizzle(pool), { migrationsFolder: FOLDER });
  await aturSandiPeran(pool, urlApp, urlPlatform);
  console.log("Migrasi selesai. Kata sandi peran erapor_app dan erapor_platform dipasang.");
} finally {
  await pool.end();
}
