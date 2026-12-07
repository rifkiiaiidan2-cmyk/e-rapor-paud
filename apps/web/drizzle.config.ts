import { defineConfig } from "drizzle-kit";

/**
 * Konfigurasi drizzle-kit untuk PostgreSQL.
 * Perubahan skema SELALU lewat migrasi baru: `pnpm db:generate`, lalu `pnpm db:migrate`.
 * Jangan memakai `drizzle-kit push` (lihat docs/prd/Spesifikasi-teknis.md, Keamanan/operasional).
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./db/schema.ts",
  out: "./db/migrations",
  strict: true,
  verbose: true,
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor",
  },
});
