import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { account, user } from "@/db/schema";
import { db, URL_DATABASE } from "@/server/db";
import type { Konteks } from "@/server/konteks";
import type { PeranLembaga } from "@/server/peran";

/**
 * Perkakas tes integrasi (PostgreSQL dari docker-compose). Bukan berkas tes: namanya tanpa
 * .test.ts sehingga tidak dijalankan Vitest sendiri.
 *
 * Tes yang butuh database memeriksa `dbSiap` lebih dulu. Bila PostgreSQL tidak menyala,
 * tesnya DILEWATI dengan pesan jelas, bukan gagal; di CI layanan postgres selalu ada.
 */

const BERKAS_MIGRASI = "db/migrations";

/** Cek cepat: apakah PostgreSQL bisa dihubungi? */
export async function cekDb(): Promise<boolean> {
  const klien = new Client({ connectionString: URL_DATABASE, connectionTimeoutMillis: 3000 });
  try {
    await klien.connect();
    await klien.end();
    return true;
  } catch {
    return false;
  }
}

export const dbSiap = await cekDb();

/** Menerapkan migrasi yang belum jalan (idempoten). */
export async function siapkanDb(): Promise<void> {
  await migrate(db, { migrationsFolder: BERKAS_MIGRASI });
}

/**
 * Mengosongkan semua tabel aplikasi dan Better Auth, termasuk nomor urut audit_logs.
 *
 * TRUNCATE tidak menjalankan aksi ON DELETE pada kunci asing, jadi kunci asing curriculum_nodes
 * yang kini `restrict` (T-011) tidak mengubah urutan di sini; kata kunci CASCADE sudah
 * mengosongkan tabel yang menunjuk tabel di daftar ini.
 */
export async function kosongkanDb(): Promise<void> {
  await db.execute(
    sql`truncate table audit_logs, curriculum_nodes, curriculum_versions, quota_changes, access_tokens, institution_profiles, invitation, member, session, account, verification, organization, "user" restart identity cascade`,
  );
}

/** Membuat satu baris user (dibutuhkan sebagai created_by / inviter / anggota). */
export async function buatPengguna(email?: string, nama = "Pengguna Uji"): Promise<string> {
  const id = randomUUID();
  await db.insert(user).values({ id, name: nama, email: email ?? `uji-${id.slice(0, 8)}@example.invalid` });
  return id;
}

/**
 * Membuat akun dengan kata sandi, seperti hasil aktivasi token atau tautan undangan.
 * Sejak T-016 pendaftaran lewat HTTP dimatikan (server/auth.ts), jadi tes tidak bisa lagi
 * memakai auth.api.signUpEmail; akun dibuat langsung di basis data dengan hash Better Auth
 * yang sama, lalu diuji lewat auth.api.signInEmail.
 */
export async function buatAkunSandi(email: string, kataSandi: string, nama = "Pengguna Uji"): Promise<string> {
  const id = randomUUID();
  await db.insert(user).values({ id, name: nama, email });
  await db.insert(account).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(kataSandi),
  });
  return id;
}

/** Konteks siap pakai untuk tes. Nilai default = guru tanpa lembaga. */
export function konteksUji(ubah: Partial<Konteks> = {}): Konteks {
  return {
    pengguna: { id: "uji-pengguna", email: "uji@example.invalid", nama: "Pengguna Uji" },
    peran: [] as PeranLembaga[],
    superAdmin: false,
    institutionId: null,
    kelasGuru: [],
    ...ubah,
  };
}
