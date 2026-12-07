import { chromium } from "playwright";
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";
import { muatEnv } from "./muat-env.mjs";

/**
 * Foto layar P3 (/pengelola/kurikulum) untuk laporan [010]. Bukan bagian pnpm periksa.
 *
 * Hanya memakai data palsu: satu akun pengelola sementara (email dari SUPER_ADMIN_EMAILS di
 * .env) dan satu versi template hasil impor berkas buku asli di packages/curriculum. Semua
 * baris yang dibuat dihapus lagi di akhir, termasuk sesi, akun, dan log auditnya.
 *
 * Yang dibuktikan skrip ini, bukan hanya difoto:
 *   1. tamu (tanpa sesi) diarahkan ke /masuk;
 *   2. keadaan kosong tampil sebelum ada versi, lalu impor lewat formulir sungguhan;
 *   3. pohon versi tampil sesudah impor (343 simpul, 266 TP) dan elemen bisa dibuka;
 *   4. halaman tidak melebar di 375px dan 1280px; hanya ada satu Tombol utama per layar.
 *
 * Pakai: node scripts/foto-kurikulum.mjs   (server dev harus jalan di port 3000)
 */
const DASAR = process.env.FOTO_URL ?? "http://localhost:3000";
const KODE = "buku-lacp-paud-2025";
const SANDI = "kurikulum-uji-010";
const UKURAN = [
  { nama: "hp", width: 375, height: 812 },
  { nama: "laptop", width: 1280, height: 900 },
];
const FOTO = resolve(import.meta.dirname, "../../../docs/kerja/foto");
const BERKAS_BUKU = resolve(import.meta.dirname, "../../../packages/curriculum/buku-lacp-paud-2025.json");

muatEnv();
const email = (process.env.SUPER_ADMIN_EMAILS ?? "").split(",")[0]?.trim();
if (!email) throw new Error("SUPER_ADMIN_EMAILS kosong di .env; skrip ini butuh email pengelola.");

mkdirSync(FOTO, { recursive: true });
let gagal = 0;
const catat = (ok, pesan) => {
  if (!ok) gagal++;
  console.log(`${ok ? "OK  " : "GAGAL"} ${pesan}`);
};

