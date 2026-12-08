# 024 Tanggal WIB (T-037) dan skrip foto umum (T-038)

Agent: backend-rapor | Langkah PRD: 4 | Rancangan: tidak ada | Commit: [024]

## Tugas
Menutup dua SARAN tinjauan [023]: "hari ini" dihitung UTC di delapan tempat (T-037), dan skrip foto
per layar yang terus bertambah (T-038).
## Berkas
- lib/tanggal.ts (baru: hariIni, tanggalWib) + lib/tanggal.test.ts (baru, 6 tes)
- lib/semester.ts, lib/impor/anak.ts, server/layanan/{impor,lembaga}.ts
- app/impor/page.tsx, app/kelas-anak/page.tsx, app/kelas-anak/[kelasId]/anak/[anakId]/formulir.tsx
- apps/web/scripts/siapkan-foto.mjs (baru); scripts/foto-layar.mjs (opsi --penuh, --sesi)
- DIHAPUS: apps/web/scripts/{foto-aktivasi,foto-undangan,foto-tinjauan,foto-langkah4,siapkan-foto-a7,
  bersihkan-foto-a7,foto-a7-penuh}.mjs; .gitignore, package.json, AGENTS.md (perintah + aturan)
## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan; unit 226 lulus, e2e 37 lulus, 0 dilewati. Bukti skrip foto:
/kelas-anak --penuh dan /aktivasi/data --sesi terfoto 375 dan 1280, data palsu dihapus lagi.
## Keputusan yang diambil sendiri
- T-037 menyebut hariIni() dan tanggalWib(): perbandingan dengan kolom date memakai hariIni();
  timestamp (persetujuan, aktivasi token) jadi tanggal WIB lewat tanggalWib() di keTanggalIso.
  lib/impor/anak.ts:411/433, server/validasi.ts:17, akademik.ts:98 TIDAK diubah (kolom date, sesuai T-037).
- Opsi --sesi di foto-layar.mjs di luar bunyi T-038: M6-1/M6-2 dijaga sessionStorage, jadi tanpa
  --sesi skrip foto-aktivasi tidak bisa dihapus. --penuh menambah akhiran -penuh pada nama berkas.
- siapkan-foto menulis .cookie-foto, .foto-data.json (dasar --bersihkan), .sesi-foto.json (gitignore).
## Menyimpang dari rancangan atau PRD
- Tidak ada.
## Berisiko
- server/layanan/lembaga.ts: keTanggalIso memakai tanggal WIB, jadi tanggal persetujuan/aktivasi
  pukul 00.00-06.59 WIB bergeser satu hari ke depan (perbaikan, bukan galat). Tanpa migrasi.
- Tujuh skrip foto dihapus: foto layar kini lewat pnpm siapkan-foto lalu pnpm foto; layar baru
  dilarang menambah skrip sendiri. Tidak menyentuh db, authorize, scoped, components/ui, tokens.css.

## Menutup butir tinjauan
- T-037: lib/tanggal.ts (Intl en-CA, Asia/Jakarta), delapan tempat diganti, tes 2027-06-30T18:00:00Z
  menghasilkan "2027-07-01", juga lewat semesterBerjalan dan bacaBerkasImporAnak.
- T-038: siapkan-foto.mjs (lembaga, 3 akun, 2 token, undangan, tahun ajaran, 3 kelas, 8 anak,
  --bersihkan), --penuh di foto-layar.mjs, skrip per layar dihapus, baris coretan .gitignore dihapus.

## Sisa
- T-005 (batas percobaan token) tetap langkah 12; RLS sebelum langkah 5. Butuh keputusan: tidak ada.
