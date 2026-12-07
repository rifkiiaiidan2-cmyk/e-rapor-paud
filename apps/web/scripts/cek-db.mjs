#!/usr/bin/env node
/**
 * Uji koneksi PostgreSQL dari aplikasi:  pnpm db:cek
 * Membaca DATABASE_URL dari .env (atau lingkungan proses), menyambung dengan pg,
 * lalu menampilkan versi server dan basis data yang sedang dipakai. Exit 1 bila gagal.
 */
import { muatEnv, URL_DATABASE_BAWAAN } from "./muat-env.mjs";

muatEnv();
const url = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;
const { Client } = await import("pg");

const klien = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
try {
  await klien.connect();
  const { rows } = await klien.query("select current_database() as db, version() as versi");
  const db = rows[0]?.db ?? "?";
  const versi = String(rows[0]?.versi ?? "").split(",")[0];
  console.log(`Tersambung ke PostgreSQL: basis data "${db}"`);
  console.log(versi);
  await klien.end();
  process.exit(0);
} catch (galat) {
  console.log(`Gagal menyambung ke PostgreSQL: ${galat instanceof Error ? galat.message : String(galat)}`);
  console.log("Pastikan Docker Desktop menyala dan `docker compose up -d` sudah dijalankan.");
  process.exit(1);
}
