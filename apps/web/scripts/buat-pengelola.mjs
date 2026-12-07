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
 *   pnpm buat-pengelola pengelola@contoh.id --sandi "kata-sandi-panjang"
 *
 * Kata sandi boleh juga datang dari variabel lingkungan SANDI_PENGELOLA (berguna di skrip
 * otomatis, karena argumen perintah terlihat di riwayat shell). Tanpa keduanya, skrip membuat
 * kata sandi acak lalu mencetaknya SEKALI. Hanya data operator; tidak ada data anak di sini.
 */
import { randomInt, randomUUID } from "node:crypto";
import { muatEnv, URL_DATABASE_BAWAAN } from "./muat-env.mjs";

muatEnv();

/** Alfabet kata sandi acak: tanpa karakter yang mirip (0/O, 1/l/I). */
const ALFABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const PANJANG_MINIMAL = 8;

function acak(panjang) {
  let hasil = "";
  for (let i = 0; i < panjang; i++) hasil += ALFABET[randomInt(ALFABET.length)];
  return hasil;
}

function bacaArgumen(argv) {
  const posisi = [];
  let nama = "Pengelola Platform";
  let sandi = process.env.SANDI_PENGELOLA ?? "";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--nama") nama = argv[++i] ?? nama;
    else if (arg === "--sandi") sandi = argv[++i] ?? "";
    else posisi.push(arg);
  }
  return { email: (posisi[0] ?? "").trim().toLowerCase(), nama: nama.trim(), sandi };
}

const { email, nama, sandi } = bacaArgumen(process.argv.slice(2));

if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.log("Pakai: pnpm buat-pengelola <email> [--nama \"Nama\"] [--sandi \"kata sandi\"]");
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

const kataSandi = sandi || acak(16);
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

  if (!sandi) console.log(`Kata sandi: ${kataSandi}`);
  console.log("Buka /masuk lalu masuk dengan email dan kata sandi itu. Hapus pesan ini setelah dicatat.");
} catch (galat) {
  console.log(`Gagal membuat akun pengelola: ${galat instanceof Error ? galat.message : String(galat)}`);
  console.log("Pastikan Docker Desktop menyala dan `docker compose up -d` sudah dijalankan.");
  process.exitCode = 1;
} finally {
  await klien.end();
}
