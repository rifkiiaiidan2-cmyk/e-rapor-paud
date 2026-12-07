#!/usr/bin/env node
/**
 * Foto layar untuk peninjauan.  pnpm foto /kelas /contoh/isi-rapor  [--url http://localhost:3000]
 *
 * Mengambil foto tiap rute di lebar HP (375) dan laptop (1280), tinggi dibatasi 1600px supaya
 * berkasnya kecil (peninjau membaca gambar, bukan kode). Hasil: docs/kerja/foto/<rute>-hp.png dan -laptop.png.
 * Butuh server dev berjalan (pnpm dev) dan paket playwright (sudah ada untuk tes).
 * Rute yang butuh masuk: set FOTO_COOKIE="nama=nilai" dari sesi akun contoh.
 * Di Windows tanpa Chromium Playwright: set FOTO_CHANNEL=msedge untuk memakai Edge yang terpasang.
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const arg = process.argv.slice(2);
const iUrl = arg.indexOf("--url");
const dasar = iUrl >= 0 ? arg[iUrl + 1] : process.env.FOTO_URL ?? "http://localhost:3000";
const rute = arg
  .filter((a, i) => !a.startsWith("--") && !(iUrl >= 0 && i === iUrl + 1))
  .map((a) => (a.startsWith("/") ? a : `/${a}`));
if (!rute.length) {
  console.log("Pakai: pnpm foto /rute-1 /rute-2");
  process.exit(1);
}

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
    for (const r of rute) {
      const berkas = `docs/kerja/foto/${r.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-") || "beranda"}-${u.nama}.png`;
      try {
        await halaman.goto(dasar + r, { waitUntil: "networkidle", timeout: 30000 });
        const tinggi = await halaman.evaluate(() => document.documentElement.scrollHeight);
        const lebarIsi = await halaman.evaluate(() => document.documentElement.scrollWidth);
        await halaman.screenshot({ path: berkas, clip: { x: 0, y: 0, width: u.width, height: Math.min(tinggi, 1600) } });
        const gulirSamping = lebarIsi > u.width ? `  PERINGATAN: halaman melebar ${lebarIsi}px (gulir menyamping)` : "";
        console.log(`foto  ${berkas}${gulirSamping}`);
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
