# 030 Semester aktif dan T-043 (L05-2)

Agent: backend-rapor + ui-rapor  |  Langkah PRD: 5  |  Rancangan: L05-2  |  Commit: [030]

## Tugas
Semester PAUD tidak punya tanggal pasti, jadi admin atau kepala satuan memilih semester aktif lewat satu tombol di A1 (bukan dihitung dari tanggal). Sekaligus menutup T-043: urutan authorize di `bacaCeklisAnak` dan tes kepemilikan kelas yang benar-benar menahan.

## Berkas
- apps/web/db/: schema.ts (kolom `academic_years.active_semester` smallint not null default 1 + check 1/2), migrations/0009_long_enchantress.sql
- apps/web/server/: layanan/akademik.ts (`SkemaAturSemesterAktif`, `aturSemesterAktif`, `semesterAktif` di `TahunAjaranTampil`), actions/akademik.ts (`aturSemesterAktifAction`), audit.ts (aksi `academic_year.set_active_semester`), layanan/ceklis.ts + ceklis.test.ts (T-043)
- apps/web/lib/semester.ts (semester dari kolom, bukan tanggal) + semester.test.ts dan tanggal.test.ts (salinan rancangan / `semesterAktif` di fixture)
- apps/web/app/kelas-anak/: page.tsx, tampilan.tsx, pindah-semester.tsx (baru); apps/web/messages/id.ts; apps/web/e2e/semester-aktif.spec.ts (baru)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 274, e2e 39, 0 dilewati).

## Keputusan yang diambil sendiri
- Kolom `active_semester` menyimpan NOMOR semester, bukan FK ke `semesters`: tepat dua semester per tahun ajaran, dan tahun ajaran lama otomatis bernilai 1 lewat default (tanpa migrasi data).
- Tombol Pindah semester hanya untuk `tahunAjaran.kelola` (admin, kepala satuan). Tap target 44px lewat `Tombol`; di laptop kembali ke baris kepala A1, di HP mendapat bilah sendiri tepat di bawah KepalaHP karena kepala A1 hanya untuk laptop.
- Umpan balik berhasil = dialog tertutup + `router.refresh()`. Kit belum punya Toast, jadi tidak dikarang komponen baru.
- Kalimat sub A1 tidak lagi menyebut tanggal selesai semester (semester tidak ditentukan tanggal): `TEKS.kelasAnak.sub` sekarang dua argumen.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- **T-043a tidak bisa diikuti harfiah.** Rancangan menulis "panggil `wajibBoleh(ctx, "ceklis.isi")` tanpa classId di awal". Itu membuat SEMUA guru ditolak: `authorize` mengembalikan FORBIDDEN "Kelas belum dipilih" untuk lingkup kelas tanpa classId (authorize.test.ts:189). Sudah dibuktikan: dengan bentuk harfiah, tes "ceklis per anak" L05-1 gagal (`expected false to be true`). Dipakai `wajibBoleh(ctx, "ceklis.isi", { classId: ctx.kelasGuru[0] })` di awal (memeriksa PERAN dulu, sebelum kueri), lalu penjaga, lalu `wajibBoleh` dengan classId hasil penjaga. Aturan "authorize lebih dulu" tetap terpenuhi.
- Bila peninjau tetap menginginkan bentuk harfiah, `authorize` harus meloloskan peran yang berhak dalam aksi berlingkup kelas tanpa classId — itu keputusan desain hak akses, bukan tugas ini.

## Berisiko
- **T-043b tidak terbukti menangkap mutasi.** Tes baru (kepala satuan lembaga B dengan classId kelas lembaga A, dan classId uuid acak, untuk `simpanSelCeklis` dan `bacaMatriksCeklis`) LULUS, tetapi uji mutasi menghapus KEDUA `wajibKelasTerlihat` dari kedua fungsi masih LULUS. Sebabnya: kelas lembaga lain tidak terlihat di bawah RLS/contekan lembaga, dan `classId` acak tidak punya semester maupun TP, sehingga keduanya sudah gagal sebagai VALIDATION. Penjaga kelas di sini tampak berlapis, bukan satu-satunya penahan; T-043b perlu dibaca ulang oleh peninjau.
- Migrasi 0009 mengubah tabel `academic_years` (kolom NOT NULL ber-default, aman untuk baris lama).

## Menutup butir tinjauan
- T-043a: dikerjakan dengan bentuk yang menyimpang (lihat di atas).
- T-043b: tes ditambahkan, tetapi uji mutasi belum membuktikannya.

## Belum selesai / langkah berikutnya
- L05-3 layar G3 (pilihan semester memakai `semester.nomor` dari `semesterBerjalan` sebagai bawaan), L05-4 antrean tanpa sinyal, L05-5 G2, L05-6 G1.
- T-005 (langkah 12) masih terbuka.

## Butuh keputusan
- T-043a: apakah bentuk `wajibBoleh(ctx, "ceklis.isi", { classId: ctx.kelasGuru[0] })` diterima sebagai "authorize lebih dulu", atau `authorize` sendiri yang diubah?
