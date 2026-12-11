import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { tungguCeklisHidup } from "./bantu";

/**
 * Rancangan L06-1 MISI 9: tab "Data semester" di layar G2, dibuktikan dari peramban.
 *
 * Yang dibuktikan:
 * 1. (laptop dan HP) Semua bidang diisi: tinggi 1080 cm memberi peringatan tetapi TERSIMPAN, nilai di
 *    basis data benar, tab menghitung 10/10, kertas halaman 7 memuat angkanya, dan semuanya tetap
 *    sesudah muat ulang.
 * 2. (laptop) Mengetik "12" di Berat tidak menyentuh ceklis: papan ketik 1/2/3 hanya milik tabel TP.
 * 3. (laptop dan HP) Kolom yang tak terbaca ("abc") menahan pindah anak: layar tetap, tab Data
 *    terbuka, Catatan tampil; sesudah diperbaiki Catatan hilang dan pindah berjalan. Isian lain yang
 *    sah ikut terkirim.
 * 4. (laptop dan HP) Anak yang sudah keluar: kolom dan segmen nonaktif, Catatan menyebut hanya bisa dilihat.
 * 5. (laptop saja, seperti ceklis tanpa sinyal) Tanpa sinyal: isian tersimpan di perangkat, tampil
 *    lagi sesudah muat ulang saat kirimannya masih tertahan, dan masuk basis data sesudah dilepas.
 *
 * Skenario 2 dan 5 hanya di proyek laptop: papan ketik adalah milik laptop, dan skenario tanpa sinyal
 * sengaja hanya di laptop sejak L05-4 misi 5. Proyek HP menjalankan skenario bersinyal lainnya.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "data-semester-2026";

/** Tujuh butir tumbuh kembang seperti buku, urut. */
const BUTIR = ["Perkembangan fisik", "Penglihatan", "Pendengaran", "Kesehatan", "Kebersihan", "Kerapian", "Keamanan"];

/** Penilaian yang dipilih di skenario 1: urutan segmen K, C, B = indeks 0, 1, 2. */
const PILIHAN: ("K" | "C" | "B")[] = ["B", "B", "B", "C", "B", "C", "B"];
const URUTAN_SEGMEN = { K: 0, C: 1, B: 2 } as const;

interface Uji {
  emailGuru: string;
  kelasId: string;
  semester1: string;
  /** butir tumbuh kembang urut seperti BUTIR */
  butirId: string[];
  arka: { anakId: string; enrollmentId: string };
  aulia: { anakId: string; enrollmentId: string };
  citra: { anakId: string };
}

