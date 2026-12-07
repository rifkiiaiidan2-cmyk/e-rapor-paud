# 014 Tahun ajaran, semester, kelas, wali kelas, dan data anak

Agent: backend-rapor  |  Langkah PRD: 4 (sisi server A)  |  Commit: [014]
Server A langkah 4: F02 (tahun ajaran + versi kurikulum, 2 semester, kelas, guru), F03 (identitas murid), F17 (kuota dan aturan hapus anak). Impor Excel dan tampilan TIDAK dikerjakan. Sekaligus T-003 dan T-018.

## Berkas
- db/schema.ts + db/migrations/0003_late_morg.sql (baru): academic_years, semesters, classes, class_teachers, students, enrollments
- server/layanan/{akademik,anak,validasi}.ts dan server/actions/{akademik,anak}.ts (baru)
- server/scoped.ts (T-003), sesi.ts (kelasGuru dari class_teachers), authorize.ts (5 aksi), layanan/token.ts (kuota terpakai dari students)
- messages/id.ts (17 teks galat), db/uji.ts (kosongkanDb + 6 perkakas uji), scripts/buat-pengelola.mjs (T-018)
- Tes: layanan/akademik.test.ts (9), layanan/anak.test.ts (12), scoped.test.ts (5 baru), authorize.test.ts (matriks 23 aksi)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test: unit 149 lulus 0 dilewati; e2e 21 lulus 0 dilewati.

## Keputusan yang diambil sendiri
- Tahun ajaran TIDAK diisi saat aktivasi (keputusan pemilik produk di STATUS.md): dibuat admin/kepala satuan, versi kurikulum dipilih di situ (curriculum_version_id, restrict seperti T-011). Dua semester lahir bersamanya; bila tanggal semester tidak dikirim, rentang dibagi dua sama panjang.
- Wali kelas = penugasan class_teachers (PRD tidak punya kolom wali); guru pertama = wali, satu kelas boleh beberapa guru. Hapus anak ditolak begitu rapor pernah dicetak; jalan benar setelahnya enrollments.status keluar/lulus.
- authorize: kelas.baca/anak.baca berlingkup LEMBAGA, karena daftar kelas dibuka guru tanpa classId; penyaringan per kelas wajib lewat wajibKelasTerlihat.
## Menyimpang dari PRD
- students.printed_at tidak ada di PRD; perlu karena syarat aturan hapus adalah "rapor belum pernah dicetak", sedangkan reports/print_jobs baru ada di langkah 8-9. Diisi aksi cetak nanti.
- PRD menulis students.class_id; dipakai enrollments(student_id, academic_year_id) supaya riwayat kelas per tahun ajaran tidak tertimpa (juga prasyarat F21).

## Berisiko
- Tabel baru: academic_years, semesters, classes, class_teachers, students, enrollments; semua berkolom institution_id kecuali class_teachers (dijaga lewat join classes).
- Otorisasi: aksi baru tahunAjaran.kelola/kelas.kelola/anak.kelola (admin+kepala), tahunAjaran.baca/kelas.baca/anak.baca (semua peran lembaga).
- wajibKelasTerlihat sekarang async dan menanyakan classes.institution_id untuk SEMUA peran; guru tetap dibatasi kelasGuru.
- tambahAnak: kuota diperiksa dalam satu transaksi dengan insert dan baris access_tokens dikunci FOR UPDATE. Kuota terpakai = count(students) dengan deleted_at is null.
- hapusAnak menulis audit student.delete (tidak ada di daftar wajib PRD; dipilih karena mengembalikan kuota) dan membuang baris enrollments anak itu.

## Menutup butir tinjauan
- T-003: kepemilikan kelas diperiksa untuk SEMUA peran; sesi mengisi kelasGuru dari class_teachers; admin/kepala lembaga A memakai kelas lembaga B ditolak (5 tes).
- T-018: --sandi dihapus dan ditolak bila dikirim; sandi dari SANDI_PENGELOLA atau isian tanpa gema; minimum 8 karakter; tidak dicetak.

## Belum selesai
- Impor Excel, pasfoto (photo_key disiapkan, unggah menunggu MinIO), pindah kelas, halaman A1-A6.
## Butuh keputusan
- Wali kelas saya anggap class_teachers (boleh lebih dari satu guru; yang pertama jadi wali). Konfirmasi bila pemilik produk ingin tepat satu wali per kelas.
- Hapus anak menuntut "rapor belum pernah dicetak" untuk SEMUA tahun ajarannya. Anak yang rapornya sudah dicetak tahun lalu tapi salah input di tahun berjalan: belum dijawab PRD, saya tolak.
