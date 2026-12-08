#!/usr/bin/env node
/** Menghapus data palsu yang dibuat siapkan-foto-a7.mjs (lembaga, akun, token, anak, profil). */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
const AKAR_REPO = resolve(AKAR_APLIKASI, "../..");
nextEnv.loadEnvConfig(AKAR_REPO);

const lembagaId = readFileSync(resolve(AKAR_REPO, "docs/kerja/.lembaga-a7"), "utf8").trim();
const db = new Client({ connectionString: process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor" });
await db.connect();
const pengguna = await db.query("select user_id from member where organization_id = $1", [lembagaId]);
for (const id of pengguna.rows) {
  await db.query("delete from audit_logs where actor_user_id = $1", [id.user_id]);
}
await db.query("delete from audit_logs where institution_id = $1", [lembagaId]);
await db.query("delete from students where institution_id = $1", [lembagaId]);
await db.query("delete from access_tokens where institution_id = $1", [lembagaId]);
await db.query("delete from institution_profiles where institution_id = $1", [lembagaId]);
await db.query("delete from member where organization_id = $1", [lembagaId]);
await db.query("delete from organization where id = $1", [lembagaId]);
for (const id of pengguna.rows) {
  await db.query("delete from session where user_id = $1", [id.user_id]);
  await db.query("delete from account where user_id = $1", [id.user_id]);
  await db.query('delete from "user" where id = $1', [id.user_id]);
}
console.log("data foto A7 dihapus:", lembagaId);
await db.end();
