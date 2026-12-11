# 065 Kit ceklis dan aturan murni kokurikuler (L06-2 misi 2)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F07)  |  Rancangan: L06-2 misi 2  |  Commit: [065]

## Tugas
Tiga tambahan kit ceklis (bawaan tidak berubah) dan dua fungsi murni untuk tab Kokurikuler: nilai awal pengirim yang memuat TP dan dimensi, dan hitungan n/8 dari nilai di layar.

## Mengikuti
Rancangan L06-2 butir 6, 7, 8. AGENTS aturan tampilan 9: komponen kit diberi komentar kapan dipakai dan barisnya masuk DESIGN.md bagian 5; tidak ada gaya yang ditimpa lewat `className`.

## Berkas
- apps/web/components/ui/Ceklis.tsx (`TabelCeklis.kolomNama`, `jenis` di `BarisCeklis`/`ButirCeklisHP`, `PitaSubElemen.kode` opsional)
- docs/desain/DESIGN.md (dua baris tabel bagian 5)
- apps/web/app/kelas/[kelasId]/anak/[anakId]/aturan-kokurikuler.ts + .test.ts (baru, 5 tes)
- docs/kerja/STATUS.md

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan. Tes unit baru 5 lulus; seluruh unit tidak diulang (misi ini hanya menambah berkas baru dan prop opsional). E2E `laptop-1280` untuk tiga spec yang memakai kit ceklis (ceklis-anak, ceklis-per-tp, data-semester): 7 lulus. hp-375 DILEWATI atas arahan pemilik produk (akhir langkah 12). Seluruh unit dan e2e penuh dijalankan di misi 3 dan 4.

## Keputusan yang diambil sendiri
- Tidak ada teks di messages/id.ts di misi ini (rancangan menyebutnya): teks tab dan kertas baru dipakai di misi 3, jadi ditulis di sana supaya tidak ada pesan yatim. Judul kolom bawaan "Tujuan pembelajaran" tetap tertulis di kit seperti sebelumnya.
- `aria-label` baris TP tetap "TP 1: ..." dan segmen HP "Tingkat TP 1" (bawaan `jenis="TP"`), jadi pemilih tes e2e yang ada tidak berubah.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan misi 2 menyebut messages/id.ts di daftar berkas; tidak disentuh (lihat di atas).

## Berisiko
- `PitaSubElemen` tanpa `kode` hanya dipakai di misi 3; belum ada tampilan yang membuktikannya sampai itu.
- `awalCeklis` belum dipanggil layar (layar.tsx masih menyusun `awal` sendiri dengan TP saja): di antara misi 2 dan 3 tidak ada dimensi di layar, jadi tidak ada perilaku yang rusak.

## Bukti
- Uji gigit (kode dirusak sementara, tes menggagalkan semuanya, berkas dipulihkan): dimensi tidak masuk nilai awal; semua dimensi dihitung terisi; penyebut salah; TP ikut dihitung.

## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / tidak ada.