test.describe("Data semester di layar G2 (L06-1 misi 9)", () => {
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

  /** Satu lembaga palsu: satu wali kelas, satu kelas, dua anak aktif dan satu anak keluar, kurikulum satu elemen + 7 butir. */
  async function siapkanUji(db: Client): Promise<Uji> {
    const { hashPassword } = await import("better-auth/crypto");
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const kelasId = randomUUID();
    const versiId = randomUUID();
    const emailGuru = "guru-data-" + randomUUID().slice(0, 8) + "@example.invalid";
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
      "KB Uji Data Semester",
      "uji-data-" + lembagaId.slice(0, 8),
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [randomUUID(), lembagaId, guruId]);

    /* Kurikulum: satu elemen dengan dua TP (supaya tab elemen ada) dan tujuh butir tumbuh kembang. */
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, 'Template uji data semester', $3)", [
      versiId,
      "uji-data-" + versiId.slice(0, 8),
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
    const butirId: string[] = [];
    for (const [i, judul] of BUTIR.entries()) {
      const id = randomUUID();
      butirId.push(id);
      await simpul(id, null, "growth_item", String(i + 1), judul, i + 1);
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

    return { emailGuru, kelasId, semester1, butirId, arka, aulia, citra };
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

  /** Membuka layar anak, menunggu React hidup, lalu membuka tab Data semester. */
  async function bukaTabData(page: Page, uji: Uji, anakId: string): Promise<Locator> {
    await page.goto(tautanAnak(uji, anakId), { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    const tab = page.getByRole("tab", { name: /^Data semester/ });
    await tab.click();
    await expect(page.getByRole("textbox", { name: "Berat badan" })).toBeVisible();
    return tab;
  }

  const kolom = (page: Page, nama: string) => page.getByRole("textbox", { name: nama, exact: true });
  const grupButir = (page: Page, judul: string) => page.getByRole("radiogroup", { name: judul, exact: true });
  const statusSimpan = (page: Page) => page.getByRole("status").first();

  /** Mengisi semua bidang seperti gambar G2-D: 18,4 kg, 1080 cm (keliru), 50 cm, 2 / 1 / 0 hari, dan tujuh penilaian. */
  async function isiSemua(page: Page) {
    await kolom(page, "Berat badan").fill("18,4");
    await kolom(page, "Tinggi badan").fill("1080");
    await kolom(page, "Lingkar kepala").fill("50");
    await kolom(page, "Sakit").fill("2");
    await kolom(page, "Izin").fill("1");
    /* Yang diketuk labelnya: radio aslinya disembunyikan (sr-only). */
    for (const [i, judul] of BUTIR.entries()) {
      const pilihan = PILIHAN[i];
      if (pilihan === undefined) throw new Error("PILIHAN harus selengkap BUTIR");
      await grupButir(page, judul).locator("label").nth(URUTAN_SEGMEN[pilihan]).click();
    }
  }

  /** Baris data semester satu anak; null bila belum ada. Angka dibaca sebagai bilangan, bukan teks numeric. */
  async function bacaBaris(db: Client, uji: Uji, enrollmentId: string) {
    const r = await db.query(
      `select weight_kg::float8 as berat, height_cm::float8 as tinggi, head_cm::float8 as kepala,
              sick_days as sakit, permit_days as izin, absent_days as tanpa
         from semester_records where enrollment_id = $1 and semester_id = $2`,
      [enrollmentId, uji.semester1],
    );
    return r.rows[0] ?? null;
  }

  async function bacaRating(db: Client, uji: Uji, enrollmentId: string) {
    const r = await db.query("select node_id, rating from growth_ratings where enrollment_id = $1 and semester_id = $2", [
      enrollmentId,
      uji.semester1,
    ]);
    return new Map<string, string | null>(r.rows.map((b: { node_id: string; rating: string | null }) => [b.node_id, b.rating]));
  }

  function lewatiBilaTanpaDb(db: Client | null): asserts db is Client {
    if (db) return;
    if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes data semester butuh basis data.");
    test.skip(true, "PostgreSQL tidak menyala; tes data semester butuh basis data.");
    throw new Error("dilewati");
  }

  test("semua bidang terisi: 1080 cm diperingatkan tetapi tersimpan, tab 10/10, tetap sesudah muat ulang", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    const diLaptop = info.project.name.startsWith("laptop");
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    const tab = await bukaTabData(page, uji, uji.arka.anakId);
    await expect(tab).toContainText("0/10");

    await isiSemua(page);

    /* Peringatan sama dengan gambar G2-D, dan tidak memblokir. */
    await expect(page.getByText("1.080 cm di luar kewajaran. Periksa lagi, misalnya 108. Boleh tetap disimpan.")).toBeVisible();
    await expect(tab).toContainText("10/10");

    /* Basis data berisi angka yang diketik, termasuk 1080 (bukan dipotong atau dibulatkan). */
    await expect
      .poll(() => bacaBaris(db, uji, uji.arka.enrollmentId), { message: "data semester harus sampai ke server" })
      .toEqual({ berat: 18.4, tinggi: 1080, kepala: 50, sakit: 2, izin: 1, tanpa: 0 });
    await expect.poll(async () => (await bacaRating(db, uji, uji.arka.enrollmentId)).size).toBe(7);
    const rating = await bacaRating(db, uji, uji.arka.enrollmentId);
    for (const [i, id] of uji.butirId.entries()) expect(rating.get(id), `butir ${BUTIR[i]}`).toBe(PILIHAN[i]);
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);

    /* Kertas halaman 7: kolom kanan di laptop, lembar "Lihat rapor" di HP. */
    const kertas = diLaptop
      ? page.getByRole("region", { name: "Halaman 7, seperti yang dicetak" })
      : await (async () => {
          await page.getByRole("button", { name: "Lihat rapor" }).click();
          return page.getByRole("dialog");
        })();
    await expect(kertas).toContainText("18,4 kg");
    await expect(kertas).toContainText("1.080 cm");
    await expect(kertas).toContainText("50 cm");
    await expect(kertas).toContainText("2 / 1 / 0 hari");
    if (!diLaptop) await page.keyboard.press("Escape");

    /* Muat ulang: semuanya dibaca lagi dari server. */
    await page.reload({ waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await page.getByRole("tab", { name: /^Data semester/ }).click();
    await expect(kolom(page, "Berat badan")).toHaveValue("18,4");
    await expect(kolom(page, "Tinggi badan")).toHaveValue("1080");
    await expect(kolom(page, "Lingkar kepala")).toHaveValue("50");
    await expect(kolom(page, "Sakit")).toHaveValue("2");
    await expect(kolom(page, "Izin")).toHaveValue("1");
    await expect(kolom(page, "Tanpa ket.")).toHaveValue("0");
    await expect(grupButir(page, "Perkembangan fisik").getByRole("radio", { name: "B" })).toBeChecked();
    await expect(grupButir(page, "Kesehatan").getByRole("radio", { name: "C" })).toBeChecked();
    await expect(page.getByRole("tab", { name: /^Data semester/ })).toContainText("10/10");
    await expect(page.getByText("1.080 cm di luar kewajaran. Periksa lagi, misalnya 108. Boleh tetap disimpan.")).toBeVisible();
  });

  test("mengetik 12 di Berat tidak mengubah ceklis (papan ketik 1/2/3 hanya milik tabel TP)", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    test.skip(!info.project.name.startsWith("laptop"), "Papan ketik 1/2/3 adalah milik tata letak laptop.");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabData(page, uji, uji.arka.anakId);

    await kolom(page, "Berat badan").click();
    await page.keyboard.type("12");
    await kolom(page, "Berat badan").blur();

    await expect.poll(async () => (await bacaBaris(db, uji, uji.arka.enrollmentId))?.berat).toBe(12);
    const ceklis = await db.query("select count(*)::int as n from checklist_entries where enrollment_id = $1", [uji.arka.enrollmentId]);
    expect(ceklis.rows[0]?.n, "ketikan di kolom Data tidak boleh sampai ke ceklis").toBe(0);
  });

  test("kolom yang tak terbaca menahan pindah anak; sesudah diperbaiki pindah berjalan dan isian sah ikut terkirim", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    const diLaptop = info.project.name.startsWith("laptop");
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabData(page, uji, uji.arka.anakId);

    /* Satu isian sah dan satu yang tak terbaca. */
    await kolom(page, "Tinggi badan").fill("110");
    await kolom(page, "Berat badan").fill("abc");

    /* Laptop: panah di kepala (tautan). HP: tombol di bilah bawah. */
    const berikutnya = () =>
      diLaptop ? page.getByRole("link", { name: "Anak berikutnya" }) : page.getByRole("button", { name: "Anak berikutnya" });
    await berikutnya().click();

    await expect(page.getByText(/Perbaiki isian yang bertanda merah/)).toBeVisible();
    await expect(page.getByText("Isi dengan angka, misalnya 18,4.")).toBeVisible();
    expect(page.url(), "layar tidak boleh berpindah").toContain(uji.arka.anakId);
    /* Isian yang sah tidak ikut tertahan: tersimpan walau pindahnya ditahan. */
    await expect.poll(async () => (await bacaBaris(db, uji, uji.arka.enrollmentId))?.tinggi).toBe(110);

    /* Diperbaiki: Catatan hilang sendiri, lalu pindah berjalan. */
    await kolom(page, "Berat badan").fill("19");
    await expect(page.getByText(/Perbaiki isian yang bertanda merah/)).toHaveCount(0);
    await berikutnya().click();
    await expect(page).toHaveURL(new RegExp(uji.aulia.anakId));
    await expect.poll(async () => (await bacaBaris(db, uji, uji.arka.enrollmentId))?.berat).toBe(19);
  });

  test("anak yang sudah keluar: kolom dan segmen nonaktif, hanya bisa dilihat", async ({ page }) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabData(page, uji, uji.citra.anakId);

    await expect(page.getByText("Ananda sudah tidak aktif di kelas ini. Data semester hanya bisa dilihat.")).toBeVisible();
    for (const nama of ["Berat badan", "Tinggi badan", "Lingkar kepala", "Sakit", "Izin", "Tanpa ket."]) {
      await expect(kolom(page, nama)).toBeDisabled();
    }
    await expect(grupButir(page, "Keamanan").getByRole("radio", { name: "B" })).toBeDisabled();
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
   * dengan e2e/ceklis-luring.spec.ts (T-049); GET diteruskan apa adanya.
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

  test("tanpa sinyal: isian tersimpan di perangkat, tampil lagi sesudah muat ulang, masuk basis data saat dilepas", async ({ page }, info) => {
    const db = klien;
    lewatiBilaTanpaDb(db);
    test.skip(!info.project.name.startsWith("laptop"), "Skenario tanpa sinyal dijalankan di proyek laptop (L05-4 misi 5).");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await bukaTabData(page, uji, uji.arka.anakId);
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);

    /* 1. Luring: dua bidang berbeda diisi; hanya ada di antrean perangkat. */
    await putusSinyal(page);
    await kolom(page, "Berat badan").fill("20");
    await kolom(page, "Berat badan").blur();
    await grupButir(page, "Penglihatan").locator("label").nth(URUTAN_SEGMEN.C).click();
    await expect(statusSimpan(page)).toHaveText(/Tersimpan di HP, dikirim saat ada sinyal/);
    expect(await bacaBaris(db, uji, uji.arka.enrollmentId), "isian luring tidak boleh sudah sampai ke server").toBeNull();

    /*
     * 2. Sinyal kembali, kirimannya DITAHAN, lalu halaman dimuat ulang. Yang membuat nilainya tampil
     * lagi pasti antrean perangkat: server belum tahu apa pun.
     */
    const tahan = await tahanKirimKeHalaman(page, "/kelas/" + uji.kelasId + "/anak/" + uji.arka.anakId);
    await sambungSinyal(page);
    await page.reload({ waitUntil: "load" });
    await tungguCeklisHidup(page);
    await page.getByRole("tab", { name: /^Data semester/ }).click();
    await expect(kolom(page, "Berat badan")).toHaveValue("20");
    await expect(grupButir(page, "Penglihatan").getByRole("radio", { name: "C" })).toBeChecked();
    await expect(statusSimpan(page)).toHaveText(/Menyimpan/);
    await expect.poll(() => tahan.jumlah(), { message: "halaman ini harus mengirim, dan kirimannya tertahan" }).toBeGreaterThan(0);
    expect(await bacaBaris(db, uji, uji.arka.enrollmentId), "selama tertahan, tidak ada yang boleh sampai ke server").toBeNull();

    /* 3. Dilepas: terkirim, statusnya jujur, dan basis data berisi. */
    await tahan.lepas();
    await expect(statusSimpan(page)).toHaveText(/Tersimpan otomatis/);
    await expect.poll(async () => (await bacaBaris(db, uji, uji.arka.enrollmentId))?.berat).toBe(20);
    const rating = await bacaRating(db, uji, uji.arka.enrollmentId);
    expect(rating.get(uji.butirId[1] ?? "")).toBe("C");
  });
});
