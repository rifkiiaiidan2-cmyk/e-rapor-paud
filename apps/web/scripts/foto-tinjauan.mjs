#!/usr/bin/env node
/**
 * Foto layar A1, A2, dialog "Atur guru kelas", A5, dan A6 untuk peninjauan butir T-025/T-026/T-027.
 * node scripts/foto-tinjauan.mjs        (server dev harus menyala di localhost:3000)
 *
 * Menyiapkan SATU lembaga palsu beserta akun admin, tahun ajaran, tiga kelas, wali kelas, dua
 * guru, dan delapan anak palsu langsung di PostgreSQL, masuk lewat layar masuk, lalu mengambil
 * foto tiap layar di lebar HP (375) dan laptop (1280). Hasil: docs/kerja/foto/<nama>-hp.png dan
 * -laptop.png di akar repo. Data palsu dihapus lagi di akhir.
 *
 * Kerangka dan pembersihannya meminjam scripts/foto-langkah4.mjs. Hanya data palsu: nama anak di
 * sini karangan, bukan data anak sungguhan.
 */
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { chromium } from "playwright";

const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const DASAR = process.env.FOTO_URL ?? "http://localhost:3000";
const SANDI = "foto-tinjauan-2026";
const FOLDER = resolve(resolve(AKAR_APLIKASI, "../.."), "docs/kerja/foto");

const UKURAN = [
  { nama: "hp", width: 375, height: 812 },
  { nama: "laptop", width: 1280, height: 900 },
];

const ANAK = [
  { nama: "Arka Wijaya", panggilan: "Arka", lahir: "2021-03-12", ibu: "Ibu Lina", nisn: "0012345678", foto: true },
  { nama: "Aulia Rahma", panggilan: "Aulia", lahir: "2021-01-03", ibu: "Ibu Sari", nisn: "0012345679", foto: true },
  { nama: "Bima Saputra", panggilan: "Bima", lahir: "2021-07-28", ibu: "Ibu Rini", nisn: "0012345680", foto: false },
  { nama: "Citra Lestari", panggilan: "Citra", lahir: "2021-05-09", ibu: "Ibu Wati", nisn: "0012345681", foto: true },
  { nama: "Muhammad Dimas Pratama", panggilan: "Dimas", lahir: "2020-08-17", ibu: "Ibu Ani", nisn: "0012345682", foto: true },
  { nama: "Fathan Al Ghifari", panggilan: "Fathan", lahir: "2021-10-01", ibu: "Ibu Mira", nisn: null, foto: true },
  { nama: "Gilan Ramadhan", panggilan: "Gilan", lahir: "2021-06-20", ibu: "Ibu Tuti", nisn: "0012345684", foto: true },
  { nama: "Hana Safitri", panggilan: "Hana", lahir: "2021-04-05", ibu: "Ibu Eka", nisn: "0012345685", foto: true },
];

mkdirSync(FOLDER, { recursive: true });
const db = new Client({ connectionString: URL_DB });
await db.connect();

