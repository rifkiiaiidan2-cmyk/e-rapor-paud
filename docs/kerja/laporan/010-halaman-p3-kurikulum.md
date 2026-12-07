# 010 Halaman P3 Template kurikulum (F04)
Agent: ui-rapor  |  Langkah PRD: 3 (halaman)  |  Commit: [010]

## Tugas
Membangun halaman P3 /pengelola/kurikulum: tabel versi, pohon versi yang dibuka, dan formulir impor JSON, memakai tiga aksi di apps/web/server/actions/kurikulum.ts.

## Mengikuti
DESIGN.md 7.8 (daftar/tabel admin), 7.9 (formulir), bagian 2 dan 5; INDEKS.md P3; kontrak aksi dan kunci TEKS.kurikulum dari laporan 007.

## Berkas
- apps/web/app/pengelola/kurikulum/page.tsx, impor.tsx (klien), pohon.tsx (baru)
- apps/web/components/ui/UnggahBerkas.tsx (baru); docs/desain/DESIGN.md bagian 5 (barisnya pindah ke tabel komponen)
- apps/web/messages/id.ts (+11 teks TEKS.kurikulum); apps/web/scripts/foto-kurikulum.mjs (baru, bukan bagian pnpm periksa)

## Layar untuk difoto
/pengelola/kurikulum: docs/kerja/foto/P3-{kosong,template-kurikulum,pohon-dibuka}-{hp,laptop}.png dan P3-berkas-ditolak-hp.png

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test (unit 113 lulus 0 dilewati, e2e 12 lulus 0 dilewati). pnpm lint LOLOS.
foto-kurikulum.mjs 17 pemeriksaan lolos: tamu ke /masuk, Kosong sebelum impor, impor buku asli (266 TP) lewat formulir, tabel 1 baris, pohon 3 elemen, satu Tombol utama, tidak melebar di 375 dan 1280, berkas rusak ditolak tanpa menambah versi. Baris uji dihapus lagi.

## Keputusan yang diambil sendiri
- Gambar P3 TIDAK terbaca di sesi ini (model tanpa penglihatan; daftar model subagent hanya berisi model yang sama). Susunan diambil dari resep 7.8/7.9 dan kunci TEKS.kurikulum laporan 007.
- Kepala layar tanpa tombol: aksi utama P3 adalah formulir impor, dan satu layar hanya boleh punya satu Tombol utama. Dialog Radix belum ada di kit.
- Pohon dilipat per elemen dengan <details> asli (343 simpul): tetap ringkas dan bisa dibuka papan ketik tanpa JavaScript. Keadaan Aktif/Arsip ditulis ikon + kata, bukan TandaStatus (khusus status rapor).

## Menyimpang dari DESIGN.md atau PRD
- UnggahBerkas dibuat sekarang (dijadwalkan untuk A4 impor Excel) karena P3 juga menerima berkas. Perbandingan dengan gambar P3 tidak bisa dilaporkan (gambar tidak terbaca).

## Berisiko
- .env ada di akar repo, sedangkan pnpm dev menjalankan Next di apps/web; SUPER_ADMIN_EMAILS kosong di server dev sehingga P3 selalu mengalihkan ke "/" (dibuktikan). Sementara: apps/web/.env (gitignored) disalin dari akar; server dev dimuat ulang dengan menyentuh next.config.mjs (sudah dikembalikan).
- Halaman tidak membaca tabel sendiri: authorize("kurikulum.kelola") + layanan 007. "Dipakai" selalu 0 lembaga sampai langkah 4.

## Belum selesai / langkah berikutnya
- Menutup butir tinjauan: tidak ada (T-003 dan T-009 jatuh di langkah 4, T-005 di langkah 12).
- e2e P3 belum ada: CI belum punya SUPER_ADMIN_EMAILS. Bila diminta, tambahkan variabel itu di ci.yml lalu spec impor-pohon. Dialog dan Toast (DESIGN.md 5) tetap belum dibuat.

## Butuh keputusan
- .env: dipindah ke apps/web, atau dimuat dari akar (mis. next.config.mjs), supaya pnpm dev dan CI membaca SUPER_ADMIN_EMAILS?
- Susunan P3 perlu dicek manusia atau model penglihatan: tabel, pohon, lalu formulir impor tanpa tombol di kepala layar, sesuai gambar P3 atau tidak?
