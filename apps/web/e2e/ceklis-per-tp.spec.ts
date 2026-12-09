import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { tekanPindahTp, tungguCeklisHidup } from "./bantu";

/**
 * Rancangan L05-3 BAGIAN A dan B: layar G3 Ceklis per TP.
 *
 * Yang dibuktikan di sini (nomor mengikuti daftar "Tes" rancangan):
 * 1. /kelas/ceklis mengalihkan guru ke TP pertama kelasnya, dan anak yang sudah keluar tidak tampil.
 * 2. Klik K tersimpan sendiri tanpa tombol Simpan: sesudah "Tersimpan otomatis" dan muat ulang,
 *    K tetap terpilih.
 * 2b. (butir tinjauan T-048) "n dari m anak terisi" naik seketika sesudah satu anak diisi, tanpa
 *    memuat ulang halaman. (T-056) Label pilihan TP di laptop ikut turun dari "(3 kosong)" ke
 *    "(2 kosong)" tanpa memuat ulang.
 * 3. Papan ketik laptop: 3 mengisi K lalu fokus pindah ke anak berikutnya, 1 mengisi KM, panah
 *    atas kembali ke anak sebelumnya tanpa mengubah nilai, Backspace mengosongkan.
 * 4. "TP berikutnya" membuka TP kedua dan nomornya ikut berubah.
 * 5. Nilai ceklis terpisah per semester: Semester II kosong, Semester I tetap berisi.
 * 6. Lebar 375: segmen Kadang/Sering/Konsisten bisa diketuk dan tersimpan.
 * 7. Guru kelas lain membuka URL kelas ini: yang tampil pesan penolakan, bukan isi kelasnya.
 * 2c dan 7b. (Rancangan L05-6 misi 2) G1 Kelas saya: "Ceklis n%" per anak urut persen, kartu
 *    lanjut "n% kelas terisi", tautan ke G2; guru tanpa kelas melihat keadaan kosong.
 *
 * Butir 3 hanya berjalan di proyek laptop dan butir 6 hanya di proyek HP: tata letak yang diuji
 * memang disembunyikan CSS di lebar yang lain, jadi mengetuknya di proyek yang salah berarti
 * mengetuk elemen tersembunyi.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "ceklis-per-tp-2026";

test.describe("Ceklis per TP (L05-3 bagian A dan B)", () => {
  /*
   * Batas waktu lebih longgar dari bawaan 30 detik: tes ini membuka enam halaman penuh dan
   * memuat ulang dua kali. Server dev menyusun rute dan menjalankan server action saat itu juga,
   * dan dengan delapan pekerja tes berjalan bersamaan giliran itu bisa jauh lebih lama; tes lain
   * yang membuka satu dua halaman sudah terbukti gagal acak karena hal yang sama. Yang diperiksa
   * tetap sama, hanya batas waktunya yang tidak lagi menjadi penyebab kegagalan.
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
   * Mengetuk satu tingkat untuk satu anak: 0 = KM, 1 = SM, 2 = K (Kadang, Sering, Konsisten di HP).
   *
   * Yang diketuk adalah LABEL-nya, bukan input radio-nya: radio di komponen ceklis sengaja
   * disembunyikan (sr-only) dan yang terlihat adalah lingkaran/segmen di dalam label, jadi
   * mengetuk label itulah yang sebenarnya dilakukan guru.
   */
  async function ketukTingkat(grup: ReturnType<Page["getByRole"]>, urutan: 0 | 1 | 2) {
    await grup.locator("label").nth(urutan).click();
  }

  async function masuk(page: Page, email: string) {
    await page.context().clearCookies();
    await page.goto("/masuk", { waitUntil: "networkidle" });
    await page.getByRole("textbox", { name: /^Email/ }).fill(email);
    await page.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
    await page.getByRole("button", { name: "Masuk" }).click();
    await expect(page).not.toHaveURL((url) => url.pathname === "/masuk");
  }

  test("guru mengisi satu TP untuk seluruh kelas, tersimpan sendiri, dan terpisah per semester", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes ceklis per TP butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes ceklis per TP butuh basis data.");
      return;
    }

    const diLaptop = info.project.name.startsWith("laptop");
    const { hashPassword } = await import("better-auth/crypto");
    const guruId = randomUUID();
    const guruLainId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const kelasId = randomUUID();
    const versiId = randomUUID();
    const emailGuru = `guru-ceklis-${randomUUID().slice(0, 8)}@example.invalid`;
    const emailGuruLain = `guru-ceklis-lain-${randomUUID().slice(0, 8)}@example.invalid`;
    penggunaDibuat.push(guruId, guruLainId);
    lembagaDibuat.push(lembagaId);
    versiDibuat.push(versiId);

    for (const [id, nama, email] of [
      [guruId, "Nia Kurniasih", emailGuru],
      [guruLainId, "Rahmat Hidayat", emailGuruLain],
    ] as const) {
      await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [id, nama, email]);
      await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
        randomUUID(),
        id,
        id,
        await hashPassword(SANDI),
      ]);
    }
    await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [
      lembagaId,
      "KB Uji Ceklis",
      `uji-${lembagaId.slice(0, 8)}`,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      guruId,
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [
      randomUUID(),
      lembagaId,
      guruLainId,
    ]);

    /* Kurikulum: satu elemen, satu capaian, satu sub-elemen, dua TP. */
    await db.query(
      "insert into curriculum_versions (id, code, name, version_number) values ($1, $2, 'Template uji ceklis', $3)",
      [versiId, `uji-ceklis-${versiId.slice(0, 8)}`, Math.floor(Math.random() * 900000) + 1000],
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
    const semester2 = randomUUID();
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, '2026-07-01', '2026-12-31')",
      [semester1, lembagaId, tahunId],
    );
    await db.query(
      "insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 2, '2027-01-01', '2027-06-30')",
      [semester2, lembagaId, tahunId],
    );
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, 'Kelompok B', '5-6')", [
      kelasId,
      lembagaId,
      tahunId,
    ]);
    await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali')", [kelasId, guruId]);

    /*
     * Tiga anak aktif dan satu anak keluar: anak keluar tidak boleh tampil di ceklis.
     * Enrollment id disimpan per anak karena butir 3 dan 6 memeriksa baris ceklis anak tertentu.
     */
    const enrollmentArka = randomUUID();
    const enrollmentAulia = randomUUID();
    const anakUji: { nama: string; panggilan: string; status: "aktif" | "keluar"; enrollmentId: string }[] = [
      { nama: "Arka Wijaya", panggilan: "Arka", status: "aktif", enrollmentId: enrollmentArka },
      { nama: "Aulia Rahma", panggilan: "Aulia", status: "aktif", enrollmentId: enrollmentAulia },
      { nama: "Bima Saputra", panggilan: "Bima", status: "aktif", enrollmentId: randomUUID() },
      { nama: "Citra Lestari", panggilan: "Citra", status: "keluar", enrollmentId: randomUUID() },
    ];
    for (const a of anakUji) {
      const anakId = randomUUID();
      await db.query("insert into students (id, institution_id, full_name, nickname, birth_date, sex) values ($1, $2, $3, $4, '2021-01-01', 'L')", [
        anakId,
        lembagaId,
        a.nama,
        a.panggilan,
      ]);
      await db.query(
        "insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, $6)",
        [a.enrollmentId, lembagaId, anakId, kelasId, tahunId, a.status],
      );
    }

    /* 1. Menu "Ceklis per TP" langsung membuka TP pertama kelasnya. */
    await masuk(page, emailGuru);
    await page.goto("/kelas/ceklis", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(new RegExp(`/kelas/${kelasId}/ceklis/${tp1}`));
    await tungguCeklisHidup(page);

    /*
     * Judul TP dan tiga anak aktif; anak keluar tidak ada di daftar.
     * Dicari lewat peran heading, bukan getByText: judul yang sama juga ada di blok tata letak
     * lebar layar lain yang disembunyikan CSS, dan getByText ikut menemukannya.
     */
    await expect(page.getByRole("heading", { name: "Murid menyebutkan nama Tuhannya" }).first()).toBeVisible();
    const namaTampil = diLaptop ? ["Arka Wijaya", "Aulia Rahma", "Bima Saputra"] : ["Arka", "Aulia", "Bima"];
    for (const nama of namaTampil) await expect(page.getByRole("radiogroup", { name: new RegExp(`^${nama}`) })).toBeVisible();
    await expect(page.getByText("Citra")).toHaveCount(0);
    /* Tidak ada tombol Simpan: ceklis tersimpan sendiri. */
    await expect(page.getByRole("button", { name: /^Simpan/ })).toHaveCount(0);

    /*
     * 2. Klik K untuk anak pertama, tunggu "Tersimpan otomatis", muat ulang: K tetap terpilih.
     *
     * 2b. Butir tinjauan T-048: angka "n dari 3 anak terisi" harus NAIK sesudah satu anak diisi,
     *     tanpa memuat ulang. Angka itu dicetak hanya di tata letak HP (laptop memakai kolom
     *     KM/SM/K dan tidak mencetak angkanya), jadi yang memeriksanya proyek HP. Diperiksa
     *     SEBELUM "Tersimpan otomatis" muncul: yang dibuktikan angka di layar, bukan jawaban
     *     server yang datang belakangan.
     */
    const grupArka = page.getByRole("radiogroup", { name: new RegExp(`^${namaTampil[0]}`) });
    const hitunganTerisi = page.getByText(/dari 3 anak terisi/);
    /* T-056: pilihan TP hanya tampil di laptop; labelnya menyebut jumlah anak yang masih kosong. */
    const opsiTp1 = page.getByLabel("Tujuan pembelajaran").locator(`option[value="${tp1}"]`);
    if (!diLaptop) await expect(hitunganTerisi).toHaveText("0 dari 3 anak terisi");
    if (diLaptop) await expect(opsiTp1).toHaveText(/\(3 kosong\)$/);
    await ketukTingkat(grupArka, 2);
    if (!diLaptop) await expect(hitunganTerisi).toHaveText("1 dari 3 anak terisi");
    if (diLaptop) await expect(opsiTp1).toHaveText(/\(2 kosong\)$/);
    await expect(page.getByRole("status").first()).toHaveText(/Tersimpan otomatis/);
    const tersimpan = await db.query(
      "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
      [semester1, tp1, enrollmentArka],
    );
    expect(tersimpan.rows).toEqual([{ level: "K" }]);

    await page.reload({ waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await expect(
      page.getByRole("radiogroup", { name: new RegExp(`^${namaTampil[0]}`) }).getByRole("radio", { name: "Konsisten" }),
    ).toBeChecked();

    /*
     * 2c. G1 Kelas saya (Rancangan L05-6 misi 2). Arka sudah K di TP 1 dari 2 TP = "Ceklis 50%",
     *     dua anak lain 0%, anak keluar tidak tampil. Urutan dari persen terkecil, jadi Arka paling
     *     bawah. Kartu lanjut = 1 dari 6 sel kelas = 16%. Baris anak menuju G2 semester itu.
     */
    await page.goto("/kelas", { waitUntil: "networkidle" });
    await expect(page.getByText("Rapor Semester I 2026/2027").filter({ visible: true })).toBeVisible();
    await expect(page.getByText("16% kelas terisi")).toBeVisible();
    await expect(page.getByText("Batas pengajuan")).toHaveCount(0);
    const barisAnak = page.locator("ul").filter({ has: page.getByRole("link", { name: /Arka Wijaya/ }) }).getByRole("link");
    await expect(barisAnak).toHaveCount(3);
    await expect(barisAnak.nth(0)).toContainText("Aulia RahmaCeklis 0%");
    await expect(barisAnak.nth(1)).toContainText("Bima SaputraCeklis 0%");
    await expect(barisAnak.nth(2)).toContainText("Arka WijayaCeklis 50%");
    await expect(barisAnak.nth(2)).toHaveAttribute("href", new RegExp(`^/kelas/${kelasId}/anak/[0-9a-f-]+\\?semester=${semester1}$`));
    await expect(page.getByText("Citra")).toHaveCount(0);
    await page.goto(`/kelas/${kelasId}/ceklis/${tp1}?semester=${semester1}`, { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);

    /*
     * 2d. Isi yang kosong dengan SM (Rancangan L05-6 misi 3), di kedua proyek. Hanya Aulia dan Bima
     *     yang kosong; K milik Arka tidak boleh tertimpa. Toast menawarkan Urungkan, yang
     *     mengosongkan lagi HANYA dua sel itu. Keduanya tercatat di log audit.
     */
    const levelTp1 = async () =>
      (
        await db.query(
          "select e.id, c.level from enrollments e left join checklist_entries c on c.enrollment_id = e.id and c.node_id = $1 and c.semester_id = $2 where e.class_id = $3 and e.status = 'aktif' order by e.id",
          [tp1, semester1, kelasId],
        )
      ).rows
        .map((r: { id: string; level: string | null }) => (r.id === enrollmentArka ? `Arka:${r.level}` : String(r.level)))
        .sort();
    const auditMassal = async () =>
      (
        await db.query("select action, data from audit_logs where actor_user_id = $1 and action like 'checklist.%' order by created_at", [
          guruId,
        ])
      ).rows.map((r: { action: string; data: { jumlah: number } }) => `${r.action}:${r.data.jumlah}`);

    await page.getByRole("button", { name: "Isi yang kosong dengan SM (2 anak)" }).click();
    await expect(page.getByText("2 anak diisi SM").first()).toBeVisible();
    for (const nama of [namaTampil[1], namaTampil[2]]) {
      await expect(
        page.getByRole("radiogroup", { name: new RegExp(`^${nama}`) }).getByRole("radio", { name: /^Sering/ }),
      ).toBeChecked();
    }
    await expect.poll(levelTp1).toEqual(["Arka:K", "SM", "SM"]);
    await expect.poll(auditMassal).toEqual(["checklist.fill_empty_sm:2"]);
    /* Tidak ada lagi yang kosong: tautannya hilang. */
    await expect(page.getByRole("button", { name: /^Isi yang kosong dengan SM/ })).toHaveCount(0);

    await page.getByRole("button", { name: "Urungkan" }).click();
    await expect.poll(levelTp1).toEqual(["Arka:K", "null", "null"]);
    await expect.poll(auditMassal).toEqual(["checklist.fill_empty_sm:2", "checklist.undo_fill_empty_sm:2"]);
    await expect(page.getByRole("button", { name: "Isi yang kosong dengan SM (2 anak)" })).toBeVisible();

    /*
     * 3. Papan ketik laptop (rancangan keputusan 7). Urutannya: 3 mengisi K untuk anak pertama
     *    dan fokus pindah ke anak kedua; 1 mengisi KM untuk anak kedua dan fokus pindah ke anak
     *    ketiga; panah atas kembali ke anak kedua TANPA mengubah nilainya; Backspace
     *    mengosongkan sel anak kedua.
     */
    if (diLaptop) {
      const grupAulia = page.getByRole("radiogroup", { name: /^Aulia Rahma/ });
      const grupBima = page.getByRole("radiogroup", { name: /^Bima Saputra/ });

      await grupArka.getByRole("radio", { name: "Konsisten" }).focus();
      await page.keyboard.press("3");
      await expect(grupArka.getByRole("radio", { name: "Konsisten" })).toBeChecked();
      await expect(grupAulia.getByRole("radio", { name: "Konsisten" })).toBeFocused();

      await page.keyboard.press("1");
      await expect(grupAulia.getByRole("radio", { name: "Kadang Muncul" })).toBeChecked();
      await expect(grupBima.getByRole("radio", { name: "Kadang Muncul" })).toBeFocused();

      await page.keyboard.press("ArrowUp");
      await expect(grupAulia.getByRole("radio", { name: "Kadang Muncul" })).toBeFocused();
      await expect(grupAulia.getByRole("radio", { name: "Kadang Muncul" })).toBeChecked();

      await page.keyboard.press("Backspace");
      await expect(grupAulia.getByRole("radio", { name: "Kadang Muncul" })).not.toBeChecked();

      await expect(page.getByRole("status").first()).toHaveText(/Tersimpan otomatis/);
      const kosong = await db.query(
        "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
        [semester1, tp1, enrollmentAulia],
      );
      expect(kosong.rows).toEqual([{ level: null }]);
    }

    /* 4. "TP berikutnya" membuka TP kedua dan nomornya ikut berubah. */
    await tekanPindahTp(page, "TP berikutnya", new RegExp(`/kelas/${kelasId}/ceklis/${tp2}`));
    await tungguCeklisHidup(page);
    await expect(page.getByRole("heading", { name: "Murid menyebut ciptaan Tuhan" }).first()).toBeVisible();
    /*
     * Di HP nomor TP menjadi judul kepala layar; di laptop ia bagian sub-judul. Kedua tata letak
     * ada di DOM (satu disembunyikan CSS), jadi yang dicari hanya yang benar-benar tampak.
     */
    await expect(page.getByText(/TP 2 dari 2/).filter({ visible: true }).first()).toBeVisible();
    /* Kembali ke TP pertama lewat alamat, sama seperti guru membuka tautan kiriman. */
    await page.goto(`/kelas/${kelasId}/ceklis/${tp1}?semester=${semester1}`, { waitUntil: "networkidle" });
    await tungguCeklisHidup(page);
    await expect(page.getByRole("heading", { name: "Murid menyebutkan nama Tuhannya" }).first()).toBeVisible();

    /* 5. Semester II kosong: nilai Semester I tidak tampil. Kembali ke Semester I: tampil lagi. */
    const pilihSemester = page.getByRole("combobox", { name: /^Semester/ });
    await pilihSemester.selectOption({ label: "Semester II" });
    await expect(page).toHaveURL(new RegExp(`semester=${semester2}`));
    await expect(
      page.getByRole("radiogroup", { name: new RegExp(`^${namaTampil[0]}`) }).getByRole("radio", { name: "Konsisten" }),
    ).not.toBeChecked();

    await pilihSemester.selectOption({ label: "Semester I" });
    await expect(page).toHaveURL(new RegExp(`semester=${semester1}`));
    await expect(
      page.getByRole("radiogroup", { name: new RegExp(`^${namaTampil[0]}`) }).getByRole("radio", { name: "Konsisten" }),
    ).toBeChecked();

    /*
     * 6. Lebar 375: segmen Kadang/Sering/Konsisten di HP bisa diketuk dan tersimpan.
     *    ButirCeklisAnakHP memberi nama radiogroup dengan nama panggilan anak ("Aulia").
     */
    if (!diLaptop) {
      const grupAuliaHp = page.getByRole("radiogroup", { name: /^Aulia/ });
      await expect(grupAuliaHp).toBeVisible();
      await ketukTingkat(grupAuliaHp, 1);
      await expect(page.getByRole("status").first()).toHaveText(/Tersimpan otomatis/);
      const tersimpanHp = await db.query(
        "select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3",
        [semester1, tp1, enrollmentAulia],
      );
      expect(tersimpanHp.rows).toEqual([{ level: "SM" }]);

      await page.reload({ waitUntil: "networkidle" });
      await tungguCeklisHidup(page);
      await expect(page.getByRole("radiogroup", { name: /^Aulia/ }).getByRole("radio", { name: "Sering" })).toBeChecked();
    }

    /* 7. Guru kelas lain membuka URL kelas ini: ditolak, bukan isi kelasnya. */
    await masuk(page, emailGuruLain);
    await page.goto(`/kelas/${kelasId}/ceklis/${tp1}`, { waitUntil: "networkidle" });
    await expect(page.getByText("Kelas ini bukan kelas yang ditugaskan kepada Anda.")).toBeVisible();
    await expect(page.getByRole("radiogroup", { name: new RegExp(`^${namaTampil[0]}`) })).toHaveCount(0);

    /* 7b. G1 untuk guru tanpa kelas: keadaan kosong, bukan isi kelas orang lain (Rancangan L05-6 keputusan 5). */
    await page.goto("/kelas", { waitUntil: "networkidle" });
    await expect(page.getByText("Anda belum ditugaskan ke kelas")).toBeVisible();
    await expect(page.getByText("Arka Wijaya")).toHaveCount(0);
  });
});
