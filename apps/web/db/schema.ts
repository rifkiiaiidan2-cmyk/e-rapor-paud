/**
 * Skema Drizzle e-Rapor PAUD.
 *
 * Dua kelompok tabel:
 * 1. Tabel Better Auth (user, session, account, verification, organization, member, invitation).
 *    Bentuknya mengikuti Better Auth 1.7 + plugin organization. Kesamaannya dijaga tes
 *    db/skema-better-auth.test.ts, yang membandingkan berkas ini dengan getSchema(auth.options).
 *    Lembaga = organization, jadi institution_id bertipe text mengikuti id Better Auth.
 * 2. Tabel aplikasi. Langkah 2 baru memuat institution_profiles, access_tokens, quota_changes,
 *    audit_logs. Sisanya (curriculum, academic_years, classes, students, reports, ...) menyusul
 *    pada langkah 3 dan 4 sesuai docs/prd/Spesifikasi-teknis.md bagian "Skema database".
 *
 * Aturan: perubahan skema SELALU lewat migrasi baru (`pnpm db:generate`, lalu `pnpm db:migrate`).
 * Jangan mengedit migrasi lama, jangan memakai `drizzle-kit push`.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/* ------------------------------------------------------------------ *
 * 1. Better Auth
 * ------------------------------------------------------------------ */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** lembaga aktif di sesi (plugin organization) */
    activeOrganizationId: text("active_organization_id"),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    /** hash kata sandi dari Better Auth (scrypt), hanya untuk providerId "credential" */
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Lembaga (PAUD). Satu lembaga = satu organization Better Auth. */
export const organization = pgTable(
  "organization",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").unique(),
    logo: text("logo"),
    metadata: text("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("organization_slug_idx").on(t.slug)],
);

/**
 * Keanggotaan pengguna di lembaga. `role` boleh memuat lebih dari satu peran,
 * dipisah koma (mis. "admin,kepala_satuan"), sesuai PRD bagian Multi-lembaga.
 * Nilai peran: admin, kepala_satuan, guru. Super admin bukan peran lembaga
 * (daftar email di variabel lingkungan SUPER_ADMIN_EMAILS).
 */
export const member = pgTable(
  "member",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("guru"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("member_organization_id_idx").on(t.organizationId),
    index("member_user_id_idx").on(t.userId),
    uniqueIndex("member_org_user_idx").on(t.organizationId, t.userId),
  ],
);

/** Undangan bergabung ke lembaga (mis. undangan guru, berlaku 7 hari). */
export const invitation = pgTable(
  "invitation",
  {
    id: text("id").primaryKey(),
    organizationId: text("organization_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role"),
    status: text("status").notNull().default("pending"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("invitation_organization_id_idx").on(t.organizationId), index("invitation_email_idx").on(t.email)],
);

/* ------------------------------------------------------------------ *
 * 2. Tabel aplikasi
 * ------------------------------------------------------------------ */

/** Profil lembaga, 1:1 dengan organization. Diisi saat aktivasi token (M6). */
export const institutionProfiles = pgTable(
  "institution_profiles",
  {
    institutionId: text("institution_id")
      .primaryKey()
      .references(() => organization.id, { onDelete: "cascade" }),
    npsn: text("npsn"),
    program: text("program").notNull(),
    addressStreet: text("address_street"),
    addressVillage: text("address_village"),
    addressDistrict: text("address_district"),
    addressCity: text("address_city").notNull().default("Kota Cimahi"),
    addressProvince: text("address_province").notNull().default("Jawa Barat"),
    phone: text("phone"),
    headName: text("head_name"),
    paperSize: text("paper_size").notNull().default("A4"),
    duplex: boolean("duplex").notNull().default(false),
    reflectionDeadlineDays: smallint("reflection_deadline_days").notNull().default(7),
    /** persetujuan perjanjian pemrosesan data saat aktivasi token (PRD: keamanan) */
    dataAgreementAt: timestamp("data_agreement_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("institution_profiles_program_check", sql`${t.program} in ('KB','TK','TPA','SPS','POS PAUD')`),
    check("institution_profiles_paper_size_check", sql`${t.paperSize} in ('A4','F4')`),
  ],
);

/**
 * Token akses anak. Dibuat HANYA oleh super admin; tidak ada tagihan atau pembayaran.
 * Satu token diaktifkan sekali oleh satu lembaga: institution_id unik dan tidak bisa diubah.
 */
export const accessTokens = pgTable(
  "access_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 12 karakter huruf besar tanpa tanda hubung, alfabet tanpa O 0 I 1 */
    code: text("code").notNull().unique(),
    /** nama calon PAUD, boleh kosong */
    intendedFor: text("intended_for"),
    /** kuota awal; tambahan dicatat di quota_changes */
    quota: integer("quota").notNull(),
    status: text("status").notNull().default("baru"),
    /** terisi saat diaktifkan; satu token satu lembaga */
    institutionId: text("institution_id").unique(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    check("access_tokens_quota_check", sql`${t.quota} > 0`),
    check("access_tokens_status_check", sql`${t.status} in ('baru','aktif','batal')`),
    index("access_tokens_institution_id_idx").on(t.institutionId),
  ],
);

/** Penambahan kuota pada token yang sudah aktif (PAUD membeli map lagi). */
export const quotaChanges = pgTable(
  "quota_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenId: uuid("token_id")
      .notNull()
      .references(() => accessTokens.id),
    delta: integer("delta").notNull(),
    note: text("note"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("quota_changes_delta_check", sql`${t.delta} > 0`), index("quota_changes_token_id_idx").on(t.tokenId)],
);

/** Log audit. Daftar aksi wajib ada di PRD bagian "Log audit wajib". */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    institutionId: text("institution_id").references(() => organization.id),
    actorUserId: text("actor_user_id").references(() => user.id),
    actorKind: text("actor_kind").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    data: jsonb("data").notNull().default({}),
    ip: inet("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("audit_logs_actor_kind_check", sql`${t.actorKind} in ('pengguna','orang_tua','sistem')`),
    index("audit_logs_institution_created_idx").on(t.institutionId, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ *
 * 3. Template kurikulum (langkah 3, F04)
 * ------------------------------------------------------------------ */

/**
 * Template kurikulum global berversi. Satu versi = satu berkas JSON di packages/curriculum/
 * yang sudah lolos validator (lib/kurikulum/). Tabel ini GLOBAL: tidak punya institution_id
 * karena dipakai semua lembaga, dan hanya pengelola platform (aksi `kurikulum.kelola`)
 * yang boleh menulisnya. Rapor yang sudah terbit tidak ikut berubah saat versi baru diimpor:
 * tahun ajaran menyimpan curriculum_version_id-nya sendiri (langkah 4).
 *
 * Tambahan di luar PRD (dipakai layar P3): `version_number` untuk kolom "Versi" dan
 * `status` untuk kolom "Keadaan" (aktif/arsip).
 */
export const curriculumVersions = pgTable(
  "curriculum_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** kode berkas, mis. 'buku-lacp-paud-2025'; satu kode hanya boleh diimpor sekali */
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    sourceNote: text("source_note"),
    /** nomor versi berurutan 1, 2, 3, ... yang tampil di layar P3 */
    versionNumber: integer("version_number").notNull(),
    /** 'aktif' = versi untuk tahun ajaran baru; 'arsip' = tetap dibaca rapor lama */
    status: text("status").notNull().default("aktif"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("curriculum_versions_status_check", sql`${t.status} in ('aktif','arsip')`),
    uniqueIndex("curriculum_versions_nomor_idx").on(t.versionNumber),
  ],
);

/**
 * Simpul pohon kurikulum: elemen -> capaian -> sub-elemen -> TP (objective), ditambah
 * 8 dimensi kokurikuler dan 7 butir tumbuh kembang yang berdiri di akar (parent_id null).
 * Urutan tampil memakai sort_order, sesuai urutan di berkas JSON.
 *
 * Keunikan kode:
 * - simpul berinduk: unique (version_id, parent_id, code).
 * - simpul akar: parent_id null, dan di PostgreSQL NULL tidak pernah bentrok, jadi
 *   keunikan akar dijaga indeks parsial (version_id, kind, code). kind ikut dihitung
 *   karena elemen "1" dan dimensi "1" memang sama-sama ada.
 *
 * Kedua kunci asing memakai ON DELETE restrict (butir tinjauan T-011), BUKAN cascade:
 * mulai langkah 5 hasil ceklis dan narasi menunjuk curriculum_nodes, sehingga satu DELETE
 * pada curriculum_versions tidak boleh ikut menghapus pohon dan memutus nilai rapor anak.
 * Versi memang tidak pernah dihapus, hanya diarsip. Kunci asing baru yang menunjuk
 * curriculum_nodes wajib memakai restrict juga.
 */
export const curriculumNodes = pgTable(
  "curriculum_nodes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    versionId: uuid("version_id")
      .notNull()
      .references(() => curriculumVersions.id, { onDelete: "restrict" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => curriculumNodes.id, { onDelete: "restrict" }),
    kind: text("kind").notNull(),
    /** '1', 'A', 'I', '1' — sesuai buku; TP memakai nomor urutnya sebagai kode */
    code: text("code").notNull(),
    title: text("title").notNull(),
    sortOrder: integer("sort_order").notNull(),
  },
  (t) => [
    check(
      "curriculum_nodes_kind_check",
      sql`${t.kind} in ('element','outcome','subelement','objective','dimension','growth_item')`,
    ),
    uniqueIndex("curriculum_nodes_induk_kode_idx").on(t.versionId, t.parentId, t.code),
    uniqueIndex("curriculum_nodes_akar_kode_idx")
      .on(t.versionId, t.kind, t.code)
      .where(sql`${t.parentId} is null`),
    index("curriculum_nodes_version_idx").on(t.versionId, t.sortOrder),
    index("curriculum_nodes_parent_idx").on(t.parentId),
  ],
);
