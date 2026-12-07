import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";

/**
 * Foto layar alur aktivasi untuk laporan [005]. Bukan bagian pnpm periksa.
 * Token contoh dibuat di basis data lokal lalu dihapus lagi di akhir (hanya data palsu);
 * tanpa baris token, PenjagaToken mengembalikan M6-1 dan M6-2 ke /aktivasi.
 */
const DASAR = "http://localhost:3000";
const KODE = "KLMNPQRSTUVW";
const SIMPANAN = JSON.stringify({
  kode: KODE,
  lembaga: {
    nama: "KB Tunas Melati",
    program: "KB",
    npsn: "69912345",
    alamatJalan: "Jl. Kenanga No. 5, Cibabat, Cimahi Utara, Kota Cimahi 40513",
    kecamatan: "Cimahi Utara",
    namaKepala: "Ratna Dewi, S.Pd.",
  },
});
const UKURAN = [
  { nama: "hp", width: 375, height: 812 },
  { nama: "laptop", width: 1280, height: 900 },
];

const db = new Client({ connectionString: process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor" });
await db.connect();
await db.query("delete from access_tokens where code = $1", [KODE]);
await db.query(
  "insert into access_tokens (code, intended_for, quota, status, created_by) values ($1, $2, $3, 'baru', (select id from \"user\" limit 1))",
  [KODE, "KB Tunas Melati", 40],
);

/* Skrip dijalankan dari apps/web; foto ditulis ke docs/kerja/foto di akar repo. */
const FOTO = resolve(import.meta.dirname, "../../../docs/kerja/foto");
mkdirSync(FOTO, { recursive: true });
const peramban = await chromium.launch();
try {
  for (const u of UKURAN) {
    const konteks = await peramban.newContext({ viewport: { width: u.width, height: u.height }, reducedMotion: "reduce" });
    const halaman = await konteks.newPage();
    for (const [rute, nama] of [["/masuk", "masuk"], ["/aktivasi", "aktivasi"]]) {
      await halaman.goto(DASAR + rute, { waitUntil: "networkidle" });
      await halaman.screenshot({ path: `${FOTO}/${nama}-${u.nama}.png`, fullPage: true });
    }
    await halaman.goto(DASAR + "/masuk", { waitUntil: "networkidle" });
    await halaman.evaluate((v) => sessionStorage.setItem("erapor.aktivasi", v), SIMPANAN);
    for (const [rute, nama] of [["/aktivasi/data", "M6-1-data-paud"], ["/aktivasi/akun", "M6-2-akun"]]) {
      await halaman.goto(DASAR + rute, { waitUntil: "networkidle" });
      await halaman.waitForSelector("h1");
      await halaman.waitForTimeout(300);
      await halaman.screenshot({ path: `${FOTO}/${nama}-${u.nama}.png`, fullPage: true });
      const lebar = await halaman.evaluate(() => document.documentElement.scrollWidth);
      console.log(nama, u.nama, halaman.url(), lebar > u.width ? `MELEBAR ${lebar}` : "aman");
    }
    await konteks.close();
  }
} finally {
  await peramban.close();
  await db.query("delete from access_tokens where code = $1", [KODE]);
  await db.end();
}
