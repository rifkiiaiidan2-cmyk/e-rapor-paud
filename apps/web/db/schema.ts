/**
 * Skema Drizzle e-Rapor PAUD.
 *
 * Dua kelompok tabel:
 * 1. Tabel Better Auth (user, session, account, verification, organization, member, invitation).
 *    Bentuknya mengikuti Better Auth 1.7 + plugin organization. Kesamaannya dijaga tes
 *    db/skema-better-auth.test.ts, yang membandingkan berkas ini dengan getSchema(auth.options).
 *    Lembaga = organization, jadi institution_id bertipe text mengikuti id Better Auth.
 * 2. Tabel aplikasi: institution_profiles, access_tokens, quota_changes, audit_logs (langkah 2),
 *    curriculum_versions dan curriculum_nodes (langkah 3), lalu academic_years, semesters, classes,
 *    class_teachers, students, dan enrollments (langkah 4), lalu checklist_entries (langkah 5).
 *    Sisanya (reports, print_jobs, ...) menyusul pada langkah berikutnya sesuai
 *    docs/prd/Spesifikasi-teknis.md bagian "Skema database".
 *
 * Aturan: perubahan skema SELALU lewat migrasi baru (`pnpm db:generate`, lalu `pnpm db:migrate`).
 * Jangan mengedit migrasi lama, jangan memakai `drizzle-kit push`.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  inet,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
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

/* ------------------------------------------------------------------ *
 * 4. Tahun ajaran, semester, kelas, guru, anak (langkah 4, F02 dan F03)
 * ------------------------------------------------------------------ */

/**
 * Tahun ajaran milik satu lembaga BESERTA versi kurikulum yang dipilih admin saat membuatnya.
 *
 * Keputusan pemilik produk 2026-12-07: tahun ajaran TIDAK diisi saat aktivasi token (M6-1 tetap
 * seperti sekarang), melainkan dibuat admin lembaga atau kepala satuan di layar A6. Memilih versi
 * kurikulum di sini yang membuat rapor lama tetap memakai versinya sendiri saat pengelola
 * mengimpor versi baru (PRD F04: "satu versi per lembaga per tahun ajaran").
 *
 * Kedua semester dibuat bersamaan dengan tahun ajarannya (F02: "Admin membuat tahun ajaran
 * dengan 2 semester"), jadi tidak ada tahun ajaran setengah jadi yang membingungkan guru.
 */
export const academicYears = pgTable(
  "academic_years",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /** '2026/2027' */
    name: text("name").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
    /** versi kurikulum yang dipakai tahun ajaran ini; kunci asing restrict (aturan T-011) */
    curriculumVersionId: uuid("curriculum_version_id")
      .notNull()
      .references(() => curriculumVersions.id, { onDelete: "restrict" }),
    /**
     * Semester yang sedang dibuka layar ceklis: 1 atau 2 (Rancangan L05-2).
     *
     * PAUD tidak punya tanggal pasti untuk semester (keputusan pemilik produk 2026-12-08), jadi
     * semester TIDAK ditentukan tanggal. Admin atau kepala satuan menekan satu tombol di A1 saat
     * pindah semester, dan guru membuka semester ini secara bawaan. Ini hanya BAWAAN tampilan:
     * kedua semester tahun ajaran tetap boleh diisi (tidak ada kunci tanggal di ceklis).
     *
     * Satu nilai per tahun ajaran, bukan kunci asing ke semesters: tepat dua semester per tahun
     * ajaran, jadi nomornya cukup. Tahun ajaran lama otomatis bernilai 1 lewat default.
     */
    activeSemester: smallint("active_semester").notNull().default(1),
  },
  (t) => [
    uniqueIndex("academic_years_lembaga_nama_idx").on(t.institutionId, t.name),
    index("academic_years_lembaga_idx").on(t.institutionId),
    check("academic_years_active_semester_check", sql`${t.activeSemester} in (1,2)`),
  ],
);

