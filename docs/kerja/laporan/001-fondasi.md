# 001 Fondasi proyek

Agent: backend-rapor  |  Langkah PRD: 1  |  Commit: [001]

## Tugas
Monorepo pnpm (web, worker, curriculum), Next.js App Router + TS strict, Drizzle + drizzle-kit, Docker Compose (postgres 16, minio), ESLint/Prettier/Vitest/Playwright, CI, kit desain terpasang. Mengikuti PRD Stack dan pustaka, Struktur proyek, Keamanan/operasional, Urutan pembangunan langkah 1; DESIGN.md bagian 1.

## Berkas
- Akar: pnpm-workspace.yaml, package.json, pnpm-lock.yaml, docker-compose.yml, .env.example, .gitignore, .github/workflows/ci.yml
- apps/web/: package.json, tsconfig, next/postcss/eslint/prettier/vitest/playwright/drizzle config, app/{globals.css,layout.tsx,page.tsx}, db/{schema.ts kosong,koneksi.test.ts,migrations/meta/_journal.json}, scripts/{muat-env,migrasi,cek-db}.mjs + konstanta.ts, lib/cn.test.ts, e2e/contoh.spec.ts
- apps/worker/ (package.json, tsconfig, src/index.ts kosong), packages/curriculum/package.json (JSON tidak disentuh), components/ui/TabBagian.tsx (1 kelas)

## Layar untuk difoto: /contoh/isi-rapor, /contoh/kelas

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (Vitest 3 lulus/1 dilewati lokal, Playwright 4 lulus). db:cek tersambung ke PostgreSQL 16.16, basis data "erapor".

## Keputusan yang diambil sendiri
- Next 16.5.0, React 19.3.1, Tailwind 4.3.5, Drizzle 0.45.4, Vitest 5.1.2, Playwright 1.65.2, TS 5.9.3 (bukan 7.x: eslint-config-next 16 belum menyatakan dukungannya).
- playwright jadi devDependency akar karena scripts/foto-layar.mjs mengimpornya dari akar; drizzle-kit generate pada skema kosong membuat _journal.json kosong sebagai titik awal, migrasi lewat migrator resmi (bukan push).
- Halaman / sementara hanya menautkan dua layar contoh; beranda guru di luar lingkup langkah 1.

## Menyimpang dari DESIGN.md atau PRD
- components/ui/TabBagian.tsx: satu kelas relative pada tablist ragam="hp". Tanpa itu /contoh/isi-rapor melebar 596px di 375px (span sr-only lolos klir overflow-x-auto karena kepala sticky). Warna/ukuran/susunan tidak berubah.
- docker-compose: minio dan minio-bucket diberi profiles: ["minio"]. Docker Hub menolak minio/minio dan minio/mc (quay.io 401, ghcr.io denied) 7 Des 2026, jadi up -d hanya menyalakan postgres. Port/bucket/nama variabel tetap sesuai LINGKUNGAN.md.
- PRD menyebut "halaman kosong jalan di Docker"; web belum jadi layanan compose (Dockerfile belum ada). Ditunda.

## Berisiko
- db/schema.ts kosong: belum ada tabel, belum ada yang diuji terhadap skema.
- components/ui/TabBagian.tsx (komponen bersama) tersentuh; perlu dicek tidak berefek ke layar lain.
- Tes koneksi DB wajib hanya di CI (CI=true); di lokal dilewati bila PostgreSQL mati.

## Menutup butir tinjauan: tidak ada (TINJAUAN.md kosong)

## Belum selesai / langkah berikutnya
- apps/worker hanya menunggu (pg-boss + Playwright diisi langkah 9); packages/curriculum belum punya skema Zod dan skrip impor (langkah 3).
- Web belum masuk docker-compose; MinIO belum bisa dinyalakan di mesin ini. Badge dev "N" Next.js tampak di pojok kiri bawah foto HP (hanya saat pnpm dev).

## Butuh keputusan
- MinIO: pakai cermin gambar lain (quay ber-kredensial/mirror internal) atau tunda sampai langkah 4? Web: perlu layanan Docker Compose sekarang (perlu Dockerfile) atau cukup pnpm dev sampai staging langkah 12?
