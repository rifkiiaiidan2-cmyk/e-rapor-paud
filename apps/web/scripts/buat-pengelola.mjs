#!/usr/bin/env node
/**
 * Membuat (atau mengatur ulang kata sandi) akun pengelola platform:  pnpm buat-pengelola <email>
 *
 * Sejak T-016 pendaftaran lewat HTTP dimatikan (server/auth.ts, disableSignUp), jadi akun
 * pengelola platform TIDAK dibuat dengan mendaftar. Skrip ini jalan di mesin operator yang
 * memegang DATABASE_URL, dan hanya menerima email yang sudah terdaftar di SUPER_ADMIN_EMAILS
 * (server/peran.ts) — daftar itulah yang menentukan siapa pengelola platform.
 *
 * Pemakaian:
 *   pnpm buat-pengelola pengelola@contoh.id
 *   pnpm buat-pengelola pengelola@contoh.id --nama "Nama Pengelola"
 *
 * Kata sandi TIDAK diterima lewat argumen: argumen perintah tersimpan di riwayat shell dan
 * terlihat di daftar proses. Opsi --sandi sudah dihapus (T-018) dan DITOLAK bila masih dikirim.
 * Sumber kata sandi, berurutan:
 *   1. variabel lingkungan SANDI_PENGELOLA (untuk skrip otomatis);
 *   2. isian interaktif TANPA GEMA bila skrip dijalankan di terminal;
 *   3. satu baris dari stdin bila masukannya dipipa.
 * Ketikan kata sandi tidak pernah dicetak ke layar, ke log, atau ke keluaran skrip.
 * Hanya data operator; tidak ada data anak di sini.
 */
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { muatEnv, URL_DATABASE_BAWAAN } from "./muat-env.mjs";

muatEnv();

const PANJANG_MINIMAL = 8;
const PESAN_SANDI_DIHAPUS =
  "Opsi --sandi sudah dihapus. Kata sandi diminta lewat isian tersembunyi, atau lewat variabel lingkungan SANDI_PENGELOLA.";

function bacaArgumen(argv) {
  const posisi = [];
  let nama = "Pengelola Platform";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--nama") nama = argv[++i] ?? nama;
    else if (arg === "--sandi" || arg.startsWith("--sandi=")) {
      /* Jangan diabaikan diam-diam: pengguna harus tahu kata sandinya tidak dipakai. */
      console.log(PESAN_SANDI_DIHAPUS);
      process.exit(1);
    } else posisi.push(arg);
  }
  return { email: (posisi[0] ?? "").trim().toLowerCase(), nama: nama.trim() };
}

/**
 * Membaca satu baris kata sandi dari stdin. Di terminal gema dimatikan (_writeToOutput
 * dikosongkan), jadi yang tampil hanya teks prompt. Bila stdin dipipa, baris dibaca apa adanya.
 */
function tanyaSandi(teksPrompt) {
  const interaktif = Boolean(process.stdin.isTTY);
  return new Promise((selesai) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: interaktif });
    let sudahSelesai = false;
    const akhiri = (nilai) => {
      if (sudahSelesai) return;
      sudahSelesai = true;
      rl.close();
      selesai(nilai);
    };
    rl.on("close", () => akhiri(""));
    rl.on("SIGINT", () => akhiri(""));
    if (interaktif) {
      rl._writeToOutput = () => {};
      process.stdout.write(teksPrompt);
    }
    rl.on("line", (baris) => {
      if (interaktif) process.stdout.write("\n");
      akhiri(baris.replace(/\r$/, ""));
    });
  });
}

/** SANDI_PENGELOLA lebih dulu (skrip otomatis), lalu isian tersembunyi. Tidak ada jalur acak. */
async function ambilSandi() {
  const dariLingkungan = process.env.SANDI_PENGELOLA ?? "";
  if (dariLingkungan.length > 0) return dariLingkungan;

  const masukan = await tanyaSandi(process.stdin.isTTY ? "Kata sandi pengelola (ketikan tidak tampil): " : "");
  if (masukan.length === 0) {
    console.log("Kata sandi kosong: tidak ada masukan dari terminal maupun dari stdin.");
    console.log("Isi variabel lingkungan SANDI_PENGELOLA, atau jalankan skrip di terminal lalu ketik kata sandi saat diminta.");
    process.exit(1);
  }
  return masukan;
}

const { email, nama } = bacaArgumen(process.argv.slice(2));

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.log('Pakai: pnpm buat-pengelola <email> [--nama "Nama"]');
  console.log("Kata sandi diminta lewat isian tersembunyi, atau lewat variabel lingkungan SANDI_PENGELOLA.");
  process.exit(1);
}

const daftarPengelola = (process.env.SUPER_ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

if (!daftarPengelola.includes(email)) {
  console.log(`Email ${email} tidak ada di SUPER_ADMIN_EMAILS, jadi bukan pengelola platform.`);
  console.log("Tambahkan email itu ke SUPER_ADMIN_EMAILS di .env AKAR repo lebih dulu, lalu ulangi.");
  process.exit(1);
}

const kataSandi = await ambilSandi();
if (kataSandi.length < PANJANG_MINIMAL) {
  console.log(`Kata sandi paling sedikit ${PANJANG_MINIMAL} karakter.`);
  process.exit(1);
}

const url = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;
const { Client } = await import("pg");
const { hashPassword } = await import("better-auth/crypto");

const klien = new Client({ connectionString: url, connectionTimeoutMillis: 5000 });
try {
  await klien.connect();
  const hash = await hashPassword(kataSandi);
  const { rows } = await klien.query('select id from "user" where email = $1', [email]);

  if (rows.length > 0) {
    /* Akun sudah ada: kata sandinya diatur ulang, bukan dibuat akun kedua (email unik). */
    const penggunaId = rows[0].id;
    const akun = await klien.query(
      "update account set password = $1, updated_at = now() where user_id = $2 and provider_id = 'credential' returning id",
      [hash, penggunaId],
    );
    if (akun.rowCount === 0) {
      await klien.query(
        "insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)",
        [randomUUID(), penggunaId, penggunaId, hash],
      );
    }
    console.log(`Akun ${email} sudah ada; kata sandinya diatur ulang.`);
  } else {
    const penggunaId = randomUUID();
    await klien.query('insert into "user" (id, name, email) values ($1, $2, $3)', [penggunaId, nama, email]);
    await klien.query(
      "insert into account (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $3, $4)",
      [randomUUID(), penggunaId, penggunaId, hash],
    );
    console.log(`Akun pengelola platform ${email} dibuat.`);
  }

  console.log("Buka /masuk lalu masuk dengan email dan kata sandi yang barusan diisi. Hapus pesan ini setelah dicatat.");
} catch (galat) {
  console.log(`Gagal membuat akun pengelola: ${galat instanceof Error ? galat.message : String(galat)}`);
  console.log("Pastikan Docker Desktop menyala dan `docker compose up -d` sudah dijalankan.");
  process.exitCode = 1;
} finally {
  await klien.end();
}
