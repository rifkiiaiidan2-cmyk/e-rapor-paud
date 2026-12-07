import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * T-016: pendaftaran akun publik DITUTUP. Sebelum perbaikan ini, siapa pun bisa
 * POST /api/auth/sign-up/email dengan email apa saja, dan karena pengelola platform hanya
 * ditentukan oleh SUPER_ADMIN_EMAILS, orang pertama yang mendaftar dengan email itu langsung
 * menjadi pengelola platform.
 *
 * Yang dibuktikan di sini (lapisan HTTP, tempat celahnya berada):
 * 1. POST /api/auth/sign-up/email tanpa sesi ditolak dan tidak membuat akun.
 * 2. Email yang ada di SUPER_ADMIN_EMAILS tidak bisa mendaftar sendiri.
 * 3. Satu-satunya jalan membuat akun guru, tautan undangan, berjalan: akun, keanggotaan, dan
 *    status undangan ditulis server dalam satu langkah, lalu guru bisa masuk.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
/* .env dibaca dari AKAR repo, satu sumber dengan next.config.mjs dan scripts/muat-env.mjs. */
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "guru-undangan-2026";
const emailPengelola = (process.env.SUPER_ADMIN_EMAILS ?? "").split(",")[0]?.trim() ?? "";

test.describe("Pendaftaran akun tertutup (T-016)", () => {
  let klien: Client | null = null;
  const penggunaDibuat: string[] = [];
  const emailDibuat: string[] = [];
  const lembagaDibuat: string[] = [];

  /** Di lokal tes dilewati bila prasyarat tidak ada; di CI DILEMPAR supaya gagal (T-017). */
  function lewatiAtauGagal(sebab: string): void {
    if (process.env.CI) throw new Error(sebab);
    test.skip(true, sebab);
  }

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
    /* Log audit menahan penghapusan pengguna dan lembaga (kunci asing), jadi dibersihkan dulu. */
    for (const id of penggunaDibuat) await db.query("delete from audit_logs where actor_user_id = $1", [id]);
    for (const id of lembagaDibuat) await db.query("delete from audit_logs where institution_id = $1", [id]);
    for (const email of emailDibuat) {
      await db.query('delete from audit_logs where actor_user_id in (select id from "user" where email = $1)', [email]);
      await db.query('delete from "user" where email = $1', [email]);
    }
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    for (const id of lembagaDibuat) await db.query("delete from organization where id = $1", [id]);
    await db.end();
  });

  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });

  /** Mencoba mendaftar lewat endpoint publik Better Auth dari halaman aplikasi (membawa Origin). */
  async function cobaDaftar(halaman: Page, email: string): Promise<{ status: number; isi: string }> {
    await halaman.goto("/masuk", { waitUntil: "networkidle" });
    return halaman.evaluate(
      async ({ email, sandi }) => {
        const jawab = await fetch("/api/auth/sign-up/email", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password: sandi, name: "Penyusup" }),
        });
        return { status: jawab.status, isi: await jawab.text() };
      },
      { email, sandi: SANDI },
    );
  }

  test("POST /api/auth/sign-up/email tanpa sesi ditolak dan tidak membuat akun", async ({ page }) => {
    const db = klien;
    if (!db) return lewatiAtauGagal("PostgreSQL tidak menyala; tes pendaftaran butuh basis data.");

    const email = `penyusup-${randomUUID().slice(0, 8)}@example.invalid`;
    emailDibuat.push(email);

    const hasil = await cobaDaftar(page, email);
    expect(hasil.status, `pendaftaran publik masih terbuka: ${hasil.isi}`).toBe(400);
    expect(hasil.isi).toContain("EMAIL_PASSWORD_SIGN_UP_DISABLED");

    const tersimpan = await db.query('select 1 from "user" where email = $1', [email]);
    expect(tersimpan.rowCount, "endpoint pendaftaran membuat baris user").toBe(0);
  });

  test("email di SUPER_ADMIN_EMAILS tidak bisa mendaftar sendiri", async ({ page }) => {
    const db = klien;
    if (!db) return lewatiAtauGagal("PostgreSQL tidak menyala; tes pendaftaran butuh basis data.");
    if (!emailPengelola) return lewatiAtauGagal("SUPER_ADMIN_EMAILS kosong; tes pengelola butuh email itu.");

    /*
     * Inilah celah T-016: pengelola platform HANYA ditentukan oleh email di SUPER_ADMIN_EMAILS,
     * jadi pendaftaran dengan email itu harus ditolak SEBELUM ada baris dibuat.
     *
     * Yang diperiksa hanya jawaban HTTP-nya, bukan jumlah baris: e2e/kurikulum.spec.ts membuat
     * akun pengelola uji di basis data yang sama dan berjalan bersamaan, sehingga menghitung
     * baris "user" di sini akan balapan dengan tes itu. Bukti tidak ada akun yang lahir ada di
     * tes pertama, yang memakai email unik per jalannya.
     */
    const hasil = await cobaDaftar(page, emailPengelola);
    expect(hasil.status, `email pengelola bisa mendaftar sendiri: ${hasil.isi}`).toBe(400);
    expect(hasil.isi).toContain("EMAIL_PASSWORD_SIGN_UP_DISABLED");
  });

  test("tautan undangan membuat akun guru, lalu guru bisa masuk", async ({ page }) => {
    const db = klien;
    if (!db) return lewatiAtauGagal("PostgreSQL tidak menyala; tes undangan butuh basis data.");

    const pengundangId = randomUUID();
    const lembagaId = randomUUID();
    const undanganId = randomUUID();
    const email = `guru-undangan-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(pengundangId);
    emailDibuat.push(email);
    lembagaDibuat.push(lembagaId);

    /* Admin pengundang + lembaga + undangan pending, dibuat langsung di basis data. */
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [
      pengundangId,
      "Admin Uji",
      `admin-${undanganId.slice(0, 8)}@example.invalid`,
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Undangan",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query(
      "insert into invitation (id, organization_id, email, role, status, expires_at, inviter_id) values ($1, $2, $3, 'guru', 'pending', now() + interval '7 days', $4)",
      [undanganId, lembagaId, email, pengundangId],
    );

    await page.goto(`/undangan/${undanganId}`, { waitUntil: "networkidle" });
    await expect(page.locator("h1:visible")).toHaveText("Buat kata sandi");
    await bidang(page, "Nama").fill("Guru Undangan");
    await bidang(page, "Kata sandi baru").fill(SANDI);
    await page.getByRole("button", { name: "Buat akun dan masuk" }).click();

    /* Satu peran (guru) → /pilih-peran meneruskan ke beranda guru. */
    await expect(page).toHaveURL((url) => url.pathname === "/");
    await expect(page.locator("h1:visible")).toHaveText("Belum ada kelas yang ditugaskan");

    const [pengguna] = (await db.query('select id from "user" where email = $1', [email])).rows as { id: string }[];
    expect(pengguna?.id, "akun guru tidak dibuat").toBeTruthy();
    if (!pengguna) return;

    const kredensial = await db.query("select password from account where user_id = $1", [pengguna.id]);
    expect(kredensial.rowCount).toBe(1);
    expect(kredensial.rows[0]?.password).not.toBe(SANDI);

    const anggota = await db.query("select role from member where user_id = $1 and organization_id = $2", [
      pengguna.id,
      lembagaId,
    ]);
    expect(anggota.rows[0]?.role).toBe("guru");

    const undangan = await db.query("select status from invitation where id = $1", [undanganId]);
    expect(undangan.rows[0]?.status).toBe("accepted");

    /* Kata sandi yang dibuat lewat undangan benar-benar bisa dipakai masuk. */
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill(email);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/");
  });
});