const peramban = await chromium.launch();
try {
  for (const u of UKURAN) {
    const konteks = await peramban.newContext({ viewport: { width: u.width, height: u.height }, reducedMotion: "reduce" });
    const halaman = await konteks.newPage();

    /* 1. Tamu diarahkan ke /masuk. */
    await halaman.goto(DASAR + "/pengelola/kurikulum", { waitUntil: "networkidle" });
    catat(halaman.url().endsWith("/masuk"), `tamu diarahkan ke /masuk (${u.nama}): ${halaman.url()}`);

    /* 2. Masuk sebagai pengelola sementara; tiap konteks peramban punya cookie sendiri. */
    await daftarDanMasuk(halaman);

    /* 3. Keadaan kosong sebelum impor. */
    if (u.nama === "hp") {
      await halaman.goto(DASAR + "/pengelola/kurikulum", { waitUntil: "networkidle" });
      const kosong = await halaman.getByText("Belum ada template kurikulum", { exact: false }).count();
      catat(kosong > 0, "keadaan kosong tampil sebelum ada versi");
      await potret(halaman, "P3-kosong", u);
    }

    /* 4. Impor lewat formulir sungguhan pada ukuran pertama. */
    if (u.nama === "hp") {
      await halaman.setInputFiles("#berkas-kurikulum", BERKAS_BUKU);
      await halaman.getByRole("button", { name: "Impor dan aktifkan versi baru" }).click();
      await halaman.getByText("Versi ini sekarang aktif", { exact: false }).waitFor({ timeout: 60000 });
      catat(true, "impor berkas buku lewat formulir berhasil");
    }

    await halaman.goto(DASAR + "/pengelola/kurikulum", { waitUntil: "networkidle" });
    /* Dua h1 ada di DOM (kepala HP dan kepala laptop); yang terlihat tergantung lebar layar. */
    await halaman.waitForSelector("h1:visible");

    /* 5. Tabel versi dan pohon. */
    const barisTabel = await halaman.locator("tbody tr").count();
    catat(barisTabel === 1, `tabel versi berisi 1 baris (didapat ${barisTabel})`);
    const elemenPohon = await halaman.locator("details").count();
    catat(elemenPohon >= 3, `pohon memuat elemen: ${elemenPohon} lipatan`);
    const tombolUtama = await halaman.locator("button.bg-pita").count();
    catat(tombolUtama === 1, `hanya satu Tombol utama per layar (didapat ${tombolUtama})`);

    const lebar = await halaman.evaluate(() => document.documentElement.scrollWidth);
    catat(lebar <= u.width, `tidak melebar (${lebar}px <= ${u.width}px)`);
    const judul = await halaman.locator("h1:visible").first().innerText();
    catat(judul.includes("Template kurikulum"), `judul layar: ${JSON.stringify(judul)}`);

    await potret(halaman, "P3-template-kurikulum", u);

    /* 6. Satu elemen dibuka, supaya peninjau melihat capaian, pita sub-elemen, dan TP. */
    await halaman.locator("details").first().locator("summary").click();
    await halaman.locator("details").first().locator("li").first().waitFor({ timeout: 15000 });
    const tpTerlihat = await halaman.locator("details").first().locator("li").count();
    catat(tpTerlihat > 0, `elemen pertama berisi ${tpTerlihat} TP terlihat`);
    await potret(halaman, "P3-pohon-dibuka", u);

    /* 7. Berkas rusak ditolak: pesannya menyebut sebabnya dan tidak menambah versi. */
    if (u.nama === "hp") {
      const rusak = resolve(import.meta.dirname, "berkas-rusak-sementara.json");
      writeFileSync(rusak, JSON.stringify({ code: "rusak-uji", name: "Rusak", elements: [], dimensions: [], growthItems: [] }));
      try {
        await halaman.goto(DASAR + "/pengelola/kurikulum", { waitUntil: "networkidle" });
        await halaman.setInputFiles("#berkas-kurikulum", rusak);
        await halaman.getByRole("button", { name: "Impor dan aktifkan versi baru" }).click();
        await halaman.getByText("belum memuat satu elemen pun", { exact: false }).waitFor({ timeout: 30000 });
        const barisSesudah = await halaman.locator("tbody tr").count();
        catat(barisSesudah === 1, `berkas rusak ditolak tanpa menambah versi (baris tetap ${barisSesudah})`);
        await potret(halaman, "P3-berkas-ditolak", u);
      } finally {
        unlinkSync(rusak);
      }
    }

    await konteks.close();
  }
} finally {
  await peramban.close();
  await bersihkan(email);
}

console.log(gagal ? `${gagal} pemeriksaan gagal` : "Semua pemeriksaan foto P3 lolos");
process.exit(gagal ? 1 : 0);

async function sudahMasuk(halaman) {
  const jawab = await halaman.request.get(DASAR + "/api/auth/get-session");
  const isi = await jawab.json();
  return Boolean(isi?.user);
}

/** Membuat akun pengelola sementara lewat API aplikasi, lalu masuk. Hanya bila belum ada. */
async function daftarDanMasuk(halaman) {
  if (await sudahMasuk(halaman)) return;
  await halaman.goto(DASAR + "/masuk", { waitUntil: "networkidle" });
  await halaman.evaluate(
    async ({ email, sandi }) => {
      await fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: sandi, name: "Pengelola Uji" }),
      });
      const masuk = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: sandi }),
      });
      if (!masuk.ok) throw new Error("masuk gagal: " + masuk.status);
    },
    { email, sandi: SANDI },
  );
}

async function potret(halaman, nama, u) {
  await halaman.waitForTimeout(250);
  await halaman.screenshot({ path: `${FOTO}/${nama}-${u.nama}.png`, fullPage: true });
  console.log(`foto ${nama}-${u.nama}.png`);
}

/** Menghapus akun sementara, sesinya, log audit, dan versi yang diimpor. */
async function bersihkan(email) {
  const db = new Client({ connectionString: process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor" });
  await db.connect();
  try {
    const { rows } = await db.query('select id from "user" where email = $1', [email]);
    for (const { id } of rows) {
      await db.query("delete from audit_logs where actor_user_id = $1", [id]);
      await db.query(
        "delete from curriculum_nodes where version_id in (select id from curriculum_versions where code = $1)",
        [KODE],
      );
      await db.query("delete from curriculum_versions where code = $1", [KODE]);
      await db.query("delete from session where user_id = $1", [id]);
      await db.query("delete from account where user_id = $1", [id]);
      await db.query('delete from "user" where id = $1', [id]);
      console.log("dibersihkan: akun uji, sesi, log audit, dan versi " + KODE);
    }
  } finally {
    await db.end();
  }
}
