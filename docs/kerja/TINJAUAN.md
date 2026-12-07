# Tinjauan

Ditulis HANYA oleh peninjau (Claude, di Claude Code). Agent DeepSeek (Harness) membaca bagian "Terbuka" di awal setiap tugas dan mengerjakan butir yang menyangkut berkas yang akan disentuhnya. Setelah dikerjakan, agent menyebut nomor butirnya di laporan ("Menutup T-003"); peninjau yang memindahkannya ke "Selesai".

Format butir: `T-NNN [WAJIB|SARAN] berkas:baris  masalah. Perbaikan.  (dari laporan NNN)`

## Terbuka

- T-003 [SARAN, kerjakan di langkah 4] apps/web/server/scoped.ts:45 dan apps/web/server/authorize.ts:120  Admin dan kepala satuan langsung lolos untuk classId apa pun tanpa pemeriksaan bahwa kelas itu milik lembaga di sesi. Saat tabel classes dibuat, `wajibKelasTerlihat` harus memastikan classes.institution_id = lembagaAktif(ctx) untuk SEMUA peran, dan setiap aksi berlingkup kelas memanggilnya. Tambahkan tes: kepala satuan lembaga A memakai classId milik lembaga B → FORBIDDEN.  (dari laporan 002)

## Selesai

- T-001 [WAJIB] laporan 002 kini menyebut apps/web/package.json beserta perubahan dependensinya. Ditutup di [003], dibuktikan diff.
- T-002 [SARAN] `samarkanKode` (4 karakter + "…") dipakai di audit token.failed; tes membuktikan kode utuh tidak tersimpan dan token gagal tetap berstatus baru. Ditutup di [003], dibuktikan diff.

## Catatan peninjauan

Satu baris per peninjauan, terbaru di atas: tanggal, rentang commit, hasil.

- 2026-12-07, dff10af..52004a6 ([000] catatan tinjauan, [003]): pnpm periksa lolos (74 tes lulus). T-001 dan T-002 ditutup dan dibuktikan diff; tes token.failed diperkuat, tidak ada tes dimatikan. Daftar Berkas laporan 003 cocok dengan commit. 0 temuan baru. Sisi server langkah 2 diterima; T-003 tetap terbuka untuk langkah 4.
- 2026-12-07, d36bf49..dff10af ([001], [002], tiga [000]): pnpm periksa dan lint lolos, tes integrasi jalan (PostgreSQL menyala). [001] diterima: foto /contoh/isi-rapor dan /contoh/kelas di 375 dan 1280 rapi, tanpa gulir menyamping; perubahan TabBagian.tsx (satu kelas relative) aman. apps/web/AGENTS.md di [001] tidak dilaporkan tapi itu berkas bawaan `next dev`, bukan temuan. [002]: matriks authorize cocok dengan tabel hak akses PRD, aktivasi token terkunci FOR UPDATE + update bersyarat, email diseragamkan huruf kecil. 1 WAJIB (laporan tidak lengkap), 2 SARAN.
