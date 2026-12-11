# 060 Pengiriman antrean isian ke server (L06-1 misi 6)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 6  |  Commit: [060]

## Tugas
`kirimSemuaIsian`: mengirim isi antrean isian ke server per kelompok (satu kelas + satu semester, paling banyak 200), menghapus hanya yang diterima, dengan kunci kiriman serentak.

## Mengikuti
Rancangan L06-1 keputusan 11 (direvisi: kunci sendiri, pengirim disuntikkan). Padanan `lib/ceklis/kirim-antrean.ts`.

## Berkas
- apps/web/lib/semester/kirim-isian.ts (`kelompokkanIsian`, `keInputServer`, `kirimSemuaIsian`, `denganKunciKirimIsian`)
- apps/web/lib/semester/kirim-isian.test.ts (12 tes)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 398 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]). Satu periksa penuh untuk [059] dan [060] sekaligus.

## Keputusan yang diambil sendiri
- Penghubung ke server DISUNTIKKAN (`PengirimServer`), bukan diimpor: tes unit tidak menarik rantai server action, dan aksi `simpanIsianSemesterAction` baru dipasang di pengirim React (misi 7).
- Kunci kirim sendiri (`denganKunciKirimIsian`), bukan `denganKunciKirim` ceklis: antreannya terpisah dan `lib/ceklis/*` dilarang disentuh. Akibatnya kiriman isian dan kiriman ceklis boleh berjalan bersamaan (dua permintaan berbeda ke dua tabel berbeda).
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan awal menyebut kunci kirim dipakai bersama; direvisi di rancangan (keputusan 11) dengan alasan di atas.
## Berisiko
- Belum dipakai layar; tidak ada perilaku pengguna yang berubah.

## Bukti
- Tes menggigit: (A) `rantaiKirim.then(kerja)` diganti `kerja()` membuat tes "dua pemicu serentak" gagal; (B) menghapus isian saat server `ok:false` membuat tes "server menolak seluruhnya" gagal. Keduanya dipulihkan (diff identik).
- Tes menutup: jaringan putus (isian tinggal, kelompok lain tetap dicoba), isian diubah lagi selama kiriman (tidak ikut terhapus), tolak per isian (final, terhapus), batas per permintaan, bolehLanjut, penyaring.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
