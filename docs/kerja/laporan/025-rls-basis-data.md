# 025 RLS basis data (L04-1)

Agent: backend-rapor  |  Langkah PRD: antara 4 dan 5  |  Rancangan: L04-1  |  Commit: [025]

## Tugas
Memasang RLS PostgreSQL: peran erapor_app (tunduk RLS) dan erapor_platform (BYPASSRLS), kebijakan per institution_id, denganLembaga, dan pengatur kata sandi peran. Mengikuti rancangan L04-1 seluruhnya. Web belum pindah koneksi (L04-2).

## Berkas
- apps/web/db/migrations/0006_rls.sql (baru; isi = SQL rancangan apa adanya) + meta/0006_snapshot.json, meta/_journal.json
- apps/web/server/rls.ts (baru); apps/web/server/rls.test.ts (salinan tes rancangan, expect tidak diubah)
- apps/web/scripts/peran-db.ts (baru); apps/web/scripts/peran-db.test.ts (baru, tes aturSandiPeran)
- apps/web/scripts/konstanta.ts, apps/web/scripts/migrasi.mjs, apps/web/db/uji.ts, apps/web/server/db.ts
- .env.example, .github/workflows/ci.yml, docs/kerja/LINGKUNGAN.md

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 240, e2e 37).
rls.test.ts 12 tes lulus tanpa expect diubah; peran-db.test.ts 2 tes lulus.

## Keputusan yang diambil sendiri
- Nama peran di ALTER ROLE dikutip escapeIdentifier (rancangan hanya menyebut escapeLiteral untuk kata sandi).
- aturSandiPeran memasang erapor_app lebih dulu, lalu erapor_platform.
- Tes "URL salah" memakai Pool, bukan Client, supaya tidak ada koneksi yang harus ditutup.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada. Tes rancangan disalin apa adanya; import dan data tidak perlu disesuaikan.

## Berisiko
- Migrasi 0006: membuat 2 peran, hak pada SEMUA tabel public, ALTER DEFAULT PRIVILEGES (tabel baru ikut), REVOKE UPDATE/DELETE audit_logs, REVOKE tulis kurikulum untuk erapor_app, ENABLE RLS + kebijakan lembaga_sendiri di 11 tabel: institution_profiles, access_tokens, audit_logs, academic_years, semesters, classes, students, enrollments, quota_changes, class_teachers, invitation_classes.
- Tanpa FORCE RLS: pemilik tabel (erapor) tetap melewati RLS, jadi selama web memakai DATABASE_URL perilakunya tidak berubah; kebijakan baru berlaku setelah L04-2.
- Kata sandi peran dipasang ulang setiap pnpm db:migrate dan siapkanDb; wajib dijalankan sekali setelah commit ini (tertulis di LINGKUNGAN.md).
- Tabel baru langkah 5 ke atas wajib RLS + kebijakan (tes katalog gagal bila lupa). periksa menandai AGENTS.md dan package.json berubah sejak tinjauan terakhir (dari [024], bukan tugas ini).

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- L04-2: db.ts memakai DATABASE_URL_APP, layanan berlembaga lewat denganLembaga, sesi dan undangan memasang konteks, aktivasi token + pengelola + impor kurikulum lewat dbPlatform, fixture tes lewat koneksi pemilik.

## Butuh keputusan
- Tidak ada.
