import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * P3 Template kurikulum (F04), ujung ke ujung: pengelola platform mengimpor berkas buku lewat
 * formulir, daftar versi menampilkan 1 versi dengan 266 TP, dan Elemen 1 bisa dibuka; berkas
 * rusak ditolak tanpa menambah versi; guru dialihkan dari /pengelola/kurikulum (T-015).
 *
 * Menggantikan apps/web/scripts/foto-kurikulum.mjs, yang memeriksa hal yang sama tetapi bukan
 * bagian pnpm periksa sehingga tidak pernah jalan di CI.
 *
 * .env dibaca dari AKAR repo (satu sumber, sama dengan next.config.mjs). Di CI berkas itu tidak
 * ada; nilainya datang dari env job (SUPER_ADMIN_EMAILS berisi email palsu khusus CI).
 *
 * Data uji: satu akun pengelola (email dari SUPER_ADMIN_EMAILS), satu akun guru, satu lembaga
 * palsu, dan satu versi template hasil salinan berkas buku dengan KODE unik per jalannya
 * (isinya tetap berkas buku asli: 266 TP). Semua dihapus lagi di akhir. Hanya data palsu.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
/* @next/env hanya CommonJS hasil bundel ncc: fungsinya diambil dari default import. */
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "kurikulum-uji-2026";
const BERKAS_BUKU = resolve(AKAR_APLIKASI, "../../packages/curriculum/buku-lacp-paud-2025.json");
/** Kode template uji: unik per jalannya supaya tidak bentrok dengan versi sungguhan. */
const AWALAN_UJI = "buku-uji-";
const emailPengelola = (process.env.SUPER_ADMIN_EMAILS ?? "").split(",")[0]?.trim() ?? "";

const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

