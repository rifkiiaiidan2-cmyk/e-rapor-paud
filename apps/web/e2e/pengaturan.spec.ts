import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * A7 Pengaturan lembaga (langkah 4 STATUS.md).
 *
 * Yang dibuktikan: admin membuka /pengaturan, mengubah NAMA lembaga dan UKURAN KERTAS, menekan
 * satu tombol utama "Simpan pengaturan", lalu memuat ulang halaman — kedua nilai itu tetap.
 * Nilainya juga diperiksa langsung di PostgreSQL (organization.name dan
 * institution_profiles.paper_size), jadi yang terbukti bukan hanya tampilan.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "pengaturan-2026";

test.describe("Pengaturan lembaga di A7", () => {
  let klien: Client | null = null;
  const penggunaDibuat: string[] = [];
  const lembagaDibuat: string[] = [];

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
    for (const id of lembagaDibuat) {
      await db.query("delete from audit_logs where institution_id = $1", [id]);
      await db.query("delete from access_tokens where institution_id = $1", [id]);
      await db.query("delete from institution_profiles where institution_id = $1", [id]);
      await db.query("delete from member where organization_id = $1", [id]);
      await db.query("delete from organization where id = $1", [id]);
    }
    for (const id of penggunaDibuat) {
      await db.query("delete from session where user_id = $1", [id]);
      await db.query("delete from account where user_id = $1", [id]);
      await db.query('delete from "user" where id = $1', [id]);
    }
    await db.end();
  });

  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

  test("admin mengubah nama dan ukuran kertas, menyimpan, lalu nilainya tetap setelah dimuat ulang", async ({ page }) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes pengaturan lembaga butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes pengaturan lembaga butuh basis data.");
      return;
    }

    const { hashPassword } = await import("better-auth/crypto");
    const adminId = randomUUID();
    const lembagaId = randomUUID();
    const emailAdmin = `admin-pengaturan-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(adminId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [adminId, "Yuli Astuti", emailAdmin]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      adminId,
      adminId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Pengaturan",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin')", [
      randomUUID(),
      lembagaId,
      adminId,
    ]);
    /* Profil lembaga seperti hasil aktivasi token: NPSN 8 angka, kertas A4, refleksi 7 hari. */
    await db.query(
      "insert into institution_profiles (institution_id, program, npsn, address_street, address_village, address_district, phone, head_name, paper_size, duplex, reflection_deadline_days, data_agreement_at) values ($1, 'KB', '69912345', 'Jl. Kenanga No. 5', 'Cibabat', 'Cimahi Utara', '0812-3456-7890', 'Ratna Dewi, S.Pd.', 'A4', false, 7, now())",
      [lembagaId],
    );
    await db.query(
      "insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, 40, 'aktif', $4, now())",
      [randomUUID(), lembagaId, `UJI${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`, adminId],
    );

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(emailAdmin);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/kelas-anak");

    await page.goto("/pengaturan", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Pengaturan lembaga" }).first()).toBeVisible();
    await expect(bidang(page, "Nama lembaga")).toHaveValue("KB Uji Pengaturan");

    /* Ubah nama lembaga dan ukuran kertas (radio asli di dalam segmen PilihSegmen). */
    await bidang(page, "Nama lembaga").fill("KB Uji Pengaturan Baru");
    await page.getByText("F4", { exact: true }).click();
    await expect(page.locator('input[name="ukuran-kertas"][value="F4"]')).toBeChecked();

    /* Satu tombol utama, labelnya menyebut hasilnya. */
    await page.getByRole("button", { name: "Simpan pengaturan" }).click();
    await expect(page.getByText("Pengaturan tersimpan. Cetak berikutnya memakai pengaturan baru.")).toBeVisible();

    /* Nilainya benar-benar tersimpan, bukan hanya tampil di layar. */
    const baris = await db.query(
      "select o.name, p.paper_size from organization o join institution_profiles p on p.institution_id = o.id where o.id = $1",
      [lembagaId],
    );
    expect(baris.rows).toEqual([{ name: "KB Uji Pengaturan Baru", paper_size: "F4" }]);

    /* Dimuat ulang: kedua nilai tetap. */
    await page.reload({ waitUntil: "networkidle" });
    await expect(bidang(page, "Nama lembaga")).toHaveValue("KB Uji Pengaturan Baru");
    await expect(page.locator('input[name="ukuran-kertas"][value="F4"]')).toBeChecked();

    /* Audit tercatat sekali dengan nama kolom yang berubah. */
    const log = await db.query("select action, data from audit_logs where institution_id = $1 and action = 'institution.update'", [
      lembagaId,
    ]);
    expect(log.rows).toHaveLength(1);
    expect(log.rows[0].data).toEqual({ kolom: ["name", "paper_size"] });
  });
});
