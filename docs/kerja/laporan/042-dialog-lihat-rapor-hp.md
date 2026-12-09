# 042 Dialog "Lihat rapor" di HP (L05-5 misi 3c)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 3c  |  Commit: [042]

## Tugas
Di HP guru menekan "Lihat rapor" di kepala layar dan melihat kertas rapor anak itu sebagai lembar penuh, dengan hitungan yang sama dengan kolom kanan laptop.

## Berkas
- app/kelas/[kelasId]/anak/[anakId]/layar.tsx (tombol di prop `aksi` KepalaHP, state `lihatRapor`, Dialog ragam "penuh" berisi RaporKemajuan)

## Layar untuk difoto
/kelas/<kelas-wali>/anak/<anak-pertama> (HP 375, Dialog terbuka)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus, 0 dilewati; e2e 43 lulus, 2 dilewati = skenario luring hp-375 sejak [037], bukan tes baru).
Lebar di HP 375 px: clientWidth 360, documentElement.scrollWidth 360, body.scrollWidth 360. Tidak ada gulir menyamping.

## Keputusan yang diambil sendiri
- Tutup dialog memakai tombol X bawaan `Dialog` (aria-label "Tutup dialog"), tanpa `kaki`/`DialogTutup`. Rancangan meminta "tombol tutup bawaan Dialog", dan tidak ada kunci teks "Tutup" di `TEKS.ceklisAnak`/`TEKS.umum` sedangkan `messages/id.ts` di luar daftar berkas misi ini.
- Judul dialog = `TEKS.ceklisAnak.kertas` persis seperti rancangan, sehingga judulnya sama dengan label kolom kanan laptop.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- Foto Dialog terbuka diambil manual dengan Playwright (skrip `pnpm foto` tidak bisa membuka dialog; tidak diubah sesuai misi). Berkas: docs/kerja/foto/g2-lihat-rapor-dialog-hp.png (folder di .gitignore).
- `pnpm siapkan-foto` masih membuat versi kurikulum KOSONG (T-052 terbuka), jadi G2 hanya menampilkan nama anak. Saya mengisi simpul versi itu langsung ke basis data LOKAL dari `packages/curriculum/buku-lacp-paud-2025.json` (266 TP). Data foto, bukan kode: tidak ada berkas repo yang berubah.
- Pohon kerja sudah berisi perubahan belum-commit milik peninjau (PANDUAN-FASE.md, TINJAUAN.md, tugas/000-contoh.md, satu baris STATUS.md). Commit [042] hanya memuat layar.tsx, laporan ini, dan STATUS.md.

## Uji manual yang sudah dijalankan (peramban, 375 px)
1. Klik "Lihat rapor" -> Dialog penuh "Halaman 6, seperti yang dicetak" berisi kertas rapor Kirana Putri.
2. Klik Konsisten pada TP 1 -> tab "Elemen 1 1/57" dan kotak "1 dari 57 TP terisi" di dalam Dialog sama angkanya.
3. Tombol X menutup Dialog; layar kembali ke ceklis.

## Belum selesai / langkah berikutnya
Misi 4 (papan ketik bersama G3/G2 + T-053), misi 5 (e2e G2).

## Butuh keputusan
Tidak ada.
