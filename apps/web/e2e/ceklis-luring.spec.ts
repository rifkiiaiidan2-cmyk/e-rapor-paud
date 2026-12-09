import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { tekanPindahTp, tungguCeklisHidup } from "./bantu";

/**
 * Rancangan L05-4 MISI 5: ceklis tahan sinyal putus-sambung, dibuktikan dari peramban.
 *
 * Yang dibuktikan (nomor mengikuti daftar "Skenario" rancangan):
 * 1. G3 dibuka, sinyal diputus, dua anak diisi: StatusSimpan jujur berkata isiannya tersimpan di
 *    HP dan menunggu sinyal. Pindah ke TP berikutnya di SUB-ELEMEN yang sama tetap bisa tanpa
 *    sinyal (keputusan 8), lalu satu anak diisi di TP itu. Sinyal kembali: antrean terkirim
 *    sendiri, StatusSimpan kembali "Tersimpan otomatis", dan sesudah muat ulang ketiga nilai ada.
 * 2. Luring, satu anak diisi, lalu sinyal dikembalikan dan halaman LANGSUNG dimuat ulang sebelum
 *    jeda kirim 600 ms (keputusan 7) terlewati. Kiriman server action DITAHAN dengan `page.route`
 *    selama muat ulang (T-049), jadi urutannya pasti: sesudah muat ulang nilainya tampil dari
 *    antrean perangkat sementara server masih kosong; route dilepas, barulah terkirim.
 *
 * Kedua skenario hanya dijalankan di proyek laptop (rancangan: "Skenario (proyek laptop)").
 * Tata letak HP memakai nama panggilan dan segmen Kadang/Sering/Konsisten, jadi mengetuknya di
 * proyek HP berarti menguji layar yang berbeda, bukan menambah bukti.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "ceklis-luring-2026";

/** Id yang dipakai satu skenario; semuanya dibuat di dalam tesnya sendiri. */
interface Uji {
  emailGuru: string;
  kelasId: string;
  semester1: string;
  tp1: string;
  tp2: string;
  /** enrollment tiga anak aktif, urut abjad nama */
  arka: string;
  aulia: string;
  bima: string;
}

