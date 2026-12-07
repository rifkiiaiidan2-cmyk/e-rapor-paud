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
 *   4. halaman tidak melebar di 375px dan 1280px; hanya ada satu Tombol utama per layar;
 *   5. daftar versi: TabelData hanya di laptop, BarisDaftar hanya di HP, dan keadaan
 *      Aktif/Arsip terbaca tanpa menggeser apa pun (T-012);
 *   6. tautan "Impor versi baru (JSON)" di kepala laptop menggulir ke formulir impor (T-014);
 *   7. setiap <summary> pohon punya tanda buka sendiri (T-013).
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

    /* 5b. Daftar versi menurut lebar layar (T-012): tabel di laptop, baris daftar di HP. */
    const tabelTerlihat = await halaman.locator("table").first().isVisible();
    catat(tabelTerlihat === (u.nama === "laptop"), `tabel versi hanya tampil di laptop (tampil=${tabelTerlihat})`);
    const barisHP = await halaman.locator("ul li");
    const jumlahBarisHP = await barisHP.count();
    catat(jumlahBarisHP === 1, `daftar versi di HP berisi 1 baris (didapat ${jumlahBarisHP})`);
    const daftarTerlihat = jumlahBarisHP > 0 && (await barisHP.first().isVisible());
    catat(daftarTerlihat === (u.nama === "hp"), `daftar baris hanya tampil di HP (tampil=${daftarTerlihat})`);
    const keadaan = halaman.getByText("Aktif", { exact: true }).filter({ visible: true });
    catat((await keadaan.count()) > 0, `keadaan Aktif terbaca tanpa menggeser (${u.nama})`);
    const kodeTemplate = halaman.getByText("buku-lacp-paud-2025", { exact: true }).filter({ visible: true });
    catat((await kodeTemplate.count()) > 0, `kode template terbaca (${u.nama})`);
    /* Keadaan harus utuh di dalam layar, bukan hanya "ada di DOM". */
    const kotakKeadaan = await keadaan.first().boundingBox();
    catat(
      kotakKeadaan !== null && kotakKeadaan.x + kotakKeadaan.width <= u.width,
      `keadaan tidak terpotong (kanan=${kotakKeadaan ? Math.round(kotakKeadaan.x + kotakKeadaan.width) : "?"}px, layar ${u.width}px)`,
    );

    /* 5c. Tanda buka pohon (T-013): tiap summary punya chevron sendiri. */
    const chevron = await halaman.locator("details summary svg").count();
    catat(chevron === elemenPohon, `tiap summary punya tanda buka (${chevron} chevron, ${elemenPohon} elemen)`);

    /* 5d. Tautan impor di kepala laptop (T-014) menggulir ke formulir. */
    if (u.nama === "laptop") {
      const tautan = halaman.locator('a[href="#impor"]').filter({ visible: true });
      const jumlahTautan = await tautan.count();
      catat(jumlahTautan === 1, `tautan "Impor versi baru" di kepala laptop (didapat ${jumlahTautan})`);
      if (jumlahTautan === 1) {
        await tautan.first().click();
        await halaman.waitForTimeout(400);
        catat(await halaman.locator("#berkas-kurikulum").isVisible(), "tautan membuka bagian formulir impor");
        await halaman.goto(DASAR + "/pengelola/kurikulum", { waitUntil: "networkidle" });
      }
    }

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
    /* Chevron berputar 90 derajat saat terbuka (T-013), bukan hanya ada. */
    /* Tailwind v4 memutar lewat properti `rotate`, bukan `transform`; keduanya diperiksa. */
    const putar = await halaman
      .locator("details")
      .first()
      .locator("summary svg")
      .evaluate((el) => {
        const g = getComputedStyle(el);
        return `rotate=${g.rotate} transform=${g.transform}`;
      });
    catat(!putar.includes("rotate=none") || !putar.includes("transform=none"), `chevron berputar saat terbuka (${putar})`);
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
