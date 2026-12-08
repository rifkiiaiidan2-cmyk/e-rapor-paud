#!/usr/bin/env node
/**
 * Menyiapkan data palsu + cookie sesi untuk foto layar A7.  node apps/web/scripts/siapkan-foto-a7.mjs
 *
 * Dipakai bersama `pnpm foto /pengaturan` (lihat docs/kerja/foto/): skrip ini membuat SATU lembaga
 * palsu beserta akun admin, profil lembaga, token aktif, dan beberapa anak (supaya bilah kuota
 * punya angka), lalu masuk lewat layar masuk dan menulis cookie sesinya ke docs/kerja/.cookie-a7
 * dalam bentuk "nama=nilai" untuk FOTO_COOKIE.
 *
 * Hanya data palsu. Hapus lagi dengan: node apps/web/scripts/bersihkan-foto-a7.mjs
 */
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { chromium } from "playwright";

const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
const AKAR_REPO = resolve(AKAR_APLIKASI, "../..");
nextEnv.loadEnvConfig(AKAR_REPO);

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const DASAR = process.env.FOTO_URL ?? "http://localhost:3000";
const SANDI = "foto-a7-2026";

const db = new Client({ connectionString: URL_DB });
await db.connect();
const { hashPassword } = await import("better-auth/crypto");

const lembagaId = randomUUID();
const adminId = randomUUID();
const email = `admin-a7-${randomUUID().slice(0, 8)}@example.invalid`;

await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [lembagaId, "KB Tunas Melati", `foto-${lembagaId.slice(0, 8)}`]);
await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Yuli Astuti", email]);
await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
  randomUUID(),
  adminId,
  adminId,
  await hashPassword(SANDI),
]);
/* Satu peran saja: akun dua peran diarahkan ke /pilih-peran lebih dulu dan tidak perlu difoto. */
await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
  randomUUID(),
  lembagaId,
  adminId,
]);
await db.query(
  `insert into institution_profiles
     (institution_id, program, npsn, address_street, address_village, address_district, address_city, address_province, phone, head_name, paper_size, duplex, reflection_deadline_days, data_agreement_at)
   values ($1, 'KB', '69912345', 'Jl. Kenanga No. 5', 'Cibabat', 'Cimahi Utara', 'Kota Cimahi', 'Jawa Barat', '0812-3456-7890', 'Ratna Dewi, S.Pd.', 'A4', false, 7, $2)`,
  [lembagaId, new Date("2025-07-12T00:00:00Z")],
);
await db.query(
  "insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, 40, 'aktif', $4, $5)",
  [randomUUID(), lembagaId, `TMLT${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`, adminId, new Date("2025-07-15T00:00:00Z")],
);

/* Tiga puluh tiga anak supaya bilah kuota berbunyi "33 dari 40 anak terpakai · sisa 7" seperti gambar A7. */
for (let i = 1; i <= 33; i += 1) {
  await db.query(
    "insert into students (id, institution_id, full_name, nickname, birth_date, sex) values ($1, $2, $3, $4, $5, $6)",
    [randomUUID(), lembagaId, `Anak Palsu ${String(i).padStart(2, "0")}`, `Anak${i}`, "2021-04-12", i % 2 === 0 ? "P" : "L"],
  );
}

const peramban = await chromium.launch(process.env.FOTO_CHANNEL ? { channel: process.env.FOTO_CHANNEL } : {});
let cookie = "";
try {
  const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 }, locale: "id-ID", timezoneId: "Asia/Bangkok" });
  const halaman = await konteks.newPage();
  await halaman.goto(`${DASAR}/masuk`, { waitUntil: "networkidle" });
  await halaman.getByRole("textbox", { name: /^Email/ }).fill(email);
  await halaman.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
  await halaman.getByRole("button", { name: "Masuk" }).click();
  await halaman.waitForURL(/\/kelas-anak$/, { timeout: 30_000 });
  const semua = await konteks.cookies();
  const sesi = semua.find((c) => c.name.includes("session_token")) ?? semua[0];
  cookie = `${sesi.name}=${sesi.value}`;
  await konteks.close();
} finally {
  await peramban.close();
}

mkdirSync(resolve(AKAR_REPO, "docs/kerja"), { recursive: true });
writeFileSync(resolve(AKAR_REPO, "docs/kerja/.cookie-a7"), cookie);
writeFileSync(resolve(AKAR_REPO, "docs/kerja/.lembaga-a7"), lembagaId);
console.log("lembaga uji:", lembagaId);
console.log("cookie ditulis ke docs/kerja/.cookie-a7");
await db.end();
