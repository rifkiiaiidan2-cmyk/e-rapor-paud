# 045 E2E ceklis satu anak di layar G2 (L05-5 misi 5)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 5  |  Commit: [045]

## Tugas
Tes ujung ke ujung layar G2 Ceklis satu anak: kemajuan hidup, pindah anak, papan ketik, anak keluar, layar HP 375 termasuk kepala HP menempel sesudah gulir 2000 px (T-054), dan penolakan untuk guru kelas lain.

## Berkas
- apps/web/e2e/ceklis-anak.spec.ts (baru, 497 baris)

## Layar untuk difoto
Tidak ada layar baru; berkas ini hanya tes. Layar G2 yang diuji sudah difoto di [039] dan [041]-[044].

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus, 0 dilewati; e2e 45 lulus, 2 dilewati).
2 yang dilewati = e2e/ceklis-luring.spec.ts di proyek hp-375 (sudah begitu sejak [037], bukan tes baru): kedua skenario luring memang dirancang hanya untuk proyek laptop.
Sebelumnya e2e 43 lulus; +2 dari berkas ini (satu tes berjalan di dua proyek).

## Keputusan yang diambil sendiri
- Satu `test()` berisi enam skenario, dengan cabang proyek: 1-3 hanya di laptop-1280, 5 hanya di hp-375, 4 dan 6 di keduanya. Rancangan menyebut "proyek laptop" untuk 1-3 dan "HP 375" untuk 5; cabang itulah yang menjaga tata letak yang diuji tidak diketuk di proyek yang salah (pola e2e/ceklis-per-tp.spec.ts).
- Elemen 1 kurikulum uji sengaja 25 TP (5 sub-elemen x 5): dengan 20 TP halaman HP hanya bisa digulir 1776 px, sehingga uji "gulir 2000 px" tidak benar-benar menggulir. Judul TP-nya teks uji buatan sendiri bermotif kalimat buku, tidak pernah tampil ke pengguna.
- `ketukSampaiBerubah` dan `pindahSampaiBerpindah`: G2 tidak memasang penanda hidrasi seperti G3 (`data-ceklis-hidup`), dan misi ini hanya boleh menyentuh berkas e2e, jadi klik ditekan ulang selama hasilnya belum terlihat. Mengulang aman: memilih tingkat yang sama dua kali tidak mengubah apa pun, dan tombol pindah hanya ditekan lagi bila alamat belum berpindah.
- Bukti "tanpa muat ulang" memakai penanda di `window` yang hilang bila halaman dimuat ulang, bukan sekadar memeriksa angka.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Skenario 4 hanya memeriksa "radio nonaktif + Catatan" sesuai rancangan. Saya menambahkan dua pemeriksaan di cabangnya (laptop: panah PindahAnak tidak ada; HP: tombol "Kembali ke ceklis kelas" ada). Keduanya keputusan 6 rancangan, bukan perilaku baru.
- Tidak ada butir tes rancangan di `docs/kerja/tugas/L05-5/tes/` untuk misi ini (folder itu untuk tes layanan misi 1), jadi tidak ada `expect` rancangan yang disalin.

## Berisiko
- Data uji dibuat langsung di PostgreSQL dan dihapus di `afterAll`. Kelas `it` hanya satu, jadi kegagalan di tengah tidak meninggalkan data yang dipakai tes lain.
- Berkas ini tidak menambah tes di berkas lain dan tidak mengubah konfigurasi Playwright.

## Menutup butir tinjauan
- T-054: langkah e2e yang ditunda di [044] kini terpasang (gulir 2000 px, kepala HP `top` = 0, 375 px).

## Belum selesai / langkah berikutnya
L05-5 lima misi selesai; misi ini menutup rancangan. Sisa langkah 5: L05-6 (G1) dan misi perbaikan kecil T-048, T-047, T-049, T-052.

## Butuh keputusan
- Tidak ada.
