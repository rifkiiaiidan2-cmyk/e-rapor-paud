# 023 A7 Pengaturan lembaga dan T-035

Agent: ui-rapor | Langkah PRD: 4 | Rancangan: tidak ada | Commit: [023]

## Tugas
Butir Terbuka T-035 (a: kelas tahun ajaran berakhir ditolak; b: menu aktif + remah), lalu A7
Pengaturan lembaga (/pengaturan, laptop dan HP) sesuai DESIGN.md 7.9 dan gambar A7.
## Berkas
- app/pengaturan/{page,pengaturan}.tsx, components/ui/PilihSegmen.tsx, lib/lembaga.ts (baru)
- server/layanan/lembaga.ts (baca/ubahPengaturanLembaga) + lembaga.test.ts, server/actions/lembaga.ts
- server/layanan/impor.ts + impor.test.ts (T-035a), app/impor/{page,impor}.tsx (T-035a/T-035b)
- lib/batas.ts, server/validasi.ts, server/layanan/token.ts, app/(masuk)/aktivasi/data/formulir.tsx
- server/audit.ts, messages/id.ts, .env.example, .gitignore, e2e/pengaturan.spec.ts, scripts/*-foto-a7*
## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan; unit 220 lulus, e2e 37 lulus, 0 dilewati. Foto /pengaturan
375 dan 1280 tanpa gulir menyamping (docs/kerja/foto/pengaturan-penuh-*.png).
## Keputusan yang diambil sendiri
- Alamat memakai struktur M6: jalan + kelurahan + kecamatan; kota/provinsi DIBACA dari aktivasi.
  Gambar A7 memakai satu textarea alamat penuh; gambar kalah oleh data M6.
- NPSN satu sumber (POLA_NPSN) untuk M6, A7, dan server; kosong tetap boleh. Audit
  institution.update menyimpan NAMA kolom yang berubah, tanpa nilai.
- PilihSegmen (komponen baru, dicatat di DESIGN.md bagian 5) untuk ukuran kertas dan cara cetak.
- PROGRAM_PAUD/UKURAN_KERTAS di lib/lembaga.ts (modul server menarik pg ke bundel peramban);
  BATAS.batasRefleksiDigit = 2 agar cek:desain menerima Bidang angka.

## Menyimpang dari DESIGN.md atau PRD
- Tanpa tautan unduh perjanjian PDF (keputusan 8 Des): hanya "Disetujui <tanggal>". Panel token,
  kuota, dan perjanjian jadi bacaan (KartuLembut), bukan bidang nonaktif.

## Berisiko
- NPSN kini tepat 8 angka: NPSN lama yang bukan 8 angka ditolak saat A7 atau M6 disimpan. Tanpa
  migrasi; kolom tetap text.

## Menutup butir tinjauan
- T-035a: kelas impor dibatasi tahun ajaran yang belum berakhir di layar DAN server (pratinjau +
  simpan, VALIDATION), tes unit di impor.test.ts. T-035b: menu menandai /impor (kepala satuan
  /kelas-anak), remah mulai "Kelas dan anak / Impor / Periksa".

## Sisa
- A8 naik kelompok (ditunda), pasfoto (menunggu rancangan enkripsi). Butuh keputusan: tidak ada.