test.describe("P3 Template kurikulum", () => {
  /*
   * Berkas ini hanya dijalankan proyek laptop (testIgnore di playwright.config.ts): yang diuji
   * perilaku server, bukan tata letak, dan ketiga tes berbagi satu akun pengelola.
   */
  test.describe.configure({ mode: "serial" });

  let klien: Client | null = null;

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
    await klien?.end();
  });

  /** Masuk lewat API aplikasi (Better Auth). Akun pengelola hanya bisa ada satu per email. */
  async function masukSebagaiPengelola(halaman: Page) {
    await halaman.goto("/masuk", { waitUntil: "networkidle" });
    const hasil = await halaman.evaluate(
      async ({ email, sandi }) => {
        const daftar = await fetch("/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password: sandi, name: "Pengelola Uji" }),
        });
        const masuk = await fetch("/api/auth/sign-in/email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password: sandi }),
        });
        return { daftar: daftar.status, masuk: masuk.status };
      },
      { email: emailPengelola, sandi: SANDI },
    );
    expect(
      hasil.masuk,
      `tidak bisa masuk sebagai pengelola ${emailPengelola} (daftar=${hasil.daftar}, masuk=${hasil.masuk}). ` +
        "Akun dengan email itu mungkin sudah ada dengan kata sandi lain; tes ini tidak mengubahnya.",
    ).toBe(200);
  }

  /** Akun guru di lembaga palsu: bukan pengelola platform, jadi P3 harus menolaknya. */
  async function masukSebagaiGuru(halaman: Page, db: Client) {
    const { hashPassword } = await import("better-auth/crypto");
    const email = `guru-${randomUUID().slice(0, 8)}@example.invalid`;
    const penggunaId = randomUUID();
    const lembagaId = randomUUID();
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [penggunaId, "Guru Uji", email]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      penggunaId,
      penggunaId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Kurikulum",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      penggunaId,
    ]);

    await halaman.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(halaman, "Email").fill(email);
    await bidang(halaman, "Kata sandi").fill(SANDI);
    await halaman.getByRole("button", { name: "Masuk" }).click();
    await expect(halaman).toHaveURL(/\/(pilih-peran|kelas-anak)?$/);
    return { penggunaId, lembagaId, email };
  }

  test("pengelola mengimpor berkas buku lewat formulir, lalu pohon Elemen 1 terbuka", async ({ page }) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes impor kurikulum dilewati.");
    test.skip(!emailPengelola, "SUPER_ADMIN_EMAILS kosong; tes impor kurikulum butuh email pengelola.");
    const db = klien;
    if (!db) return;

    const kode = `${AWALAN_UJI}${randomUUID().slice(0, 8)}`;
    try {
      await masukSebagaiPengelola(page);
      await page.goto("/pengelola/kurikulum", { waitUntil: "networkidle" });
      await expect(page.locator("h1:visible")).toHaveText("Template kurikulum");

      /* Berkas buku asli, hanya kode templatenya dibuat unik. Isinya tetap 266 TP. */
      const buku = JSON.parse(readFileSync(BERKAS_BUKU, "utf8")) as { code: string };
      const berkas = Buffer.from(JSON.stringify({ ...buku, code: kode }));

      await page.setInputFiles("#berkas-kurikulum", {
        name: `${kode}.json`,
        mimeType: "application/json",
        buffer: berkas,
      });
      await page.getByRole("button", { name: "Impor dan aktifkan versi baru" }).click();
      await expect(page.getByText("Versi ini sekarang aktif", { exact: false })).toBeVisible({ timeout: 60_000 });

      /* Daftar versi: satu baris untuk kode ini, 266 TP. Tabel ada di DOM (laptop) dan daftar
         baris juga (HP); keduanya dibaca dari markup yang sama. */
      const barisTabel = page.locator("tbody tr").filter({ hasText: kode });
      await expect(barisTabel).toHaveCount(1);
      await expect(barisTabel).toContainText("266");
      await expect(page.locator("ul li").filter({ hasText: kode })).toHaveCount(1);

      /* Pohon: Elemen 1 bisa dibuka dan memuat TP. */
      const elemenPertama = page.locator("details").first();
      await expect(elemenPertama.locator("summary")).toContainText("Elemen 1");
      await elemenPertama.locator("summary").click();
      await expect(elemenPertama.locator("li").first()).toBeVisible({ timeout: 15_000 });

      /* Versi ini tercatat di log audit sebagai curriculum.import. */
      const audit = await db.query("select data from audit_logs where action = 'curriculum.import' and entity_id = $1", [
        (await db.query("select id from curriculum_versions where code = $1", [kode])).rows[0]?.id,
      ]);
      expect(audit.rowCount).toBe(1);
    } finally {
      await bersihkan(db, { kode });
    }
  });

  test("berkas rusak ditolak tanpa menambah versi", async ({ page }) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes impor kurikulum dilewati.");
    test.skip(!emailPengelola, "SUPER_ADMIN_EMAILS kosong; tes impor kurikulum butuh email pengelola.");
    const db = klien;
    if (!db) return;

    const kode = `${AWALAN_UJI}rusak-${randomUUID().slice(0, 8)}`;
    try {
      await masukSebagaiPengelola(page);
      await page.goto("/pengelola/kurikulum", { waitUntil: "networkidle" });

      const rusak = Buffer.from(
        JSON.stringify({ code: kode, name: "Rusak", elements: [], dimensions: [], growthItems: [] }),
      );
      await page.setInputFiles("#berkas-kurikulum", { name: "rusak.json", mimeType: "application/json", buffer: rusak });
      await page.getByRole("button", { name: "Impor dan aktifkan versi baru" }).click();
      await expect(page.getByText("belum memuat satu elemen pun", { exact: false })).toBeVisible({ timeout: 30_000 });

      await expect(page.locator("tbody tr").filter({ hasText: kode })).toHaveCount(0);
      const tersimpan = await db.query("select 1 from curriculum_versions where code = $1", [kode]);
      expect(tersimpan.rowCount).toBe(0);
    } finally {
      await bersihkan(db, { kode });
    }
  });

  test("guru dialihkan dari /pengelola/kurikulum", async ({ page }) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes pengalihan peran dilewati.");
    const db = klien;
    if (!db) return;

    const dibuat = await masukSebagaiGuru(page, db);
    try {
      await page.goto("/pengelola/kurikulum", { waitUntil: "networkidle" });
      await expect(page).toHaveURL((url) => url.pathname === "/");
      await expect(page.locator("h1:visible")).toHaveText("Belum ada kelas yang ditugaskan");
      await expect(page.getByText("Template kurikulum")).toHaveCount(0);
    } finally {
      await bersihkan(db, { penggunaId: dibuat.penggunaId, lembagaId: dibuat.lembagaId, email: dibuat.email });
    }
  });

  /**
   * Menghapus data uji satu jalannya tes: log audit, versi template beserta simpulnya, sesi,
   * akun, keanggotaan, pengguna, dan lembaga palsu. Urutannya mengikuti kunci asing.
   */
  async function bersihkan(db: Client, { kode, penggunaId, lembagaId, email }: { kode?: string; penggunaId?: string; lembagaId?: string; email?: string }) {
    if (kode) {
      /* Log audit impor menunjuk versi (entity_id), jadi dihapus lebih dulu bersama versinya. */
      await db.query(
        "delete from audit_logs where entity = 'curriculum_version' and entity_id in (select id::text from curriculum_versions where code = $1)",
        [kode],
      );
      await db.query(
        "delete from curriculum_nodes where version_id in (select id from curriculum_versions where code = $1)",
        [kode],
      );
      await db.query("delete from curriculum_versions where code = $1", [kode]);
    }
    const daftarPengguna = penggunaId
      ? [penggunaId]
      : email
        ? ((await db.query('select id from "user" where email = $1', [email])).rows as { id: string }[]).map((b) => b.id)
        : [];
    for (const id of daftarPengguna) {
      await db.query("delete from audit_logs where actor_user_id = $1", [id]);
      await db.query("delete from session where user_id = $1", [id]);
      await db.query("delete from account where user_id = $1", [id]);
      await db.query("delete from member where user_id = $1", [id]);
      await db.query('delete from "user" where id = $1', [id]);
    }
    if (lembagaId) await db.query("delete from organization where id = $1", [lembagaId]);
  }
});
