import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { defaultStatements } from "better-auth/plugins/organization/access";
import { nextCookies } from "better-auth/next-js";
import * as schema from "@/db/schema";
import { db } from "./db";

/**
 * Better Auth: masuk dengan email dan kata sandi, plus plugin organization untuk lembaga (PAUD).
 *
 * Peran lembaga kita: admin (admin lembaga), kepala_satuan, guru. Satu akun boleh memegang
 * beberapa peran sekaligus; Better Auth menyimpan daftarnya di kolom `member.role` berkoma.
 * Pengelola platform BUKAN peran lembaga: daftar emailnya di variabel lingkungan
 * SUPER_ADMIN_EMAILS (lihat server/peran.ts).
 *
 * Pemeriksaan hak akses aplikasi tetap di server/authorize.ts. `ac` dan `roles` di bawah hanya
 * memberi Better Auth izin bawaan untuk endpoint organisasinya sendiri (undang anggota, ubah peran).
 */
const ac = createAccessControl(defaultStatements);

/** Admin lembaga: mengelola anggota dan undangan lembaganya. */
const admin = ac.newRole({
  organization: ["update"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  ac: ["read"],
});

/** Kepala satuan: semua hak admin lembaga (PRD), ditambah persetujuan rapor lewat authorize. */
const kepalaSatuan = ac.newRole({
  organization: ["update"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  ac: ["read"],
});

/** Guru: tidak mengelola anggota; mengisi rapor kelas yang ditugaskan (dicek authorize). */
const guru = ac.newRole({
  organization: [],
  member: [],
  invitation: [],
  ac: ["read"],
});

const RAHASIA_DEV = "rahasia-pengembangan-erapor-jangan-dipakai-di-produksi";

function rahasia(): string {
  const nilai = process.env.BETTER_AUTH_SECRET;
  if (nilai && nilai.length > 0) return nilai;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET belum diisi. Isi variabel lingkungan itu sebelum menjalankan produksi.");
  }
  /* Pengembangan dan tes saja. Produksi selalu melempar di atas. */
  return RAHASIA_DEV;
}

export const auth = betterAuth({
  appName: "e-Rapor PAUD",
  secret: rahasia(),
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    /*
     * Pendaftaran lewat HTTP DIMATIKAN (T-016). Tanpa ini, siapa pun bisa
     * POST /api/auth/sign-up/email dengan email apa saja; karena pengelola platform hanya
     * ditentukan oleh SUPER_ADMIN_EMAILS (server/peran.ts), orang pertama yang mendaftar
     * dengan email itu langsung menjadi pengelola. Akun hanya lahir di server:
     *   - aktifkanToken() saat PAUD mengaktifkan token (layanan/token.ts),
     *   - daftarLewatUndangan() saat guru membuka tautan undangan (layanan/undangan.ts),
     *   - skrip CLI `pnpm buat-pengelola <email>` untuk akun pengelola platform.
     * Masuk (sign-in) tetap terbuka seperti biasa.
     */
    disableSignUp: true,
    /* PRD bagian Keamanan: kata sandi minimal 8 karakter. */
    minPasswordLength: 8,
    /* Belum ada SMTP (langkah 12); verifikasi email tidak diwajibkan dulu. */
    requireEmailVerification: false,
    autoSignIn: false,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  plugins: [
    organization({
      ac,
      roles: { admin, kepala_satuan: kepalaSatuan, guru },
      /* Lembaga hanya lahir dari aktivasi token, tidak dari pendaftaran bebas. */
      allowUserToCreateOrganization: false,
      /* Akun pertama hasil aktivasi memegang peran admin lembaga. */
      creatorRole: "admin",
      /* PRD F01: undangan guru berlaku 7 hari. */
      invitationExpiresIn: 60 * 60 * 24 * 7,
      membershipLimit: 200,
      /*
       * Belum ada SMTP. Tautan undangan dibuat oleh server/actions/undangan.ts dan
       * dikembalikan ke admin untuk dibagikan; pengiriman email menyusul di langkah 12.
       */
      sendInvitationEmail: async () => {},
    }),
    /*
     * nextCookies harus jadi plugin TERAKHIR. Ia menulis cookie sesi lewat next/headers,
     * sehingga masuk dan keluar dari Server Action ikut menyetel cookie dengan benar.
     */
    nextCookies(),
  ],
  advanced: {
    /*
     * Id dibuat di aplikasi (UUID v4), bukan oleh basis data. Nilai "uuid" bawaan Better Auth
     * mengandalkan fungsi gen_random_uuid() sebagai default kolom, sedangkan kolom id di
     * db/schema.ts tidak punya default; fungsi ini membuat keduanya cocok.
     */
    database: { generateId: () => randomUUID() },
  },
});

export type SesiAuth = typeof auth.$Infer.Session;
