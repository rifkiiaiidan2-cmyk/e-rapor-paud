# 012 Tutup T-015: .env akar dibaca Next, e2e kurikulum di CI
Agent: backend-rapor  |  Langkah PRD: 3 (perbaikan) + fondasi  |  Commit: [012]

## Tugas
Menutup T-015: Next hanya membaca .env di apps/web, e2e kurikulum belum ada di CI, dan pemeriksaan P3 masih berupa skrip foto di luar pnpm periksa.

## Mengikuti
docs/kerja/LINGKUNGAN.md bagian Variabel lingkungan; node_modules/next/dist/docs/app/guides/environment-variables.md (loadEnvConfig); laporan 010 bagian Berisiko.

## Berkas
- apps/web/next.config.mjs, apps/web/package.json (+@next/env 16.5.0), pnpm-lock.yaml
- apps/web/e2e/kurikulum.spec.ts (baru), apps/web/playwright.config.ts, .github/workflows/ci.yml
- apps/web/scripts/muat-env.mjs (baca .env akar); apps/web/scripts/foto-kurikulum.mjs DIHAPUS
- apps/web/.env (salinan lokal, di-gitignore) dihapus dari mesin ini; isinya identik dengan .env akar (dibandingkan lebih dulu)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test: unit 113 lulus 0 dilewati, e2e 15 lulus 0 dilewati (dijalankan DINGIN, tanpa server yang sudah menyala). pnpm lint LOLOS.
Bukti .env akar terbaca: node import next.config.mjs → SUPER_ADMIN_EMAILS = nilai .env akar. Tanpa .env akar (disimulasikan dengan mengganti nama berkasnya) config tetap jalan dan env job dipakai apa adanya.

## Keputusan yang diambil sendiri
- next.config.mjs: `loadEnvConfig(akarRepo, dev, console, true)`; argumen keempat forceReload WAJIB true, kalau tidak Next mengembalikan hasil pemanggilan pertamanya (folder apps/web) dan .env akar tidak pernah dibaca (dibuktikan: tanpa true, /pengelola/kurikulum tetap mengalihkan guru).
- @next/env hanya CommonJS hasil bundel ncc: `import { loadEnvConfig } from "@next/env"` gagal ("does not provide an export named"), jadi dipakai default import.
- e2e/kurikulum.spec.ts menjalankan ketiga skenario T-015 dengan KODE template unik per jalan (isinya tetap berkas buku asli, 266 TP), lalu menghapus versi, simpul, log audit, akun, dan lembaga uji. Akun pengelola memakai email dari SUPER_ADMIN_EMAILS (di CI: pengelola-ci@example.invalid).
- Berkas ini hanya jalan di proyek laptop (testIgnore di playwright.config.ts), karena menguji perilaku server dan berbagi satu akun pengelola.

## Menyimpang dari T-015
- playwright.config.ts: `expect.timeout` dinaikkan 5 → 15 detik. Sebabnya nyata dan BUKAN dari tes baru: dengan commit SEBELUM perubahan ini (diuji lewat git stash) dua tes masuk.spec.ts di proyek hp-375 gagal pada periksa dingin karena Turbopack menyusun rute saat pertama diminta. Tidak ada tes yang dilewati atau dimatikan.

## Berisiko
- .env akar kini MENIMPA isi apps/web/.env* bila berkas itu dibuat lagi (urutan: Next memuat apps/web dulu, lalu config memuat akar). Satu sumber: akar repo. Sudah ditulis di komentar next.config.mjs.
- e2e menghapus baris audit_logs hasil impor ujinya sendiri (entity curriculum_version). Bila penamaan berubah, pembersihan harus ikut berubah.
- Tes membuat akun dengan email SUPER_ADMIN_EMAILS; bila email itu sudah dipakai akun dengan kata sandi lain, tes gagal dengan pesan jelas (tidak mengubah akun).
- CI: SUPER_ADMIN_EMAILS hanya di job env, bukan rahasia. Tidak ada rahasia baru yang masuk repo.

## Belum selesai / langkah berikutnya
- Menunggu peninjau memindahkan T-015 ke "Selesai". LINGKUNGAN.md perlu satu baris: .env tinggal di AKAR repo dan dibaca lewat next.config.mjs.
- T-003, T-009 (langkah 4) dan T-005 (langkah 12) tetap terbuka.