/** Semester 1 atau 2 di dalam satu tahun ajaran. Satu tahun ajaran tepat dua semester. */
export const semesters = pgTable(
  "semesters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /* restrict (T-021): semester menopang ceklis, data semester, dan narasi di langkah 5-7 */
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    number: smallint("number").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on").notNull(),
  },
  (t) => [
    check("semesters_number_check", sql`${t.number} in (1,2)`),
    uniqueIndex("semesters_tahun_number_idx").on(t.academicYearId, t.number),
    index("semesters_lembaga_idx").on(t.institutionId),
  ],
);

/**
 * Kelas (kelompok) di satu tahun ajaran, mis. 'Kelompok B' dengan kelompok usia '5-6'.
 * Guru hanya boleh membuka kelas yang ditugaskan kepadanya lewat class_teachers; admin dan
 * kepala satuan menjangkau semua kelas lembaganya (lihat server/scoped.ts).
 */
export const classes = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /* restrict (T-021): menghapus tahun ajaran tidak boleh ikut menghapus kelas dan rapornya */
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    /** 'Kelompok B' */
    name: text("name").notNull(),
    /** kelompok usia; nilai sama dengan students.admitted_age_group */
    ageGroup: text("age_group").notNull(),
  },
  (t) => [
    check("classes_age_group_check", sql`${t.ageGroup} in ('2-3','3-4','4-5','5-6')`),
    uniqueIndex("classes_tahun_nama_idx").on(t.academicYearId, t.name),
    index("classes_lembaga_idx").on(t.institutionId),
  ],
);

/**
 * Penugasan guru ke kelas. Penugasan inilah yang mengisi Konteks.kelasGuru (server/sesi.ts),
 * satu-satunya sumber penyaringan kelas untuk guru.
 *
 * Kolom role ada karena urutan baris PostgreSQL tidak bisa dipakai sebagai penanda (butir
 * tinjauan T-020, keputusan pemilik produk 2026-12-08): TEPAT SATU guru per kelas berperan
 * 'wali' - namanya yang tercetak di rapor - dan guru lain 'pendamping' dengan hak isi yang
 * sama. Aturan "tepat satu" dijaga indeks unik parsial (class_id) WHERE role = 'wali',
 * bukan oleh urutan insert.
 *
 * Kunci asing kelas memakai cascade (PRD), kunci asing pengguna juga cascade supaya akun guru
 * yang dihapus tidak meninggalkan penugasan yatim.
 */
export const classTeachers = pgTable(
  "class_teachers",
  {
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** 'wali' (tepat satu per kelas, namanya di rapor) atau 'pendamping' (hak isi sama) */
    role: text("role").notNull().default("pendamping"),
  },
  (t) => [
    primaryKey({ columns: [t.classId, t.userId] }),
    check("class_teachers_role_check", sql`${t.role} in ('wali','pendamping')`),
    /* Satu kelas hanya boleh punya satu wali (T-020). */
    uniqueIndex("class_teachers_satu_wali_idx")
      .on(t.classId)
      .where(sql`${t.role} = 'wali'`),
    index("class_teachers_user_idx").on(t.userId),
  ],
);

/**
 * Kelas yang ditunjuk sebuah undangan guru (butir tinjauan T-025), satu baris per undangan.
 *
 * Ditaruh di tabel pendamping, BUKAN sebagai kolom tambahan di tabel invitation: Better Auth
 * memetakan tabel invitation dengan daftar kolom yang tetap, dan db/skema-better-auth.test.ts
 * menjaga kolomnya persis sama dengan getSchema(auth.options). Kolom tambahan di sana akan
 * ditolak tes itu (dan berisiko ditolak adapter). Tabel ini menempel ke invitation.id, jadi
 * undangan tetap satu baris seperti yang dikenal Better Auth.
 *
 * role = peran guru DI KELAS itu saat undangan diterima: 'wali' (tepat satu per kelas, namanya
 * di rapor) atau 'pendamping'. Aturan "tepat satu wali" tetap dijaga indeks unik parsial
 * class_teachers_satu_wali_idx; bila kelasnya sudah berwali saat undangan diterima, guru masuk
 * sebagai pendamping dan penurunannya dicatat di audit.
 *
 * Kunci asing invitation memakai cascade (undangan dihapus bersama penunjukannya); kunci asing
 * kelas memakai restrict (kelas yang masih punya undangan menunggu tidak boleh hilang).
 */
