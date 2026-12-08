import { expect, test, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { utils, write as tulisXlsx } from "xlsx";

/**
 * A4 Impor anak dari Excel (langkah 4 STATUS.md, layar A4 unggah dan A4-P periksa).
 *
 * Yang dibuktikan, berurutan seperti gambar acuannya:
 *   1. langkah 1: admin memilih kelas tujuan, mengunggah .xlsx, lalu menekan "Periksa berkas";
 *   2. langkah 2 (A4-P): baris siap dan baris bermasalah tampil dengan alasannya, dan NISN yang
 *      bukan 10 angka (T-034b) ikut ditandai di sini, bukan baru ditolak saat menyimpan;
 *   3. langkah 3: hanya baris siap yang tersimpan, anaknya benar-benar ada di basis data.
 *
 * Berkas .xlsx dibuat di tes dengan pustaka xlsx yang sama dengan produksi, jadi bentuk berkas
 * yang diperiksa adalah bentuk yang benar-benar dihasilkan templat. Data uji hanya data palsu,
 * dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "impor-anak-2026";

test.describe("Impor anak dari Excel di A4", () => {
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
      /* Urutan sama dengan tes lain: anak dan pendaftarannya lebih dulu (kunci asing restrict). */
      await db.query("delete from enrollments where institution_id = $1", [id]);
      await db.query("delete from students where institution_id = $1", [id]);
      await db.query("delete from classes where institution_id = $1", [id]);
      await db.query("delete from semesters where institution_id = $1", [id]);
      await db.query("delete from academic_years where institution_id = $1", [id]);
      await db.query("delete from access_tokens where institution_id = $1", [id]);
      await db.query("delete from audit_logs where institution_id = $1", [id]);
      await db.query("delete from member where organization_id = $1", [id]);
      await db.query("delete from organization where id = $1", [id]);
    }
    for (const id of versiDibuat) await db.query("delete from curriculum_versions where id = $1", [id]);
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    await db.end();
  });

  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

  test("admin mengunggah berkas, memeriksanya, lalu mengimpor baris yang siap", async ({ page }) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes impor anak butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes impor anak butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const tokenId = randomUUID();
    const emailAdmin = `admin-impor-${randomUUID().slice(0, 8)}@example.invalid`;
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
      "KB Uji Impor",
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
    /* Token aktif berkuota 5: cukup untuk dua baris siap, jadi sisa kuota bukan yang diuji di sini. */
    await db.query(
      "insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, $4, 'aktif', $5, now())",
      [tokenId, lembagaId, `UJI${tokenId.replace(/-/g, "").slice(0, 8).toUpperCase()}`, 5, adminId],
    );

    /*
     * Berkas uji: dua baris siap dan satu baris yang NISN-nya 5 angka. Baris bermasalah sengaja
     * TIDAK memakai tanggal lahir yang salah, supaya yang terbukti benar-benar aturan NISN T-034b.
     */
    /*
     * Kolom wajib ditulis dengan tanda bintang, seperti templat unduhan ("Nama lengkap *").
     * Baris "Naura Zahira" sengaja memakai isi contoh templat, jadi pembaca berkas
     * MENGOBATALNYA sebagai baris contoh — sama seperti berkas sungguhan yang templatnya lupa
     * dihapus. Akibatnya hanya dua baris yang tersisa: satu bermasalah, satu siap.
     */
    const buku = utils.book_new();
    utils.book_append_sheet(
      buku,
      utils.aoa_to_sheet([
        ["Nama lengkap *", "Nama panggilan *", "Tanggal lahir *", "Jenis kelamin *", "NISN"],
        ["Naura Zahira", "Naura", "2021-04-12", "P", "0091234567"],
        ["Bima Saputra", "Bima", "2021-07-28", "L", "12345"],
        ["Citra Lestari", "Citra", "2021-05-09", "P", "0091234569"],
      ]),
      "Anak",
    );
    const isiBerkas = tulisXlsx(buku, { type: "buffer", bookType: "xlsx" }) as Buffer;
    const berkas = { name: "data-anak-kelompok-b.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: isiBerkas };

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    /* Langkah 1: satu tombol utama, labelnya menyebut hasil ("Periksa berkas"). */
    await page.goto("/impor", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Impor anak dari Excel" }).first()).toBeVisible();
    /*
     * KepalaHP dan KepalaLaptop sama-sama ada di DOM dan hanya satu yang tampak menurut lebar
     * layar, jadi dicari yang TERLIHAT (filter hasText + visible), bukan first().
     */
    await expect(page.getByText("Langkah 1 dari 3: unggah berkas").filter({ visible: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Periksa berkas" })).toBeDisabled();

    await page.getByRole("combobox", { name: /Masukkan ke kelas/ }).selectOption(kelasId);
    /* UnggahBerkas: seluruh kotak adalah <label> untuk <input type="file"> asli. */
    await page.locator("#berkas-impor-anak").setInputFiles(berkas);
    await expect(page.getByText("data-anak-kelompok-b.xlsx")).toBeVisible();

    await page.getByRole("button", { name: "Periksa berkas" }).click();

    /* Langkah 2 (A4-P): hasil pemeriksaan datang dari server. */
    await expect(page.getByText("Langkah 2 dari 3: periksa", { exact: false }).filter({ visible: true })).toBeVisible();
    await expect(
      page.getByText("NISN harus 10 angka. Tulis angkanya saja, tanpa spasi atau tanda hubung.").filter({ visible: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Impor 1 anak" })).toBeEnabled();

    /* Tidak ada yang tertulis sebelum tombol impor ditekan. */
    const sebelum = await db.query("select count(*)::int as n from students where institution_id = $1", [lembagaId]);
    expect(sebelum.rows[0].n).toBe(0);

    /* Langkah 3: hanya dua baris siap yang tersimpan. */
    await page.getByRole("button", { name: "Impor 1 anak" }).click();
    await expect(page.getByText("1 anak diimpor ke Kelompok B.", { exact: false })).toBeVisible();

    const sesudah = await db.query("select full_name, nisn from students where institution_id = $1 order by full_name", [lembagaId]);
    expect(sesudah.rows).toEqual([{ full_name: "Citra Lestari", nisn: "0091234569" }]);
    const terdaftar = await db.query("select count(*)::int as n from enrollments where class_id = $1", [kelasId]);
    expect(terdaftar.rows[0].n).toBe(1);
  });
});
