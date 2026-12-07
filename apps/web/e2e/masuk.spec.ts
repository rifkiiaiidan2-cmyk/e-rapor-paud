import { expect, test, type Page } from "@playwright/test";
import { randomInt, randomUUID } from "node:crypto";
import { Client } from "pg";

/**
 * Langkah 2, sisi tampilan: PAUD baru memasukkan token, mengisi data lembaga, membuat akun,
 * lalu langsung masuk ke beranda lembaga; token yang sama tidak bisa dipakai dua kali.
 *
 * Data uji dibuat langsung di PostgreSQL (hanya data palsu) lalu dihapus lagi di akhir.
 * Bila PostgreSQL tidak menyala, tes ini DILEWATI dengan pesan jelas, sama seperti tes
 * integrasi Vitest (apps/web/db/uji.ts).
 */
const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const ALFABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const SANDI = "rahasia-paud-2026";

function kodeToken(): string {
  let kode = "";
  for (let i = 0; i < 12; i++) kode += ALFABET[randomInt(ALFABET.length)];
  return kode;
}

test.describe("Masuk dan aktivasi", () => {
  let klien: Client | null = null;
  const kodeDibuat: string[] = [];
  const emailDibuat: string[] = [];
  const penggunaDibuat: string[] = [];
  const lembagaDibuat: string[] = [];

  /** Pembuat token (kolom created_by wajib terisi). */
  async function buatPembuat(db: Client): Promise<string> {
    const id = randomUUID();
    const email = `uji-token-${id.slice(0, 8)}@example.invalid`;
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, "Pengelola Uji", email]);
    penggunaDibuat.push(id);
    emailDibuat.push(email);
    return id;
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
    for (const kode of kodeDibuat) await db.query("delete from access_tokens where code = $1", [kode]);
    for (const email of emailDibuat) await db.query('delete from "user" where email = $1', [email]);
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    for (const id of lembagaDibuat) await db.query("delete from organization where id = $1", [id]);
    await db.end();
  });

  /* Label diberi tanda wajib di dalamnya, jadi pencarian memakai awal teks label. */
  const bidang = (halaman: Page, label: string) => halaman.getByRole("textbox", { name: new RegExp(`^${label}`) });
  const pilihan = (halaman: Page, label: string) => halaman.getByRole("combobox", { name: new RegExp(`^${label}`) });

  async function isiDataPaud(halaman: Page) {
    await bidang(halaman, "Nama lembaga").fill("KB Tunas Melati");
    await bidang(halaman, "NPSN").fill("69912345");
    await pilihan(halaman, "Program").selectOption("KB");
    await pilihan(halaman, "Kecamatan").selectOption("Cimahi Utara");
    await bidang(halaman, "Alamat lengkap").fill("Jl. Kenanga No. 5, Cibabat, Cimahi Utara, Kota Cimahi 40513");
    await bidang(halaman, "Nama kepala satuan").fill("Ratna Dewi, S.Pd.");
    await halaman.getByRole("checkbox").check();
    await halaman.getByRole("button", { name: "Lanjut buat akun" }).click();
  }

  test("PAUD baru mengaktifkan token, membuat akun, lalu masuk", async ({ page }, info) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes aktivasi dilewati.");
    const db = klien;
    if (!db) return;

    /* T-004: kode token tidak boleh muncul di URL mana pun selama alur aktivasi. */
    const urlDilihat: string[] = [];
    page.on("framenavigated", (bingkai) => {
      if (bingkai === page.mainFrame()) urlDilihat.push(bingkai.url());
    });

    const pembuat = await buatPembuat(db);
    const kode = kodeToken();
    kodeDibuat.push(kode);
    await db.query("insert into access_tokens (code, intended_for, quota, status, created_by) values ($1, $2, $3, 'baru', $4)", [
      kode,
      "KB Tunas Melati",
      40,
      pembuat,
    ]);

    const email = `ratna-${kode.toLowerCase()}@example.invalid`;
    emailDibuat.push(email);

    /* M0: token diperiksa, kuota tampil, lalu lanjut. */
    await page.goto("/aktivasi", { waitUntil: "networkidle" });
    await expect(page.locator("h1:visible")).toHaveCount(1);
    await expect(page.locator("h1:visible")).toHaveText("Aktifkan PAUD Anda");
    const bidangToken = bidang(page, "Token");
    await bidangToken.fill(`${kode.slice(0, 4)}-${kode.slice(4, 8)}-${kode.slice(8)}`);
    await bidangToken.blur();
    await expect(page.getByText("Token berlaku")).toBeVisible();
    await expect(page.getByText("Kuota 40 anak. Token ini belum pernah diaktifkan.")).toBeVisible();
    await page.getByRole("button", { name: "Lanjut isi data PAUD" }).click();

    /* M6-1: data PAUD. Kode dibawa lewat sessionStorage, bukan query. */
    await expect(page).toHaveURL(/\/aktivasi\/data$/);
    await expect(page.locator("h1:visible")).toHaveText("Data PAUD");
    await expect(page.getByText("Langkah 1 dari 3")).toBeVisible();
    await isiDataPaud(page);

    /* M6-2: akun pengelola. */
    await expect(page).toHaveURL(/\/aktivasi\/akun$/);
    await expect(page.locator("h1:visible")).toHaveText("Akun pengelola PAUD");
    await expect(page.getByText("Langkah 2 dari 3")).toBeVisible();

    /*
     * T-007: tombol mata kata sandi ada DI DALAM kotak isian, dan bidang sandi selebar bidang
     * Email di kelompok yang sama. Toleransi 2px: tombol setinggi target sentuh 44px sedikit
     * melewati garis tepi kotak (kotak dalamnya 42px), tetapi ikonnya tetap di dalam.
     */
    const kotakEmail = await page.getByLabel(/^Email/).boundingBox();
    const kotakSandi = await page.getByLabel(/^Kata sandi/).boundingBox();
    const kotakMata = await page.getByRole("button", { name: "Tampilkan kata sandi" }).boundingBox();
    expect(kotakEmail && kotakSandi && kotakMata).toBeTruthy();
    if (kotakEmail && kotakSandi && kotakMata) {
      expect(Math.abs(kotakSandi.width - kotakEmail.width)).toBeLessThanOrEqual(1);
      expect(kotakMata.x).toBeGreaterThanOrEqual(kotakSandi.x);
      expect(kotakMata.x + kotakMata.width).toBeLessThanOrEqual(kotakSandi.x + kotakSandi.width + 2);
      expect(kotakMata.y + kotakMata.height).toBeLessThanOrEqual(kotakSandi.y + kotakSandi.height + 2);
    }

    await bidang(page, "Nama").fill("Ratna Dewi, S.Pd.");
    await bidang(page, "Email").fill(email);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Buat akun dan aktifkan token" }).click();

    /* M6-3: beranda lembaga, sudah masuk. */
    await expect(page).toHaveURL(/\/kelas-anak$/);
    await expect(page.locator("h1:visible")).toHaveText("Selamat datang, Ratna Dewi, S.Pd.");
    await expect(page.getByText("Langkah 3 dari 3: siapkan kelas")).toBeVisible();
    if (info.project.name.startsWith("laptop")) {
      /*
       * Kalimat kuota hanya ada di kepala layar laptop; di HP kepala hanya memuat nama lembaga.
       * Butir tinjauan T-009: angkanya sisa DAN total ("Sisa kuota 40 dari 40 anak"), karena
       * sejak langkah 4 angka itu berkurang setiap anak ditambahkan.
       */
      await expect(
        page.getByText("KB Tunas Melati sudah aktif. Sisa kuota 40 dari 40 anak, berlaku sampai tiap anak lulus."),
      ).toBeVisible();
    } else {
      await expect(page.locator("header").getByText("KB Tunas Melati")).toBeVisible();
    }

    const [baris] = (await db.query("select institution_id from access_tokens where code = $1", [kode])).rows as {
      institution_id: string | null;
    }[];
    if (baris?.institution_id) lembagaDibuat.push(baris.institution_id);

    expect(urlDilihat.filter((url) => url.includes("kode="))).toEqual([]);

    /* Token sekali pakai: percobaan kedua ditolak. */
    await page.goto("/aktivasi", { waitUntil: "networkidle" });
    const ulang = bidang(page, "Token");
    await ulang.fill(kode);
    await ulang.blur();
    await expect(
      page.getByText("Token ini sudah dipakai mengaktifkan lembaga lain. Setiap token hanya berlaku sekali."),
    ).toBeVisible();
  });

  test("layar isian aktivasi tidak terbuka tanpa token di perangkat", async ({ page }) => {
    /* Tidak perlu PostgreSQL: PenjagaToken kembali ke /aktivasi sebelum bertanya ke server. */
    await page.goto("/aktivasi/data", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/aktivasi$/);
    await expect(page.locator("h1:visible")).toHaveText("Aktifkan PAUD Anda");

    await page.goto("/aktivasi/akun", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/aktivasi$/);
    await expect(page.locator("h1:visible")).toHaveText("Aktifkan PAUD Anda");
  });

  test("masuk dengan email dan kata sandi, lalu memilih peran", async ({ page }) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes masuk dilewati.");
    const db = klien;
    if (!db) return;

    const { hashPassword } = await import("better-auth/crypto");
    const email = `kepala-${randomUUID().slice(0, 8)}@example.invalid`;
    const penggunaId = randomUUID();
    const lembagaId = randomUUID();
    emailDibuat.push(email);
    penggunaDibuat.push(penggunaId);
    lembagaDibuat.push(lembagaId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [penggunaId, "Sri Wahyuni, S.Pd.", email]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      penggunaId,
      penggunaId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Tunas Melati",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'admin,kepala_satuan')", [
      randomUUID(),
      lembagaId,
      penggunaId,
    ]);

    await page.goto("/masuk", { waitUntil: "networkidle" });
    await expect(page.locator("h1:visible")).toHaveText("Masuk ke e-Rapor");
    await bidang(page, "Email").fill(email);
    await bidang(page, "Kata sandi").fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();

    await expect(page).toHaveURL(/\/pilih-peran$/);
    await expect(page.locator("h1:visible")).toHaveText("Masuk sebagai");
    await expect(page.getByRole("button", { name: /Kepala satuan/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Admin lembaga/ })).toBeVisible();

    await page.getByRole("button", { name: /Kepala satuan/ }).click();
    await expect(page).toHaveURL(/\/kelas-anak$/);
    /*
     * Langkah 4: lembaga yang sudah punya tahun ajaran mendarat di A1 "Kelas dan anak"
     * (keputusan STATUS.md 2026-12-08). M6-3 "Selamat datang" hanya untuk lembaga yang belum
     * punya tahun ajaran; lembaga uji ini baru dibuat, jadi M6-3 yang tampil.
     */
    await expect(page.locator("h1:visible")).toHaveText("Selamat datang, Sri Wahyuni, S.Pd.");
    await expect(page.getByText("Langkah 3 dari 3: siapkan kelas")).toBeVisible();
  });

  test("kata sandi salah tidak membuka sesi", async ({ page }) => {
    test.skip(!klien, "PostgreSQL tidak menyala; tes masuk dilewati.");
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await bidang(page, "Email").fill("tidak-ada@example.invalid");
    await bidang(page, "Kata sandi").fill("salah-sekali-2026");
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page.getByText("Email atau kata sandi belum cocok. Periksa huruf besar-kecilnya lalu coba lagi.")).toBeVisible();
    await expect(page).toHaveURL(/\/masuk$/);
  });
});