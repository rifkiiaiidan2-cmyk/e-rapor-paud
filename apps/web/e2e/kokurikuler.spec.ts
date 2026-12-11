import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { tungguCeklisHidup } from "./bantu";

/**
 * Rancangan L06-2 MISI 4: tab "Kokurikuler" (delapan dimensi KM/SM/K) di layar G2, dari peramban.
 *
 * Yang dibuktikan:
 * 1. (laptop dan HP) Delapan dimensi diisi: tab menghitung 8/8, basis data berisi delapan baris di
 *    simpul dimensi, tab elemen tetap 0/2 dan "Ceklis" di G1 tetap 0% (dimensi bukan TP), kertas
 *    halaman 7 memuat kemajuannya, dan semuanya tetap sesudah muat ulang. Kotak "Kegiatan" tidak ada.
 * 2. (laptop) Papan ketik 1/2/3 mengisi dimensi lalu memindahkan fokus ke dimensi berikutnya.
 * 3. (laptop dan HP) Anak yang sudah keluar: pilihan nonaktif, Catatan menyebut hanya bisa dilihat.
 * 4. (laptop saja) Tanpa sinyal: pilihan tersimpan di perangkat, tampil lagi sesudah muat ulang
 *    saat kirimannya masih tertahan, dan masuk basis data sesudah dilepas.
 *
 * Skenario 2 dan 4 hanya di proyek laptop (papan ketik milik laptop; luring sengaja hanya laptop
 * sejak L05-4 misi 5). Pemilik produk menunda proyek hp-375 sampai akhir langkah 12.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "kokurikuler-2026";

/** Delapan dimensi profil lulusan seperti buku, urut. */
const DIMENSI = [
  "Keimanan dan Ketakwaan terhadap Tuhan YME",
  "Kewargaan",
  "Penalaran Kritis",
  "Kreativitas",
  "Kolaborasi",
  "Kemandirian",
  "Kesehatan",
  "Komunikasi",
];

type Tingkat = "KM" | "SM" | "K";
/** Urutan radio di tiap baris dan segmen: KM, SM, K = indeks 0, 1, 2. */
const URUTAN = { KM: 0, SM: 1, K: 2 } as const;
/** Isian skenario 1, satu per dimensi. */
const PILIHAN: Tingkat[] = ["K", "SM", "SM", "K", "K", "SM", "KM", "K"];

interface Uji {
  emailGuru: string;
  kelasId: string;
  semester1: string;
  /** dimensi urut seperti DIMENSI */
  dimensiId: string[];
  arka: { anakId: string; enrollmentId: string };
  aulia: { anakId: string; enrollmentId: string };
  citra: { anakId: string };
}

