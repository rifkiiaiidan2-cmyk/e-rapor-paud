#!/usr/bin/env node
/**
 * Foto layar untuk peninjauan.  pnpm foto /kelas /contoh/isi-rapor  [--url http://localhost:3000]
 *                                                        [--penuh] [--sesi <berkas.json>]
 *
 * Mengambil foto tiap rute di lebar HP (375) dan laptop (1280). Hasil: docs/kerja/foto/<rute>-hp.png
 * dan -laptop.png, ditambah akhiran -penuh bila memakai --penuh.
 * Butuh server dev berjalan (pnpm dev) dan paket playwright (sudah ada untuk tes).
 *
 * Opsi:
 *   --penuh            tinggi halaman PENUH (tanpa batas 1600px), supaya formulir panjang dan
 *                      tombol Simpan di bawah ikut terfoto (dulu skrip foto-a7-penuh.mjs).
 *   --sesi <berkas>    berkas JSON berisi pasangan kunci -> nilai untuk sessionStorage, dipasang
 *                      sebelum halaman dibuka. Dipakai layar yang dijaga sessionStorage, mis.
 *                      /aktivasi/data dan /aktivasi/akun (docs/kerja/.sesi-foto.json).
 *
 * Rute yang butuh masuk: set FOTO_COOKIE="nama=nilai" (dari pnpm siapkan-foto, docs/kerja/.cookie-foto).
 * Di Windows tanpa Chromium Playwright: set FOTO_CHANNEL=msedge untuk memakai Edge yang terpasang.
 *
 * Layar baru TIDAK menambah skrip foto sendiri (butir tinjauan T-038): pakai pnpm siapkan-foto lalu
 * pnpm foto dengan opsi di atas.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";

const arg = process.argv.slice(2);
const iUrl = arg.indexOf("--url");
const iSesi = arg.indexOf("--sesi");
const dasar = iUrl >= 0 ? arg[iUrl + 1] : (process.env.FOTO_URL ?? "http://localhost:3000");
const penuh = arg.includes("--penuh");
const berkasSesi = iSesi >= 0 ? arg[iSesi + 1] : null;
const rute = arg
  .filter((a, i) => !a.startsWith("--") && !(iUrl >= 0 && i === iUrl + 1) && !(iSesi >= 0 && i === iSesi + 1))
  .map((a) => (a.startsWith("/") ? a : `/${a}`));
if (!rute.length) {
  console.log("Pakai: pnpm foto /rute-1 /rute-2 [--penuh] [--sesi docs/kerja/.sesi-foto.json]");
  process.exit(1);
}
if (iSesi >= 0 && !berkasSesi) {
  console.log("Opsi --sesi butuh berkas JSON, mis. --sesi docs/kerja/.sesi-foto.json");
  process.exit(1);
}

/** Isi sessionStorage yang dipasang sebelum setiap halaman dibuka (opsi --sesi). */
const sesi = berkasSesi ? JSON.parse(readFileSync(berkasSesi, "utf8")) : null;

const UKURAN = [
  { nama: "hp", width: 375, height: 812 },
  { nama: "laptop", width: 1280, height: 800 },
];

mkdirSync("docs/kerja/foto", { recursive: true });
const peramban = await chromium.launch(process.env.FOTO_CHANNEL ? { channel: process.env.FOTO_CHANNEL } : {});
let gagal = 0;
try {
  for (const u of UKURAN) {
    const konteks = await peramban.newContext({ viewport: { width: u.width, height: u.height }, deviceScaleFactor: 1, reducedMotion: "reduce" });
    if (process.env.FOTO_COOKIE) {
      const [nama, ...nilai] = process.env.FOTO_COOKIE.split("=");
      await konteks.addCookies([{ name: nama, value: nilai.join("="), url: dasar }]);
    }
    const halaman = await konteks.newPage();
    if (sesi) {
      /* addInitScript berjalan di setiap navigasi, jadi nilai sesi tidak hilang saat pindah rute. */
      await halaman.addInitScript((isi) => {
        for (const [kunci, nilai] of Object.entries(isi)) sessionStorage.setItem(kunci, nilai);
      }, sesi);
    }
    for (const r of rute) {
      const nama = r.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-") || "beranda";
      const berkas = `docs/kerja/foto/${nama}${penuh ? "-penuh" : ""}-${u.nama}.png`;
      try {
        await halaman.goto(dasar + r, { waitUntil: "networkidle", timeout: 30000 });
        const tinggi = await halaman.evaluate(() => document.documentElement.scrollHeight);
        const lebarIsi = await halaman.evaluate(() => document.documentElement.scrollWidth);
        if (penuh) {
          await halaman.screenshot({ path: berkas, fullPage: true });
        } else {
          await halaman.screenshot({ path: berkas, clip: { x: 0, y: 0, width: u.width, height: Math.min(tinggi, 1600) } });
        }
        const gulirSamping = lebarIsi > u.width ? `  PERINGATAN: halaman melebar ${lebarIsi}px (gulir menyamping)` : "";
        console.log(`foto  ${berkas} (${u.width}x${penuh ? tinggi : Math.min(tinggi, 1600)})${gulirSamping}`);
        if (gulirSamping) gagal++;
      } catch (e) {
        gagal++;
        console.log(`GAGAL ${r} (${u.nama}): ${String(e.message).split("\n")[0]}`);
      }
    }
    await konteks.close();
  }
} finally {
  await peramban.close();
}
process.exit(gagal ? 1 : 0);
