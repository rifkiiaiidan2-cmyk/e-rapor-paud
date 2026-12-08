import { expect, test, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * T-031: batas panjang isian terbukti di LAYAR, bukan hanya di skema Zod.
 *
 * Permintaan pemilik produk 8 Des 2026: "pengguna sudah tertahan saat mengetik, bukan baru
 * ditolak setelah menekan simpan". Yang dibuktikan:
 *   1. mengetik 130 karakter ke bidang ber-batas 120 berhenti di 120 (peramban memotongnya lewat
 *      maxLength, jadi nilai yang sampai ke server selalu sah),
 *   2. penghitung sisa karakter baru muncul saat sisa < 20, dan berganti kalimat tepat di batas.
 *
 * CATATAN (jujur, sesuai aturan serah terima): butir T-031 mencontohkan "nama anak" di layar A3.
 * Layar A3 belum dibangun (STATUS.md mencatatnya sebagai sisa langkah 4), jadi belum ada rute
 * yang bisa dibuka. Tes ini memakai bidang ber-batas 120 di layar yang SUDAH ada: "Nama guru" di
 * dialog A5 (/kelas-anak/[kelasId]). Batasnya berasal dari konstanta yang sama
 * (BATAS.namaOrangTua) dan komponen yang sama (Bidang), jadi perilaku nama anak nanti identik.
 * Begitu A3 dibangun, satu tes serupa perlu ditambahkan untuk nama anak.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "batas-isian-2026";

test.describe("Batas panjang isian di layar (T-031)", () => {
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
      await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [id]);
      await db.query("delete from invitation where organization_id = $1", [id]);
      await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [id]);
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

  /** Menyiapkan lembaga + kelas, masuk sebagai admin, lalu membuka dialog Undang guru di A2. */
  async function bukaDialogUndang(page: Page): Promise<{ kelasId: string }> {
    const db = klien;
    if (!db) throw new Error("PostgreSQL tidak menyala");

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const lembagaId = randomUUID();
    const kelasId = randomUUID();
    const tahunId = randomUUID();
    const emailAdmin = `admin-batas-${randomUUID().slice(0, 8)}@example.invalid`;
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
      "KB Uji Batas Isian",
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
    await expect(page.getByRole("dialog")).toBeVisible();
    return { kelasId };
  }

  test("mengetik 130 karakter di bidang ber-batas 120 berhenti di 120", async ({ page }) => {
    if (!klien) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes batas isian butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes batas isian butuh basis data.");
      return;
    }

    await bukaDialogUndang(page);
    const nama = bidang(page, "Nama guru");

    /* Atribut maxLength benar-benar sampai ke DOM, bukan hanya niat di komponen. */
    await expect(nama).toHaveAttribute("maxLength", "120");

    const diketik = "N".repeat(130);
    await nama.fill(diketik);
    const nilai = await nama.inputValue();
    expect(nilai).toHaveLength(120);
    expect(nilai).toBe(diketik.slice(0, 120));
  });

  test("penghitung sisa karakter muncul hanya saat sisa < 20", async ({ page }) => {
    if (!klien) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes batas isian butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes batas isian butuh basis data.");
      return;
    }

    await bukaDialogUndang(page);
    const nama = bidang(page, "Nama guru");

    /* Jauh dari batas: tidak ada derau penghitung. */
    await nama.fill("Nia");
    await expect(page.getByText(/Sisa \d+ karakter\./)).toHaveCount(0);

    /* Sisa 5 (120 - 115): penghitung muncul dengan angka yang benar. */
    await nama.fill("N".repeat(115));
    await expect(page.getByText("Sisa 5 karakter.")).toBeVisible();

    /* Tepat di batas: kalimatnya berganti, bukan "Sisa 0 karakter". */
    await nama.fill("N".repeat(120));
    await expect(page.getByText(/Batas panjang kolom ini sudah tercapai/)).toBeVisible();
  });
});
