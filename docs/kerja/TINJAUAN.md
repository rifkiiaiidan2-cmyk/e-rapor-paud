# Tinjauan

Ditulis HANYA oleh peninjau (Claude, di Claude Code). Agent OpenCode membaca bagian "Terbuka" di awal setiap tugas dan mengerjakan butir yang menyangkut berkas yang akan disentuhnya. Setelah dikerjakan, agent menyebut nomor butirnya di laporan ("Menutup T-003"); peninjau yang memindahkannya ke "Selesai".

Format butir: `T-NNN [WAJIB|SARAN] berkas:baris  masalah. Perbaikan.  (dari laporan NNN)`

## Terbuka

- T-001 [WAJIB] docs/kerja/laporan/002-server-peran-token.md:9  Bagian Berkas tidak menyebut apps/web/package.json, padahal dependensinya berubah: tambah better-auth 1.7.30, @better-auth/drizzle-adapter 1.7.30, zod 4.6.7; hapus @eslint/eslintrc. Tambahkan baris apps/web/package.json di bagian Berkas laporan 002 beserta daftar perubahan dependensi itu. Hanya laporan yang diubah, kode tidak.  (dari laporan 002)
- T-002 [SARAN] apps/web/server/layanan/token.ts:376  Catatan audit `token.failed` menyimpan kode token utuh. Bila aktivasi gagal karena email sudah dipakai, kode token yang masih berlaku tersimpan terbuka di audit_logs. Simpan versi samaran saja: 4 karakter pertama + "…" (buat fungsi `samarkanKode` di lib/tokens/kode.ts beserta tes unitnya), lalu pakai di catatan itu.  (dari laporan 002)
- T-003 [SARAN, kerjakan di langkah 4] apps/web/server/scoped.ts:45 dan apps/web/server/authorize.ts:120  Admin dan kepala satuan langsung lolos untuk classId apa pun tanpa pemeriksaan bahwa kelas itu milik lembaga di sesi. Saat tabel classes dibuat, `wajibKelasTerlihat` harus memastikan classes.institution_id = lembagaAktif(ctx) untuk SEMUA peran, dan setiap aksi berlingkup kelas memanggilnya. Tambahkan tes: kepala satuan lembaga A memakai classId milik lembaga B → FORBIDDEN.  (dari laporan 002)

## Selesai

- (kosong)

## Catatan peninjauan

Satu baris per peninjauan, terbaru di atas: tanggal, rentang commit, hasil.

- 2026-12-07, d36bf49..dff10af ([001], [002], tiga [000]): pnpm periksa dan lint lolos, tes integrasi jalan (PostgreSQL menyala). [001] diterima: foto /contoh/isi-rapor dan /contoh/kelas di 375 dan 1280 rapi, tanpa gulir menyamping; perubahan TabBagian.tsx (satu kelas relative) aman. apps/web/AGENTS.md di [001] tidak dilaporkan tapi itu berkas bawaan `next dev`, bukan temuan. [002]: matriks authorize cocok dengan tabel hak akses PRD, aktivasi token terkunci FOR UPDATE + update bersyarat, email diseragamkan huruf kecil. 1 WAJIB (laporan tidak lengkap), 2 SARAN.
