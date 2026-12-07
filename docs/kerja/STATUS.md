# Status proyek

Satu halaman, selalu terkini. Diperbarui oleh agent di akhir SETIAP tugas (sebelum commit) dan oleh peninjau setelah meninjau. Maksimal 60 baris: ganti isinya, jangan menumpuk riwayat (riwayat ada di laporan/ dan git log).

Diperbarui: 2026-12-07, oleh: backend-rapor (laporan [014])

## Sekarang

- Langkah aktif: 4. Tahun ajaran, kelas, guru, anak (langkah 3 diterima)
- Sedang dikerjakan: sisi server A sudah selesai dan menunggu tinjauan; tampilan A1-A6 oleh ui-rapor; impor Excel sesi terpisah
- Tertahan: tidak ada. Terbuka: T-003 dan T-018 sudah dikerjakan di [014] (menunggu tinjauan), T-009 untuk langkah 4, T-005 untuk langkah 12.

## Urutan pembangunan (PRD, tab Spesifikasi teknis)

| No | Langkah | Fitur | Syarat selesai | Keadaan |
|---|---|---|---|---|
| 1 | Fondasi: monorepo, Next.js, Drizzle, Docker Compose, CI, kit desain terpasang | | `pnpm test` dan lint lulus di CI, /contoh/isi-rapor dan /contoh/kelas tampil | diterima |
| 2 | Masuk, aktivasi token dan isian awal PAUD (M0, M6), peran, undangan guru, `authorize`, buat token minimal | F01, F17 | Tes matriks hak akses lulus; token sekali pakai | diterima (002-006, 008). M3 dan M5 baru tampil, menunggu SMTP dan two-factor (langkah 12) |
| 3 | Template kurikulum: skema JSON, validator, impor, halaman pengelola | F04 | Contoh Data template terimpor dan pohonnya tampil | diterima (007, 009, 010). SARAN P3 (T-012..T-014) ditutup di 011, T-015 di 012; menunggu tinjauan |
| 4 | Tahun ajaran, semester, kelas, guru, anak, identitas, impor Excel, batas kuota | F02, F03, F17 | Impor 30 anak < 1 menit, baris salah ditandai, kuota tidak terlampaui | dikerjakan (014: server A, skema, kuota, T-003, T-018). Sisa: impor Excel, tampilan, pasfoto |
| 5 | Ceklis kelas di HP dan laptop, simpan otomatis, antrean tanpa sinyal | F05, F06 | Tes ujung ke ujung tanpa sinyal lalu tersinkron lulus | belum |
| 6 | Data semester, kokurikuler, tumbuh kembang | F07, F08 | Isian tersimpan, peringatan rentang tampil | belum |
| 7 | Bank narasi, penyusunan narasi, ganti dan edit kalimat | F09, F10, F12 | Semua tes unit algoritma lulus | belum |
| 8 | Anti-kembar, pengajuan, persetujuan, status, log audit | F11, F13, F19 | Paragraf kembar menahan pengajuan (tes e2e) | belum |
| 9 | Cetak halaman 1–7, antrean, unduhan, lembar isian kosong | F14 | Gambar acuan disetujui pemilik produk, 15 anak < 60 detik | belum |
| 10 | Tautan orang tua, PIN, refleksi | F15, F16 | Kunci setelah 5 PIN salah, refleksi tercetak di hal. 7 | belum |
| 11 | Dasbor super admin: daftar token, tambah kuota, pantau lembaga (P1, P2) | F17, F18 | Token, batas kuota, dan tambah kuota lulus tes | belum |
| 12 | Pengerasan keamanan, uji beban, staging pilot | | k6 lulus, staging berisi data palsu siap demo | belum |

Keadaan: belum, dikerjakan, selesai (menunggu tinjauan), diterima (sudah ditinjau).

## Keputusan yang sudah diambil

