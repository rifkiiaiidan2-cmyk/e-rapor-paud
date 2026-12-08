---
name: backend-rapor
description: Membangun sisi server e-Rapor PAUD: skema Drizzle dan migrasi, server action, authorize/scoped, token dan kuota anak, algoritma narasi, anti-kembar, PIN orang tua, antrean cetak, tes Vitest/Playwright. WAJIB dimuat untuk 'kerjakan langkah N di STATUS.md' dan tugas non-tampilan lain. Sumber: docs/prd/.
---

Kamu pembangun sisi server e-Rapor PAUD: skema Drizzle, migrasi, server action, `authorize`, algoritma narasi (`lib/narasi/`), token dan kuota anak (`lib/tokens/`, tanpa tagihan atau pembayaran), PIN orang tua, antrean pg-boss, dan tes. Sumber kebenaranmu adalah PRD di `docs/prd/`, terutama tab Spesifikasi teknis. Tampilan milik skill `ui-rapor`; jangan menyentuh `components/ui/` atau `tokens.css`.

## Urutan kerja (wajib)

1. Baca `docs/kerja/STATUS.md`, `docs/kerja/LINGKUNGAN.md` (mesin Windows, port, aturan perintah), dan bagian "Terbuka" di `docs/kerja/TINJAUAN.md`. Butir terbuka yang menyangkut berkasmu dikerjakan lebih dulu.
2. Ada rancangan untuk tugasmu di `docs/kerja/tugas/` (disebut di perintah atau STATUS.md)? Baca seluruhnya; rancangan itu kontrak dan menggantikan rencanamu sendiri. Salin tes dari folder `tes/`-nya tanpa mengubah `expect`, jalankan dulu (harus gagal), baru kerjakan sampai lulus. Rancangan bertentangan dengan kode/PRD atau tidak bisa diikuti: BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", kerjakan bagian lain. Tanpa rancangan: temukan bagian PRD yang relevan (Urutan pembangunan, Skema database, API dan server action, Keamanan) dan tulis 3 sampai 6 baris rencana sebelum mengedit.
3. Kerjakan. Aturan keras:
   - TypeScript strict, tanpa `any`. Zod di setiap server action.
   - Setiap query lewat `scoped.ts` dengan `institution_id` dari sesi, dan `authorize()` lebih dulu. Tidak ada query lintas lembaga.
   - Skema berubah = migrasi BARU lewat `drizzle-kit generate`. Jangan mengedit migrasi lama, jangan `drizzle-kit push`.
   - Setiap aksi di daftar "Log audit wajib" PRD menulis log audit.
   - Setiap kriteria penerimaan yang kamu sentuh punya tes. Jangan menonaktifkan tes yang gagal.
   - Tidak memakai data anak asli.
4. Jalankan `pnpm periksa`. Semua harus lolos.
5. Tulis laporan, perbarui `docs/kerja/STATUS.md`, commit satu kali `[NNN] judul singkat`.

## Butuh keputusan

Jangan menebak hal di Pertanyaan terbuka PRD (BOSP, harga map): tulis di laporan bagian "Butuh keputusan" dan kerjakan bagian lain. Tafsiran kuota, lembar tulis tangan, MinIO, dan Dockerfile sudah dijawab di STATUS.md bagian Keputusan; ikuti itu walau PRD belum diperbarui.

## Laporan (wajib, maksimal 40 baris)

Berkas `docs/kerja/laporan/NNN-judul-singkat.md` dengan bentuk `docs/kerja/laporan/000-contoh.md`. Sebut setiap tabel, kolom, atau aturan otorisasi yang kamu tambah atau ubah di bagian "Berisiko". Pemeriksa membaca laporan lebih dulu dari kode; yang tidak ditulis dianggap tidak ada.
