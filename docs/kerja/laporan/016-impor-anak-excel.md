# 016 Impor data anak dari Excel (F03, layar A4 dan A4-P)

Agent: backend-rapor  |  Langkah PRD: 4 (sisi server B)  |  Commit: [016]
Server B langkah 4: impor Excel (action `importStudents`). Templat unduhan, baca berkas di memori, validasi per baris, pratinjau sebelum simpan, simpan satu transaksi, batas kuota. Pasfoto TIDAK dikerjakan.

## Berkas
- lib/impor/anak.ts (baru): kontrak 23 kolom, templat .xlsx, pembaca berkas, validasi per baris
- server/layanan/impor.ts dan server/actions/impor.ts (baru): pratinjau, simpan, unduh templat
- server/audit.ts (aksi `student.import`), messages/id.ts (blok imporAnak), apps/web/package.json (+ xlsx 0.18.5)
- Tes: lib/impor/anak.test.ts (12), server/layanan/impor.test.ts (13)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test: unit 184 lulus 0 dilewati; e2e 21 lulus 0 dilewati. eslint bersih.
Target PRD terbukti di tes: 30 anak terimpor dalam 0,11 detik (batas 1 menit), 3 baris salah ditandai lalu dilewati.

## Keputusan yang diambil sendiri
- Berkas dibaca di memori, tidak ditulis ke disk atau MinIO; isi dibuang bersama Buffer setelah dibaca.
- Kelas bukan kolom berkas: dipilih di layar A4 (sesuai gambar A4), satu impor ke satu kelas.
- Templat: baris 1 judul, 2 keterangan, 3 contoh. Pembaca melewati baris 2-3 dari isinya, jadi admin tak perlu menghapusnya.
- Tanggal menerima sel bertipe tanggal Excel, YYYY-MM-DD, dan DD/MM/YYYY (urutan Indonesia, sesuai A4-P). 31/02 ditolak.
- Judul kolom menerima alias ("Nama", "Tgl Lahir", "JK"); kolom asing dilaporkan, tidak membatalkan impor.
- Berkas ditolak seluruhnya bila >5 MB, bukan .xlsx (diperiksa dari isi), kolom wajib hilang, 0 baris, atau >200 baris.
- Kuota kurang = tolak SEMUA (QUOTA_EXCEEDED), bukan simpan sebagian diam-diam; pratinjau sudah memberi `bisaDisimpan`.
- Audit `student.import` ditambahkan walau PRD tak mewajibkannya: satu impor menambah puluhan anak dan memakai kuota.

## Menyimpang dari PRD
- PRD menaruh impor di F02; saya di F03 karena kolomnya identitas murid (gambar A4 menulis F02). Perilaku tidak berubah.
- MinIO belum ada (keputusan STATUS.md 2026-12-07), jadi berkas asal tidak disimpan; PRD juga tidak memintanya.

## Berisiko
- audit_logs: aksi baru `student.import` (entity class, data {berkas, jumlah}). Tanpa tabel/kolom baru, tanpa migrasi.
- xlsx 0.18.5 dari npm. PRD minta "distribusi resmi SheetJS"; CDN SheetJS punya versi lebih baru, npm rilis resmi terakhir di sana. Bila ingin versi CDN, ganti sumber paketnya.
- Impor memakai kunci FOR UPDATE pada access_tokens seperti tambahAnak, jadi impor dan tambah manual berbaris. Tes kuota-kurang membuktikan tak ada baris setengah jadi.

## Menutup butir tinjauan
- T-022: laporan ini di bawah 40 baris dan "Hasil pnpm periksa" menyebut jumlah unit/e2e lulus dan dilewati dari keluaran periksa.

## Belum selesai / Butuh keputusan
- Belum: pasfoto (photo_key disiapkan, menunggu MinIO), layar A1-A6 (ui-rapor), unduhan laporan baris dilewati (catatan kaki A4-P; datanya sudah ada di pratinjau).
- Keputusan: urutan DD/MM saya pakai hari-bulan karena berkas asalnya Indonesia dan A4-P menampilkan 12/03/2021. Bila ingin MM/DD, satu fungsi `bacaTanggal` yang berubah.
