#!/usr/bin/env node
/**
 * Menyiapkan data palsu + cookie sesi untuk foto layar.  pnpm siapkan-foto  [--bersihkan]
 *
 * SATU skrip untuk semua layar (butir tinjauan T-038). Sebelumnya tiap layar punya skripnya sendiri
 * (foto-aktivasi, foto-langkah4, foto-tinjauan, siapkan-foto-a7, bersihkan-foto-a7, foto-a7-penuh)
 * yang isinya hampir sama dan terus bertambah. Layar baru TIDAK menambah skrip foto sendiri:
 * pakai skrip ini, lalu `pnpm foto /rute`.
 *
 * Yang dibuat (semua data palsu, nama karangan):
 *   - satu lembaga "KB Tunas Melati" + profil lembaga
 *   - tiga akun: admin+kepala satuan, satu wali kelas, satu guru pendamping (sandi sama)
 *   - satu token AKTIF berkuota 40 (supaya bilah kuota berisi angka) dan satu token BARU
 *     (layar M0 aktivasi dan M6-1/M6-2)
 *   - satu undangan guru yang masih berlaku (layar M2)
 *   - tahun ajaran 2026/2027 + dua semester, tiga kelas (sengaja tidak urut usia supaya urutan
 *     tampilan A1 terbukti), wali + pendamping, dan delapan anak beserta pendaftarannya
 *
 * Berkas yang ditulis ke docs/kerja/ (semuanya diabaikan git):
 *   .cookie-foto     cookie sesi "nama=nilai" untuk FOTO_COOKIE
 *   .foto-data.json  id lembaga/kelas/anak/token/undangan + email & sandi akun
 *   .sesi-foto.json  isi sessionStorage untuk layar M6-1 dan M6-2 (opsi --sesi di pnpm foto)
 *
 * Pakai:
 *   pnpm siapkan-foto
 *   pnpm foto /kelas-anak --penuh
 *   pnpm foto /aktivasi/data /aktivasi/akun --sesi docs/kerja/.sesi-foto.json
 *   pnpm siapkan-foto --bersihkan        (hapus lagi semua data palsu di atas)
 *
 * Butuh server dev berjalan (pnpm dev) di FOTO_URL (bawaan http://localhost:3000) dan PostgreSQL.
 * Di Windows tanpa Chromium Playwright: set FOTO_CHANNEL=msedge.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const FOLDER_KERJA = resolve(AKAR_REPO, "docs/kerja");
const BERKAS_COOKIE = resolve(FOLDER_KERJA, ".cookie-foto");
const BERKAS_DATA = resolve(FOLDER_KERJA, ".foto-data.json");
const BERKAS_SESI = resolve(FOLDER_KERJA, ".sesi-foto.json");

/** Sandi akun palsu; dicetak di akhir supaya bisa dipakai masuk manual. */
const SANDI = "foto-layar-2026";

/** Delapan anak palsu untuk layar A2/A3. Satu tanpa NISN dan satu tanpa pasfoto, seperti gambar. */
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

const db = new Client({ connectionString: URL_DB });
await db.connect();

try {
  if (process.argv.includes("--bersihkan")) {
    await bersihkan();
  } else {
    await siapkan();
  }
} finally {
  await db.end();
}

