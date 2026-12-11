# 064 Server kokurikuler: sel dimensi dan pembacanya (L06-2 misi 1)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F07)  |  Rancangan: L06-2 misi 1  |  Commit: [064]

## Tugas
`simpanSelCeklis` menerima simpul dimensi kokurikuler, pembaca G2 membawa 8 dimensi beserta nilainya, dan hitungan TP dikunci supaya sel dimensi tidak mengubahnya.

## Mengikuti
Rancangan L06-2 butir 3, 4, 5, 11 dan jawaban pemilik produk 11 Des (hanya nama kegiatan ditunda; delapan dimensi diisi guru). Tanpa migrasi: `checklist_entries` dan RLS-nya sudah memuat `node_id` kind dimension (PRD baris 176).

## Berkas
- apps/web/server/layanan/ceklis.ts (`KIND_SEL_CEKLIS`, `CeklisAnak.kokurikuler`, `CeklisAnakDiKelas.kokurikuler`)
- apps/web/server/layanan/ceklis.test.ts (fixture dunia uji + 3 tes)
- docs/kerja/tugas/L06-2-kokurikuler.md (rancangan, baru), docs/kerja/STATUS.md

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan. Unit 433 lulus (430 + 3 baru). E2E hanya `laptop-1280`: 30 lulus. Proyek hp-375 DILEWATI atas arahan pemilik produk (11 Des, dijalankan di akhir langkah 12); misi ini tidak menyentuh tampilan, jadi tidak ada tata letak HP yang tertunda.

## Keputusan yang diambil sendiri
- Nama alasan penolakan `tp_tidak_dikenal` tidak diganti (dipakai layar dan antrean); dimensi dari versi lain atau `growth_item` tetap memakainya.
- Pembaca G1/G3/G2 TIDAK diubah. Hasil audit: `bacaMatriksCeklis` (id TP), `bacaRingkasCeklisKelas` (join `tpVersi`), `catatIsiKosongSM` (kind objective) sudah disaring di SQL; `bacaPetaCeklis` dan `bacaCeklisAnak` aman hanya karena dicari lewat `tp.id`, jadi dikunci tes.
- Pencarian klien: hitungan G3 per id TP, G1 dari server, `SinkronCeklis` menghitung isi antrean (bukan peta nilai), jadi tidak ada hitungan klien yang membengkak karena kunci dimensi.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- Pesan layar untuk sel ditolak masih menyebut "TP" (alasan `tp_tidak_dikenal`); dimensi hampir tak mungkin ditolak dengan alasan itu, tetapi kalimatnya dicek di misi 3.
- Kurikulum tanpa dimensi menghasilkan `kokurikuler: []` (tab Kokurikuler tidak tampil di misi 3); tes memakai dunia uji yang selalu punya dimensi.
- Satu tes regresi memeriksa empat pembaca sekaligus; kegagalannya menunjuk ke `hitunganTp` lebih dulu, bukan ke pembaca yang rusak.

## Bukti
- Uji gigit (kode dirusak sementara, tes menggagalkan semuanya, berkas dipulihkan): `growth_item` ikut sah; dimensi versi lain ikut sah (cek versi dibuang); dimensi tidak sah (fitur mati); G1 tanpa penyaring `tpVersi`; isi kosong SM menerima dimensi; `kokurikuler` anak tanpa nilai.

## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / tidak ada.