export const invitationClasses = pgTable(
  "invitation_classes",
  {
    invitationId: text("invitation_id")
      .primaryKey()
      .references(() => invitation.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    role: text("role").notNull().default("pendamping"),
  },
  (t) => [
    check("invitation_classes_role_check", sql`${t.role} in ('wali','pendamping')`),
    index("invitation_classes_class_idx").on(t.classId),
  ],
);

/**
 * Anak (murid). Satu anak memakai SATU kuota sampai lulus; kuota terpakai = jumlah baris di sini
 * dengan deleted_at is null (PRD bagian Model bisnis). Karena itu:
 *
 * - Anak lulus atau keluar TIDAK dihapus dan TIDAK mengembalikan kuota; keadaannya dicatat di
 *   enrollments.status ('keluar' atau 'lulus'), bukan dengan mengosongkan baris ini.
 * - Hapus karena salah input mengembalikan kuota, TAPI hanya boleh selama rapor anak itu belum
 *   pernah dicetak (keputusan pemilik produk 2026-12-07, dijaga server/layanan/anak.ts).
 *
 * Kolom printed_at di luar skema PRD, dan sengaja ditambahkan di sini: penanda "rapor anak ini
 * pernah dicetak" adalah syarat aturan hapus di atas, sedangkan tabel reports dan print_jobs baru
 * ada di langkah 8 dan 9. Kolom ini diisi aksi cetak saat itu; sampai sekarang nilainya null.
 */
export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    /* Wajib menurut F03: nama lengkap, panggilan, tanggal lahir, jenis kelamin, kelas. */
    fullName: text("full_name").notNull(),
    nickname: text("nickname").notNull(),
    birthDate: date("birth_date").notNull(),
    sex: text("sex").notNull(),
    /* Butir identitas halaman 3 buku; semua boleh kosong kecuali yang wajib di atas. */
    nisn: text("nisn"),
    nis: text("nis"),
    birthPlace: text("birth_place"),
    religion: text("religion"),
    childOrder: smallint("child_order"),
    admittedAgeGroup: text("admitted_age_group"),
    admittedOn: date("admitted_on"),
    fatherName: text("father_name"),
    fatherJob: text("father_job"),
    motherName: text("mother_name"),
    motherJob: text("mother_job"),
    guardianName: text("guardian_name"),
    guardianJob: text("guardian_job"),
    phone: text("phone"),
    addressStreet: text("address_street"),
    addressVillage: text("address_village"),
    addressDistrict: text("address_district"),
    addressCity: text("address_city"),
    addressProvince: text("address_province"),
    /** kunci berkas pasfoto (bukan URL); unggahannya menyusul, lihat laporan 014 */
    photoKey: text("photo_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** soft delete untuk salah input; hanya boleh selama printed_at masih null */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    /** diisi aksi cetak saat rapor anak pertama kali dicetak (langkah 9) */
    printedAt: timestamp("printed_at", { withTimezone: true }),
  },
  (t) => [
    check("students_sex_check", sql`${t.sex} in ('L','P')`),
    check(
      "students_admitted_age_group_check",
      sql`${t.admittedAgeGroup} is null or ${t.admittedAgeGroup} in ('2-3','3-4','4-5','5-6')`,
    ),
    index("students_lembaga_idx").on(t.institutionId),
    index("students_lembaga_hidup_idx").on(t.institutionId, t.deletedAt),
  ],
);

