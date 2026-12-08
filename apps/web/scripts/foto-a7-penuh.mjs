#!/usr/bin/env node
/**
 * Foto A7 memakai tinggi halaman PENUH (tanpa batas 1600px) supaya seluruh formulir dan tombol
 * Simpan terlihat. Cookie sesi dibaca dari docs/kerja/.cookie-a7 (dibuat siapkan-foto-a7.mjs).
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const AKAR = resolve(dirname(dirname(fileURLToPath(import.meta.url))), "../..");
const DASAR = process.env.FOTO_URL ?? "http://localhost:3000";
const cookie = readFileSync(resolve(AKAR, "docs/kerja/.cookie-a7"), "utf8").trim();
const [nama, nilai] = [cookie.slice(0, cookie.indexOf("=")), cookie.slice(cookie.indexOf("=") + 1)];

const peramban = await chromium.launch();
for (const u of [
  { nama: "hp", width: 375, height: 812 },
  { nama: "laptop", width: 1280, height: 900 },
]) {
  const konteks = await peramban.newContext({ viewport: { width: u.width, height: u.height }, locale: "id-ID", timezoneId: "Asia/Bangkok" });
  await konteks.addCookies([{ name: nama, value: nilai, domain: "localhost", path: "/" }]);
  const halaman = await konteks.newPage();
  await halaman.goto(`${DASAR}/pengaturan`, { waitUntil: "networkidle" });
  const tinggi = await halaman.evaluate(() => document.documentElement.scrollHeight);
  const lebar = await halaman.evaluate(() => document.documentElement.scrollWidth);
  const berkas = resolve(AKAR, `docs/kerja/foto/pengaturan-penuh-${u.nama}.png`);
  await halaman.screenshot({ path: berkas, fullPage: true });
  console.log(`foto ${berkas} (${u.width}x${tinggi}) gulirMenyamping=${lebar > u.width}`);
  await konteks.close();
}
await peramban.close();
