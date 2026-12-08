import { expect, test, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * T-026: admin menugaskan guru yang SUDAH anggota lembaga ke sebuah kelas.
 *
 * Sebelum perbaikan ini aturWaliKelasAction tidak dipakai di layar mana pun, sehingga kolom
 * "Guru" di A1 tidak pernah terisi: guru tidak melihat kelas apa pun di langkah 5.
 *
 * Yang dibuktikan: dari A1 → A2 → dialog "Atur guru kelas", admin memilih satu guru, lalu nama
 * guru itu tampil di kolom Guru A1.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "atur-guru-2026";

test.describe("Atur guru kelas di A2 (T-026)", () => {
  let klien: Client | null = null;
  const penggunaDibuat: string[] = [];
  const lembagaDibuat: string[] = [];
  const versiDibuat: string[] = [];

  test.beforeAll(async () => {
    const calon = new Client({ connectionString: URL_DB, connectionTimeoutMillis: 3000 });
    try {
      await calon.connect();
      klien = calon;
    } catch {
      klien = null;
    }
  });

  test.afterAll(async () => {
    const db = klien;
    if (!db) return;
    for (const id of penggunaDibuat) await db.query("delete from audit_logs where actor_user_id = $1", [id]);
    for (const id of lembagaDibuat) {
      /*
       * Urutan penting: kunci asing restrict (kelas dan tahun ajaran) menahan penghapusan, jadi
       * penunjukan undangan, penugasan guru, dan undangan dihapus lebih dulu.
       */
      await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [id]);
      await db.query("delete from invitation where organization_id = $1", [id]);
      await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [id]);
      /*
       * enrollments (dan anaknya) lebih dulu: kunci asing enrollments.class_id memakai restrict
       * (T-021), jadi kelas tidak bisa dihapus selama masih ada anak terdaftar.
       */
      await db.query("delete from enrollments where institution_id = $1", [id]);
      await db.query("delete from students where institution_id = $1", [id]);
      await db.query("delete from classes where institution_id = $1", [id]);
      await db.query("delete from semesters where institution_id = $1", [id]);
      await db.query("delete from academic_years where institution_id = $1", [id]);
      await db.query("delete from audit_logs where institution_id = $1", [id]);
      await db.query("delete from member where organization_id = $1", [id]);
      await db.query("delete from organization where id = $1", [id]);
    }
    /* Versi kurikulum uji tidak dipakai lembaga mana pun lagi setelah tahun ajarannya dihapus. */
    for (const id of versiDibuat) await db.query("delete from curriculum_versions where id = $1", [id]);
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    await db.end();
  });

  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

  test("admin menetapkan guru kelas, lalu guru itu tampil di kolom Guru A1", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes atur guru butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes atur guru butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const emailAdmin = `admin-atur-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId, guruId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Admin Uji", emailAdmin]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      adminId,
      adminId,
      await hashPassword(SANDI),
    ]);
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [
      guruId,
      "Nia Kurniasih",
      `guru-atur-${randomUUID().slice(0, 8)}@example.invalid`,
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Atur Guru",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
      randomUUID(),
      lembagaId,
      adminId,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      guruId,
    ]);

    /* Tahun ajaran + dua semester + satu kelas, seperti hasil A6 dan dialog Tambah kelas. */
    const versiId = randomUUID();
    versiDibuat.push(versiId);
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, $3, $4)", [
      versiId,
      `uji-${versiId.slice(0, 8)}`,
      "Template uji",
      randomInt(1, 1_000_000),
    ]);
    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
      [tahunId, lembagaId, "2026/2027", "2026-07-01", "2027-06-30", versiId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
      [randomUUID(), lembagaId, tahunId, "2026-07-01", "2026-12-31", randomUUID(), "2027-01-01", "2027-06-30"],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      kelasId,
      lembagaId,
      tahunId,
      "Kelompok B",
      "5-6",
    ]);

    /* Masuk sebagai admin lembaga; satu peran, jadi /pilih-peran meneruskan ke A1. */
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    /*
     * A1 di laptop memakai tabel (kolom Guru); di HP tabelnya disembunyikan dan tiap kelas menjadi
     * BarisDaftar dengan satu baris ringkas. Keduanya diperiksa, sesuai proyek yang berjalan.
     */
    const diLaptop = info.project.name.startsWith("laptop");
    const barisKelas = diLaptop
      ? page.locator("tr", { hasText: "Kelompok B" }).first()
      : page.locator("li", { hasText: "Kelompok B" }).first();
    /* Sebelum penugasan: "Belum ada guru" ditulis dengan kata, bukan warna saja. */
    await expect(barisKelas.getByText("Belum ada guru")).toBeVisible();

    /* A2: kartu wali kelas dengan tombol "Atur guru kelas". */
    await page.getByRole("link", { name: "Kelompok B" }).first().click();
    await expect(page).toHaveURL((url) => url.pathname === `/kelas-anak/${kelasId}`);
    await page.getByRole("button", { name: "Atur guru kelas" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Atur guru Kelompok B")).toBeVisible();
    await dialog.getByRole("radio", { name: /Nia Kurniasih/ }).check();
    await dialog.getByRole("button", { name: "Tetapkan Nia Kurniasih sebagai guru kelas" }).click();
    await expect(dialog.getByText("Nia Kurniasih ditetapkan sebagai guru kelas.")).toBeVisible();

    /* Penugasan benar-benar tersimpan di class_teachers dengan peran wali. */
    const penugasan = await db.query("select user_id, role from class_teachers where class_id = $1", [kelasId]);
    expect(penugasan.rows).toEqual([{ user_id: guruId, role: "wali" }]);

    /* A1 kembali: kolom Guru (laptop) atau baris ringkas (HP) kini menyebut nama guru itu. */
    await page.goto("/kelas-anak", { waitUntil: "networkidle" });
    const barisSesudah = diLaptop
      ? page.locator("tr", { hasText: "Kelompok B" }).first()
      : page.locator("li", { hasText: "Kelompok B" }).first();
    await expect(barisSesudah.getByText(/Nia Kurniasih/)).toBeVisible();
    await expect(barisSesudah.getByText("Belum ada guru")).toHaveCount(0);
  });

/**
   * T-033: guru yang dipilih sebagai guru kelas TERLEPAS dari daftar pendamping, dan centangnya
   * tidak ikut terkirim. Sebelum perbaikan ini centang pendamping tetap tersimpan di isian lalu
   * diam-diam dibuang server, sehingga layar dan data berbeda.
   */
  test("guru kelas hilang dari daftar pendamping dan hanya tercatat sebagai wali (T-033)", async ({ page }) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes atur guru butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes atur guru butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const emailAdmin = `admin-t033-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId, guruId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Admin Uji", emailAdmin]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      adminId,
      adminId,
      await hashPassword(SANDI),
    ]);
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [
      guruId,
      "Nia Kurniasih",
      `guru-t033-${randomUUID().slice(0, 8)}@example.invalid`,
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji T033",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
      randomUUID(),
      lembagaId,
      adminId,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      guruId,
    ]);
    const versiId = randomUUID();
    versiDibuat.push(versiId);
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, $3, $4)", [
      versiId,
      `uji-${versiId.slice(0, 8)}`,
      "Template uji",
      randomInt(1, 1_000_000),
    ]);
    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
      [tahunId, lembagaId, "2026/2027", "2026-07-01", "2027-06-30", versiId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
      [randomUUID(), lembagaId, tahunId, "2026-07-01", "2026-12-31", randomUUID(), "2027-01-01", "2027-06-30"],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      kelasId,
      lembagaId,
      tahunId,
      "Kelompok B",
      "5-6",
    ]);

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    await page.goto(`/kelas-anak/${kelasId}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Atur guru kelas" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Atur guru Kelompok B")).toBeVisible();

    /* Nia mula-mula ada di daftar pendamping; sesudah dipilih jadi guru kelas ia hilang dari sana. */
    await expect(dialog.getByRole("checkbox", { name: /Nia Kurniasih/ })).toBeVisible();
    await dialog.getByRole("radio", { name: /Nia Kurniasih/ }).check();
    await expect(dialog.getByRole("checkbox", { name: /Nia Kurniasih/ })).toHaveCount(0);
    await expect(dialog.getByText("Guru kelas tidak muncul di daftar ini karena tidak bisa menjadi pendamping sekaligus.")).toBeVisible();

    await dialog.getByRole("button", { name: "Tetapkan Nia Kurniasih sebagai guru kelas" }).click();
    await expect(dialog.getByText("Nia Kurniasih ditetapkan sebagai guru kelas.")).toBeVisible();

    /* Satu orang, satu peran: hanya satu baris class_teachers dan perannya wali. */
    const penugasan = await db.query("select user_id, role from class_teachers where class_id = $1", [kelasId]);
    expect(penugasan.rows).toEqual([{ user_id: guruId, role: "wali" }]);
  });

  /**
   * A3 identitas murid: admin membuka anak dari daftar A2, mengubah nama panggilan, lalu data
   * benar-benar tersimpan. Sekaligus menutup catatan T-031 ("begitu A3 dibangun, satu tes serupa
   * perlu ditambahkan untuk nama anak"): nama lengkap di A3 berhenti di 120 karakter.
   */
  test("admin mengubah identitas anak dari A2 lewat layar A3", async ({ page }) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes identitas anak butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes identitas anak butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const anakId = randomUUID();
    const emailAdmin = `admin-identitas-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Admin Uji", emailAdmin]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      adminId,
      adminId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Identitas",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
      randomUUID(),
      lembagaId,
      adminId,
    ]);
    const versiId = randomUUID();
    versiDibuat.push(versiId);
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, $3, $4)", [
      versiId,
      `uji-${versiId.slice(0, 8)}`,
      "Template uji",
      randomInt(1, 1_000_000),
    ]);
    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
      [tahunId, lembagaId, "2026/2027", "2026-07-01", "2027-06-30", versiId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
      [randomUUID(), lembagaId, tahunId, "2026-07-01", "2026-12-31", randomUUID(), "2027-01-01", "2027-06-30"],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      kelasId,
      lembagaId,
      tahunId,
      "Kelompok B",
      "5-6",
    ]);
    /* Satu anak palsu, langsung di basis data: kuota tidak dihitung di tes ini. */
    await db.query(
      "insert into students (id, institution_id, full_name, nickname, birth_date, sex) values ($1, $2, $3, $4, $5, 'P')",
      [anakId, lembagaId, "Naura Zahira", "Naura", "2021-04-12"],
    );
    await db.query(
      "insert into enrollments (id, institution_id, student_id, class_id, academic_year_id) values ($1, $2, $3, $4, $5)",
      [randomUUID(), lembagaId, anakId, kelasId, tahunId],
    );

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    /* A2 → A3 lewat tautan Ubah (laptop) atau baris anak (HP); keduanya berlabel "Ubah data ...". */
    await page.goto(`/kelas-anak/${kelasId}`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Ubah data Naura Zahira" }).first().click();
    await expect(page).toHaveURL((url) => url.pathname === `/kelas-anak/${kelasId}/anak/${anakId}`);

    /* Nama lengkap ber-batas 120 (T-031 untuk layar A3). */
    const namaLengkap = bidang(page, "Nama lengkap");
    await expect(namaLengkap).toHaveAttribute("maxLength", "120");

    /*
     * T-034a: penghitung sisa karakter hanya untuk bidang ber-batas 120 ke atas. NISN ber-batas
     * 10, jadi bantuannya "10 angka" berdiri sendiri tanpa derau "Sisa 10 karakter." di bawahnya.
     */
    const nisn = bidang(page, "NISN");
    await expect(nisn).toHaveAttribute("maxLength", "10");
    await expect(nisn).toHaveAttribute("inputMode", "numeric");
    await nisn.fill("");
    await expect(page.getByText(/Sisa \d+ karakter\./)).toHaveCount(0);

    await bidang(page, "Nama panggilan").fill("Naura R");
    await page.getByRole("button", { name: "Simpan identitas Naura R" }).click();
    await expect(page.getByText("Identitas Naura R tersimpan.")).toBeVisible();

    const tersimpan = await db.query("select nickname, full_name from students where id = $1", [anakId]);
    expect(tersimpan.rows).toEqual([{ nickname: "Naura R", full_name: "Naura Zahira" }]);
  });

  test("dialog A5 menyimpan kelas dan peran yang dipilih ke undangan (T-025)", async ({ page }) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes undangan butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes undangan butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const emailAdmin = `admin-undang-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Admin Uji", emailAdmin]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      adminId,
      adminId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Undang Kelas",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
      randomUUID(),
      lembagaId,
      adminId,
    ]);
    const versiId = randomUUID();
    versiDibuat.push(versiId);
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, $3, $4)", [
      versiId,
      `uji-${versiId.slice(0, 8)}`,
      "Template uji",
      randomInt(1, 1_000_000),
    ]);
    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
      [tahunId, lembagaId, "2026/2027", "2026-07-01", "2027-06-30", versiId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
      [randomUUID(), lembagaId, tahunId, "2026-07-01", "2026-12-31", randomUUID(), "2027-01-01", "2027-06-30"],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      kelasId,
      lembagaId,
      tahunId,
      "Kelompok B",
      "5-6",
    ]);

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    await page.goto(`/kelas-anak/${kelasId}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Undang guru pendamping" }).click();
    const dialog = page.getByRole("dialog");
    await bidang(page, "Email guru").fill(`calon-${randomUUID().slice(0, 8)}@example.invalid`);
    await dialog.getByRole("radio", { name: "Guru pendamping" }).check();
    await dialog.getByRole("button", { name: "Kirim undangan" }).click();
    await expect(dialog.getByText(/Undangan sebagai guru pendamping Kelompok B/)).toBeVisible();

    /* Inilah bug T-025: dulu kelas dan peran tidak pernah sampai ke server. */
    const penunjukan = await db.query("select class_id, role from invitation_classes where class_id = $1", [kelasId]);
    expect(penunjukan.rows).toEqual([{ class_id: kelasId, role: "pendamping" }]);
  });
});