const bersihkan = [];
try {
  const { hashPassword } = await import("better-auth/crypto");

  const lembagaId = randomUUID();
  const adminId = randomUUID();
  const waliId = randomUUID();
  const pendampingId = randomUUID();
  const adminEmail = `admin-foto-${randomUUID().slice(0, 8)}@example.invalid`;
  bersihkan.push({ lembagaId, pengguna: [adminId, waliId, pendampingId] });

  await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
    lembagaId,
    "KB Tunas Melati",
    `foto-${lembagaId.slice(0, 8)}`,
  ]);
  for (const [id, nama, email, peran] of [
    [adminId, "Yuli Astuti", adminEmail, "admin,kepala_satuan"],
    [waliId, "Sri Wahyuni, S.Pd.", `wali-foto-${randomUUID().slice(0, 8)}@example.invalid`, "guru"],
    [pendampingId, "Dewi Lestari, S.Pd.", `pendamping-foto-${randomUUID().slice(0, 8)}@example.invalid`, "guru"],
  ]) {
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, nama, email]);
    await db.query(
      "insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)",
      [randomUUID(), id, id, await hashPassword(SANDI)],
    );
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, $4)", [
      randomUUID(),
      lembagaId,
      id,
      peran,
    ]);
  }

  /* Token aktif berkuota 40 supaya bilah kuota A1 punya angka. */
  await db.query(
    "insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, 40, 'aktif', $4, now())",
    [randomUUID(), lembagaId, `FOTO${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`, adminId],
  );

  const [versiAda] = (await db.query("select id from curriculum_versions where status = 'aktif' order by version_number desc limit 1")).rows;
  let versiId = versiAda?.id;
  if (!versiId) {
    versiId = randomUUID();
    await db.query("insert into curriculum_versions (id, code, name, version_number, status) values ($1, $2, $3, 1, 'aktif')", [
      versiId,
      `foto-${versiId.slice(0, 8)}`,
      "Kurikulum Merdeka PAUD 2025",
    ]);
    bersihkan[0].versiId = versiId;
  }

  const tahunId = randomUUID();
  await db.query(
    "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
    [tahunId, lembagaId, "2026/2027", "2026-07-13", "2027-06-25", versiId],
  );
  await db.query(
    "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
    [randomUUID(), lembagaId, tahunId, "2026-07-13", "2026-12-18", randomUUID(), "2027-01-04", "2027-06-25"],
  );

  /*
   * Urutan kelas dibuat SENGAJA tidak urut usia, supaya foto A1 membuktikan T-027b: daftar harus
   * tetap tampil urut usia (TPA 2-3, Kelompok Bermain 3-4, Kelompok A 4-5, Kelompok B 5-6).
   */
  const kelasBermain = randomUUID();
  const kelasA = randomUUID();
  const kelasB = randomUUID();
  const kelasTPA = randomUUID();
  for (const [id, nama, usia] of [
    [kelasB, "Kelompok B", "5-6"],
    [kelasTPA, "TPA Melati", "2-3"],
    [kelasBermain, "Kelompok Bermain", "3-4"],
    [kelasA, "Kelompok A", "4-5"],
  ]) {
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      id,
      lembagaId,
      tahunId,
      nama,
      usia,
    ]);
  }

  /* Wali kelas Kelompok B (layar A2 dan dialog Atur guru difoto pada kelas ini) dan pendamping. */
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali'), ($1, $3, 'pendamping')", [
    kelasB,
    waliId,
    pendampingId,
  ]);
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali')", [kelasBermain, waliId]);
  /*
   * Kelompok A sengaja dibiarkan tanpa guru: keadaan "Belum ada guru" di A1, sekaligus kelas yang
   * dipakai untuk memotret A2 dan dialog "Atur guru kelas" (walinya belum ada, jadi seluruh
   * pilihan radio terlihat).
   */

  let anakPertama = "";
  for (const [i, a] of ANAK.entries()) {
    const siswaId = randomUUID();
    if (i === 0) anakPertama = siswaId;
    await db.query(
      "insert into students (id, institution_id, full_name, nickname, birth_date, sex, mother_name, nisn, photo_key) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      [siswaId, lembagaId, a.nama, a.panggilan, a.lahir, i % 2 === 0 ? "L" : "P", a.ibu, a.nisn, a.foto ? `foto/${siswaId}.jpg` : null],
    );
    await db.query(
      "insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, 'aktif')",
      [randomUUID(), lembagaId, siswaId, kelasA, tahunId],
    );
  }

  const peramban = await chromium.launch(process.env.FOTO_CHANNEL ? { channel: process.env.FOTO_CHANNEL } : {});
  try {
    for (const u of UKURAN) {
      const konteks = await peramban.newContext({
        viewport: { width: u.width, height: u.height },
        deviceScaleFactor: 1,
        reducedMotion: "reduce",
        locale: "id-ID",
        timezoneId: "Asia/Bangkok",
      });
      const halaman = await konteks.newPage();

      await halaman.goto(`${DASAR}/masuk`, { waitUntil: "networkidle" });
      await halaman.getByRole("textbox", { name: /^Email/ }).fill(adminEmail);
      await halaman.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
      await halaman.getByRole("button", { name: "Masuk" }).click();
      await halaman.waitForTimeout(1200);
      if (!halaman.url().includes("/kelas-anak")) await halaman.goto(`${DASAR}/kelas-anak`, { waitUntil: "networkidle" });

      const foto = async (nama, rute, penuh = true) => {
        await halaman.goto(`${DASAR}${rute}`, { waitUntil: "networkidle" });
        await halaman.waitForTimeout(400);
        const berkas = resolve(FOLDER, `${nama}-${u.nama}.png`);
        await halaman.screenshot({ path: berkas, fullPage: penuh });
        console.log(berkas);
      };

      const fotoDialog = async (nama) => {
        await halaman.waitForTimeout(400);
        const berkas = resolve(FOLDER, `${nama}-${u.nama}.png`);
        await halaman.screenshot({ path: berkas });
        console.log(berkas);
      };

      await foto("a1-kelas-dan-anak", "/kelas-anak");

      /* Dialog "Atur guru kelas" (T-026) di atas A2. */
      await halaman.goto(`${DASAR}/kelas-anak/${kelasA}`, { waitUntil: "networkidle" });
      await halaman.getByRole("button", { name: "Atur guru kelas" }).click();
      await fotoDialog("a2-atur-guru");
      await halaman.keyboard.press("Escape");

      /* A5: dialog dibuka lewat tombol Undang guru pendamping. */
      await halaman.goto(`${DASAR}/kelas-anak/${kelasA}`, { waitUntil: "networkidle" });
      await halaman.getByRole("button", { name: /Undang guru pendamping/ }).click();
      await fotoDialog("a5-undang-guru");
      await halaman.keyboard.press("Escape");

      await foto("a2-detail-kelas", `/kelas-anak/${kelasA}`);
      await foto("a6-tahun-ajaran-baru", "/kelas-anak/tahun-ajaran/baru");

      /*
       * A3 identitas murid (laporan 021). Anak pertama di Kelompok A dibuka lewat rutenya
       * sendiri; isiannya sudah terisi supaya fotonya memperlihatkan formulir berisi, bukan kosong.
       */
      await foto("a3-identitas-murid", `/kelas-anak/${kelasA}/anak/${anakPertama}`);

      await konteks.close();
    }
  } finally {
    await peramban.close();
  }
} finally {
  if (process.env.FOTO_SIMPAN !== "1") {
    for (const b of bersihkan) {
      await db.query("delete from audit_logs where institution_id = $1", [b.lembagaId]);
      for (const id of b.pengguna) await db.query("delete from audit_logs where actor_user_id = $1", [id]);
      await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [b.lembagaId]);
      await db.query("delete from enrollments where institution_id = $1", [b.lembagaId]);
      await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [b.lembagaId]);
      await db.query("delete from students where institution_id = $1", [b.lembagaId]);
      await db.query("delete from classes where institution_id = $1", [b.lembagaId]);
      await db.query("delete from semesters where institution_id = $1", [b.lembagaId]);
      await db.query("delete from academic_years where institution_id = $1", [b.lembagaId]);
      await db.query("delete from access_tokens where institution_id = $1", [b.lembagaId]);
      for (const id of b.pengguna) {
        await db.query("delete from session where user_id = $1", [id]);
        await db.query("delete from account where user_id = $1", [id]);
        await db.query("delete from member where user_id = $1", [id]);
        await db.query('delete from "user" where id = $1', [id]);
      }
      await db.query("delete from organization where id = $1", [b.lembagaId]);
      if (b.versiId) await db.query("delete from curriculum_versions where id = $1", [b.versiId]);
    }
  }
  await db.end();
}