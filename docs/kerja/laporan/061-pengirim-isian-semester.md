# 061 Pengirim isian semester (L06-1 misi 7)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 7  |  Commit: [061]

## Tugas
Hook `usePengirimIsian` untuk tab Data semester di G2, aturan murninya, dan `SinkronCeklis` ikut mengirim antrean isian semester.

## Mengikuti
Rancangan L06-1 keputusan 7, 11, 14 dan "Syarat UI misi 7-9" butir 3, 4, 5. Padanan `ceklis/pengirim.ts` + `ceklis/antrean.ts`.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/aturan-isian.ts + aturan-isian.test.ts (30 tes)
- apps/web/app/kelas/[kelasId]/anak/[anakId]/pengirim-isian.ts (hook `usePengirimIsian`)
- apps/web/components/sinkron/SinkronCeklis.tsx (menambah jalur isian)
- docs/kerja/tugas/L06-1-data-semester-tumbuh-kembang.md (daftar misi 7, syarat UI 4), docs/kerja/STATUS.md

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 428 lulus, naik 30 dari 398; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]). Eslint pada keempat berkas kode juga bersih.

## Keputusan yang diambil sendiri
- `aturan-isian.ts` dipisah dari hook (tidak ada di daftar berkas rancangan): hook mengimpor server action, jadi tes yang mengimpornya menarik rantai DB/auth. Rancangan diperbarui.
- Semua yang datang dari antrean atau jawaban server disaring `enrollmentId`: kunci "u:berat" sama untuk setiap anak, dan antrean memuat banyak anak.
- Isi kolom pakai `teksInput` ("1080", "18,4"), BUKAN `formatAngka`: id-ID menulis "1.080", dan `uraiAngka` menolak titik ribuan, jadi kolom yang diisi dari server akan galat bila disentuh.
- Teks masuk antrean hanya bila terurai DAN berbeda dari nilai yang diketahui layar (tanpa itu, mengetuk kolom lalu keluar mengirim ulang nilai lama dengan cap baru). Galat merah baru tampil saat fokus lepas atau `selesaikan()`, tidak saat jeda 600 ms.
- Jawaban server untuk kolom yang sedang difokus DITUNDA (dicatat di `tersimpan`, dipasang saat fokus lepas bila guru tidak mengubahnya), tidak dibuang.
- `selesaikan()` false bila ada teks tak terbaca, apa pun jenis antreannya; hook menyediakan `takTerurai()` dari ref karena `adaGalat` di closure layar basi.
- `SinkronCeklis`: dua jalur memakai `Promise.allSettled`; jalur yang galat dianggap masih berisi (dicoba tiap 15 dtk). Nama komponen dan props tidak berubah, `lib/ceklis/*` tidak disentuh.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Dua berkas tambahan (aturan-isian + tesnya), lihat di atas.
## Berisiko
- Hook TIDAK punya tes unit (lingkungan `node`, tanpa DOM) dan belum dipakai layar; sambungannya baru dibuktikan e2e di [063]. Yang teruji unit hanya aturannya.
- Ketikan yang belum 600 ms lalu tab ditutup (tanpa fokus lepas) bisa hilang; pindah anak dan klik lain melewati fokus lepas, jadi aman.
- Isian yang dikirim SinkronCeklis saat layar terbuka tidak memperbarui `tersimpan` hook (sama dengan ceklis); dampaknya hanya pada pemulihan nilai saat ditolak.

## Bukti
- Uji gigit 12 mutasi pada aturan-isian.ts, semuanya membuat tes gagal, berkas dipulihkan: saringan anak (3 tempat), `sama` dihapus, penundaan fokus, lewati antre, usang tidak dicatat, tersimpan menulis layar, `teksInput` ke id-ID, `lewati` diabaikan, bobot keadaan terbalik, ditolak tidak kembali ke tersimpan.
- Tes menutup: berat anak lain tidak tampil di layar anak ini, jawaban anak lain diabaikan, kolom difokus ditunda, putaran balik teks-angka (0 sampai 9999,9).
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
