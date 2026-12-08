# 022 T-033, T-034, dan layar A4 Impor dari Excel

Agent: ui-rapor | Langkah PRD: 4 | Rancangan: tidak ada | Commit: [022]

## Tugas
Butir Terbuka T-033 (dialog Atur guru) dan T-034 (penghitung sisa karakter, NISN 10 angka),
lalu sisa langkah 4 STATUS.md: A4 layar impor (A4 unggah + A4-P periksa). DESIGN.md 7.9, 5, 9.

## Berkas
- app/kelas-anak/[kelasId]/atur-guru.tsx (T-033); app/kelas-anak/[kelasId]/page.tsx (tautan Impor)
- components/ui/Formulir.tsx (T-034a); lib/batas.ts, server/layanan/{anak,impor}.ts, lib/impor/anak.ts
- app/kelas-anak/[kelasId]/anak/[anakId]/formulir.tsx; messages/id.ts
- app/impor/{page,impor}.tsx (baru); server/actions/impor.ts tidak diubah
- e2e/{kelas,impor}.spec.ts; lib/impor/anak.test.ts; server/layanan/anak.test.ts; scripts/foto-langkah4.mjs

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 210, e2e 35, 0 dilewati).
periksa-desain: foto a4-impor-unggah, a4p-impor-periksa, a3-identitas di 375 dan 1280 dibandingkan
dengan gambar A4/A4-P; tanpa gulir menyamping. 0 WAJIB.

## Keputusan yang diambil sendiri
- A4 satu rute tiga langkah (unggah, periksa, selesai) seperti gambar acuannya.
- Tombol langkah 1 "Periksa berkas": jumlah baris baru diketahui setelah berkas dibaca.
- Baris siap yang tidak tertampung sisa kuota tidak dikirim; jumlahnya disebut di catatan.
- Kelas tujuan dari SEMUA tahun ajaran; nama tahun ditampilkan bila lebih dari satu.
- Penghitung sisa karakter hanya bila maxLength >= 120 (SISA_KARAKTER_MIN_BATAS).
- NISN: BATAS.nisn 10 + POLA_NISN di Zod tambah/ubah, skema baris impor, dan pemeriksa Excel.
- Alasan baris bermasalah menyebut nama kolomnya ("Kolom Nama panggilan wajib diisi.").

## Menyimpang dari DESIGN.md atau PRD
- A4 tanpa StatusSimpan: tiga langkah dengan tombol berlabel hasil, bukan simpan otomatis.
- Menu HP admin belum punya Impor (DESIGN.md 6 menaruhnya di "Lainnya", lembar itu belum ada);
  jalan dari HP lewat keadaan kosong A2, dari laptop lewat tautan di kepala A2 dan menu samping.
- Gambar A4 menaruh judul kotak unggah di tengah; kit punya UnggahBerkas (rata kiri) dan itu dipakai.

## Berisiko
- T-034b mengubah aturan data: NISN lama yang bukan 10 angka harus diperbaiki sebelum A3 menyimpan.
  Tanpa migrasi; kolom tetap text.
- Baris impor ber-NISN salah kini ditandai di pratinjau, tidak lagi lolos ke basis data.

## Menutup butir tinjauan
- T-033: guru kelas hilang dari daftar pendamping + keterangan, centangnya terlepas (pilihWali);
  e2e kelas.spec.ts. Uji mutasi: tanpa perbaikan tes itu GAGAL, lalu dipulihkan.
- T-034: (a) hitungSisa null bila maks < 120, dibuktikan e2e NISN tanpa penghitung; (b) tes unit
  menolak "12345" dan "00123456789", menerima "0012345678", kosong tetap boleh.

## Sisa
- Langkah 4: A7 pengaturan, A8 naik kelompok, pasfoto (ditahan sampai rancangan enkripsi).
- Unduhan laporan baris bermasalah (gambar A4-P menyebutnya) belum dibuat. Butuh keputusan: tidak ada.
