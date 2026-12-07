# Tinjauan

Ditulis HANYA oleh peninjau (Claude, di Claude Code). Agent DeepSeek (Harness) membaca bagian "Terbuka" di awal setiap tugas dan mengerjakan butir yang menyangkut berkas yang akan disentuhnya. Setelah dikerjakan, agent menyebut nomor butirnya di laporan ("Menutup T-003"); peninjau yang memindahkannya ke "Selesai".

Format butir: `T-NNN [WAJIB|SARAN] berkas:baris  masalah. Perbaikan.  (dari laporan NNN)`

## Terbuka

- T-003 [SARAN, kerjakan di langkah 4] apps/web/server/scoped.ts:45 dan apps/web/server/authorize.ts:120  Admin dan kepala satuan langsung lolos untuk classId apa pun tanpa pemeriksaan bahwa kelas itu milik lembaga di sesi. Saat tabel classes dibuat, `wajibKelasTerlihat` harus memastikan classes.institution_id = lembagaAktif(ctx) untuk SEMUA peran, dan setiap aksi berlingkup kelas memanggilnya. Tambahkan tes: kepala satuan lembaga A memakai classId milik lembaga B → FORBIDDEN.  (dari laporan 002)
- T-005 [SARAN, kerjakan di langkah 12] apps/web/server/actions/token.ts  `cekTokenAction` dan `aktifkanTokenAction` bisa dipanggil tanpa masuk dan tanpa batas, jadi kode token bisa ditebak dengan mencoba berulang kali (brute force). Pasang batas percobaan per IP (mis. 10 per 15 menit) di kedua aksi, dengan pesan galat dari messages/id.ts, dan tes yang membuktikan percobaan ke-11 ditolak.  (dari laporan 004)
- T-009 [SARAN, kerjakan di langkah 4] apps/web/messages/id.ts:138  `TEKS.beranda.sub` berbunyi "Kuota N anak", padahal sejak [006] nilainya SISA kuota (bacaRingkasLembaga). Begitu langkah 4 menghitung anak, ubah kalimatnya menjadi "Sisa kuota N dari M anak" (pakai total dan sisa dari KuotaToken) dan foto ulang /kelas-anak.  (dari laporan 006)

## Selesai

- T-004 [SARAN] kode token tidak lagi di URL: disimpan di sessionStorage (lib/aktivasi.ts), PenjagaToken memeriksa ulang lewat cekTokenAction, aktifkanToken tetap memeriksa di server. e2e memastikan tidak ada "kode=" di URL mana pun. Ditutup di [005], dibuktikan diff dan grep.
- T-006 [SARAN] /kelas-anak dan / membaca lembaga lewat server/layanan/lembaga.ts (authorize "token.lihat" + milikLembaga dari scoped), menampilkan sisa kuota; 7 tes integrasi termasuk guru FORBIDDEN dan lembaga A tidak membaca kuota B. Ditutup di [006], dibuktikan diff.
- T-007 [SARAN] tombol mata kini di dalam kotak (pembungkus relative, input pr-12); lebar bidang sandi sama dengan Email di foto /masuk 1280 dan M6-2 375; e2e mengukurnya. Ditutup di [005], dibuktikan diff dan foto.
- T-008 [SARAN] db/koneksi.test.ts dilewati hanya bila sambungan gagal (dengan alasan), dan dilempar galat di CI; pnpm periksa kini unit 84 lulus 0 dilewati. Ditutup di [006], dibuktikan diff dan periksa.
- T-001 [WAJIB] laporan 002 kini menyebut apps/web/package.json beserta perubahan dependensinya. Ditutup di [003], dibuktikan diff.
- T-002 [SARAN] `samarkanKode` (4 karakter + "…") dipakai di audit token.failed; tes membuktikan kode utuh tidak tersimpan dan token gagal tetap berstatus baru. Ditutup di [003], dibuktikan diff.

## Catatan peninjauan

Satu baris per peninjauan, terbaru di atas: tanggal, rentang commit, hasil.

- 2026-12-07, 3cae2ef..3faeb89 ([000] catatan tinjauan, [005], [006]): pnpm periksa lolos, unit 84 lulus 0 dilewati, e2e 12 lulus 0 dilewati. T-004, T-006, T-007, T-008 ditutup dan dibuktikan diff; daftar Berkas laporan 005 dan 006 cocok dengan 20 berkas di commit. Perubahan Formulir.tsx dicek di foto /masuk 1280 dan M6-2 375: rapi, tanpa gulir menyamping. apps/web/scripts/foto-aktivasi.mjs hanya memakai token dan data lembaga palsu di DB lokal lalu menghapusnya. 0 WAJIB, 1 SARAN baru (T-009, untuk langkah 4).
- 2026-12-07, 52004a6..3cae2ef ([004]): pnpm periksa lolos (typecheck, cek:desain, test 46,9 dtk; unit 77 lulus 1 dilewati, e2e 10 lulus 0 dilewati, jadi masuk.spec.ts benar berjalan; jumlah ini kini dicetak scripts/periksa.mjs, diubah peninjau atas izin pemilik). Daftar Berkas laporan cocok dengan 34 berkas di commit. Perubahan TINJAUAN.md di [004] hanya catatan tinjauan sebelumnya yang ikut ter-commit, bukan tulisan agent. Diff komponen bersama (Formulir, Tombol, Umpan) aditif, token berhasil-muda ada. sessionStorage aktivasi dihapus setelah akun dibuat. Tidak ada `any`, `style`, atau `.only`; `test.skip` hanya bersyarat bila DB mati. Foto /aktivasi, /masuk, /lupa-sandi di 375 dan 1280 rapi, tanpa gulir menyamping. 0 WAJIB, 5 SARAN (T-004 sampai T-008). Langkah 2 diterima.
- 2026-12-07, dff10af..52004a6 ([000] catatan tinjauan, [003]): pnpm periksa lolos (74 tes lulus). T-001 dan T-002 ditutup dan dibuktikan diff; tes token.failed diperkuat, tidak ada tes dimatikan. Daftar Berkas laporan 003 cocok dengan commit. 0 temuan baru. Sisi server langkah 2 diterima; T-003 tetap terbuka untuk langkah 4.
- 2026-12-07, d36bf49..dff10af ([001], [002], tiga [000]): pnpm periksa dan lint lolos, tes integrasi jalan (PostgreSQL menyala). [001] diterima: foto /contoh/isi-rapor dan /contoh/kelas di 375 dan 1280 rapi, tanpa gulir menyamping; perubahan TabBagian.tsx (satu kelas relative) aman. apps/web/AGENTS.md di [001] tidak dilaporkan tapi itu berkas bawaan `next dev`, bukan temuan. [002]: matriks authorize cocok dengan tabel hak akses PRD, aktivasi token terkunci FOR UPDATE + update bersyarat, email diseragamkan huruf kecil. 1 WAJIB (laporan tidak lengkap), 2 SARAN.
