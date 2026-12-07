import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";

/**
 * Foto layar M2 (/undangan/<id>) dan M6-2 (/aktivasi/akun) untuk laporan [008]. Bukan bagian
 * pnpm periksa. Undangan, lembaga, pengguna, dan token contoh dibuat di basis data lokal lalu
 * dihapus lagi di akhir (hanya data palsu). Tanpa baris token, PenjagaToken mengembalikan
 * /aktivasi/akun ke /aktivasi.
 *
 * Pakai: node scripts/foto-undangan.mjs   (server dev harus jalan di port 3000)
 */
const DASAR = "http://localhost:3000";
const KODE = "KLMNPQRSTUVW";
const UNDANGAN = "uji-undangan-t010";
const ORG = "uji-org-t010";
const PENGGUNA = "uji-pengguna-t010";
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
await bersihkan();
await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [
  PENGGUNA,
  "Ratna Dewi, S.Pd.",
  "ratna-uji@contoh.invalid",
]);
await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [ORG, "KB Tunas Melati", "uji-tunas-melati"]);
await db.query(
  "insert into invitation (id, organization_id, email, role, status, expires_at, inviter_id) values ($1, $2, $3, 'guru', 'pending', now() + interval '7 days', $4)",
  [UNDANGAN, ORG, "guru-uji@contoh.invalid", PENGGUNA],
);
await db.query("insert into access_tokens (code, intended_for, quota, status, created_by) values ($1, $2, 40, 'baru', $3)", [
  KODE,
  "KB Tunas Melati",
  PENGGUNA,
]);

/* Skrip dijalankan dari apps/web; foto ditulis ke docs/kerja/foto di akar repo. */
const FOTO = resolve(import.meta.dirname, "../../../docs/kerja/foto");
mkdirSync(FOTO, { recursive: true });
const peramban = await chromium.launch();
try {
  for (const u of UKURAN) {
    const konteks = await peramban.newContext({ viewport: { width: u.width, height: u.height }, reducedMotion: "reduce" });
    const halaman = await konteks.newPage();
    await halaman.goto(DASAR + "/masuk", { waitUntil: "networkidle" });
    await halaman.evaluate((v) => sessionStorage.setItem("erapor.aktivasi", v), SIMPANAN);
    const rute = [
      ["/undangan/" + UNDANGAN, "M2-undangan-berlaku"],
      ["/undangan/tidak-ada", "M2-undangan-tidak-ada"],
      ["/aktivasi/akun", "M6-2-akun"],
    ];
    for (const [rute_, nama] of rute) {
      await halaman.goto(DASAR + rute_, { waitUntil: "networkidle" });
      await halaman.waitForSelector("h1");
      await halaman.waitForTimeout(300);
      await halaman.screenshot({ path: `${FOTO}/${nama}-${u.nama}.png`, fullPage: true });
      const lebar = await halaman.evaluate(() => document.documentElement.scrollWidth);
      const judul = await halaman.locator("h1").first().innerText();
      console.log(nama, u.nama, halaman.url(), JSON.stringify(judul), lebar > u.width ? `MELEBAR ${lebar}` : "aman");
    }
    await konteks.close();
  }
} finally {
  await peramban.close();
  await bersihkan();
  await db.end();
}

async function bersihkan() {
  await db.query("delete from invitation where id = $1", [UNDANGAN]);
  await db.query("delete from access_tokens where code = $1", [KODE]);
  await db.query('delete from "user" where id = $1', [PENGGUNA]);
  await db.query("delete from organization where id = $1", [ORG]);
}
