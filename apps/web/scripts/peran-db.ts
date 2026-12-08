/**
 * Memasang kata sandi dua peran basis data aplikasi (Rancangan L04-1, migrasi 0006).
 *
 * Kata sandi TIDAK ditulis di migrasi: ia dibaca dari DATABASE_URL_APP dan DATABASE_URL_PLATFORM,
 * lalu dipasang ulang setiap kali migrasi dijalankan. Dengan begitu nilai rahasia hanya ada di
 * .env server, dan berkas migrasi aman masuk git.
 *
 * Tanpa impor Node, supaya bisa diimpor dari skrip .mjs (scripts/migrasi.mjs) maupun dari tes
 * TypeScript (db/uji.ts).
 */
import { escapeIdentifier, escapeLiteral, type Client, type Pool } from "pg";

/** Satu pasangan: peran yang dituju, nama variabel lingkungannya, dan URL-nya. */
interface Pasangan {
  peran: string;
  variabel: string;
  url: string;
}

/**
 * Memasang kata sandi erapor_app dan erapor_platform pada klaster yang sama dengan `klien`.
 * Idempoten: aman dipanggil setiap kali migrasi dijalankan.
 *
 * Melempar Error bila URL tidak sah, bila pengguna di URL bukan nama perannya, atau bila kata
 * sandinya kosong. Pesan galat selalu menyebut nama variabelnya supaya salah isi .env cepat ketahuan.
 */
export async function aturSandiPeran(
  klien: Client | Pool,
  urlApp: string,
  urlPlatform: string,
): Promise<void> {
  const pasangan: Pasangan[] = [
    { peran: "erapor_app", variabel: "DATABASE_URL_APP", url: urlApp },
    { peran: "erapor_platform", variabel: "DATABASE_URL_PLATFORM", url: urlPlatform },
  ];
  for (const p of pasangan) await pasangSandi(klien, p);
}

async function pasangSandi(klien: Client | Pool, { peran, variabel, url }: Pasangan): Promise<void> {
  let urai: URL;
  try {
    urai = new URL(url);
  } catch {
    throw new Error(variabel + " bukan URL PostgreSQL yang sah.");
  }

  const pengguna = decodeURIComponent(urai.username);
  if (pengguna !== peran) {
    throw new Error(
      variabel + ' harus memakai pengguna "' + peran + '", bukan "' + pengguna + '".',
    );
  }

  const sandi = decodeURIComponent(urai.password);
  if (!sandi) throw new Error(variabel + " belum memuat kata sandi peran " + peran + ".");

  /* Peran dikutip sebagai pengenal, kata sandi sebagai literal (escapeLiteral dari pg): tidak ada
     rangkaian string sendiri, jadi kata sandi bertanda kutip tunggal pun aman. */
  await klien.query(
    "ALTER ROLE " + escapeIdentifier(peran) + " WITH LOGIN PASSWORD " + escapeLiteral(sandi),
  );
}