test.describe("Kokurikuler di layar G2 (L06-2 misi 4)", () => {
  /* Sama dengan spec ceklis lain: server dev menyusun rute saat diminta, jadi batas bawaan 30 detik terlalu ketat. */
  test.describe.configure({ timeout: 120_000 });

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
      await db.query("delete from growth_ratings where institution_id = $1", [id]);
      await db.query("delete from semester_records where institution_id = $1", [id]);
      await db.query(
        "delete from checklist_entries where enrollment_id in (select id from enrollments where institution_id = $1)",
        [id],
      );
      await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [id]);
      await db.query("delete from enrollments where institution_id = $1", [id]);
      await db.query("delete from students where institution_id = $1", [id]);
      await db.query("delete from classes where institution_id = $1", [id]);
      await db.query("delete from semesters where institution_id = $1", [id]);
      await db.query("delete from academic_years where institution_id = $1", [id]);
      await db.query("delete from member where organization_id = $1", [id]);
      await db.query("delete from organization where id = $1", [id]);
    }
    for (const id of versiDibuat) await db.query("delete from curriculum_nodes where version_id = $1", [id]);
    for (const id of versiDibuat) await db.query("delete from curriculum_versions where id = $1", [id]);
    for (const id of penggunaDibuat) await db.query('delete from "user" where id = $1', [id]);
    await db.end();
  });

  /** Satu lembaga palsu: satu wali kelas, satu kelas, dua anak aktif dan satu anak keluar, kurikulum satu elemen + 8 dimensi. */
  async function siapkanUji(db: Client): Promise<Uji> {
    const { hashPassword } = await import("better-auth/crypto");
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const kelasId = randomUUID();
    const versiId = randomUUID();
    const emailGuru = "guru-koku-" + randomUUID().slice(0, 8) + "@example.invalid";
    penggunaDibuat.push(guruId);
    lembagaDibuat.push(lembagaId);
    versiDibuat.push(versiId);

    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [guruId, "Nia Kurniasih", emailGuru]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      guruId,
      guruId,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Kokurikuler",
      "uji-koku-" + lembagaId.slice(0, 8),
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [randomUUID(), lembagaId, guruId]);

    /* Kurikulum: satu elemen dengan dua TP (supaya tab elemen ada) dan delapan dimensi kokurikuler. */
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, 'Template uji kokurikuler', $3)", [
      versiId,
      "uji-koku-" + versiId.slice(0, 8),
      Math.floor(Math.random() * 900000) + 1000,
    ]);
    const simpul = async (id: string, induk: string | null, kind: string, kode: string, judul: string, urut: number) => {
      await db.query("insert into curriculum_nodes (id, version_id, parent_id, kind, code, title, sort_order) values ($1, $2, $3, $4, $5, $6, $7)", [
        id,
        versiId,
        induk,
        kind,
        kode,
        judul,
        urut,
      ]);
    };
    const elemenId = randomUUID();
    const capaianId = randomUUID();
    const subId = randomUUID();
    await simpul(elemenId, null, "element", "1", "Nilai Agama dan Budi Pekerti", 1);
    await simpul(capaianId, elemenId, "outcome", "A", "Murid mengenal ajaran agama", 1);
    await simpul(subId, capaianId, "subelement", "I", "Mengenal Ajaran Agama", 1);
    await simpul(randomUUID(), subId, "objective", "1", "Murid menyebutkan nama Tuhannya", 1);
    await simpul(randomUUID(), subId, "objective", "2", "Murid menyebut ciptaan Tuhan", 2);
    const dimensiId: string[] = [];
    for (const [i, judul] of DIMENSI.entries()) {
      const id = randomUUID();
      dimensiId.push(id);
      await simpul(id, null, "dimension", String(i + 1), judul, i + 1);
    }

    await db.query(
      "insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, '2026/2027', '2026-07-01', '2027-06-30', $3)",
      [tahunId, lembagaId, versiId],
    );
    const semester1 = randomUUID();
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, '2026-07-01', '2026-12-31')",
      [semester1, lembagaId, tahunId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 2, '2027-01-01', '2027-06-30')",
      [randomUUID(), lembagaId, tahunId],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, 'Kelompok B', '5-6')", [
      kelasId,
      lembagaId,
      tahunId,
    ]);
    await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali')", [kelasId, guruId]);

    async function tambahAnak(nama: string, panggilan: string, status: "aktif" | "keluar") {
      const anakId = randomUUID();
      const enrollmentId = randomUUID();
      await db.query("insert into students (id, institution_id, full_name, nickname, birth_date, sex) values ($1, $2, $3, $4, '2021-01-01', 'L')", [
        anakId,
        lembagaId,
        nama,
        panggilan,
      ]);
      await db.query(
        "insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, $6)",
        [enrollmentId, lembagaId, anakId, kelasId, tahunId, status],
      );
      return { anakId, enrollmentId };
    }

    /* Urutan PindahAnak = nama lengkap anak AKTIF: Arka, lalu Aulia. Citra sudah keluar. */
    const arka = await tambahAnak("Arka Wijaya", "Arka", "aktif");
    const aulia = await tambahAnak("Aulia Rahma", "Aulia", "aktif");
    const citra = await tambahAnak("Citra Lestari", "Citra", "keluar");

    return { emailGuru, kelasId, semester1, dimensiId, arka, aulia, citra };
  }

  async function masuk(page: Page, email: string) {
    await page.context().clearCookies();
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await page.getByRole("textbox", { name: /^Email/ }).fill(email);
    await page.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).not.toHaveURL((url) => url.pathname === "/masuk");
  }

  /** Alamat layar G2 satu anak; semester disebut supaya tidak bergantung semester aktif. */
  const tautanAnak = (uji: Uji, anakId: string) => "/kelas/" + uji.kelasId + "/anak/" + anakId + "?semester=" + uji.semester1;

  const tabKoku = (page: Page) => page.getByRole("tab", { name: /^Kokurikuler/ });

  /** Membuka layar anak, menunggu React hidup, lalu membuka tab Kokurikuler. */
  async function bukaTabKoku(page: Page, uji: Uji, anakId: string): Promise<Locator> {
    await page.goto(tautanAnak(uji, anakId), { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    const tab = tabKoku(page);
    await tab.click();
    await expect(page.getByText(/^8 dimensi profil lulusan$/).filter({ visible: true })).toBeVisible();
    return tab;
  }

  /**
   * Grup radio satu dimensi. Nama grup beda di dua tata letak: laptop "Dimensi 3: Penalaran Kritis",
   * HP "Tingkat Dimensi 3" (tombol segmen tanpa teks butir).
   */
  const grupDimensi = (page: Page, diLaptop: boolean, no: number) =>
    page.getByRole("radiogroup", {
      name: diLaptop ? new RegExp(`^Dimensi ${no}: ${DIMENSI[no - 1]}$`) : `Tingkat Dimensi ${no}`,
      exact: !diLaptop,
    });

  /** Yang diketuk labelnya: radio aslinya disembunyikan (sr-only). */
  const pilih = (page: Page, diLaptop: boolean, no: number, tingkat: Tingkat) =>
    grupDimensi(page, diLaptop, no).locator("label").nth(URUTAN[tingkat]).click();

  const radioDi = (page: Page, diLaptop: boolean, no: number, tingkat: Tingkat) =>
    grupDimensi(page, diLaptop, no).locator("input").nth(URUTAN[tingkat]);

  const statusSimpan = (page: Page) => page.getByRole("status").first();

  /** Nilai dimensi satu anak di basis data: peta simpul -> tingkat (NULL = dikosongkan). */
  async function bacaDimensi(db: Client, uji: Uji, enrollmentId: string) {
    const r = await db.query("select node_id, level from checklist_entries where enrollment_id = $1 and semester_id = $2", [
      enrollmentId,
      uji.semester1,
    ]);
    return new Map<string, string | null>(r.rows.map((b: { node_id: string; level: string | null }) => [b.node_id, b.level]));
  }

  function lewatiBilaTanpaDb(db: Client | null): asserts db is Client {
    if (db) return;
    if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes kokurikuler butuh basis data.");
    test.skip(true, "PostgreSQL tidak menyala; tes kokurikuler butuh basis data.");
    throw new Error("dilewati");
  }

  test("delapan dimensi terisi: 8/8, basis data berisi, bukan TP, tetap sesudah muat ulang", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    const diLaptop = info.project.name.startsWith("laptop");
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    const tab = await bukaTabKoku(page, uji, uji.arka.anakId);
    await expect(tab).toContainText("0/8");

    /* Nama kegiatan ditunda (jawaban pemilik produk 11 Des): kotak "Kegiatan" dan "Ubah untuk kelas" tidak ada. */
    await expect(page.getByText("Ubah untuk kelas")).toHaveCount(0);
    if (diLaptop) await expect(page.getByText("Dimensi", { exact: true })).toBeVisible();
    await expect(page.getByText("Kegiatan", { exact: false })).toHaveCount(0);

    for (const [i, tingkat] of PILIHAN.entries()) await pilih(page, diLaptop, i + 1, tingkat);
    await expect(tab).toContainText("8/8");

    /* Basis data: delapan baris, tepat di simpul dimensi, nilainya sesuai pilihan. */
    await expect.poll(async () => (await bacaDimensi(db, uji, uji.arka.enrollmentId)).size, { message: "dimensi harus sampai ke server" }).toBe(8);
    const tersimpan = await bacaDimensi(db, uji, uji.arka.enrollmentId);
    for (const [i, id] of uji.dimensiId.entries()) expect(tersimpan.get(id), `dimensi ${DIMENSI[i]}`).toBe(PILIHAN[i]);
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);

    /* Dimensi bukan TP: tab elemen tetap 0/2 dan "Ceklis" di G1 tetap 0%. */
    await expect(page.getByRole("tab", { name: /^Nilai Agama dan Budi Pekerti/ })).toContainText("0/2");

    /* Kertas halaman 7: kolom kanan di laptop, lembar "Lihat rapor" di HP. */
    const kertas = diLaptop
      ? page.getByRole("region", { name: "Halaman 7, seperti yang dicetak" })
      : await (async () => {
          await page.getByRole("button", { name: "Lihat rapor" }).click();
          return page.getByRole("dialog");
        })();
    await expect(kertas).toContainText("8 dari 8 dimensi terisi");
    if (!diLaptop) await page.keyboard.press("Escape");

    /* Muat ulang: semuanya dibaca lagi dari server (nilai awal wajib memuat dimensi). */
    await page.reload({ waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await tabKoku(page).click();
    await expect(tabKoku(page)).toContainText("8/8");
    for (const [i, tingkat] of PILIHAN.entries()) await expect(radioDi(page, diLaptop, i + 1, tingkat), `dimensi ${i + 1}`).toBeChecked();

    await page.goto("/kelas", { waitUntil: "networkidle" });
    await expect(page.getByRole("link", { name: /Arka Wijaya/ })).toContainText("Ceklis 0%");
  });

  test("papan ketik laptop: 3 dan 1 mengisi dimensi lalu fokus pindah ke dimensi berikutnya", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    test.skip(!info.project.name.startsWith("laptop"), "Papan ketik 1/2/3 adalah milik tata letak laptop.");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabKoku(page, uji, uji.arka.anakId);
    await expect(page.getByText("panah atas/bawah pindah dimensi")).toBeVisible();

    await grupDimensi(page, true, 1).locator("input").first().focus();
    await page.keyboard.press("3");
    await expect(radioDi(page, true, 1, "K")).toBeChecked();
    /* Fokus pindah ke radio K di dimensi ke-2; "1" lalu mengisi KM di sana. */
    await expect(radioDi(page, true, 2, "K")).toBeFocused();
    await page.keyboard.press("1");
    await expect(radioDi(page, true, 2, "KM")).toBeChecked();

    await expect
      .poll(async () => {
        const peta = await bacaDimensi(db, uji, uji.arka.enrollmentId);
        return [peta.get(uji.dimensiId[0] ?? ""), peta.get(uji.dimensiId[1] ?? "")];
      })
      .toEqual(["K", "KM"]);
  });

  test("anak yang sudah keluar: pilihan nonaktif, hanya bisa dilihat", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    const diLaptop = info.project.name.startsWith("laptop");
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabKoku(page, uji, uji.citra.anakId);

    await expect(page.getByText("Ananda sudah tidak aktif di kelas ini. Ceklis hanya bisa dilihat.")).toBeVisible();
    await expect(radioDi(page, diLaptop, 1, "K")).toBeDisabled();
    await expect(radioDi(page, diLaptop, 8, "KM")).toBeDisabled();
  });

  /** Memutus sinyal, lalu menunggu peramban benar-benar melaporkan dirinya luring. */
  async function putusSinyal(page: Page) {
    await page.context().setOffline(true);
    await page.waitForFunction(() => navigator.onLine === false);
  }

  async function sambungSinyal(page: Page) {
    await page.context().setOffline(false);
    await page.waitForFunction(() => navigator.onLine === true);
  }

  /**
   * Menahan kiriman server action ke halaman ini: POST ke alamat halaman ditangkap SEBELUM keluar
   * dari peramban, jadi tidak ada satu pun yang sampai ke server sampai `lepas()`. Pola yang sama
   * dengan e2e/ceklis-luring.spec.ts (T-049) dan e2e/data-semester.spec.ts.
   */
  async function tahanKirimKeHalaman(page: Page, jalur: string) {
    const ditahan: Route[] = [];
    let menahan = true;
    const penangan = async (route: Route) => {
      const permintaan = route.request();
      if (menahan && permintaan.method() === "POST" && permintaan.url().includes(jalur)) {
        ditahan.push(route);
        return;
      }
      await route.continue();
    };
    await page.route("**/kelas/**", penangan);
    return {
      jumlah: () => ditahan.length,
      lepas: async () => {
        menahan = false;
        await page.unroute("**/kelas/**", penangan);
        for (const route of ditahan) {
          try {
            await route.continue();
          } catch {
            /* Muat ulang sudah membatalkan kiriman ini; tidak ada yang perlu diteruskan. */
          }
        }
      },
    };
  }

  test("tanpa sinyal: pilihan tersimpan di perangkat, tampil lagi sesudah muat ulang, masuk basis data saat dilepas", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    test.skip(!info.project.name.startsWith("laptop"), "Skenario tanpa sinyal dijalankan di proyek laptop (L05-4 misi 5).");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabKoku(page, uji, uji.arka.anakId);
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);

    /* 1. Luring: dua dimensi diisi; hanya ada di antrean perangkat. */
    await putusSinyal(page);
    await pilih(page, true, 3, "SM");
    await pilih(page, true, 7, "K");
    await expect(statusSimpan(page)).toHaveText(/Tersimpan di HP, dikirim saat ada sinyal/);
    expect((await bacaDimensi(db, uji, uji.arka.enrollmentId)).size, "isian luring tidak boleh sudah sampai ke server").toBe(0);

    /* 2. Sinyal kembali, kirimannya DITAHAN, lalu halaman dimuat ulang: yang menampilkan nilainya pasti antrean perangkat. */
    const tahan = await tahanKirimKeHalaman(page, "/kelas/" + uji.kelasId + "/anak/" + uji.arka.anakId);
    await sambungSinyal(page);
    await page.reload({ waitUntil: "load" });
    await tungguCeklisHidup(page);
    await tabKoku(page).click();
    await expect(radioDi(page, true, 3, "SM")).toBeChecked();
    await expect(radioDi(page, true, 7, "K")).toBeChecked();
    await expect(tabKoku(page)).toContainText("2/8");
    await expect(statusSimpan(page)).toHaveText(/Menyimpan/);
    await expect.poll(() => tahan.jumlah(), { message: "halaman ini harus mengirim, dan kirimannya tertahan" }).toBeGreaterThan(0);
    expect((await bacaDimensi(db, uji, uji.arka.enrollmentId)).size, "selama tertahan, tidak ada yang boleh sampai ke server").toBe(0);

    /* 3. Dilepas: terkirim, statusnya jujur, dan basis data berisi. */
    await tahan.lepas();
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);
    await expect.poll(async () => (await bacaDimensi(db, uji, uji.arka.enrollmentId)).size).toBe(2);
    const peta = await bacaDimensi(db, uji, uji.arka.enrollmentId);
    expect(peta.get(uji.dimensiId[2] ?? "")).toBe("SM");
    expect(peta.get(uji.dimensiId[6] ?? "")).toBe("K");
  });
});
