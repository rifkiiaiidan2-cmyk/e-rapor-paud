# 067 E2E kokurikuler dan penutup L06-2 (L06-2 misi 4)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F07)  |  Rancangan: L06-2 misi 4  |  Commit: [067]

## Tugas
Spec e2e tab Kokurikuler (laptop; cabang HP ditulis tetapi dilewati), penutup L06-2, dan STATUS langkah 6.

## Mengikuti
Rancangan L06-2 "Tes penerimaan". Pola `data-semester.spec.ts` (fixture lembaga palsu) dan `ceklis-luring.spec.ts` (kiriman ditahan).

## Berkas
- apps/web/e2e/kokurikuler.spec.ts (baru, 4 skenario; sudah dijalankan dan diuji gigit di misi 3), docs/kerja/STATUS.md

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan. Kode sama dengan [066]: unit 438 lulus; e2e `laptop-1280` 34 lulus (4 skenario spec ini). hp-375 DILEWATI atas arahan pemilik produk (11 Des; penuh di akhir langkah 12).

## Skenario
1. Laptop+HP: delapan dimensi terisi, tab 0/8 lalu 8/8, DB 8 baris di simpul dimensi sesuai pilihan, tab elemen tetap 0/2, G1 "Ceklis 0%", kertas "8 dari 8 dimensi terisi", tetap sesudah muat ulang, tanpa "Ubah untuk kelas", kepala kolom "Dimensi".
2. Laptop: papan ketik "3" lalu "1" mengisi K dan KM, fokus pindah ke dimensi berikutnya, DB berisi.
3. Laptop+HP: anak keluar, pilihan nonaktif dan Catatan "hanya bisa dilihat".
4. Laptop: tanpa sinyal, kirim ditahan, muat ulang menampilkan nilai antrean (2/8), dilepas = DB berisi.

## Keputusan yang diambil sendiri
- Fixture disalin dari spec data-semester (satu elemen + dua TP + delapan simpul `dimension` bernama buku), bukan pembantu bersama: spec yang sudah teruji tidak disentuh.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Foto layar tab Kokurikuler tidak dibuat (rancangan menyebutnya): butuh server dev tambahan yang memberatkan RAM; bisa dibuat bila diminta.

## Berisiko
- Cabang HP spec (skenario 1 dan 3: grup "Tingkat Dimensi n", Lihat rapor, lima chip) belum pernah jalan; kegagalannya baru terlihat di akhir langkah 12.
- Kit `components/ui/Ceklis.tsx` berubah sejak tinjauan terakhir (tiga prop opsional, bawaan sama; dibuktikan oleh e2e ceklis laptop yang ada).
- Spec memakai lembaga palsu sendiri dan menghapus `growth_ratings`, `semester_records`, `checklist_entries` lebih dulu di afterAll. Belum ada e2e untuk kurikulum tanpa dimensi.

## Bukti
- Uji gigit e2e (misi 3): tab tidak tampil; nilai awal tanpa dimensi; papan ketik tanpa baris dimensi; kepala kolom bukan "Dimensi". Keempatnya menggagalkan spec ini.

## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / tidak ada. Sisa langkah 6: tinjauan independen (langkah 5, L06-1, L06-2).
