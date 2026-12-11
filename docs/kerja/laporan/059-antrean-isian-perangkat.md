# 059 Antrean isian data semester di perangkat (L06-1 misi 5)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 5  |  Commit: [059]

## Tugas
Antrean isian data semester di HP (IndexedDB lewat Dexie, cadangan memori): satuannya satu bidang ukuran/hari atau satu butir tumbuh kembang, supaya isian tahan sinyal putus dan muat ulang.

## Mengikuti
Rancangan L06-1 keputusan 2, 7, 11. Aturan disalin dari `lib/ceklis/antrean-perangkat.ts` (terbaru menang; hapus hanya bila waktu DAN nilai masih yang dikirim, padanan T-046).

## Berkas
- apps/web/lib/semester/antrean-isian.ts (`bukaAntreanIsian`, `PerubahanIsian`, `kunciBidang`)
- apps/web/lib/semester/antrean-isian.test.ts (22 tes: perangkat dan memori)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 398 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]). Satu periksa penuh untuk [059] dan [060] sekaligus; keduanya berkas baru yang belum dipakai kode lain.

## Keputusan yang diambil sendiri
- Basis data Dexie TERPISAH (`erapor-semester`), tidak menambah versi `erapor-ceklis`: antrean ceklis yang teruji tidak disentuh (rancangan keputusan 11).
- Kunci isian = awalan jenis + nama: "u:berat" dan "t:<id butir>", supaya id butir tidak bisa bertabrakan dengan nama bidang.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.
## Berisiko
- Belum dipakai layar; tidak ada perilaku pengguna yang berubah. Antrean memori hilang saat halaman ditutup (sama dengan ceklis); peringatannya dipasang di pengirim React (misi 7).

## Bukti
- Tes menggigit: `masihYangDikirim` diganti `true` membuat tes "waktu sama tetapi nilai berbeda" gagal di kedua jenis penyimpanan.
- Tes urutan awalnya salah mengasumsikan urutan antar-jenis pada waktu sama (pengurut memutus seri dengan kunci); yang diperbaiki tesnya, perilaku kode sudah deterministik.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
