import { expect, test, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * Rancangan L05-2: admin memindah semester aktif dari A1, dan semua guru membuka semester itu.
 *
 * PAUD tidak punya tanggal pasti semester (keputusan pemilik produk 2026-12-08), jadi semester
 * yang dibuka ceklis DIPILIH admin, bukan dihitung dari tanggal. Yang dibuktikan di sini:
 * - admin melihat tombol "Pindah ke Semester II" di A1, mengonfirmasinya lewat dialog, dan nilai
 *   academic_years.active_semester benar-benar menjadi 2;
 * - semester yang disebut di layar (kaki menu di laptop, kalimat kepala di HP) ikut berubah;
 * - guru TIDAK melihat tombolnya: A1 memang bukan layarnya, jadi ia dialihkan ke beranda.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "semester-aktif-2026";

test.describe("Semester aktif dipilih admin di A1 (L05-2)", () => {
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
      /* Urutan penting: kunci asing restrict menahan penghapusan, jadi turunan dihapus lebih dulu. */
      await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [id]);
      await db.query("delete from invitation where organization_id = $1", [id]);
      await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [id]);
      await db.query("delete from enrollments where institution_id = $1", [id]);
      await db.query("delete from students where institution_id = $1", [id]);
      await db.query("delete from classes where institution_id = $1", [id]);
      await db.query("delete from semesters where institution_id = $1", [id]);
      await db.query("delete from academic_years where institution_id = $1", [id]);
      await db.query("delete from audit_logs where institution_id = $1", [id]);
      await db.query("delete from member where organization_id = $1", [id]);
      await db.query("delete from organization where id = $1", [id]);
    }
    for (const id of versiDibuat) await db.query("delete from curriculum_versions where id = $1", [id]);
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    await db.end();
  });

  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

  test("admin memindah ke Semester II, guru tidak melihat tombolnya", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes semester aktif butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes semester aktif butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const emailAdmin = `admin-semester-${randomUUID().slice(0, 8)}@example.invalid`;
    const emailGuru = `guru-semester-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId, guruId);
    lembagaDibuat.push(lembagaId);

    for (const [id, nama, email, sandi] of [
      [adminId, "Admin Uji", emailAdmin, SANDI],
      [guruId, "Nia Kurniasih", emailGuru, SANDI],
    ] as const) {
      await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, nama, email]);
      await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
        randomUUID(),
        id,
        id,
        await hashPassword(sandi),
      ]);
    }
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Semester",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [randomUUID(), lembagaId, adminId]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [randomUUID(), lembagaId, guruId]);

    const versiId = randomUUID();
    versiDibuat.push(versiId);
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, $3, $4)", [
      versiId,
      `uji-${versiId.slice(0, 8)}`,
      "Template uji",
      randomInt(1, 1_000_000),
    ]);
    /* Tahun ajaran + dua semester + satu kelas; active_semester memakai nilai bawaan 1. */
    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)",
      [tahunId, lembagaId, "2026/2027", "2026-07-01", "2027-06-30", versiId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)",
      [randomUUID(), lembagaId, tahunId, "2026-07-01", "2026-12-31", randomUUID(), "2027-01-01", "2027-06-30"],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [
      randomUUID(),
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

    /* Sebelum dipindah: semester I yang disebut, dan tombolnya menuju semester II. */
    const diLaptop = info.project.name.startsWith("laptop");
    /* Laptop: kaki menu + kalimat kepala A1. HP: bilah semester di bawah KepalaHP. */
    const sebutanSemester = diLaptop ? page.getByText("Semester I 2026/2027") : page.getByText("Semester I sedang dibuka di ceklis");
    await expect(sebutanSemester.first()).toBeVisible();

    await page.getByRole("button", { name: "Pindah ke Semester II" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Semua guru akan membuka Semester II 2026\/2027 saat mengisi ceklis/)).toBeVisible();
    await dialog.getByRole("button", { name: "Pindah ke Semester II" }).click();

    /* Sesudah dikonfirmasi: dialog tertutup dan nilai tersimpan di basis data. */
    await expect(dialog).toHaveCount(0);
    const tersimpan = await db.query("select active_semester from academic_years where id = $1", [tahunId]);
    expect(tersimpan.rows).toEqual([{ active_semester: 2 }]);

    /* Umpan baliknya semester yang berubah, di kaki menu (laptop) atau kepala layar (HP). */
    const sebutanBaru = diLaptop ? page.getByText("Semester II 2026/2027") : page.getByText("Semester II sedang dibuka di ceklis");
    await expect(sebutanBaru.first()).toBeVisible();
    /* Tombolnya berganti arah: dari semester II kembali ke semester I. */
    await expect(page.getByRole("button", { name: "Kembali ke Semester I" }).first()).toBeVisible();

    /* Audit mencatat nilai lama dan baru, bukan hanya nilai akhirnya. */
    const audit = await db.query(
      "select entity_id, data from audit_logs where institution_id = $1 and action = 'academic_year.set_active_semester'",
      [lembagaId],
    );
    expect(audit.rows).toEqual([{ entity_id: tahunId, data: { dari: 1, ke: 2 } }]);

    /* Guru: A1 bukan layarnya, jadi ia dialihkan ke beranda dan tombolnya tidak pernah tampil. */
    await page.context().clearCookies();
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailGuru);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    /* Tunggu sesi guru benar-benar terbentuk sebelum membuka rute berikutnya. */
    await expect(page).not.toHaveURL((url) => url.pathname === "/masuk");
    await page.goto("/kelas-anak", { waitUntil: "networkidle" });
    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(page.getByRole("button", { name: "Pindah ke Semester II" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Kembali ke Semester I" })).toHaveCount(0);
  });
});
