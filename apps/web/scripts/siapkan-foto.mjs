#!/usr/bin/env node
/**
 * Menyiapkan data palsu + cookie sesi untuk foto layar.  pnpm siapkan-foto  [--bersihkan]
 *
 * SATU skrip untuk semua layar (butir tinjauan T-038). Sebelumnya tiap layar punya skripnya sendiri
 * (foto-aktivasi, foto-langkah4, foto-tinjauan, siapkan-foto-a7, bersihkan-foto-a7, foto-a7-penuh)
 * yang isinya hampir sama dan terus bertambah. Layar baru TIDAK menambah skrip foto sendiri:
 * pakai skrip ini, lalu `pnpm foto /rute`.
 *
 * Yang dibuat (semua data palsu, nama karangan):
 *   - satu lembaga "KB Tunas Melati" + profil lembaga
 *   - tiga akun: admin+kepala satuan, satu wali kelas, satu guru pendamping (sandi sama)
 *   - cookie sesi admin DAN wali kelas: layar guru (G3 ceklis per TP) hanya bisa difoto sebagai
 *     guru yang mengampu kelas berisi anak
 *   - satu token AKTIF berkuota 40 (supaya bilah kuota berisi angka) dan satu token BARU
 *     (layar M0 aktivasi dan M6-1/M6-2)
 *   - satu undangan guru yang masih berlaku (layar M2)
 *   - tahun ajaran 2026/2027 + dua semester, tiga kelas (sengaja tidak urut usia supaya urutan
 *     tampilan A1 terbukti), wali + pendamping, delapan anak di Kelompok A (layar A2/A3) dan tiga
 *     anak di Kelompok B (kelas wali, layar G3 ceklis per TP)
 *   - satu versi kurikulum BERISI SELURUH SIMPUL buku (3 elemen, 14 capaian, 45 sub-elemen, 266 TP,
 *     8 dimensi, 7 butir tumbuh kembang) dari packages/curriculum/buku-lacp-paud-2025.json, supaya
 *     G2 dan G3 punya TP sungguhan tanpa skrip coretan (butir tinjauan T-052)
 *
 * Berkas yang ditulis ke docs/kerja/ (semuanya diabaikan git):
 *   .cookie-foto     cookie sesi admin "nama=nilai" untuk FOTO_COOKIE
 *   .cookie-guru-foto  cookie sesi wali kelas, untuk layar guru (G3 ceklis per TP)
 *   .foto-data.json  id lembaga/kelas/anak/token/undangan + email & sandi akun
 *   .sesi-foto.json  isi sessionStorage untuk layar M6-1 dan M6-2 (opsi --sesi di pnpm foto)
 *
 * Pakai:
 *   pnpm siapkan-foto
 *   pnpm foto /kelas-anak --penuh
 *   pnpm foto /aktivasi/data /aktivasi/akun --sesi docs/kerja/.sesi-foto.json
 *   pnpm siapkan-foto --bersihkan        (hapus lagi semua data palsu di atas)
 *
 * Butuh server dev berjalan (pnpm dev) di FOTO_URL (bawaan http://localhost:3000) dan PostgreSQL.
 * Di Windows tanpa Chromium Playwright: set FOTO_CHANNEL=msedge.
 */
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { Client } from "pg";
import { chromium } from "playwright";

const AKAR_APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
const AKAR_REPO = resolve(AKAR_APLIKASI, "../..");
nextEnv.loadEnvConfig(AKAR_REPO);