/** Membuat data palsu, masuk lewat layar masuk, lalu menulis cookie + daftar id ke docs/kerja. */
async function siapkan() {
  mkdirSync(FOLDER_KERJA, { recursive: true });
  const { hashPassword } = await import("better-auth/crypto");

  const lembagaId = randomUUID();
  const tahunAjaranId = randomUUID();
  const adminEmail = `admin-foto-${randomUUID().slice(0, 8)}@example.invalid`;
  const akun = [
    { id: randomUUID(), nama: "Yuli Astuti", email: adminEmail, peran: "admin,kepala_satuan" },
    { id: randomUUID(), nama: "Sri Wahyuni, S.Pd.", email: `wali-foto-${randomUUID().slice(0, 8)}@example.invalid`, peran: "guru" },
    { id: randomUUID(), nama: "Dewi Lestari, S.Pd.", email: `pendamping-foto-${randomUUID().slice(0, 8)}@example.invalid`, peran: "guru" },
  ];
  const [admin, wali, pendamping] = akun;

  await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [lembagaId, "KB Tunas Melati", `foto-${lembagaId.slice(0, 8)}`]);
  for (const a of akun) {
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [a.id, a.nama, a.email]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      a.id,
      a.id,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, $4)", [randomUUID(), lembagaId, a.id, a.peran]);
  }

  await db.query(
    `insert into institution_profiles
       (institution_id, program, npsn, address_street, address_village, address_district, address_city, address_province, phone, head_name, paper_size, duplex, reflection_deadline_days, data_agreement_at)
     values ($1, 'KB', '69912345', 'Jl. Kenanga No. 5', 'Cibabat', 'Cimahi Utara', 'Kota Cimahi', 'Jawa Barat', '0812-3456-7890', 'Ratna Dewi, S.Pd.', 'A4', false, 7, $2)`,
    [lembagaId, new Date("2025-07-12T00:00:00Z")],
  );

  /* Token AKTIF berkuota 40: bilah kuota A1/A7 butuh angka. */
  await db.query("insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, 40, 'aktif', $4, $5)", [
    randomUUID(),
    lembagaId,
    `FOTO${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
    admin.id,
    new Date("2025-07-15T00:00:00Z"),
  ]);
  /* Token BARU tanpa lembaga: layar M0 (aktivasi) dan M6-1/M6-2. */
  const kodeTokenBaru = `FOTO${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  await db.query("insert into access_tokens (code, intended_for, quota, status, created_by) values ($1, $2, 40, 'baru', $3)", [
    kodeTokenBaru,
    "KB Tunas Melati",
    admin.id,
  ]);

  /* Undangan guru yang masih berlaku: layar M2 (/undangan/<id>). */
  const undanganId = randomUUID();
  await db.query(
    "insert into invitation (id, organization_id, email, role, status, expires_at, inviter_id) values ($1, $2, $3, 'guru', 'pending', now() + interval '7 days', $4)",
    [undanganId, lembagaId, "guru-baru@contoh.invalid", admin.id],
  );

  /* Versi kurikulum: pakai versi aktif yang sudah ada; tidak ada? buat satu versi kosong. */
  const [versiAda] = (await db.query("select id from curriculum_versions where status = 'aktif' order by version_number desc limit 1")).rows;
  let versiDibuat = false;
  let versiId = versiAda?.id;
  if (!versiId) {
    versiId = randomUUID();
    versiDibuat = true;
    await db.query("insert into curriculum_versions (id, code, name, version_number, status) values ($1, $2, $3, 1, 'aktif')", [
      versiId,
      `foto-${versiId.slice(0, 8)}`,
      "Kurikulum Merdeka PAUD 2025",
    ]);
  }

  await db.query("insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)", [
    tahunAjaranId,
    lembagaId,
    "2026/2027",
    "2026-07-13",
    "2027-06-25",
    versiId,
  ]);
  await db.query("insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)", [
    randomUUID(),
    lembagaId,
    tahunAjaranId,
    "2026-07-13",
    "2026-12-18",
    randomUUID(),
    "2027-01-04",
    "2027-06-25",
  ]);

  /*
   * Urutan kelas sengaja tidak urut usia: daftar A1 harus tetap tampil urut kelompok usia
   * (TPA 2-3, Kelompok Bermain 3-4, Kelompok A 4-5, Kelompok B 5-6).
   * Kelompok A dibiarkan tanpa guru supaya dialog "Atur guru kelas" memperlihatkan semua pilihan.
   */
  const kelasB = randomUUID();
  const kelasBermain = randomUUID();
  const kelasA = randomUUID();
  for (const [id, nama, usia] of [
    [kelasB, "Kelompok B", "5-6"],
    [kelasBermain, "Kelompok Bermain", "3-4"],
    [kelasA, "Kelompok A", "4-5"],
  ]) {
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [id, lembagaId, tahunAjaranId, nama, usia]);
  }
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali'), ($1, $3, 'pendamping')", [kelasB, wali.id, pendamping.id]);
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali')", [kelasBermain, wali.id]);

  /* Delapan anak di Kelompok A (kelas yang dipakai memotret A2 dan A3). */
  let anakPertama = null;
  for (const [i, a] of ANAK.entries()) {
    const siswaId = randomUUID();
    anakPertama ??= siswaId;
    await db.query(
      "insert into students (id, institution_id, full_name, nickname, birth_date, sex, mother_name, nisn, photo_key) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      [siswaId, lembagaId, a.nama, a.panggilan, a.lahir, i % 2 === 0 ? "L" : "P", a.ibu, a.nisn, a.foto ? `foto/${siswaId}.jpg` : null],
    );
    await db.query("insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, 'aktif')", [
      randomUUID(),
      lembagaId,
      siswaId,
      kelasA,
      tahunAjaranId,
    ]);
  }

  const data = {
    lembagaId,
    tahunAjaranId,
    kelasA,
    kelasB,
    kelasBermain,
    anakPertama,
    undanganId,
    kodeTokenBaru,
    email: adminEmail,
    sandi: SANDI,
    /* Diisi hanya bila skrip ini yang membuat versi kurikulum kosong (belum ada versi aktif). */
    versiKurikulumDibuat: versiDibuat ? versiId : null,
  };

  /* Masuk lewat layar masuk, ambil cookie sesinya (bentuk "nama=nilai" untuk FOTO_COOKIE). */
  const cookie = await ambilCookie(adminEmail);
  writeFileSync(BERKAS_COOKIE, cookie);
  writeFileSync(BERKAS_DATA, JSON.stringify(data, null, 1) + "\n");
  writeFileSync(
    BERKAS_SESI,
    JSON.stringify(
      {
        "erapor.aktivasi": JSON.stringify({
          kode: kodeTokenBaru,
          lembaga: {
            nama: "KB Tunas Melati",
            program: "KB",
            npsn: "69912345",
            alamatJalan: "Jl. Kenanga No. 5, Cibabat, Cimahi Utara, Kota Cimahi 40513",
            kecamatan: "Cimahi Utara",
            namaKepala: "Ratna Dewi, S.Pd.",
          },
        }),
      },
      null,
      1,
    ) + "\n",
  );

  console.log("lembaga palsu:", lembagaId);
  console.log("akun:", adminEmail, "sandi:", SANDI);
  console.log("kelas A (A2/A3):", kelasA);
  console.log("anak pertama (A3):", anakPertama);
  console.log("cookie   -> docs/kerja/.cookie-foto");
  console.log("id       -> docs/kerja/.foto-data.json");
  console.log("sesi     -> docs/kerja/.sesi-foto.json");
  console.log("");
  console.log("Contoh: pnpm foto /kelas-anak /pengaturan --penuh");
  console.log("        pnpm foto /aktivasi/data /aktivasi/akun --sesi docs/kerja/.sesi-foto.json");
  console.log("Hapus lagi: pnpm siapkan-foto --bersihkan");
}

/** Masuk lewat layar masuk dan kembalikan cookie sesi sebagai "nama=nilai". */
async function ambilCookie(email) {
  const peramban = await chromium.launch(process.env.FOTO_CHANNEL ? { channel: process.env.FOTO_CHANNEL } : {});
  try {
    const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 }, locale: "id-ID", timezoneId: "Asia/Bangkok" });
    const halaman = await konteks.newPage();
    try {
      await halaman.goto(`${DASAR}/masuk`, { waitUntil: "networkidle", timeout: 30_000 });
    } catch {
      throw new Error(`Server dev tidak menjawab di ${DASAR}. Jalankan "pnpm dev" lebih dulu.`);
    }
    await halaman.getByRole("textbox", { name: /^Email/ }).fill(email);
    await halaman.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
    await halaman.getByRole("button", { name: "Masuk" }).click();
    await halaman.waitForURL(/\/(kelas-anak|pilih-peran)$/, { timeout: 30_000 });
    if (halaman.url().endsWith("/pilih-peran")) {
      /* Akun dengan dua peran memilih peran dulu; admin yang dipakai untuk foto. */
      await halaman.getByRole("button", { name: /Admin lembaga/i }).first().click();
      await halaman.waitForURL(/\/kelas-anak$/, { timeout: 30_000 });
    }
    const semua = await konteks.cookies();
    const sesi = semua.find((c) => c.name.includes("session_token")) ?? semua[0];
    if (!sesi) throw new Error("Cookie sesi tidak ditemukan setelah masuk.");
    return `${sesi.name}=${sesi.value}`;
  } finally {
    await peramban.close();
  }
}