/**
 * Keikutsertaan anak di satu tahun ajaran: kelas mana yang diisi dan keadaannya.
 * Satu anak hanya satu kelas per tahun ajaran (unique student_id + academic_year_id), sehingga
 * naik kelompok (F21, P1) berarti membuat baris baru untuk tahun ajaran berikutnya dan
 * membiarkan baris lama sebagai riwayat.
 */
export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    /* restrict (T-021): enrollment adalah kunci rapor; tahun ajaran tidak boleh menyapunya */
    academicYearId: uuid("academic_year_id")
      .notNull()
      .references(() => academicYears.id, { onDelete: "restrict" }),
    /** aktif = masih berjalan; keluar dan lulus tetap dihitung dalam kuota */
    status: text("status").notNull().default("aktif"),
  },
  (t) => [
    check("enrollments_status_check", sql`${t.status} in ('aktif','keluar','lulus')`),
    uniqueIndex("enrollments_anak_tahun_idx").on(t.studentId, t.academicYearId),
    index("enrollments_kelas_idx").on(t.classId),
    index("enrollments_lembaga_idx").on(t.institutionId),
  ],
);

/* ------------------------------------------------------------------ *
 * 5. Ceklis TP per anak (langkah 5, F05 dan F06; Rancangan L05-1)
 * ------------------------------------------------------------------ */

/**
 * Nilai ceklis satu sel: satu anak (lewat enrollment), satu TP, satu semester.
 *
 * Keputusan rancangan L05-1 nomor 1: sel yang DIKOSONGKAN tetap punya baris dengan level NULL,
 * bukan baris yang dihapus. Alasannya `client_updated_at` harus tetap tersimpan, supaya kiriman
 * lama dari antrean tanpa sinyal yang datang belakangan tidak menghidupkan lagi nilai yang sudah
 * dikosongkan (perubahan terakhir menang, keputusan 2). Karena itu kolom level boleh NULL —
 * berbeda dari DDL PRD yang `level not null`; ini disengaja.
 *
 * Keputusan 6: tidak ada audit per sel (audit ceklis hanya untuk isi massal, L05-5).
 *
 * Kunci asing memakai restrict semuanya: nilai rapor anak tidak boleh ikut terhapus saat
 * enrollment, semester, atau simpul kurikulum dihapus (aturan T-011 untuk curriculum_nodes).
 * Tabel ini berlembaga, jadi RLS dipasang migrasi rls_ceklis.
 */
export const checklistEntries = pgTable(
  "checklist_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "restrict" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "restrict" }),
    /** simpul TP (kind = 'objective'); kunci asing restrict sesuai aturan T-011 */
    nodeId: uuid("node_id")
      .notNull()
      .references(() => curriculumNodes.id, { onDelete: "restrict" }),
    /** KM, SM, K; NULL = sel dikosongkan (keputusan 1), bukan baris yang dihapus */
    level: text("level"),
    /** jam perangkat saat guru mengubah sel; pembanding "perubahan terakhir menang" */
    clientUpdatedAt: timestamp("client_updated_at", { withTimezone: true }).notNull(),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => user.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("checklist_entries_level_check", sql`${t.level} is null or ${t.level} in ('KM','SM','K')`),
    /* Satu baris per sel; dasar upsert "on conflict" di layanan ceklis. */
    uniqueIndex("checklist_entries_sel_idx").on(t.enrollmentId, t.semesterId, t.nodeId),
    /* Membaca seluruh kelas untuk satu sub-elemen (matriks G3). */
    index("checklist_entries_semester_node_idx").on(t.semesterId, t.nodeId),
    index("checklist_entries_lembaga_idx").on(t.institutionId),
  ],
);


/* ------------------------------------------------------------------ *
 * 6. Data semester dan tumbuh kembang (langkah 6, F08; Rancangan L06-1)
 * ------------------------------------------------------------------ */