const URL_DB = process.env.DATABASE_URL ?? "postgres://erapor:erapor@localhost:5432/erapor";
const DASAR = process.env.FOTO_URL ?? "http://localhost:3000";
const FOLDER_KERJA = resolve(AKAR_REPO, "docs/kerja");
const BERKAS_COOKIE = resolve(FOLDER_KERJA, ".cookie-foto");
const BERKAS_COOKIE_GURU = resolve(FOLDER_KERJA, ".cookie-guru-foto");
const BERKAS_DATA = resolve(FOLDER_KERJA, ".foto-data.json");
const BERKAS_SESI = resolve(FOLDER_KERJA, ".sesi-foto.json");
/** Sumber isi kurikulum contoh: transkripsi buku milik lembaga (packages/curriculum/README.md). */
const BERKAS_KURIKULUM = resolve(AKAR_REPO, "packages/curriculum/buku-lacp-paud-2025.json");

/** Sandi akun palsu; dicetak di akhir supaya bisa dipakai masuk manual. */
const SANDI = "foto-layar-2026";

/**
 * Tiga anak palsu di Kelompok B, kelas yang diampu wali kelas. Layar G3 (ceklis per TP) diisi
 * untuk SELURUH kelas, jadi kelas yang difoto harus berisi anak.
 */
const ANAK_KELAS_WALI = [
  { nama: "Kirana Putri", panggilan: "Kirana", lahir: "2020-11-14", ibu: "Ibu Nia" },
  { nama: "Rafi Ardiansyah", panggilan: "Rafi", lahir: "2021-02-22", ibu: "Ibu Diah" },
  { nama: "Salsabila Azzahra", panggilan: "Salsa", lahir: "2020-12-30", ibu: "Ibu Intan" },
];

/** Delapan anak palsu untuk layar A2/A3. Satu tanpa NISN dan satu tanpa pasfoto, seperti gambar. */
const ANAK = [
  { nama: "Arka Wijaya", panggilan: "Arka", lahir: "2021-03-12", ibu: "Ibu Lina", nisn: "0012345678", foto: true },
  { nama: "Aulia Rahma", panggilan: "Aulia", lahir: "2021-01-03", ibu: "Ibu Sari", nisn: "0012345679", foto: true },
  { nama: "Bima Saputra", panggilan: "Bima", lahir: "2021-07-28", ibu: "Ibu Rini", nisn: "0012345680", foto: false },
  { nama: "Citra Lestari", panggilan: "Citra", lahir: "2021-05-09", ibu: "Ibu Wati", nisn: "0012345681", foto: true },
  { nama: "Muhammad Dimas Pratama", panggilan: "Dimas", lahir: "2020-08-17", ibu: "Ibu Ani", nisn: "0012345682", foto: true },
  { nama: "Fathan Al Ghifari", panggilan: "Fathan", lahir: "2021-10-01", ibu: "Ibu Mira", nisn: null, foto: true },
  { nama: "Gilan Ramadhan", panggilan: "Gilan", lahir: "2021-06-20", ibu: "Ibu Tuti", nisn: "0012345684", foto: true },
  { nama: "Hana Safitri", panggilan: "Hana", lahir: "2021-04-05", ibu: "Ibu Eka", nisn: "0012345685", foto: true },
];

const db = new Client({ connectionString: URL_DB });
await db.connect();

try {
  if (process.argv.includes("--bersihkan")) {
    await bersihkan();
  } else {
    await siapkan();
  }
} finally {
  await db.end();
}

