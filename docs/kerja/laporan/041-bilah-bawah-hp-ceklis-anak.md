# 041 Bilah bawah dan chip tab HP di G2 (L05-5 misi 3b)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 3b  |  Commit: [041]

## Tugas
Layar G2 di HP: tab elemen menjadi chip di dalam KepalaHP, StatusSimpan pindah ke bilah bawah bersama satu tombol utama ("Anak berikutnya", atau "Kembali ke ceklis kelas" di anak terakhir). Laptop tidak berubah.

## Berkas
- app/kelas/[kelasId]/anak/[anakId]/layar.tsx (chip di KepalaHP, tab laptop `hidden lg:block`, bilah bawah `lg:hidden`, `labelPendek`)
- messages/id.ts (satu kunci baru `ceklisAnak.elemenPendek`)

## Layar untuk difoto
/kelas/<kelas-wali>/anak/<anak-kedua> (foto: docs/kerja/foto/kelas-18a5a1f0-...-penuh-hp.png, -laptop.png)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus, 0 dilewati; e2e 43 lulus, 2 dilewati = skenario luring hp-375 sejak [037], bukan tes baru).
**Lebar scrollWidth di 375 px: 375 px (documentElement dan body). Tidak ada gulir menyamping.**

## Keputusan yang diambil sendiri
- Label chip HP: rancangan tidak menyebut isinya. Judul elemen terpanjang ("Dasar-dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni") jauh melebihi 375 px, jadi chip memakai `labelPendek` = "Elemen 1/2/3" (nomor elemen, bukan nama karangan; nama lengkap tetap di tab laptop dan pita sub-elemen).
- Tombol "Kembali ke ceklis kelas" memakai `pindahAnak()` yang sama, jadi isian di antrean tetap terkirim lebih dulu. Di layar HP ia selalu terlihat walau tidak ada anak tetangga; perilaku sama seperti kepala HP.
- StatusSimpan pindah (bukan digandakan) ke bilah bawah di HP; yang laptop tetap di atas kertas rapor.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan keputusan 3 menyebut tab memakai `TabBagian`; itu tetap dipenuhi, tetapi di HP chip-nya dirender DI DALAM KepalaHP (DESIGN.md 7.2 dan gambar G2 HP), bukan di bawah kepala seperti laptop. Akibatnya `aria-labelledby="tab-<elemen>"` hanya ada di tata letak yang tampil: id tab laptop disembunyikan `hidden lg:block`, dan di HP tidak ada tabpanel (isi elemen dirender langsung). Tidak ada id ganda.

## Berisiko
- Perilaku "Anak berikutnya" diuji manual lewat peramban (lihat uji manual), belum ada e2e G2; e2e baru dijadwalkan misi 5.
- Foto layar butuh data kurikulum: `pnpm siapkan-foto` membuat versi kurikulum AKTIF kosong bila belum ada, sehingga G2 tampil tanpa tab. Saya mengisi simpul versi itu dari `packages/curriculum/buku-lacp-paud-2025.json` langsung ke basis data LOKAL. Itu data foto, bukan kode: tidak ada berkas repo yang berubah, dan `pnpm siapkan-foto --bersihkan` tetap menghapusnya.

## Uji manual yang sudah dijalankan (peramban, 375 px)
1. Anak ke-1 dan ke-2: "Anak berikutnya" -> pindah ke anak berikutnya (Rafi Ardiansyah), isian terkirim lebih dulu.
2. Anak terakhir: "Kembali ke ceklis kelas" -> /kelas/<id>/ceklis (lalu ke TP pertama kosong).
3. Ketiga anak: scrollWidth 375, chip elemen menggulir di dalam barisnya sendiri.

## Belum selesai / langkah berikutnya
Misi 3c (Dialog "Lihat rapor" HP), 4 (papan ketik bersama), 5 (e2e G2).

## Butuh keputusan
Tidak ada.
