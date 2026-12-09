import { expect, test, type Locator, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";

/**
 * Rancangan L05-5 MISI 5: layar G2 ceklis satu anak, dibuktikan dari peramban.
 *
 * Yang dibuktikan (nomor mengikuti daftar "Skenario" rancangan):
 * 1. Laptop: K pada TP 1 mengubah kotak elemen 1 di kertas kanan menjadi "1 dari 25 TP terisi" dan
 *    tab menjadi 1/25 TANPA memuat ulang halaman; sesudah muat ulang, K tetap terpilih.
 * 2. Laptop: panah "Anak berikutnya" pindah ke anak kedua, alamatnya berganti, dan posisinya
 *    tertulis "Anak 2 dari 3".
 * 3. Laptop: papan ketik 3 pada TP 1 mengisi K lalu memindahkan fokus ke TP 2.
 * 4. Anak keluar: semua radio nonaktif dan Catatan "Ananda sudah tidak aktif..." tampil.
 * 5. HP 375: segmen Sering tersimpan, chip tab ikut naik, "Lihat rapor" membuka kertas dengan
 *    hitungan yang SAMA, "Anak berikutnya" pindah anak, dan sesudah gulir 2000 px kepala HP tetap
 *    menempel di top 0 (T-054).
 * 6. Guru kelas lain membuka alamat yang sama: yang tampil pesan penolakan, bukan isian anak.
 *
 * Skenario 1-3 hanya dijalankan di proyek laptop dan skenario 5 hanya di proyek HP: tata letak yang
 * diuji memang disembunyikan CSS di lebar yang lain, jadi mengetuknya di proyek yang salah berarti
 * menguji layar yang berbeda, bukan menambah bukti.
 *
 * Data uji hanya data palsu, dibuat langsung di PostgreSQL lalu dihapus lagi.
 */
const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
nextEnv.loadEnvConfig(resolve(AKAR_APLIKASI, "../.."));

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const SANDI = "ceklis-anak-2026";

/** Jendela peramban ditambah penanda uji: bukti halaman TIDAK dimuat ulang di tengah skenario. */
type JendelaUji = Window & { tandaMuat?: string };

/**
 * Judul TP elemen 1, 5 sub-elemen x 5 TP = 25 TP.
 *
 * Elemen pertama sengaja besar: di HP seluruh TP elemen yang sedang dibuka dirender, dan halaman
 * harus lebih tinggi dari 2000 px + tinggi layar supaya uji "kepala HP menempel sesudah gulir
 * 2000 px" (T-054) benar-benar menggulir. Judul TP di sini teks uji buatan sendiri yang mengikuti
 * pola kalimat buku ("Murid ..."); isinya tidak pernah sampai ke pengguna, jadi yang diuji murni
 * tata letak dan hitungan, bukan isi kurikulum.
 */
const SUB_ELEMEN_1: { kode: string; judul: string; tp: string[] }[] = [
  {
    kode: "I",
    judul: "Mengenal Ajaran Agama",
    tp: [
      "Murid menyebutkan nama Tuhannya",
      "Murid menyebut ciptaan Tuhan",
      "Murid menirukan doa harian",
      "Murid menyebutkan tempat ibadahnya",
      "Murid bersikap santun kepada teman",
    ],
  },
  {
    kode: "II",
    judul: "Mengenal Kitab Suci",
    tp: [
      "Murid menyebutkan kitab sucinya",
      "Murid menirukan bacaan kitab suci",
      "Murid menjaga kebersihan kitab suci",
      "Murid menyebutkan hari besar agama",
      "Murid mengikuti kegiatan keagamaan",
    ],
  },
  {
    kode: "III",
    judul: "Membiasakan Ibadah",
    tp: [
      "Murid menirukan gerakan ibadah",
      "Murid berdoa sebelum kegiatan",
      "Murid berdoa sesudah kegiatan",
      "Murid menyebutkan urutan ibadah",
      "Murid menjaga ketenangan saat berdoa",
    ],
  },
  {
    kode: "IV",
    judul: "Berakhlak Mulia",
    tp: [
      "Murid berbagi mainan dengan teman",
      "Murid meminta maaf saat berbuat salah",
      "Murid menolong teman yang kesulitan",
      "Murid menghormati guru dan orang tua",
      "Murid bersyukur atas makanan",
    ],
  },
  {
    kode: "V",
    judul: "Menjaga Kebersihan Diri",
    tp: [
      "Murid mencuci tangan sebelum makan",
      "Murid membuang sampah di tempatnya",
      "Murid merapikan mainan sesudah dipakai",
      "Murid menyikat gigi sendiri",
      "Murid memakai pakaian sendiri",
    ],
  },
];

/** Elemen 2 dan 3 cukup satu capaian, satu sub-elemen, dua TP: kertas rapor tetap tiga kotak. */
const ELEMEN_LAIN: { judul: string; sub: string; tp: string[] }[] = [
  { judul: "Jati Diri", sub: "Mengenal Diri Sendiri", tp: ["Murid menyebutkan nama lengkapnya", "Murid menyebutkan jenis kelaminnya"] },
  {
    judul: "Dasar-dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni",
    sub: "Mengenal Huruf",
    tp: ["Murid menyebutkan huruf vokal", "Murid menulis namanya sendiri"],
  },
];

/** Id yang dipakai satu skenario; semuanya dibuat di dalam tesnya sendiri. */
interface Uji {
  emailGuru: string;
  emailGuruLain: string;
  kelasId: string;
  semester1: string;
  /** dua TP pertama elemen 1, berurutan di tabel (TP 2 tepat di bawah TP 1) */
  tp1: string;
  tp2: string;
  /** students.id (alamat layar) dan enrollment.id (baris ceklis) anak-anak uji */
  arka: { anakId: string; enrollmentId: string };
  aulia: { anakId: string };
  citra: { anakId: string };
}

test.describe("Ceklis satu anak di layar G2 (L05-5 misi 5)", () => {
  /*
   * Batas waktu sama dengan e2e/ceklis-per-tp.spec.ts (120 detik): tes ini membuka enam halaman
   * penuh, memuat ulang sekali, dan menunggu antrean simpan. Server dev menyusun rute dan
   * menjalankan server action saat itu juga, dan dengan delapan pekerja tes berjalan bersamaan
   * giliran itu bisa jauh lebih lama dari bawaan 30 detik. Yang diperiksa tetap sama; tidak ada
   * waitForTimeout di dalamnya.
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
   * Satu lembaga palsu: dua guru (satu wali kelas, satu bukan guru kelas itu), satu kelas, tiga anak
   * aktif dan satu anak keluar, kurikulum tiga elemen.
   */
  async function siapkanUji(db: Client): Promise<Uji> {
    const { hashPassword } = await import("better-auth/crypto");
    const guruId = randomUUID();
    const guruLainId = randomUUID();
    const lembagaId = randomUUID();
    const tahunId = randomUUID();
    const kelasId = randomUUID();
    const versiId = randomUUID();
    const emailGuru = "guru-anak-" + randomUUID().slice(0, 8) + "@example.invalid";
    const emailGuruLain = "guru-anak-lain-" + randomUUID().slice(0, 8) + "@example.invalid";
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
      "KB Uji Ceklis Anak",
      "uji-anak-" + lembagaId.slice(0, 8),
    ]);
    for (const id of [guruId, guruLainId]) {
      await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, 'guru')", [randomUUID(), lembagaId, id]);
    }

    /* Kurikulum: tiga elemen, elemen 1 berisi 25 TP (lihat SUB_ELEMEN_1). */
    await db.query("insert into curriculum_versions (id, code, name, version_number) values ($1, $2, 'Template uji ceklis anak', $3)", [
      versiId,
      "uji-anak-" + versiId.slice(0, 8),
      Math.floor(Math.random() * 900000) + 1000,
    ]);
    const simpul: { id: string; induk: string | null; kind: string; kode: string; judul: string; urut: number }[] = [];
    const tpElemen1: string[] = [];
    const elemen1 = randomUUID();
    simpul.push({ id: elemen1, induk: null, kind: "element", kode: "1", judul: "Nilai Agama dan Budi Pekerti", urut: 1 });
    SUB_ELEMEN_1.forEach((sub, i) => {
      const capaianId = randomUUID();
      const subId = randomUUID();
      simpul.push({ id: capaianId, induk: elemen1, kind: "outcome", kode: String.fromCharCode(65 + i), judul: "Murid " + sub.judul.toLowerCase(), urut: 1 });
      simpul.push({ id: subId, induk: capaianId, kind: "subelement", kode: sub.kode, judul: sub.judul, urut: 1 });
      sub.tp.forEach((judulTp, j) => {
        const tpId = randomUUID();
        tpElemen1.push(tpId);
        simpul.push({ id: tpId, induk: subId, kind: "objective", kode: String(j + 1), judul: judulTp, urut: j + 1 });
      });
    });
    ELEMEN_LAIN.forEach((elemen, i) => {
      const elemenId = randomUUID();
      const capaianId = randomUUID();
      const subId = randomUUID();
      simpul.push({ id: elemenId, induk: null, kind: "element", kode: String(i + 2), judul: elemen.judul, urut: i + 2 });
      simpul.push({ id: capaianId, induk: elemenId, kind: "outcome", kode: "A", judul: "Murid " + elemen.sub.toLowerCase(), urut: 1 });
      simpul.push({ id: subId, induk: capaianId, kind: "subelement", kode: "I", judul: elemen.sub, urut: 1 });
      elemen.tp.forEach((judulTp, j) => {
        simpul.push({ id: randomUUID(), induk: subId, kind: "objective", kode: String(j + 1), judul: judulTp, urut: j + 1 });
      });
    });
    for (const s of simpul) {
      await db.query("insert into curriculum_nodes (id, version_id, parent_id, kind, code, title, sort_order) values ($1, $2, $3, $4, $5, $6, $7)", [
        s.id,
        versiId,
        s.induk,
        s.kind,
        s.kode,
        s.judul,
        s.urut,
      ]);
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

    /* Urutan PindahAnak = urutan nama lengkap anak AKTIF: Arka, Aulia, Bima. Citra sudah keluar. */
    const arka = await tambahAnak("Arka Wijaya", "Arka", "aktif");
    const aulia = await tambahAnak("Aulia Rahma", "Aulia", "aktif");
    await tambahAnak("Bima Saputra", "Bima", "aktif");
    const citra = await tambahAnak("Citra Lestari", "Citra", "keluar");

    const [tp1, tp2] = tpElemen1;
    if (!tp1 || !tp2) throw new Error("kurikulum uji harus punya dua TP pertama di elemen 1");

    return { emailGuru, emailGuruLain, kelasId, semester1, tp1, tp2, arka, aulia, citra };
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

  /**
   * Mengetuk satu tingkat sampai React benar-benar menerimanya.
   *
   * Layar G2 tidak memasang penanda hidrasi seperti G3 (data-ceklis-hidup), dan misi ini hanya boleh
   * menyentuh berkas e2e, jadi klik diulang selama belum terbukti: klik yang mendarat sebelum React
   * terpasang hilang tanpa jejak. Mengulang aman karena memilih tingkat yang sama dua kali tidak
   * mengubah apa pun.
   */
  async function ketukSampaiBerubah(label: Locator, radio: Locator) {
    await expect(async () => {
      await label.click();
      await expect(radio).toBeChecked();
    }).toPass({ timeout: 20_000 });
  }

  /**
   * Menekan tombol atau tautan yang memuat halaman lain sampai alamatnya benar-benar berpindah.
   * Penekanan diulang HANYA bila alamatnya belum berpindah, jadi percobaan kedua tidak pernah
   * menekan tombol di halaman yang sudah menjadi tujuan.
   */
  async function pindahSampaiBerpindah(page: Page, tekan: () => Promise<void>, tujuan: RegExp) {
    for (let percobaan = 0; percobaan < 3; percobaan += 1) {
      if (tujuan.test(page.url())) return;
      await tekan();
      try {
        await expect(page).toHaveURL(tujuan, { timeout: 15_000 });
        return;
      } catch (galat) {
        if (percobaan === 2) throw galat;
      }
    }
  }

  test("G2 menghitung kemajuan hidup, pindah anak, papan ketik, anak keluar, HP, dan hak", async ({ page }, info) => {
    const db = klien;
    if (!db) {
      if (process.env.CI) throw new Error("PostgreSQL tidak menyala; tes ceklis satu anak butuh basis data.");
      test.skip(true, "PostgreSQL tidak menyala; tes ceklis satu anak butuh basis data.");
      return;
    }

    const diLaptop = info.project.name.startsWith("laptop");
    const uji = await siapkanUji(db);
    await masuk(page, uji.emailGuru);

    if (diLaptop) {
      /* 1. K pada TP 1: kertas dan tab ikut berubah tanpa muat ulang, lalu K tetap sesudah muat ulang. */
      await page.goto(tautanAnak(uji, uji.arka.anakId), { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { name: "Arka Wijaya" })).toBeVisible();

      const kertas = page.getByRole("region", { name: "Halaman 6, seperti yang dicetak" });
      const tabElemen1 = page.getByRole("tab", { name: /^Nilai Agama dan Budi Pekerti/ });
      await expect(kertas.getByText("0 dari 25 TP terisi", { exact: true })).toBeVisible();
      await expect(tabElemen1).toContainText("0/25");

      /* Penanda di jendela: angka yang berubah sesudah klik tidak boleh berasal dari muat ulang. */
      await page.evaluate(() => {
        (window as JendelaUji).tandaMuat = "sebelum klik";
      });

      /*
       * Nomor TP DIULANG dari 1 di setiap sub-elemen (keputusan 4), jadi ada lima grup bernama
       * "TP 1: ..." dan "TP 2: ...". Yang dituju disebut lengkap dengan judul TP-nya, bukan nomor
       * barisnya, supaya tes tidak bergantung pada urutan render.
       */
      const grupTp1 = page.getByRole("radiogroup", { name: "TP 1: Murid menyebutkan nama Tuhannya" });
      await ketukSampaiBerubah(grupTp1.locator("label").nth(2), grupTp1.getByRole("radio", { name: "Konsisten" }));

      await expect(kertas.getByText("1 dari 25 TP terisi", { exact: true })).toBeVisible();
      await expect(tabElemen1).toContainText("1/25");
      expect(await page.evaluate(() => (window as JendelaUji).tandaMuat)).toBe("sebelum klik");

      await expect
        .poll(async () => (await db.query("select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3", [uji.semester1, uji.tp1, uji.arka.enrollmentId])).rows)
        .toEqual([{ level: "K" }]);

      await page.reload({ waitUntil: "networkidle" });
      await expect(
        page.getByRole("radiogroup", { name: "TP 1: Murid menyebutkan nama Tuhannya" }).getByRole("radio", { name: "Konsisten" }),
      ).toBeChecked();
      await expect(page.getByRole("region", { name: "Halaman 6, seperti yang dicetak" }).getByText("1 dari 25 TP terisi", { exact: true })).toBeVisible();

      /* 2. Panah "Anak berikutnya" membuka anak kedua dan posisinya ikut tertulis. */
      await pindahSampaiBerpindah(page, () => page.getByRole("link", { name: "Anak berikutnya" }).click(), new RegExp("/kelas/" + uji.kelasId + "/anak/" + uji.aulia.anakId));
      await expect(page.getByRole("heading", { name: "Aulia Rahma" })).toBeVisible();
      await expect(page.getByText("Anak 2 dari 3", { exact: true })).toBeVisible();

      /* 3. Papan ketik: 3 mengisi K pada TP 1 lalu memindahkan fokus ke TP 2. */
      await page.goto(tautanAnak(uji, uji.arka.anakId), { waitUntil: "networkidle" });
      const grupTp1Ketik = page.getByRole("radiogroup", { name: "TP 1: Murid menyebutkan nama Tuhannya" });
      const grupTp2 = page.getByRole("radiogroup", { name: "TP 2: Murid menyebut ciptaan Tuhan" });
      /*
       * TP 1 sudah berisi K dari skenario 1, jadi nilainya diubah dulu ke Kadang Muncul: tanpa itu
       * menekan 3 tidak mengubah apa pun dan tesnya lulus tanpa membuktikan papan ketik bekerja.
       */
      await ketukSampaiBerubah(grupTp1Ketik.locator("label").nth(0), grupTp1Ketik.getByRole("radio", { name: "Kadang Muncul" }));
      await grupTp1Ketik.getByRole("radio", { name: "Kadang Muncul" }).focus();
      await page.keyboard.press("3");
      await expect(grupTp1Ketik.getByRole("radio", { name: "Konsisten" })).toBeChecked();
      await expect(grupTp2.getByRole("radio", { name: "Konsisten" })).toBeFocused();
      await expect
        .poll(async () => (await db.query("select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3", [uji.semester1, uji.tp1, uji.arka.enrollmentId])).rows)
        .toEqual([{ level: "K" }]);
    }

    /* 4. Anak keluar: isian lamanya terbaca, tetapi tidak ada yang bisa diubah. */
    await page.goto(tautanAnak(uji, uji.citra.anakId), { waitUntil: "networkidle" });
    await expect(page.getByText("Ananda sudah tidak aktif di kelas ini. Ceklis hanya bisa dilihat.")).toBeVisible();
    const semuaRadio = page.getByRole("radio");
    expect(await semuaRadio.count(), "layar anak keluar tetap menampilkan TP-nya").toBeGreaterThan(0);
    const radioAktif = await semuaRadio.evaluateAll((semua) => semua.filter((r) => !(r as HTMLInputElement).disabled).length);
    expect(radioAktif, "semua radio anak keluar harus nonaktif").toBe(0);
    if (diLaptop) {
      /* Anak keluar tidak punya tetangga, jadi PindahAnak disembunyikan (keputusan 6). */
      await expect(page.getByRole("link", { name: "Anak berikutnya" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Anak sebelumnya" })).toHaveCount(0);
    } else {
      await expect(page.getByRole("button", { name: "Kembali ke ceklis kelas" })).toBeVisible();
    }

    if (!diLaptop) {
      /* 5. HP 375: segmen, "Lihat rapor", "Anak berikutnya", dan kepala yang menempel (T-054). */
      await page.goto(tautanAnak(uji, uji.arka.anakId), { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { name: "Arka Wijaya" })).toBeVisible();

      const chip = page.getByRole("tab", { name: /^Elemen 1/ });
      await expect(chip).toContainText("0/25");

      /*
       * Di HP nama grup radio hanya "Tingkat TP <nomor>", dan nomornya diulang di setiap sub-elemen
       * (keputusan 4), jadi ada lima grup bernama sama. Yang diambil yang PERTAMA, yaitu TP 2
       * sub-elemen I; kalau bukan TP itu, pemeriksaan baris ceklis di bawah akan gagal.
       */
      const grupTp2Hp = page.getByRole("radiogroup", { name: "Tingkat TP 2" }).first();
      await ketukSampaiBerubah(grupTp2Hp.locator("label").nth(1), grupTp2Hp.getByRole("radio", { name: "Sering" }));
      await expect(page.getByRole("status").first()).toHaveText(/Tersimpan otomatis/);
      await expect
        .poll(async () => (await db.query("select level from checklist_entries where semester_id = $1 and node_id = $2 and enrollment_id = $3", [uji.semester1, uji.tp2, uji.arka.enrollmentId])).rows)
        .toEqual([{ level: "SM" }]);
      /* Chip tab hidup: satu TP terisi dari dua puluh lima, tanpa memuat ulang. */
      await expect(chip).toContainText("1/25");

      /* "Lihat rapor" membuka kertas yang SAMA dengan kolom kanan laptop: hitungannya harus 1 dari 25. */
      await expect(async () => {
        await page.getByRole("button", { name: "Lihat rapor" }).click();
        await expect(page.getByRole("dialog", { name: "Halaman 6, seperti yang dicetak" })).toBeVisible();
      }).toPass({ timeout: 20_000 });
      const lembar = page.getByRole("dialog", { name: "Halaman 6, seperti yang dicetak" });
      await expect(lembar.getByText("1 dari 25 TP terisi", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Tutup dialog" }).click();
      await expect(lembar).toBeHidden();

      /*
       * T-054: sesudah digulir 2000 px, kepala HP harus tetap menempel di puncak layar. Tanpa
       * pembungkus className="contents" di layar, kepala ikut tergulir (top = -2000). Kepala dicari
       * lewat nama anak yang ada di dalamnya, bukan lewat <header> pertama: kertas rapor juga punya
       * elemen <header>.
       */
      await page.evaluate(() => window.scrollTo(0, 2000));
      const kepala = page.locator("header").filter({ has: page.getByRole("heading", { name: "Arka Wijaya" }) });
      await expect(kepala).toBeVisible();
      expect(await page.evaluate(() => window.scrollY), "halaman HP cukup panjang untuk digulir 2000 px").toBeGreaterThanOrEqual(2000);
      expect((await kepala.boundingBox())?.y, "kepala HP menempel di top 0 sesudah gulir").toBe(0);

      /* Tombol utama bilah bawah pindah ke anak kedua. */
      await pindahSampaiBerpindah(page, () => page.getByRole("button", { name: "Anak berikutnya" }).click(), new RegExp("/kelas/" + uji.kelasId + "/anak/" + uji.aulia.anakId));
      await expect(page.getByRole("heading", { name: "Aulia Rahma" })).toBeVisible();
    }

    /* 6. Guru kelas lain membuka alamat yang sama: ditolak, bukan isi anaknya. */
    await masuk(page, uji.emailGuruLain);
    await page.goto(tautanAnak(uji, uji.arka.anakId), { waitUntil: "networkidle" });
    await expect(page.getByText("Kelas ini bukan kelas yang ditugaskan kepada Anda.")).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(0);
  });
});