/** Menghapus data palsu yang dicatat di docs/kerja/.foto-data.json, lalu berkas bantunya. */
async function bersihkan() {
  if (!existsSync(BERKAS_DATA)) {
    console.log("Tidak ada data foto untuk dihapus (docs/kerja/.foto-data.json tidak ditemukan).");
    return;
  }
  const d = JSON.parse(readFileSync(BERKAS_DATA, "utf8"));
  const lembaga = d.lembagaId;
  const pengguna = (await db.query("select user_id from member where organization_id = $1", [lembaga])).rows.map((b) => b.user_id);

  await db.query("delete from audit_logs where institution_id = $1", [lembaga]);
  for (const id of pengguna) await db.query("delete from audit_logs where actor_user_id = $1", [id]);
  /* quota_changes tidak punya institution_id: dihapus lewat token milik lembaga, sebelum tokennya. */
  await db.query("delete from quota_changes where token_id in (select id from access_tokens where institution_id = $1)", [lembaga]);
  await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [lembaga]);
  await db.query("delete from invitation where organization_id = $1", [lembaga]);
  await db.query("delete from enrollments where institution_id = $1", [lembaga]);
  await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [lembaga]);
  await db.query("delete from students where institution_id = $1", [lembaga]);
  await db.query("delete from classes where institution_id = $1", [lembaga]);
  await db.query("delete from semesters where institution_id = $1", [lembaga]);
  await db.query("delete from academic_years where institution_id = $1", [lembaga]);
  await db.query("delete from access_tokens where institution_id = $1", [lembaga]);
  await db.query("delete from access_tokens where code = $1", [d.kodeTokenBaru]);
  await db.query("delete from institution_profiles where institution_id = $1", [lembaga]);
  await db.query("delete from member where organization_id = $1", [lembaga]);
  await db.query("delete from organization where id = $1", [lembaga]);
  for (const id of pengguna) {
    await db.query("delete from session where user_id = $1", [id]);
    await db.query("delete from account where user_id = $1", [id]);
    await db.query('delete from "user" where id = $1', [id]);
  }
  /* Versi kurikulum kosong buatan skrip ini (bila ada); tahun ajarannya sudah dihapus di atas. */
  if (d.versiKurikulumDibuat) await db.query("delete from curriculum_versions where id = $1", [d.versiKurikulumDibuat]);
  for (const berkas of [BERKAS_COOKIE, BERKAS_DATA, BERKAS_SESI]) rmSync(berkas, { force: true });
  console.log("data foto dihapus:", lembaga);
}