test.describe("Ceklis tahan sinyal putus-sambung (L05-4 misi 5)", () => {
  /*
   * Batas waktu sama dengan e2e/ceklis-per-tp.spec.ts (120 detik): tiap skenario membuka beberapa
   * halaman penuh, memutus sinyal, dan memuat ulang sekali. Server dev menyusun rute dan menjalankan
   * server action saat itu juga, dan dengan delapan pekerja tes berjalan bersamaan giliran itu bisa
   * jauh lebih lama dari bawaan 30 detik. Yang diperiksa tetap sama; batas ini bukan pelonggaran
   * pemeriksaan, dan tidak ada waitForTimeout di dalamnya.
   */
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

  /**
   * Satu lembaga palsu berisi satu guru wali kelas, satu kelas, dan tiga anak aktif. Kurikulumnya
   * sengaja satu sub-elemen dengan DUA TP, karena pindah TP di dalam sub-elemen itulah yang harus
   * bisa dilakukan tanpa sinyal.
   */
  async function siapkanUji(db: Client): Promise<Uji> {
    const { hashPassword } = await import("better-auth/crypto");
    const guruId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const kelasId = randomUUID();
    const versiId = randomUUID();
    const emailGuru = `guru-luring-${randomUUID().slice(0, 8)}@example.invalid`;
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
      "KB Uji Luring",
      `uji-luring-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      guruId,
    ]);

    /* Kurikulum: satu elemen, satu capaian, satu sub-elemen, dua TP. */
    await db.query(
      "insert into curriculum_versions (id, code, name, version_number) values ($1, $2, 'Template uji luring', $3)",
      [versiId, `uji-luring-${versiId.slice(0, 8)}`, Math.floor(Math.random() * 900000) + 1000],
    );
    const elemenId = randomUUID();
    const capaianId = randomUUID();
    const subId = randomUUID();
    const tp1 = randomUUID();
    const tp2 = randomUUID();
    const simpul: [string, string | null, string, string, string, number][] = [
      [elemenId, null, "element", "1", "Nilai Agama dan Budi Pekerti", 1],
      [capaianId, elemenId, "outcome", "A", "Murid mengenal agamanya", 1],
      [subId, capaianId, "subelement", "I", "Mengenal Ajaran Agama", 1],
      [tp1, subId, "objective", "1", "Murid menyebutkan nama Tuhannya", 1],
      [tp2, subId, "objective", "2", "Murid menyebut ciptaan Tuhan", 2],
    ];
    for (const [id, induk, kind, kode, judul, urut] of simpul) {
      await db.query(
        "insert into curriculum_nodes (id, version_id, parent_id, kind, code, title, sort_order) values ($1, $2, $3, $4, $5, $6, $7)",
        [id, versiId, induk, kind, kode, judul, urut],
      );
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

    const anakUji: { nama: string; panggilan: string }[] = [
      { nama: "Arka Wijaya", panggilan: "Arka" },
      { nama: "Aulia Rahma", panggilan: "Aulia" },
      { nama: "Bima Saputra", panggilan: "Bima" },
    ];
    const enrollmentId: string[] = [];
    for (const a of anakUji) {
      const anakId = randomUUID();
      const enrollment = randomUUID();
      enrollmentId.push(enrollment);
      await db.query("insert into students (id, institution_id, full_name, nickname, birth_date, sex) values ($1, $2, $3, $4, '2021-01-01', 'L')", [
        anakId,
        lembagaId,
        a.nama,
        a.panggilan,
      ]);
      await db.query(
        "insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, 'aktif')",
        [enrollment, lembagaId, anakId, kelasId, tahunId],
      );
    }

    return {
      emailGuru,
      kelasId,
      semester1,
      tp1,
      tp2,
      arka: enrollmentId[0] ?? "",
      aulia: enrollmentId[1] ?? "",
      bima: enrollmentId[2] ?? "",
    };
  }

  async function masuk(page: Page, email: string) {
    await page.context().clearCookies();
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await page.getByRole("textbox", { name: /^Email/ }).fill(email);
    await page.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).not.toHaveURL((url) => url.pathname === "/masuk");
  }

  /** Mengetuk satu tingkat untuk satu anak: 0 = KM, 1 = SM, 2 = K. Yang diketuk labelnya, bukan radio sr-only. */
  async function ketukTingkat(grup: Locator, urutan: 0 | 1 | 2) {
    await grup.locator("label").nth(urutan).click();
  }

  /** Memutus sinyal, lalu menunggu peramban benar-benar melaporkan dirinya luring. */
  async function putusSinyal(page: Page) {
    await page.context().setOffline(true);
    await page.waitForFunction(() => navigator.onLine === false);
  }

  /** Mengembalikan sinyal, lalu menunggu peramban melaporkan dirinya daring lagi. */
  async function sambungSinyal(page: Page) {
    await page.context().setOffline(false);
    await page.waitForFunction(() => navigator.onLine === true);
  }

  /** StatusSimpan yang tampak: tata letak lain di DOM disembunyikan CSS, jadi yang tampak hanya satu. */
  function statusSimpan(page: Page) {
    return page.getByRole("status").first();
  }

  const TERSIMPAN = /Tersimpan otomatis/;
  const TERSIMPAN_DI_HP = /Tersimpan di HP, dikirim saat ada sinyal/;
  const MENYIMPAN = /Menyimpan/;

  /**
   * Menahan kiriman server action ke halaman ceklis ini (T-049).
   *
   * Server action dikirim peramban sebagai POST ke URL halaman. `page.route` menangkapnya SEBELUM
   * keluar dari peramban, dan permintaan yang ditahan tidak pernah sampai ke server — bukan sekadar
   * lambat, melainkan tidak ada sama sekali sampai route dilepas. Itu yang membuat skenario 2 pasti:
   * selagi ditahan, layar boleh menampilkan apa pun sementara basis data tetap kosong.
   *
   * GET (dokumen, aset, muatan RSC) diteruskan apa adanya; muat ulang tetap berjalan normal.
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
      /** berapa kiriman yang sudah tertahan sejak route dipasang */
      jumlah: () => ditahan.length,
      /** melepas route: kiriman yang tertahan diteruskan, kiriman berikutnya tidak ditahan lagi */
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

  test("isian dua anak tanpa sinyal, pindah TP di sub-elemen yang sama, lalu tersinkron saat sinyal kembali", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes ceklis tanpa sinyal butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes ceklis tanpa sinyal butuh basis data.");
      return;
    }
    test.skip(!info.project.name.startsWith("laptop"), "Rancangan L05-4 misi 5: skenario tanpa sinyal dijalankan di proyek laptop.");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await page.goto(`/kelas/${uji.kelasId}/ceklis/${uji.tp1}?semester=${uji.semester1}`, { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    /* Titik awal: belum ada isian, jadi keadaan simpan memang "tersimpan". */
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN);

    /* 1. Sinyal diputus, dua anak diisi. Isian masuk antrean perangkat, bukan hilang. */
    await putusSinyal(page);
    const grupArka = page.getByRole("radiogroup", { name: /^Arka Wijaya/ });
    const grupAulia = page.getByRole("radiogroup", { name: /^Aulia Rahma/ });
    await ketukTingkat(grupArka, 2);
    await ketukTingkat(grupAulia, 1);
    await expect(grupArka.getByRole("radio", { name: "Konsisten" })).toBeChecked();
    await expect(grupAulia.getByRole("radio", { name: "Sering Muncul" })).toBeChecked();
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN_DI_HP);
    /*
     * Luring berarti TIDAK ADA yang sampai ke server: isian hanya ada di antrean perangkat. Tanpa
     * pemeriksaan ini, tes bisa lulus hanya karena kiriman ternyata tetap jalan.
     */
    const sebelumDaring = await db.query(
      "select level from checklist_entries where semester_id = $1 and node_id = $2",
      [uji.semester1, uji.tp1],
    );
    expect(sebelumDaring.rows, "isian luring tidak boleh sudah sampai ke server").toEqual([]);

    /* 2. Pindah ke TP berikutnya di sub-elemen yang sama TANPA sinyal, lalu isi satu anak di sana. */
    await tekanPindahTp(page, "TP berikutnya", new RegExp(`/kelas/${uji.kelasId}/ceklis/${uji.tp2}`));
    await expect(page.getByRole("heading", { name: "Murid menyebut ciptaan Tuhan" }).first()).toBeVisible();
    const grupArkaTp2 = page.getByRole("radiogroup", { name: /^Arka Wijaya/ });
    await ketukTingkat(grupArkaTp2, 0);
    await expect(grupArkaTp2.getByRole("radio", { name: "Kadang Muncul" })).toBeChecked();
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN_DI_HP);

    /* 3. Sinyal kembali: antrean terkirim sendiri, tanpa guru menekan apa pun. */
    await sambungSinyal(page);
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN);

    const sel: [string, string, string, string][] = [
      [uji.tp1, uji.arka, "K", "Arka di TP 1"],
      [uji.tp1, uji.aulia, "SM", "Aulia di TP 1"],
      [uji.tp2, uji.arka, "KM", "Arka di TP 2"],
    ];
    for (const [nodeId, enrollmentId, level, nama] of sel) {
      const baris = await db.query(
        "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
        [uji.semester1, nodeId, enrollmentId],
      );
      expect(baris.rows, `${nama} harus tersimpan di server`).toEqual([{ level }]);
    }

    /* Muat ulang: ketiga nilai dibaca lagi dari server (antrean sudah kosong), bukan dari layar. */
    await page.reload({ waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await expect(page.getByRole("heading", { name: "Murid menyebut ciptaan Tuhan" }).first()).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: /^Arka Wijaya/ }).getByRole("radio", { name: "Kadang Muncul" })).toBeChecked();

    await page.goto(`/kelas/${uji.kelasId}/ceklis/${uji.tp1}?semester=${uji.semester1}`, { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await expect(page.getByRole("radiogroup", { name: /^Arka Wijaya/ }).getByRole("radio", { name: "Konsisten" })).toBeChecked();
    await expect(page.getByRole("radiogroup", { name: /^Aulia Rahma/ }).getByRole("radio", { name: "Sering Muncul" })).toBeChecked();
  });

  test("isian yang belum terkirim selamat saat halaman dimuat ulang sebelum jeda kirim habis", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes ceklis tanpa sinyal butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes ceklis tanpa sinyal butuh basis data.");
      return;
    }
    test.skip(!info.project.name.startsWith("laptop"), "Rancangan L05-4 misi 5: skenario tanpa sinyal dijalankan di proyek laptop.");

    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);
    await page.goto(`/kelas/${uji.kelasId}/ceklis/${uji.tp1}?semester=${uji.semester1}`, { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN);

    /* Luring, satu anak diisi: isian hanya ada di antrean perangkat. */
    await putusSinyal(page);
    const grupBima = page.getByRole("radiogroup", { name: /^Bima Saputra/ });
    await ketukTingkat(grupBima, 1);
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN_DI_HP);
    /* Belum ada yang sampai ke server: nilai ini benar-benar hanya ada di antrean perangkat. */
    const sebelumDaring = await db.query(
      "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
      [uji.semester1, uji.tp1, uji.bima],
    );
    expect(sebelumDaring.rows, "isian luring tidak boleh sudah sampai ke server").toEqual([]);

    /*
     * Sinyal dikembalikan lalu halaman LANGSUNG dimuat ulang, sebelum jeda kirim 600 ms habis.
     * Halaman baru memuat nilai server yang masih kosong; yang membuat nilai ini tampil lagi adalah
     * antrean perangkat yang dibaca saat layar dibuka (keputusan 7 dan aturan timpaDenganAntrean).
     *
     * Kirimannya DITAHAN lebih dulu (T-049). Event `online` memicu kiriman seketika, dan tanpa
     * penahanan urutan "muat ulang dulu atau kirim dulu" bergantung pada waktu: bila kiriman
     * mendahului, tes tetap lulus padahal yang terbukti jalur server, bukan antrean perangkat.
     * Dengan route terpasang, tidak ada satu pun isian yang bisa mendarat di server sampai route
     * dilepas di bawah — jadi yang terbaca sesudah muat ulang pasti dari antrean.
     */
    const tahan = await tahanKirimKeHalaman(page, `/kelas/${uji.kelasId}/ceklis/${uji.tp1}`);
    await sambungSinyal(page);

    /*
     * Muat ulang ini membatalkan kiriman yang sedang tertahan. Halaman baru membaca antrean
     * perangkat, menampilkan nilainya, lalu mengirim sendiri — dan kiriman itu pun tertahan.
     *
     * `waitUntil: "load"`, bukan "networkidle": kiriman yang sengaja ditahan membuat jaringan tidak
     * pernah idle, jadi "networkidle" hanya akan menunggu sampai batas waktunya habis.
     */
    await page.reload({ waitUntil: "load" });
    await tungguCeklisHidup(page);

    /* Nilainya tampil karena dibaca dari antrean perangkat, sedangkan server masih belum tahu apa pun. */
    await expect(page.getByRole("radiogroup", { name: /^Bima Saputra/ }).getByRole("radio", { name: "Sering Muncul" })).toBeChecked();
    await expect(statusSimpan(page)).toHaveText(MENYIMPAN);
    /* Polling, bukan sekali baca: kirimannya bisa saja baru berangkat sesudah status berganti. */
    await expect
      .poll(() => tahan.jumlah(), { message: "halaman ini harus benar-benar mengirim, dan kirimannya tertahan" })
      .toBeGreaterThan(0);
    const sesudahMuatUlang = await db.query(
      "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
      [uji.semester1, uji.tp1, uji.bima],
    );
    expect(sesudahMuatUlang.rows, "selama kiriman tertahan, tidak ada isian yang boleh sampai ke server").toEqual([]);

    /* Route dilepas: kiriman yang tertahan diteruskan, lalu statusnya jujur berkata sudah tersimpan. */
    await tahan.lepas();
    await expect(statusSimpan(page)).toHaveText(TERSIMPAN);
    const baris = await db.query(
      "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
      [uji.semester1, uji.tp1, uji.bima],
    );
    expect(baris.rows).toEqual([{ level: "SM" }]);
  });
});