- 2026-12-07 Tampilan: arah "Lembar Resmi", kit di docs/desain/DESIGN.md. Tailwind v4, lucide-react, Source Sans 3 + Source Serif 4.
- 2026-12-07 Gambar 73 layar di docs/desain/layar/ (INDEKS.md). Kode layar M/G/K/A/O/P/C/X.
- 2026-12-07 Model akses: token per PAUD + kuota anak, dibuat super admin. TIDAK ada tagihan, pembayaran, atau invoice di aplikasi (PRD bagian Model bisnis).
- 2026-12-07 Susunan TP buku boleh dipakai (buku milik lembaga).
- 2026-12-07 Fondasi: Next 16.5, React 19.3, Tailwind 4.3, Drizzle 0.45, Vitest 5.1, Playwright 1.65, TS 5.9 (bukan 7.x). Skrip lewat Node (.mjs) agar jalan di PowerShell dan Git Bash.
- 2026-12-07 Kuota (dijawab pemilik produk, PRD menyusul): anak lulus atau keluar tidak mengembalikan kuota; anak dihapus karena salah input mengembalikan kuota, TAPI hapus salah input hanya diizinkan selama rapor anak itu belum pernah dicetak (map fisik belum terpakai). Setelah pernah dicetak, anak hanya bisa ditandai keluar dan tetap dihitung. Rumus kuota terpakai tetap `deleted_at is null`; aturan ini dijaga di aksi hapus (langkah 4, dites).
- 2026-12-07 Lembar isian kosong untuk tulis tangan: PERLU, dikerjakan sebagai tambahan langkah 9 memakai mesin cetak yang sama. Jangan dikerjakan sebelum langkah 9.
- 2026-12-07 MinIO: ditunda. Langkah 2 dan 3 tidak menyimpan berkas, jadi tidak butuh MinIO. Cari gambar pengganti di awal langkah 4 (pasfoto, impor Excel); `profiles: ["minio"]` di docker-compose dibiarkan.
- 2026-12-07 Web tidak jadi layanan Docker Compose dulu: cukup `pnpm dev`. Dockerfile web dan worker dibuat di langkah 12 (staging).
- 2026-12-07 Server langkah 2 (laporan 002): Better Auth 1.7 + plugin organization, peran lembaga `admin`/`kepala_satuan`/`guru` di `member.role` berkoma, super admin dari SUPER_ADMIN_EMAILS. Akun pertama = `admin,kepala_satuan`. 11 tabel + migrasi 0000_awal. `authorize` 17 aksi, `scoped` wajib. Token sekali pakai diuji (termasuk dua aktivasi bersamaan). Undangan guru 7 hari, tautan dikembalikan (belum ada SMTP).
- 2026-12-07 Layar langkah 2 (laporan 004, dirapikan di 005): isian M6-1 DAN kode token disimpan di sessionStorage sampai akun dibuat (token baru terpakai di M6-2). Kode token tidak pernah dibawa di URL; /aktivasi/data dan /aktivasi/akun memeriksanya lewat cekTokenAction di PenjagaToken, dan aktifkanToken memeriksa ulang di server. M4 hanya mengganti lembaga aktif dan menu; hak akses tetap dari seluruh peran akun di server. Beranda: kepala/admin ke /kelas-anak, guru ke /.
- 2026-12-07 Halaman tidak membaca tabel sendiri (laporan 006): nama lembaga dan kuota lewat `server/layanan/lembaga.ts` (`bacaNamaLembaga`, `bacaRingkasLembaga`) yang memanggil `authorize` dan `scoped`. /kelas-anak memakai aksi `token.lihat` dan menampilkan `sisa`, bukan `total`. Tes koneksi PostgreSQL (`db/koneksi.test.ts`) hanya dilewati bila sambungan gagal; di CI kegagalan sambungan = tes gagal.
- 2026-12-07 Kurikulum (laporan 007): tabel curriculum_versions + curriculum_nodes GLOBAL (tanpa institution_id), dijaga authorize("kurikulum.kelola"). Versi baru langsung aktif dan yang lama diarsip; kode template yang sudah diimpor ditolak CONFLICT. Validator (lib/kurikulum/) menolak kode ganda, sub-elemen tanpa TP, judul kosong; teks TP ganda DITERIMA (3.D.I TP 4 dan 5). "Dipakai N lembaga" baru diisi di langkah 4 dari academic_years.
- 2026-12-07 T-016 (laporan 013): pendaftaran lewat HTTP dimatikan (`disableSignUp`). Akun hanya lahir dari aktivasi token, tautan undangan (`daftarLewatUndangan`: satu transaksi, FOR UPDATE, audit `invitation.accept`), atau skrip `pnpm buat-pengelola <email>` yang hanya menerima email di SUPER_ADMIN_EMAILS. `e2e/akun.spec.ts` membuktikan endpoint menolak 400 EMAIL_PASSWORD_SIGN_UP_DISABLED; uji mutasi (disableSignUp false) membuat tes itu gagal. e2e kurikulum kini membuat akun pengelola di DB lalu menghapusnya.
- 2026-12-07 Admin lembaga TIDAK mengisi ceklis, data semester, narasi, atau mengajukan rapor. Sudah tertulis di tabel hak akses Spesifikasi teknis (kolom Admin: Tidak), jadi bukan pertanyaan terbuka. Akun pertama tetap bisa karena juga memegang kepala_satuan.
- 2026-12-07 T-010 (laporan 008): isian M6-1 dibaca PenjagaToken lalu dioper ke FormAkun sebagai prop (bukan useSyncExternalStore), dan /undangan/<id> membaca undangan lewat `bacaUndanganUntukLayar` di server/layanan/undangan.ts yang juga memeriksa 7 hari, sehingga tidak ada setState di badan effect dan tidak ada Date.now() saat render.
- 2026-12-07 Kurikulum T-011 (laporan 009): kunci asing curriculum_nodes (version_id, parent_id) memakai ON DELETE restrict lewat migrasi 0002; versi hanya diarsip, tidak dihapus. Aturan untuk langkah 5+: setiap FK baru yang menunjuk curriculum_nodes juga restrict.
- 2026-12-07 Halaman P3 (laporan 010; ditutup di 011): tabel versi di atas, pohon dilipat per elemen (<details> asli) di tengah, formulir impor di bawah dengan satu Tombol utama; kepala layar tanpa tombol karena Dialog Radix belum ada di kit. UnggahBerkas masuk kit (tabel DESIGN.md 5). Di [011]: daftar versi memakai TabelData hanya di laptop dan `BarisDaftar` (komponen baru, DESIGN.md 5 dan 7.8) di HP; tautan "Impor versi baru (JSON)" di kanan KepalaLaptop menuju #impor; pohon memakai chevron `group-open:rotate-90`; menu pengelola memakai Layers dan Library. Di [012]: `.env` tinggal di AKAR repo dan dimuat next.config.mjs lewat `loadEnvConfig` (forceReload), apps/web/.env dihapus, e2e/kurikulum.spec.ts menggantikan scripts/foto-kurikulum.mjs, CI mengisi SUPER_ADMIN_EMAILS palsu, dan `expect.timeout` Playwright 15 detik karena periksa dingin (bukan tes baru).
- 2026-12-07 Pemilik produk: "Tahun ajaran berjalan" TIDAK diisi saat aktivasi (M6-1 tetap seperti sekarang). Admin lembaga/kepala satuan membuat tahun ajaran dan memilih versi kurikulum di A6 (langkah 4); M6-3 menampilkannya sebagai butir langkah.
- 2026-12-07 Pemilik produk: tombol Buat kelas, Masukkan anak, Undang guru di M6-3 tetap tampil nonaktif dengan catatan, lalu disambungkan ke layarnya begitu layar itu dibangun di langkah 4.

