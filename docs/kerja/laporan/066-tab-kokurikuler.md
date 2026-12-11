# 066 Tab Kokurikuler di layar G2 (L06-2 misi 3)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F07)  |  Rancangan: L06-2 misi 3  |  Commit: [066]

## Tugas
Tab "Kokurikuler" di G2 (laptop dan HP): delapan dimensi KM/SM/K per anak, hitungan n/8 di tab, kertas halaman 7 berisi kemajuan, papan ketik laptop, dan lembar "Lihat rapor" HP.

## Mengikuti
Rancangan L06-2 butir 6-10 dan gambar G2-K (laptop dan HP). Pengirim, antrean, dan baris kit sama dengan tab elemen: tidak ada jalur simpan baru.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/kokurikuler.tsx (baru: `DimensiLaptop`, `DimensiHP`, `KertasKokurikuler`)
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx (tab, `awalCeklis`, `hitungKokurikuler`, baris papan ketik, panel, lembar HP)
- apps/web/messages/id.ts (grup `kokurikuler`), docs/kerja/STATUS.md
- Spec e2e `e2e/kokurikuler.spec.ts` sudah ditulis dan dipakai sebagai bukti di sini, tetapi di-commit di [067].

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan. Unit 438 lulus. E2E hanya `laptop-1280`: 34 lulus (termasuk 4 skenario kokurikuler). hp-375 DILEWATI atas arahan pemilik produk (akhir langkah 12): tata letak HP ditulis tetapi BELUM dibuktikan di 375 px.

## Keputusan yang diambil sendiri
- Tab muncul hanya bila kurikulum memuat dimensi (`anak.kokurikuler` tidak kosong); sisanya tidak berubah untuk kurikulum lama.
- Kertas kanan memakai kotak nomor `jumlah elemen + 1` (di buku "4. Kokurikuler"), judul kertas "Data semester" seperti gambar.
- `catatBaris` dikirim sebagai fungsi ke komponen anak, bukan objek ref, supaya aturan lint ref tidak terlanggar.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Gambar G2-K: kotak "Kegiatan: ... Ubah untuk kelas" dan kalimat HP "Diisi sekali per kelas di Ceklis per TP" TIDAK dibuat; kolom kanan berisi kemajuan "x dari 8 dimensi terisi", bukan narasi 239/700 (langkah 7); tombol utama HP tetap "Anak berikutnya", bukan "Data semester".

## Berisiko
- HP belum dibuktikan: lima chip tab (tiga elemen + Kokurikuler + Data semester) di kepala HP, dan segmen `DimensiHP`, hanya diuji lewat kode, bukan di 375 px. Di laptop lima tab membungkus ke dua baris (sudah tercatat di 063), tidak diperbaiki.
- Pesan sel ditolak masih menyebut "TP" (alasan `tp_tidak_dikenal`) walau selnya dimensi; sel dimensi nyaris tak mungkin ditolak dengan alasan itu.
- Kurikulum tanpa dimensi menyembunyikan tab; tidak ada tes e2e untuk keadaan itu (tes unit server dan `awalCeklis` menutupnya).

## Bukti
- Uji gigit e2e (kode dirusak sementara, lalu dipulihkan): tab tidak tampil; nilai awal tanpa dimensi (muat ulang tak mempertahankan); papan ketik tanpa baris dimensi; kepala kolom bukan "Dimensi". Keempatnya menggagalkan tes.

## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / tidak ada.