/**
 * Ukuran badan dan ketidakhadiran satu anak (lewat enrollment) pada satu semester.
 *
 * Beda dari DDL PRD (Rancangan L06-1 keputusan 5-7): ada `institution_id` dan semua kunci asing
 * `restrict` (aturan proyek; RLS dipasang migrasi 0011), `weight_kg`, `height_cm`, dan `head_cm` memakai
 * numeric(5,1) karena contoh G2-D memperingatkan "1080 cm" dan numeric(4,1) (PRD) akan meluap sebelum
 * peringatan sempat tampil, dan `field_updated_at` menyimpan stempel waktu klien PER BIDANG
 * ({"weight_kg": "2026-10-01T08:00:00.000Z"}) supaya wali yang menimbang dan pendamping yang
 * mengisi kehadiran tidak saling menimpa (perubahan terbaru per bidang menang).
 *
 * Ketidakhadiran bawaan 0 dan tidak dihitung "terisi" di tab. Ukuran yang kosong = NULL.
 */
export const semesterRecords = pgTable(
  "semester_records",
  {
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "restrict" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "restrict" }),
    weightKg: numeric("weight_kg", { precision: 5, scale: 1, mode: "number" }),
    heightCm: numeric("height_cm", { precision: 5, scale: 1, mode: "number" }),
    headCm: numeric("head_cm", { precision: 5, scale: 1, mode: "number" }),
    sickDays: smallint("sick_days").notNull().default(0),
    permitDays: smallint("permit_days").notNull().default(0),
    absentDays: smallint("absent_days").notNull().default(0),
    /** nama kolom -> jam perangkat (ISO) perubahan terakhir bidang itu; pembanding "terbaru menang" */
    fieldUpdatedAt: jsonb("field_updated_at").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => user.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.enrollmentId, t.semesterId] }),
    check("semester_records_ukuran_check", sql`coalesce(${t.weightKg}, 0) >= 0 and coalesce(${t.heightCm}, 0) >= 0 and coalesce(${t.headCm}, 0) >= 0`),
    check(
      "semester_records_hari_check",
      sql`${t.sickDays} between 0 and 366 and ${t.permitDays} between 0 and 366 and ${t.absentDays} between 0 and 366`,
    ),
    index("semester_records_lembaga_idx").on(t.institutionId),
    index("semester_records_semester_idx").on(t.semesterId),
  ],
);

/**
 * Nilai tumbuh kembang K (Kurang), C (Cukup), B (Baik) per butir (simpul kind = 'growth_item').
 *
 * Sama seperti ceklis (L05-1 keputusan 1): butir yang DIKOSONGKAN tetap punya baris dengan
 * `rating` NULL, bukan baris yang dihapus, supaya `client_updated_at` tetap menahan kiriman lama
 * dari antrean tanpa sinyal. Berbeda dari DDL PRD yang `rating not null` dan tanpa
 * `client_updated_at`; keduanya disengaja.
 */
export const growthRatings = pgTable(
  "growth_ratings",
  {
    institutionId: text("institution_id")
      .notNull()
      .references(() => organization.id, { onDelete: "restrict" }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "restrict" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "restrict" }),
    nodeId: uuid("node_id")
      .notNull()
      .references(() => curriculumNodes.id, { onDelete: "restrict" }),
    /** K, C, B; NULL = dikosongkan */
    rating: text("rating"),
    clientUpdatedAt: timestamp("client_updated_at", { withTimezone: true }).notNull(),
    updatedBy: text("updated_by")
      .notNull()
      .references(() => user.id),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.enrollmentId, t.semesterId, t.nodeId] }),
    check("growth_ratings_rating_check", sql`${t.rating} is null or ${t.rating} in ('K','C','B')`),
    index("growth_ratings_lembaga_idx").on(t.institutionId),
    index("growth_ratings_semester_idx").on(t.semesterId),
  ],
);