/** Membuat data palsu, masuk lewat layar masuk, lalu menulis cookie + daftar id ke docs/kerja. */
async function siapkan() {
  mkdirSync(FOLDER_KERJA, { recursive: true });
  const { hashPassword } = await import("better-auth/crypto");

  const lembagaId = randomUUID();
  const tahunAjaranId = randomUUID();
  const adminEmail = `admin-foto-${randomUUID().slice(0, 8)}@example.invalid`;
  const akun = [
    { id: randomUUID(), nama: "Yuli Astuti", email: adminEmail, peran: "admin,kepala_satuan" },
    { id: randomUUID(), nama: "Sri Wahyuni, S.Pd.", email: `wali-foto-${randomUUID().slice(0, 8)}@example.invalid`, peran: "guru" },
    { id: randomUUID(), nama: "Dewi Lestari, S.Pd.", email: `pendamping-foto-${randomUUID().slice(0, 8)}@example.invalid`, peran: "guru" },
  ];
  const [admin, wali, pendamping] = akun;

  await db.query("insert into organization (id, name, slug) values ($1, $2, $3)", [lembagaId, "KB Tunas Melati", `foto-${lembagaId.slice(0, 8)}`]);
  for (const a of akun) {
    await db.query('insert into "user" (id, name, email) values ($1, $2, $3)', [a.id, a.nama, a.email]);
    await db.query("insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)", [
      randomUUID(),
      a.id,
      a.id,
      await hashPassword(SANDI),
    ]);
    await db.query("insert into member (id, organization_id, user_id, role) values ($1, $2, $3, $4)", [randomUUID(), lembagaId, a.id, a.peran]);
  }

  await db.query(
    `insert into institution_profiles
       (institution_id, program, npsn, address_street, address_village, address_district, address_city, address_province, phone, head_name, paper_size, duplex, reflection_deadline_days, data_agreement_at)
     values ($1, 'KB', '69912345', 'Jl. Kenanga No. 5', 'Cibabat', 'Cimahi Utara', 'Kota Cimahi', 'Jawa Barat', '0812-3456-7890', 'Ratna Dewi, S.Pd.', 'A4', false, 7, $2)`,
    [lembagaId, new Date("2025-07-12T00:00:00Z")],
  );

  /* Token AKTIF berkuota 40: bilah kuota A1/A7 butuh angka. */
  await db.query("insert into access_tokens (id, institution_id, code, quota, status, created_by, activated_at) values ($1, $2, $3, 40, 'aktif', $4, $5)", [
    randomUUID(),
    lembagaId,
    `FOTO${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
    admin.id,
    new Date("2025-07-15T00:00:00Z"),
  ]);
  /* Token BARU tanpa lembaga: layar M0 (aktivasi) dan M6-1/M6-2. */
  const kodeTokenBaru = `FOTO${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  await db.query("insert into access_tokens (code, intended_for, quota, status, created_by) values ($1, $2, 40, 'baru', $3)", [
    kodeTokenBaru,
    "KB Tunas Melati",
    admin.id,
  ]);

  /* Undangan guru yang masih berlaku: layar M2 (/undangan/<id>). */
  const undanganId = randomUUID();
  await db.query(
    "insert into invitation (id, organization_id, email, role, status, expires_at, inviter_id) values ($1, $2, $3, 'guru', 'pending', now() + interval '7 days', $4)",
    [undanganId, lembagaId, "guru-baru@contoh.invalid", admin.id],
  );

  /* Versi kurikulum berisi TP; lihat siapkanVersiKurikulum() (butir tinjauan T-052). */
  const kurikulum = await siapkanVersiKurikulum();
  const versiId = kurikulum.versiId;

  await db.query("insert into academic_years (id, institution_id, name, starts_on, ends_on, curriculum_version_id) values ($1, $2, $3, $4, $5, $6)", [
    tahunAjaranId,
    lembagaId,
    "2026/2027",
    "2026-07-13",
    "2027-06-25",
    versiId,
  ]);
  await db.query("insert into semesters (id, institution_id, academic_year_id, number, starts_on, ends_on) values ($1, $2, $3, 1, $4, $5), ($6, $2, $3, 2, $7, $8)", [
    randomUUID(),
    lembagaId,
    tahunAjaranId,
    "2026-07-13",
    "2026-12-18",
    randomUUID(),
    "2027-01-04",
    "2027-06-25",
  ]);

  /*
   * Urutan kelas sengaja tidak urut usia: daftar A1 harus tetap tampil urut kelompok usia
   * (TPA 2-3, Kelompok Bermain 3-4, Kelompok A 4-5, Kelompok B 5-6).
   * Kelompok A dibiarkan tanpa guru supaya dialog "Atur guru kelas" memperlihatkan semua pilihan.
   */
  const kelasB = randomUUID();
  const kelasBermain = randomUUID();
  const kelasA = randomUUID();
  for (const [id, nama, usia] of [
    [kelasB, "Kelompok B", "5-6"],
    [kelasBermain, "Kelompok Bermain", "3-4"],
    [kelasA, "Kelompok A", "4-5"],
  ]) {
    await db.query("insert into classes (id, institution_id, academic_year_id, name, age_group) values ($1, $2, $3, $4, $5)", [id, lembagaId, tahunAjaranId, nama, usia]);
  }
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali'), ($1, $3, 'pendamping')", [kelasB, wali.id, pendamping.id]);
  await db.query("insert into class_teachers (class_id, user_id, role) values ($1, $2, 'wali')", [kelasBermain, wali.id]);

  /* Delapan anak di Kelompok A (kelas yang dipakai memotret A2 dan A3). */
  let anakPertama = null;
  for (const [i, a] of ANAK.entries()) {
    const siswaId = randomUUID();
    anakPertama ??= siswaId;
    await db.query(
      "insert into students (id, institution_id, full_name, nickname, birth_date, sex, mother_name, nisn, photo_key) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
      [siswaId, lembagaId, a.nama, a.panggilan, a.lahir, i % 2 === 0 ? "L" : "P", a.ibu, a.nisn, a.foto ? `foto/${siswaId}.jpg` : null],
    );
    await db.query("insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, 'aktif')", [
      randomUUID(),
      lembagaId,
      siswaId,
      kelasA,
      tahunAjaranId,
    ]);
  }

  /* Tiga anak di Kelompok B: roster layar G3 ceklis per TP milik wali kelas. */
  for (const [i, a] of ANAK_KELAS_WALI.entries()) {
    const siswaId = randomUUID();
    await db.query(
      "insert into students (id, institution_id, full_name, nickname, birth_date, sex, mother_name) values ($1, $2, $3, $4, $5, $6, $7)",
      [siswaId, lembagaId, a.nama, a.panggilan, a.lahir, i % 2 === 0 ? "P" : "L", a.ibu],
    );
    await db.query("insert into enrollments (id, institution_id, student_id, class_id, academic_year_id, status) values ($1, $2, $3, $4, $5, 'aktif')", [
      randomUUID(),
      lembagaId,
      siswaId,
      kelasB,
      tahunAjaranId,
    ]);
  }

  const data = {
    lembagaId,
    tahunAjaranId,
    kelasA,
    kelasB,
    kelasBermain,
    anakPertama,
    undanganId,
    kodeTokenBaru,
    email: adminEmail,
    sandi: SANDI,
    /* Diisi hanya bila skrip ini yang membuat versi kurikulum; --bersihkan menghapusnya (T-052). */
    versiKurikulumDibuat: kurikulum.versiDibuat,
    /* Versi berkas buku yang sudah ada dan diaktifkan skrip ini; --bersihkan mengarsipkannya lagi. */
    versiKurikulumDiaktifkan: kurikulum.versiDiaktifkan,
    /* Versi aktif lain yang diarsipkan skrip ini; --bersihkan mengaktifkannya lagi. */
    versiKurikulumDiarsipkan: kurikulum.versiDiarsipkan,
  };

  /* Masuk lewat layar masuk, ambil cookie sesinya (bentuk "nama=nilai" untuk FOTO_COOKIE). */
  const cookie = await ambilCookie(adminEmail, "Admin lembaga");
  writeFileSync(BERKAS_COOKIE, cookie);
  /* Cookie wali kelas, untuk layar guru yang butuh kelas berisi anak (G3 ceklis per TP). */
  writeFileSync(BERKAS_COOKIE_GURU, await ambilCookie(wali.email));
  writeFileSync(BERKAS_DATA, JSON.stringify(data, null, 1) + "\n");
  writeFileSync(
    BERKAS_SESI,
    JSON.stringify(
      {
        "erapor.aktivasi": JSON.stringify({
          kode: kodeTokenBaru,
          lembaga: {
            nama: "KB Tunas Melati",
            program: "KB",
            npsn: "69912345",
            alamatJalan: "Jl. Kenanga No. 5, Cibabat, Cimahi Utara, Kota Cimahi 40513",
            kecamatan: "Cimahi Utara",
            namaKepala: "Ratna Dewi, S.Pd.",
          },
        }),
      },
      null,
      1,
    ) + "\n",
  );

  console.log("lembaga palsu:", lembagaId);
  console.log("akun:", adminEmail, "sandi:", SANDI);
  console.log("kelas A (A2/A3):", kelasA);
  console.log("anak pertama (A3):", anakPertama);
  console.log("kelas wali (G3 ceklis):", kelasB);
  console.log("kurikulum:", versiId, kurikulum.versiDibuat ? "(versi baru dari berkas buku)" : "(versi berkas buku yang sudah ada)");
  console.log("cookie   -> docs/kerja/.cookie-foto (admin)");
  console.log("cookie   -> docs/kerja/.cookie-guru-foto (wali kelas, layar guru)");
  console.log("id       -> docs/kerja/.foto-data.json");
  console.log("sesi     -> docs/kerja/.sesi-foto.json");
  console.log("");
  console.log("Contoh: pnpm foto /kelas-anak /pengaturan --penuh");
  console.log("        pnpm foto /aktivasi/data /aktivasi/akun --sesi docs/kerja/.sesi-foto.json");
  console.log('Layar guru:  $env:FOTO_COOKIE = Get-Content docs/kerja/.cookie-guru-foto; pnpm foto /kelas/<kelas-wali>/ceklis');
  console.log("Hapus lagi: pnpm siapkan-foto --bersihkan");
}

/* ------------------------------------------------------------------ *
 * Kurikulum contoh (butir tinjauan T-052)
 * ------------------------------------------------------------------ */

/**
 * Versi kurikulum yang dipakai tahun ajaran contoh.
 *
 * Sampai [045] skrip ini memakai versi aktif apa pun yang kebetulan ada, atau membuat versi KOSONG
 * (nol simpul) bila belum ada. Akibatnya G2 hanya menampilkan nama anak dan G3 tidak punya TP, dan
 * agent mengimpor kurikulum lewat skrip coretan supaya layarnya bisa difoto. Sekarang versi yang
 * dibuat skrip ini langsung berisi SELURUH simpul buku "Laporan Asesmen Capaian Pembelajaran Murid
 * PAUD" (elemen, capaian, sub-elemen, TP, dimensi, butir tumbuh kembang) dari
 * packages/curriculum/buku-lacp-paud-2025.json.
 *
 * Versi yang dipakai adalah versi BERKAS BUKU itu sendiri (kodenya 'buku-lacp-paud-2025'), bukan
 * "versi aktif apa pun yang kebetulan ada": di basis data pengembangan sering tertinggal versi uji
 * beberapa simpul dari tes e2e, dan versi seperti itu membuat layar foto berisi "objective 1".
 * Bila versi berkas buku sudah ada (aktif maupun arsip), versi itulah yang diaktifkan dan dipakai;
 * bila belum, versi baru dibuat dari berkasnya. Versi yang diarsipkan karena langkah ini
 * dikembalikan oleh --bersihkan.
 */
async function siapkanVersiKurikulum() {
  const kurikulum = JSON.parse(readFileSync(BERKAS_KURIKULUM, "utf8"));

  const [sudahAda] = (await db.query("select id, status from curriculum_versions where code = $1", [kurikulum.code])).rows;
  const versiId = sudahAda?.id ?? randomUUID();
  const perluDiaktifkan = sudahAda?.status !== "aktif";

  /* Hanya satu versi aktif pada satu waktu (aturan imporKurikulum); yang lain diarsipkan. */
  const versiDiarsipkan = perluDiaktifkan
    ? (await db.query("update curriculum_versions set status = 'arsip' where status = 'aktif' returning id")).rows.map((b) => b.id)
    : [];

  if (sudahAda) {
    if (perluDiaktifkan) await db.query("update curriculum_versions set status = 'aktif' where id = $1", [versiId]);
    console.log(`kurikulum: memakai versi ${kurikulum.code} yang sudah ada`);
    /* Versi lama itu TIDAK dihapus --bersihkan (bukan buatan skrip ini), hanya diarsipkan lagi. */
    return { versiId, versiDibuat: null, versiDiaktifkan: perluDiaktifkan ? versiId : null, versiDiarsipkan };
  }

  const simpul = susunSimpul(kurikulum);
  const [{ nomor }] = (await db.query("select coalesce(max(version_number), 0)::int + 1 as nomor from curriculum_versions")).rows;

  await db.query(
    "insert into curriculum_versions (id, code, name, source_note, version_number, status, published_at) values ($1, $2, $3, $4, $5, 'aktif', now())",
    [versiId, kurikulum.code, kurikulum.name, kurikulum.source_note ?? null, nomor],
  );

  /* Induk lebih dulu: kunci asing parent_id memakai restrict, jadi urutannya tidak boleh dibalik. */
  for (const kelompok of ["akar", "capaian", "subElemen", "tp"]) await sisipSimpul(versiId, simpul[kelompok]);

  const jumlah = {
    elemen: simpul.akar.filter((b) => b.kind === "element").length,
    dimensi: simpul.akar.filter((b) => b.kind === "dimension").length,
    butir: simpul.akar.filter((b) => b.kind === "growth_item").length,
  };
  console.log(
    `versi kurikulum baru: ${jumlah.elemen} elemen, ${simpul.subElemen.length} sub-elemen, ${simpul.tp.length} TP, ${jumlah.dimensi} dimensi, ${jumlah.butir} butir tumbuh kembang`,
  );
  return { versiId, versiDibuat: versiId, versiDiaktifkan: null, versiDiarsipkan };
}

/**
 * Baris curriculum_nodes satu berkas kurikulum, dikelompokkan menurut kedalaman pohon.
 *
 * Bentuknya mengikuti susunSimpul() di apps/web/server/layanan/kurikulum.ts, satu-satunya tempat
 * aturan ini ditulis untuk aplikasi: nomor TP = urutan di array (bukan teksnya), nomor dimensi dan
 * butir = urutan di berkas. Skrip .mjs tidak bisa mengimpor modul TypeScript server itu, jadi
 * bentuk barisnya disalin di sini; bila aturannya berubah, ubah keduanya.
 */
function susunSimpul(kurikulum) {
  const akar = [];
  const capaian = [];
  const subElemen = [];
  const tp = [];

  for (const [i, el] of kurikulum.elements.entries()) {
    const idElemen = randomUUID();
    akar.push({ id: idElemen, parentId: null, kind: "element", code: el.code, title: el.title, sortOrder: i + 1 });
    for (const [j, cap] of el.outcomes.entries()) {
      const idCapaian = randomUUID();
      capaian.push({ id: idCapaian, parentId: idElemen, kind: "outcome", code: cap.code, title: cap.title, sortOrder: j + 1 });
      for (const [k, sub] of cap.subelements.entries()) {
        const idSub = randomUUID();
        subElemen.push({ id: idSub, parentId: idCapaian, kind: "subelement", code: sub.code, title: sub.title, sortOrder: k + 1 });
        for (const [n, teks] of sub.objectives.entries()) {
          tp.push({ id: randomUUID(), parentId: idSub, kind: "objective", code: String(n + 1), title: teks, sortOrder: n + 1 });
        }
      }
    }
  }

  for (const [i, nama] of kurikulum.dimensions.entries()) {
    akar.push({ id: randomUUID(), parentId: null, kind: "dimension", code: String(i + 1), title: nama, sortOrder: i + 1 });
  }
  for (const [i, nama] of kurikulum.growthItems.entries()) {
    akar.push({ id: randomUUID(), parentId: null, kind: "growth_item", code: String(i + 1), title: nama, sortOrder: i + 1 });
  }

  return { akar, capaian, subElemen, tp };
}

/** Menyisipkan baris curriculum_nodes sekaligus; 100 baris (700 parameter) per kueri. */
async function sisipSimpul(versiId, daftar) {
  for (let i = 0; i < daftar.length; i += 100) {
    const nilai = [];
    const isi = daftar.slice(i, i + 100).map((b, j) => {
      const o = j * 7;
      nilai.push(b.id, versiId, b.parentId, b.kind, b.code, b.title, b.sortOrder);
      return `($${o + 1}, $${o + 2}, $${o + 3}, $${o + 4}, $${o + 5}, $${o + 6}, $${o + 7})`;
    });
    await db.query(`insert into curriculum_nodes (id, version_id, parent_id, kind, code, title, sort_order) values ${isi.join(", ")}`, nilai);
  }
}

/**
 * Masuk lewat layar masuk dan kembalikan cookie sesi sebagai "nama=nilai".
 *
 * Akun dengan lebih dari satu peran mampir di /pilih-peran; akun satu peran langsung diteruskan
 * ke berandanya. Karena keduanya sempat singgah di /pilih-peran, menunggu URL tertentu saja
 * berisiko balapan, jadi: ketuk tombol peran bila ada, lalu tunggu sampai keluar dari layar masuk
 * dan layar pemilih peran.
 */
async function ambilCookie(email, labelPeran = null) {
  const peramban = await chromium.launch(process.env.FOTO_CHANNEL ? { channel: process.env.FOTO_CHANNEL } : {});
  try {
    const konteks = await peramban.newContext({ viewport: { width: 1280, height: 900 }, locale: "id-ID", timezoneId: "Asia/Bangkok" });
    const halaman = await konteks.newPage();
    try {
      await halaman.goto(`${DASAR}/masuk`, { waitUntil: "networkidle", timeout: 30_000 });
    } catch {
      throw new Error(`Server dev tidak menjawab di ${DASAR}. Jalankan "pnpm dev" lebih dulu.`);
    }
    await halaman.getByRole("textbox", { name: /^Email/ }).fill(email);
    await halaman.getByRole("textbox", { name: /^Kata sandi/ }).fill(SANDI);
    await halaman.getByRole("button", { name: "Masuk" }).click();
    if (labelPeran) {
      try {
        await halaman.getByRole("button", { name: new RegExp(`^${labelPeran}`, "i") }).first().click({ timeout: 10_000 });
      } catch {
        /* Satu peran: layar pemilih tidak muncul, akun langsung diteruskan ke berandanya. */
      }
    }
    await halaman.waitForURL((url) => !["/masuk", "/pilih-peran"].includes(url.pathname), { timeout: 30_000 });
    const semua = await konteks.cookies();
    const sesi = semua.find((c) => c.name.includes("session_token")) ?? semua[0];
    if (!sesi) throw new Error("Cookie sesi tidak ditemukan setelah masuk.");
    return `${sesi.name}=${sesi.value}`;
  } finally {
    await peramban.close();
  }
}

/** Menghapus data palsu yang dicatat di docs/kerja/.foto-data.json, lalu berkas bantunya. */
async function bersihkan() {
  if (!existsSync(BERKAS_DATA)) {
    console.log("Tidak ada data foto untuk dihapus (docs/kerja/.foto-data.json tidak ditemukan).");
    return;
  }
  const d = JSON.parse(readFileSync(BERKAS_DATA, "utf8"));
  const lembaga = d.lembagaId;
  const pengguna = (await db.query("select user_id from member where organization_id = $1", [lembaga])).rows.map((b) => b.user_id);

  await db.query("delete from audit_logs where institution_id = $1", [lembaga]);
  for (const id of pengguna) await db.query("delete from audit_logs where actor_user_id = $1", [id]);
  /* quota_changes tidak punya institution_id: dihapus lewat token milik lembaga, sebelum tokennya. */
  await db.query("delete from quota_changes where token_id in (select id from access_tokens where institution_id = $1)", [lembaga]);
  await db.query("delete from invitation_classes where class_id in (select id from classes where institution_id = $1)", [lembaga]);
  await db.query("delete from invitation where organization_id = $1", [lembaga]);
  /* Ceklis (langkah 5) menunjuk enrollment dan simpul kurikulum dengan restrict: hapus lebih dulu. */
  await db.query("delete from checklist_entries where institution_id = $1", [lembaga]);
  /* Data semester (langkah 6) menunjuk enrollment, semester, dan simpul kurikulum dengan restrict. */
  await db.query("delete from growth_ratings where institution_id = $1", [lembaga]);
  await db.query("delete from semester_records where institution_id = $1", [lembaga]);
  await db.query("delete from enrollments where institution_id = $1", [lembaga]);
  await db.query("delete from class_teachers where class_id in (select id from classes where institution_id = $1)", [lembaga]);
  await db.query("delete from students where institution_id = $1", [lembaga]);
  await db.query("delete from classes where institution_id = $1", [lembaga]);
  await db.query("delete from semesters where institution_id = $1", [lembaga]);
  await db.query("delete from academic_years where institution_id = $1", [lembaga]);
  await db.query("delete from access_tokens where institution_id = $1", [lembaga]);
  await db.query("delete from access_tokens where code = $1", [d.kodeTokenBaru]);
  await db.query("delete from institution_profiles where institution_id = $1", [lembaga]);
  await db.query("delete from member where organization_id = $1", [lembaga]);
  await db.query("delete from organization where id = $1", [lembaga]);
  for (const id of pengguna) {
    await db.query("delete from session where user_id = $1", [id]);
    await db.query("delete from account where user_id = $1", [id]);
    await db.query('delete from "user" where id = $1', [id]);
  }
  /*
   * Versi kurikulum buatan skrip ini (bila ada); tahun ajarannya sudah dihapus di atas. Simpulnya
   * dihapus lebih dulu, anak sebelum induk, karena kunci asing parent_id memakai restrict.
   */
  if (d.versiKurikulumDibuat) {
    await db.query("delete from curriculum_nodes where version_id = $1 and parent_id is not null", [d.versiKurikulumDibuat]);
    await db.query("delete from curriculum_nodes where version_id = $1", [d.versiKurikulumDibuat]);
    await db.query("delete from curriculum_versions where id = $1", [d.versiKurikulumDibuat]);
  }
  /*
   * Versi berkas buku yang tadinya arsip dan diaktifkan skrip ini dikembalikan jadi arsip LEBIH DULU,
   * baru versi aktif sebelumnya diaktifkan lagi: hanya satu versi aktif pada satu waktu, dan urutan
   * ini mencegah keduanya sempat aktif bersamaan.
   */
  if (d.versiKurikulumDiaktifkan) await db.query("update curriculum_versions set status = 'arsip' where id = $1", [d.versiKurikulumDiaktifkan]);
  if (d.versiKurikulumDiarsipkan?.length) {
    await db.query("update curriculum_versions set status = 'aktif' where id = any($1::uuid[])", [d.versiKurikulumDiarsipkan]);
  }
  for (const berkas of [BERKAS_COOKIE, BERKAS_COOKIE_GURU, BERKAS_DATA, BERKAS_SESI]) rmSync(berkas, { force: true });
  console.log("data foto dihapus:", lembaga);
}
