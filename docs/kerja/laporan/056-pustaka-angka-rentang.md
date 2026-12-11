# 056 Pustaka angka dan rentang wajar (L06-1 misi 2)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 2  |  Commit: [056]

## Tugas
Fungsi murni untuk isian data semester: membaca angka berkoma, memeriksa rentang wajar (peringatan), dan teks galat/peringatannya.

## Mengikuti
Rancangan L06-1 keputusan 1, 6, 9, 10; rentang longgar dari jawaban pemilik produk 11 Des; contoh kalimat peringatan dari gambar G2-D.

## Berkas
- apps/web/lib/semester/angka.ts + angka.test.ts (`uraiAngka`, `uraiHari`, `formatAngka`, `UKURAN_MAKS`, `HARI_MAKS`)
- apps/web/lib/semester/rentang.ts + rentang.test.ts (`RENTANG_WAJAR`, `HARI_WAJAR_MAKS`, `periksaRentang`, `saranPerbaikan`)
- apps/web/lib/batas.ts (`angkaUkuran` 7, `hari` 3), apps/web/messages/id.ts (kelompok `dataSemester`)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 341 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]).

## Keputusan yang diambil sendiri
- "1.080" dan "1,080" DITOLAK (tiga desimal), bukan dibaca 1080 atau 1,08: titik ribuan Indonesia dan desimal tidak bisa dibedakan dengan aman. Guru mengetik 1080 tanpa titik seperti di gambar.
- `uraiHari("")` = 0 (kolom NOT NULL bawaan 0), berbeda dari `uraiAngka("")` = null (belum diisi).
- `saranPerbaikan` ("misalnya 108" di gambar G2-D) hanya untuk angka terlalu besar dan hanya pergeseran koma yang tepat satu desimal.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan menyebut `lib/batas.ts` berisi "BATAS hari/angka": yang masuk hanya panjang ketikan (`angkaUkuran`, `hari`) karena BATAS memang batas panjang isian; batas nilai (9999,9 dan 366) ada di angka.ts bersama pengurainya.
- `lib/semester/` berdampingan dengan `lib/semester.ts` (berkas lama). Keduanya tidak bentrok karena impor memakai `@/lib/semester/angka`; tidak ada `index.ts`.
## Berisiko
- Tidak ada perilaku pengguna yang berubah; belum ada yang memanggil pustaka ini (layar di misi 7, server di misi 3).

## Bukti
- Tes menggigit: tes `saranPerbaikan` menangkap saran "100" untuk 9999 cm (hasil bagi 99,99 dibulatkan diam-diam). Yang diperbaiki kodenya (saran harus pergeseran koma tepat), tesnya tidak dilonggarkan.
- Contoh gambar G2-D diuji persis: "1.080 cm di luar kewajaran. Periksa lagi, misalnya 108. Boleh tetap disimpan."
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
