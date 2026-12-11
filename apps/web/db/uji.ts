import { randomInt, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import {
  academicYears,
  accessTokens,
  account,
  classes,
  curriculumNodes,
  curriculumVersions,
  enrollments,
  member,
  organization,
  semesters,
  students,
  user,
} from "@/db/schema";
import { aturSandiPeran } from "@/scripts/peran-db";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { URL_DATABASE, URL_DATABASE_APP, URL_DATABASE_PLATFORM } from "@/server/db";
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

/**
 * Koneksi PEMILIK tabel (DATABASE_URL, superuser) untuk perkakas tes saja: migrasi, fixture, dan
 * pemeriksaan langsung ke tabel. Sejak L04-2 bagian C proses web memakai erapor_app/dbPlatform
 * (server/db.ts), jadi tes yang menulis atau membaca tabel tanpa konteks lembaga WAJIB lewat sini.
 * Yang diuji tetap fungsi layanannya, yang berjalan sebagai erapor_app.
 *
 * Jangan dioper ke fungsi layanan: itu mematikan RLS yang justru sedang diuji (Rancangan L04-2
 * keputusan 5).
 */
const simpananPemilik = globalThis as unknown as { __eraporPoolPemilik?: Pool };
const poolPemilik: Pool =
  simpananPemilik.__eraporPoolPemilik ?? new Pool({ connectionString: URL_DATABASE, max: 10 });
if (process.env.NODE_ENV !== "production") simpananPemilik.__eraporPoolPemilik = poolPemilik;

export const dbPemilik = drizzle(poolPemilik, { schema });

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

/**
 * Menerapkan migrasi yang belum jalan (idempoten), lalu memasang kata sandi peran erapor_app dan
 * erapor_platform (Rancangan L04-1). Kata sandi tidak ada di migrasi, jadi langkah kedua ini yang
 * membuat peran aplikasi bisa dipakai tes.
 */
export async function siapkanDb(): Promise<void> {
  await migrate(dbPemilik, { migrationsFolder: BERKAS_MIGRASI });
  const klien = new Client({ connectionString: URL_DATABASE });
  await klien.connect();
  try {
    await aturSandiPeran(klien, URL_DATABASE_APP, URL_DATABASE_PLATFORM);
  } finally {
    await klien.end();
  }
}

/**
 * Mengosongkan semua tabel aplikasi dan Better Auth, termasuk nomor urut audit_logs.
 *
 * TRUNCATE tidak menjalankan aksi ON DELETE pada kunci asing, jadi kunci asing curriculum_nodes
 * yang kini `restrict` (T-011) tidak mengubah urutan di sini; kata kunci CASCADE sudah
 * mengosongkan tabel yang menunjuk tabel di daftar ini.
 */
export async function kosongkanDb(): Promise<void> {
  await dbPemilik.execute(
    sql`truncate table audit_logs, checklist_entries, semester_records, growth_ratings, enrollments, class_teachers, invitation_classes, students, semesters, classes, academic_years, curriculum_nodes, curriculum_versions, quota_changes, access_tokens, institution_profiles, invitation, member, session, account, verification, organization, "user" restart identity cascade`,
  );
}

/** Membuat satu baris user (dibutuhkan sebagai created_by / inviter / anggota). */
export async function buatPengguna(email?: string, nama = "Pengguna Uji"): Promise<string> {
  const id = randomUUID();
  await dbPemilik.insert(user).values({ id, name: nama, email: email ?? `uji-${id.slice(0, 8)}@example.invalid` });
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
  await dbPemilik.insert(user).values({ id, name: nama, email });
  await dbPemilik.insert(account).values({
    id: randomUUID(),
    accountId: id,
    providerId: "credential",
    userId: id,
    password: await hashPassword(kataSandi),
  });
  return id;
}

/* ------------------------------------------------------------------ *
 * Perkakas data lembaga untuk tes langkah 4 (tahun ajaran, kelas, anak)
 * ------------------------------------------------------------------ */

/** Membuat satu lembaga (organization) dengan nama tertentu. */
export async function buatLembagaUji(nama: string): Promise<string> {
  const id = randomUUID();
  await dbPemilik.insert(organization).values({ id, name: nama, slug: "uji-" + id.slice(0, 8) });
  return id;
}

/** Membuat satu versi kurikulum global; nomor versinya acak supaya tidak bentrok antar tes. */
export async function buatVersiKurikulumUji(): Promise<string> {
  const [versi] = await dbPemilik
    .insert(curriculumVersions)
    .values({
      code: "uji-" + randomUUID().slice(0, 8),
      name: "Template uji",
      versionNumber: randomInt(1, 1_000_000),
    })
    .returning({ id: curriculumVersions.id });
  if (!versi) throw new Error("versi kurikulum uji gagal dibuat");
  return versi.id;
}

/**
 * Token aktif untuk satu lembaga, dengan kuota awal dan (bila perlu) penambahan.
 * Kuota terpakai dihitung dari students, jadi tes kuota cukup memakai angka yang kecil.
 */
export async function buatTokenAktifUji(institutionId: string, kuota: number, tambahan = 0): Promise<string> {
  const pembuat = await buatPengguna();
  const [token] = await dbPemilik
    .insert(accessTokens)
    .values({
      code: randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase(),
      quota: kuota,
      status: "aktif",
      institutionId,
      createdBy: pembuat,
    })
    .returning({ id: accessTokens.id });
  if (!token) throw new Error("token uji gagal dibuat");
  if (tambahan > 0) {
    const { quotaChanges } = await import("@/db/schema");
    await dbPemilik.insert(quotaChanges).values({ tokenId: token.id, delta: tambahan, createdBy: pembuat });
  }
  return token.id;
}

/** Tahun ajaran + dua semester, seperti hasil buatTahunAjaran, langsung di basis data. */
export async function buatTahunAjaranUji(
  institutionId: string,
  nama = "2026/2027",
): Promise<{ id: string; curriculumVersionId: string; semester: string[] }> {
  const curriculumVersionId = await buatVersiKurikulumUji();
  const [tahun] = await dbPemilik
    .insert(academicYears)
    .values({ institutionId, name: nama, startsOn: "2026-07-01", endsOn: "2027-06-30", curriculumVersionId })
    .returning({ id: academicYears.id });
  if (!tahun) throw new Error("tahun ajaran uji gagal dibuat");
  const semester = await dbPemilik
    .insert(semesters)
    .values([
      { institutionId, academicYearId: tahun.id, number: 1, startsOn: "2026-07-01", endsOn: "2026-12-31" },
      { institutionId, academicYearId: tahun.id, number: 2, startsOn: "2027-01-01", endsOn: "2027-06-30" },
    ])
    .returning({ id: semesters.id });
  return { id: tahun.id, curriculumVersionId, semester: semester.map((s) => s.id) };
}

/** Satu kelas di tahun ajaran yang diberikan. */
export async function buatKelasUji(
  institutionId: string,
  academicYearId: string,
  nama = "Kelompok B",
  ageGroup: "2-3" | "3-4" | "4-5" | "5-6" = "5-6",
): Promise<string> {
  const [kelas] = await dbPemilik
    .insert(classes)
    .values({ institutionId, academicYearId, name: nama, ageGroup })
    .returning({ id: classes.id });
  if (!kelas) throw new Error("kelas uji gagal dibuat");
  return kelas.id;
}

/** Satu simpul kurikulum di versi tertentu (kind bebas: element, subelement, objective, growth_item, ...). */
export async function buatSimpulUji(
  versionId: string,
  parentId: string | null,
  kind: string,
  code: string,
  sortOrder: number,
): Promise<string> {
  const [n] = await dbPemilik
    .insert(curriculumNodes)
    .values({ versionId, parentId, kind, code, title: `${kind} ${code}`, sortOrder })
    .returning({ id: curriculumNodes.id });
  if (!n) throw new Error("simpul uji gagal dibuat");
  return n.id;
}

/** Satu anak beserta pendaftarannya di kelas dan tahun ajaran; mengembalikan id ENROLLMENT. */
export async function buatAnakUji(
  institutionId: string,
  classId: string,
  academicYearId: string,
  nama: string,
  status: "aktif" | "keluar" | "lulus" = "aktif",
): Promise<string> {
  const [s] = await dbPemilik
    .insert(students)
    .values({ institutionId, fullName: nama, nickname: nama.split(" ")[0] ?? nama, birthDate: "2021-01-01", sex: "P" })
    .returning({ id: students.id });
  if (!s) throw new Error("anak uji gagal dibuat");
  const [e] = await dbPemilik
    .insert(enrollments)
    .values({ institutionId, studentId: s.id, classId, academicYearId, status })
    .returning({ id: enrollments.id });
  if (!e) throw new Error("enrollment uji gagal dibuat");
  return e.id;
}

/** Menjadikan pengguna anggota lembaga dengan peran tertentu (mis. "guru"). */
export async function jadikanAnggotaUji(organizationId: string, userId: string, role = "guru"): Promise<void> {
  await dbPemilik.insert(member).values({ id: randomUUID(), organizationId, userId, role });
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
