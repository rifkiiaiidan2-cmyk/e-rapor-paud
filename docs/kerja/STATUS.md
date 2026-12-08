# Status proyek

Satu halaman, selalu terkini. Diperbarui oleh agent di akhir SETIAP tugas (sebelum commit) dan oleh peninjau setelah meninjau. Maksimal 60 baris: ganti isinya, jangan menumpuk riwayat (riwayat ada di laporan/ dan git log).

Diperbarui: 2026-12-08, oleh: backend-rapor (laporan 020)

## Sekarang

- Langkah aktif: 4. Tahun ajaran, kelas, guru, anak (langkah 3 diterima)
- Sedang dikerjakan: T-025..T-030 menunggu tinjauan (laporan 019); T-031 (batas panjang semua kolom isian) dan T-028 ditutup di laporan 020. Berikutnya: A3 identitas anak, A4 layar impor, A7, A8, pasfoto. Terbuka juga: T-005 (langkah 12).

## Urutan pembangunan (PRD, tab Spesifikasi teknis)

| No | Langkah | Fitur | Syarat selesai | Keadaan |
|---|---|---|---|---|
| 1 | Fondasi: monorepo, Next.js, Drizzle, Docker Compose, CI, kit desain terpasang | | `pnpm test` dan lint lulus di CI, /contoh/isi-rapor dan /contoh/kelas tampil | diterima |
| 2 | Masuk, aktivasi token dan isian awal PAUD (M0, M6), peran, undangan guru, `authorize`, buat token minimal | F01, F17 | Tes matriks hak akses lulus; token sekali pakai | diterima (002-006, 008). M3 dan M5 baru tampil, menunggu SMTP dan two-factor (langkah 12) |
| 3 | Template kurikulum: skema JSON, validator, impor, halaman pengelola | F04 | Contoh Data template terimpor dan pohonnya tampil | diterima (007, 009, 010). SARAN P3 (T-012..T-014) ditutup di 011, T-015 di 012; menunggu tinjauan |
| 4 | Tahun ajaran, semester, kelas, guru, anak, identitas, impor Excel, batas kuota | F02, F03, F17 | Impor 30 anak < 1 menit, baris salah ditandai, kuota tidak terlampaui | dikerjakan (014-016 server, 30 anak 0,11 dtk; 018 layar A1, A2, A5, A6 + M6-3; 019 menutup T-025..T-030). Sisa: A3 identitas, A4 layar impor, A7, A8, pasfoto |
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
- 2026-12-07 Model akses: token per PAUD + kuota anak, dibuat super admin. TIDAK ada tagihan, pembayaran, atau invoice di aplikasi (PRD bagian Model bisnis).
- 2026-12-07 Fondasi: Next 16.5, React 19.3, Tailwind 4.3, Drizzle 0.45, Vitest 5.1, Playwright 1.65, TS 5.9 (bukan 7.x). Skrip lewat Node (.mjs) agar jalan di PowerShell dan Git Bash.
- 2026-12-07 Kuota (dijawab pemilik produk, PRD menyusul): anak lulus atau keluar tidak mengembalikan kuota; anak dihapus karena salah input mengembalikan kuota, TAPI hapus salah input hanya diizinkan selama rapor anak itu belum pernah dicetak (map fisik belum terpakai). Setelah pernah dicetak, anak hanya bisa ditandai keluar dan tetap dihitung. Rumus kuota terpakai tetap `deleted_at is null`; aturan ini dijaga di aksi hapus (langkah 4, dites).
- 2026-12-07 Lembar isian kosong untuk tulis tangan: PERLU, dikerjakan sebagai tambahan langkah 9 memakai mesin cetak yang sama. Jangan dikerjakan sebelum langkah 9.
- 2026-12-07 MinIO: ditunda. Langkah 2 dan 3 tidak menyimpan berkas, jadi tidak butuh MinIO. Cari gambar pengganti di awal langkah 4 (pasfoto, impor Excel); `profiles: ["minio"]` di docker-compose dibiarkan.
- 2026-12-07 Web tidak jadi layanan Docker Compose dulu: cukup `pnpm dev`. Dockerfile web dan worker dibuat di langkah 12 (staging).
- 2026-12-07 Server langkah 2 (laporan 002): Better Auth 1.7 + plugin organization, peran lembaga `admin`/`kepala_satuan`/`guru` di `member.role` berkoma, super admin dari SUPER_ADMIN_EMAILS. Akun pertama = `admin,kepala_satuan`. 11 tabel + migrasi 0000_awal. `authorize` 17 aksi, `scoped` wajib. Token sekali pakai diuji (termasuk dua aktivasi bersamaan). Undangan guru 7 hari, tautan dikembalikan (belum ada SMTP).
- 2026-12-07 Halaman tidak membaca tabel sendiri (laporan 006): nama lembaga dan kuota lewat `server/layanan/lembaga.ts` (`bacaNamaLembaga`, `bacaRingkasLembaga`) yang memanggil `authorize` dan `scoped`. /kelas-anak memakai aksi `token.lihat` dan menampilkan `sisa`, bukan `total`. Tes koneksi PostgreSQL (`db/koneksi.test.ts`) hanya dilewati bila sambungan gagal; di CI kegagalan sambungan = tes gagal.
- 2026-12-07 Kurikulum (laporan 007): tabel curriculum_versions + curriculum_nodes GLOBAL (tanpa institution_id), dijaga authorize("kurikulum.kelola"). Versi baru langsung aktif dan yang lama diarsip; kode template yang sudah diimpor ditolak CONFLICT. Validator (lib/kurikulum/) menolak kode ganda, sub-elemen tanpa TP, judul kosong; teks TP ganda DITERIMA (3.D.I TP 4 dan 5). "Dipakai N lembaga" baru diisi di langkah 4 dari academic_years.
- 2026-12-07 T-016 (laporan 013): pendaftaran lewat HTTP dimatikan (`disableSignUp`). Akun hanya lahir dari aktivasi token, tautan undangan (`daftarLewatUndangan`: satu transaksi, FOR UPDATE, audit `invitation.accept`), atau skrip `pnpm buat-pengelola <email>` yang hanya menerima email di SUPER_ADMIN_EMAILS. `e2e/akun.spec.ts` membuktikan endpoint menolak 400 EMAIL_PASSWORD_SIGN_UP_DISABLED; uji mutasi (disableSignUp false) membuat tes itu gagal. e2e kurikulum kini membuat akun pengelola di DB lalu menghapusnya.
- 2026-12-07 Kurikulum T-011 (laporan 009): kunci asing curriculum_nodes (version_id, parent_id) memakai ON DELETE restrict lewat migrasi 0002; versi hanya diarsip, tidak dihapus. Aturan untuk langkah 5+: setiap FK baru yang menunjuk curriculum_nodes juga restrict.
- 2026-12-07 Pemilik produk: "Tahun ajaran berjalan" TIDAK diisi saat aktivasi (M6-1 tetap seperti sekarang). Admin lembaga/kepala satuan membuat tahun ajaran dan memilih versi kurikulum di A6 (langkah 4); M6-3 menampilkannya sebagai butir langkah.
- 2026-12-07 Pemilik produk: tombol Buat kelas, Masukkan anak, Undang guru di M6-3 tetap tampil nonaktif dengan catatan, lalu disambungkan ke layarnya begitu layar itu dibangun di langkah 4.
- 2026-12-07 Langkah 4 server A (laporan 014): tabel academic_years, semesters, classes, class_teachers, students, enrollments (migrasi 0003). Tahun ajaran dibuat admin/kepala di A6 dan MEMILIH versi kurikulum (FK restrict); dua semester lahir bersamanya. Wali kelas = class_teachers (lihat T-020 di bawah). PRD menulis students.class_id, dipakai enrollments per tahun ajaran supaya riwayat kelas tidak tertimpa. students.printed_at ditambahkan (di luar PRD) sebagai syarat aturan hapus; diisi aksi cetak di langkah 9. Kuota terpakai = count(students) deleted_at is null; tambahAnak memeriksa kuota dalam satu transaksi dengan kunci FOR UPDATE pada access_tokens. T-003: wajibKelasTerlihat (async) memeriksa classes.institution_id untuk SEMUA peran, sesi mengisi kelasGuru dari class_teachers. authorize jadi 23 aksi.
- 2026-12-08 Pemilik produk: tepat SATU wali kelas per kelas (namanya di rapor); guru lain di kelas itu pendamping dengan hak isi yang sama. Anak yang rapornya pernah dicetak (tahun ajaran mana pun) tidak boleh dihapus walau salah input; perbaiki datanya atau tandai keluar. Kuota tetap terhitung.
- 2026-12-08 T-019/T-020/T-021 (laporan 015): guru membaca anak hanya lewat `wajibAnakTerlihat` di scoped.ts (anak di luar kelas tugasnya = FORBIDDEN, juga untuk ubah, hapus, tandai keadaan). class_teachers.role = 'wali'|'pendamping' dengan indeks unik parsial (class_id) WHERE role='wali'; aturWaliKelas menerima waliUserId + pendampingUserIds; KelasTampil memakai `wali` dan `guru`, bukan urutan baris. Migrasi 0004 mengubah FK semesters/classes/enrollments ke academic_years jadi restrict, dan `hapusTahunAjaran` menolak CONFLICT bila sudah punya kelas.
- 2026-12-08 Layar langkah 4 (laporan 018): kit mendapat `Dialog` (Radix, ragam tengah/bawah/penuh), `KartuLembut`, `BilahKuota`, dan `BidangTanggal` (ketikan dd/mm/yyyy, nilai ISO; pengganti <input type="date"> yang berbahasa Inggris). M6-3 hanya tampil bila lembaga BELUM punya tahun ajaran; begitu ada, A1 yang tampil. Buat kelas = dialog dua bidang di A1 (buatKelasAction). A6 memakai layanan baca baru `daftarKurikulumUntukLembaga` (hak tahunAjaran.kelola, bukan kurikulum.kelola). "Kemajuan rapor" A1 berisi "Belum ada rapor" sampai tabel reports ada. Batas pengajuan di A6 tampil NONAKTIF karena academic_years belum punya kolomnya.
- 2026-12-08 T-023/T-024 (laporan 017): `xlsx` dari tarball resmi SheetJS `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (npm berhenti di 0.18.5, tanpa fix GHSA-4r6h-8v6p-xvw6 dan GHSA-5pgg-2g8v-p4x9); lock menyimpan sha512-nya, dan `pnpm install` kini butuh cdn.sheetjs.com. `experimental.serverActions.bodySizeLimit` = "7mb" untuk base64 berkas 5 MB (~6,68 MB); batas sebenarnya tetap di `uraiBerkas`.
- 2026-12-08 Pemilik produk: bidang "Batas guru mengajukan rapor" DIBUANG dari A6 (T-030). Tidak ada tenggat pengajuan di aplikasi; jangan tambah kolom batas pengajuan di academic_years/semesters. Gambar A6 yang masih memuatnya kalah oleh keputusan ini.
- 2026-12-08 T-025 (laporan 019): undangan membawa kelas + peran lewat tabel pendamping `invitation_classes` (PK invitation_id, FK classes restrict, role wali/pendamping), BUKAN kolom baru di tabel invitation Better Auth (dijaga db/skema-better-auth.test.ts). `undangGuru` menolak wali bila kelas sudah berwali (CONFLICT); saat diterima, guru masuk class_teachers dalam transaksi yang sama, dan bila wali keburu terisi ia turun jadi pendamping + audit. Penugasan guru yang sudah anggota lewat dialog "Atur guru kelas" di A2 (T-026). Daftar kelas A1 urut kelompok usia lalu nama.
- 2026-12-08 T-031 dan T-028 (laporan 020): `apps/web/lib/batas.ts` memuat objek `BATAS`, satu sumber angka batas untuk Zod DAN `maxLength` layar. `BATAS.sandi` tetap 200 (bukan 128) karena Zod memang 200. `scripts/cek-desain.mjs` kini memeriksa per TAG: `<Bidang>`, `<BidangSandi>`, `<BidangPanjang>`, `<textarea>`, dan `<input>` teks tanpa `maxLength` = galat (date/hidden/radio/checkbox/file dikecualikan), jadi layar baru wajib memasangnya. Penghitung sisa karakter muncul hanya saat sisa < 20 (`TEKS.umum`). Panjang kolom database tidak diubah. `daftarKurikulumUntukLembaga` diperbaiki: versi aktif didahulukan (`orderBy` dua kunci).

## Butuh keputusan pemilik produk
- (kosong)

## Data yang belum siap
- (Sudah siap) Teks seluruh TP ada di packages/curriculum/buku-lacp-paud-2025.json: 266 TP, 45 sub-elemen. Baca README di folder itu.
- Bank narasi baru draf; isi final disusun bersama praktisi PAUD sebelum langkah 7 dianggap selesai.
