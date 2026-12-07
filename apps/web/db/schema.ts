/**
 * Skema Drizzle e-Rapor PAUD.
 *
 * SENGAJA MASIH KOSONG. Tabel dibuat pada langkah pembangunan berikutnya
 * (Better Auth: user, session, account, verification, organization, member, invitation,
 * lalu institution_profiles, access_tokens, quota_changes, curriculum, classes, students, ...).
 * Rujukan: docs/prd/Spesifikasi-teknis.md, bagian "Skema database".
 *
 * Cara menambah tabel:
 * 1. Tulis tabel di sini (nama kolom bahasa Inggris, institution_id bertipe text mengikuti Better Auth,
 *    waktu timestamptz, uang rupiah bulat integer).
 * 2. `pnpm db:generate` untuk membuat migrasi baru di db/migrations/.
 * 3. `pnpm db:migrate` untuk menerapkannya. Jangan mengedit migrasi lama, jangan pakai `push`.
 */
export {};
