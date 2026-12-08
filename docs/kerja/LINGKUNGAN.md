# Lingkungan kerja

Fakta mesin pengembangan. Diperbarui 7 Desember 2026. Kalau ada yang berubah, agent mencatatnya di laporan; peninjau memperbarui berkas ini.

## Mesin

| Hal | Nilai |
|---|---|
| Sistem operasi | Windows 11 Home, laptop RAM 16 GB (single channel) |
| Shell | PowerShell 5.1 dan Git Bash. Perintah di `package.json` harus jalan di keduanya: tanpa `VAR=x cmd`, tanpa `rm -rf`, tanpa `&&` di PowerShell 5.1. Pakai skrip Node atau paket lintas platform (`cross-env`, `rimraf`) bila perlu |
| Node.js | 24.19 |
| pnpm | 10.34 (terpasang global). Jangan memakai npm atau yarn di repo ini |
| Git | 2.54, identitas sudah diatur. Akhir baris LF (`.gitattributes`) |
| Docker | Docker Desktop 29.10 + Compose v5.8, backend WSL2 (Ubuntu 24.04), terpasang dan teruji 7 Des 2026. Dinyalakan pemilik produk; kalau `docker` tidak bisa dihubungi, tulis di laporan, jangan mencoba memasang ulang |
| Browser untuk tes | Chromium dari Playwright (`pnpm exec playwright install chromium`). Microsoft Edge juga ada |
| Lokasi repo | `C:\Users\rifki\e-rapor-paud\app` (tanpa spasi). Jangan membaca atau menulis di luar folder ini |

## Port

| Layanan | Port | Keterangan |
|---|---|---|
| Next.js dev (`pnpm dev`) | 3000 | |
| PostgreSQL (docker compose) | 5432 | basis data `erapor`, pengguna `erapor` |
| MinIO API / konsol | 9000 / 9001 | bucket `erapor` |
| Sudah dipakai aplikasi lain di laptop ini, jangan dipakai | 8765, 8766, 8770, 8780, 8791, 8799 | |

Semua port di atas kosong per 7 Desember 2026.

## Variabel lingkungan

Rahasia hanya di `.env` (diabaikan git). `.env.example` berisi nama variabel dengan nilai contoh. Minimal:

```
DATABASE_URL=postgres://erapor:erapor@localhost:5432/erapor
DATABASE_URL_APP=postgres://erapor_app:erapor_app@localhost:5432/erapor
DATABASE_URL_PLATFORM=postgres://erapor_platform:erapor_platform@localhost:5432/erapor
BETTER_AUTH_SECRET=ganti-dengan-acak-32-karakter
BETTER_AUTH_URL=http://localhost:3000
S3_ENDPOINT=http://localhost:9000
S3_BUCKET=erapor
S3_ACCESS_KEY=erapor
S3_SECRET_KEY=erapor-rahasia
SUPER_ADMIN_EMAILS=rifkiiaiidan2@example.invalid
```

`SUPER_ADMIN_EMAILS` diisi pemilik produk sendiri di `.env`; contoh di atas sengaja tidak valid.

Tiga URL basis data sejak Rancangan L04-1 (migrasi 0006):

| Variabel | Peran | Dipakai untuk |
|---|---|---|
| `DATABASE_URL` | `erapor` (pemilik/superuser) | migrasi, skrip (`db:migrate`, `buat-pengelola`, `siapkan-foto`), fixture tes. Melewati RLS |
| `DATABASE_URL_APP` | `erapor_app` | proses web untuk lembaga. Tunduk RLS: tanpa konteks lembaga, tidak melihat baris apa pun |
| `DATABASE_URL_PLATFORM` | `erapor_platform` | pengelola platform dan aktivasi token. BYPASSRLS, bukan superuser |

Peran dan kebijakannya dibuat migrasi; **kata sandinya tidak ada di migrasi**. Kata sandi dipasang
ulang dari kedua URL itu setiap kali `pnpm db:migrate` (atau `siapkanDb` di tes) dijalankan, jadi
**setelah menarik commit L04-1 jalankan `pnpm db:migrate` sekali**. Mengganti kata sandi = ubah
URL di `.env` lalu jalankan `pnpm db:migrate` lagi.

Catatan produksi: migrasi dijalankan peran superuser (dibutuhkan untuk membuat peran BYPASSRLS),
sedangkan proses web hanya menerima `DATABASE_URL_APP` dan `DATABASE_URL_PLATFORM` — `DATABASE_URL`
tidak diberikan ke proses web.

Satu `.env` saja, di AKAR repo. Berkas itu dimuat `next.config.mjs` (lewat `loadEnvConfig`) dan `apps/web/scripts/muat-env.mjs` untuk skrip Node; jangan membuat `apps/web/.env` atau `.env.local` — salinan kedua mudah tertinggal dan membuat nilai di server berbeda dari nilai di skrip. Di CI berkas ini tidak ada; nilainya datang dari env job (`.github/workflows/ci.yml`).

## Git dan GitHub

- Remote `origin`: repo privat `rifkiiaiidan2-cmyk/e-rapor-paud`, cabang `main`.
- Agent membuat commit lokal satu per tugas (`[NNN] judul`) dan **tidak melakukan push**. Push dilakukan pemilik produk setelah tinjauan bersih.
- Jangan mengubah konfigurasi git global, kredensial, atau remote.

## Data

- Hanya data palsu. Generator data uji memakai nama Indonesia fiktif.
- Data kurikulum asli (teks TP dari buku milik lembaga) ada di `packages/curriculum/` dan boleh dipakai.