- 2026-12-07 Langkah 4 server A (laporan 014): tabel academic_years, semesters, classes, class_teachers, students, enrollments (migrasi 0003). Tahun ajaran dibuat admin/kepala di A6 dan MEMILIH versi kurikulum (FK restrict); dua semester lahir bersamanya. Wali kelas = class_teachers (guru pertama = wali, boleh lebih dari satu). PRD menulis students.class_id, dipakai enrollments per tahun ajaran supaya riwayat kelas tidak tertimpa. students.printed_at ditambahkan (di luar PRD) sebagai syarat aturan hapus; diisi aksi cetak di langkah 9. Kuota terpakai = count(students) deleted_at is null; tambahAnak memeriksa kuota dalam satu transaksi dengan kunci FOR UPDATE pada access_tokens. T-003: wajibKelasTerlihat (async) memeriksa classes.institution_id untuk SEMUA peran, sesi mengisi kelasGuru dari class_teachers. authorize jadi 23 aksi.

## Butuh keputusan pemilik produk

- Wali kelas: apakah memang boleh lebih dari satu guru per kelas (sekarang begitu, guru pertama tampil sebagai wali)?
- Hapus anak salah input: anak yang rapornya sudah dicetak di tahun ajaran lalu dan salah input lagi di tahun berjalan — sekarang ditolak untuk semua keadaan. Apakah boleh dihapus bila rapor tahun berjalan belum dicetak?

## Data yang belum siap

- (Sudah siap) Teks seluruh TP ada di packages/curriculum/buku-lacp-paud-2025.json: 266 TP, 45 sub-elemen. Baca README di folder itu.
- Bank narasi baru draf; isi final disusun bersama praktisi PAUD sebelum langkah 7 dianggap selesai.
