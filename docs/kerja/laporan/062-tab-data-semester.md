# 062 Tab Data semester di G2 (L06-1 misi 8)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 8  |  Commit: [062]

## Tugas
Tab "Data semester" di layar anak (HP + laptop): ukuran badan, ketidakhadiran, tumbuh kembang K/C/B, peringatan rentang, kertas halaman 7, hitungan tab, satu StatusSimpan.

## Mengikuti
Gambar G2-D (HP dan laptop), DESIGN.md 7.9, rancangan L06-1 keputusan 6, 9, 10, 12, 13 dan "Syarat UI misi 7-9" butir 2, 4, 5.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/data-semester.tsx (baru: `FormDataSemester`, `KertasDataSemester`)
- .../layar.tsx (`TAB_DATA`, `tabAktif` sumber kebenaran, dua pengirim), .../page.tsx (`bacaIsianSemesterAnak`)
- .../aturan-isian.ts + .test.ts (`hitungDataSemester`, 32 tes), .../pengirim-isian.ts (mengekspor `nilai`)
- apps/web/messages/id.ts (kelompok `dataSemester`), apps/web/scripts/siapkan-foto.mjs, STATUS.md, rancangan

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 430 lulus, naik 2 dari 428; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]). ESLint pada berkas kode juga bersih. Berkas migrasi dan skema di daftar "berisiko" periksa berasal dari [055], tidak diubah di misi ini.

## Keputusan yang diambil sendiri
- `elemenAktif` hanya dicari bila tab bukan Data; chip HP tetap tampil di tab Data (`aktif={tabAktif}`).
- `pindahAnak` menunggu `selesaikan()` kedua pengirim; kolom tak terbaca menahan pindah, membuka tab Data, dan menampilkan Catatan yang hilang sendiri saat diperbaiki (`takTerurai()` dari ref).
- Peringatan rentang memakai tampilan galat kolom (merah, seperti gambar) tetapi angkanya tetap tersimpan; di kertas diberi ikon dan teks sr-only, bukan warna saja.
- Tiga kolom hari sebaris di semua lebar dengan satu "Dalam hari." di bawahnya (satuan per kolom tidak muat di 375 px).
- `siapkan-foto.mjs`: `--bersihkan` kini menghapus `growth_ratings` dan `semester_records` (tanpa itu gagal karena kunci asing).
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Berkas di luar daftar misi: aturan-isian(+tes), pengirim-isian, siapkan-foto.mjs (rancangan diperbarui).
- Gambar: tab Kokurikuler dan kotak narasi kokurikuler di kertas belum ada (L06-2); `KelompokBidang` memakai judul di garis bingkai (bawaan kit, gambar menaruhnya di dalam kartu).
## Berisiko
- Pada 1280 px, empat tab dengan judul elemen asli (panjang) membungkus ke dua baris (`TabBagian` memang `flex-wrap`); tidak ada gulir menyamping.
- K/C/B tidak bisa dikosongkan kembali dari layar (radio asli); hanya diganti. Huruf K/C/B ditulis di komponen, bukan di messages/id.ts (AGENTS 10); dirapikan di [063].
- G2 kini bergantung pada dua bacaan: galat baca data semester ikut menutup ceklis (Catatan bahaya). Belum ada tes e2e untuk tab ini (misi 9); yang teruji: aturan murni (unit) dan uji asap manual di bawah.
- Percobaan `siapkan-foto` pertama gagal (server dev belum hidup) dan meninggalkan satu lembaga palsu dan satu versi kurikulum di basis data pengembangan; keduanya sudah dihapus.

## Bukti
- Uji asap manual (Edge, 375 dan 1280) pada data palsu: isi berat, tinggi 1080, kepala, sakit, izin, dua butir; peringatan "1.080 cm ... misalnya 108" tampil, tab "5/10", StatusSimpan "Tersimpan otomatis", nilai sama sesudah muat ulang, tanpa gulir menyamping.
- Teks "abc" bertahan saat pindah tab elemen; "Anak berikutnya" tidak berpindah, tab Data terbuka, Catatan tampil; setelah "19" Catatan hilang dan layar berpindah; 19 tersimpan. Foto: docs/kerja/foto/data-semester-*.png (di luar git).
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
