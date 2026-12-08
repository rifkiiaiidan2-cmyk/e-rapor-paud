# 039 Layar ceklis satu anak di laptop (L05-5 misi 2)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 2  |  Commit: [039]

## Tugas
Layar G2 ceklis SATU anak untuk lebar laptop: tab per elemen, tabel ceklis, kertas rapor berisi kemajuan per elemen di kolom kanan, pindah anak. HP hanya dirapikan supaya tidak rusak (misi 3).

## Berkas
- app/kelas/[kelasId]/anak/[anakId]/page.tsx (baru, server), layar.tsx (baru, klien), rapor-kemajuan.tsx (baru, kolom kanan; dipakai lagi di Dialog HP)
- components/ui/KertasRapor.tsx (tambah `KotakKemajuan` saja; `KotakNarasi` tidak diubah)
- docs/desain/DESIGN.md (baris `KotakKemajuan` di bagian 5), messages/id.ts (tambah 10 teks `ceklisAnak`)

## Layar untuk difoto
/kelas/<kelas-wali>/anak/<anak-pertama> (foto laptop dan HP, data dari siapkan-foto)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313, e2e 43 lulus, 2 dilewati). Dua yang dilewati = skenario luring proyek hp-375 sejak [037], bukan tes yang dimatikan.

## Keputusan yang diambil sendiri
- Tab tidak memuat server: seluruh TP satu anak sudah di layar, jadi pindah elemen berjalan di klien (pola keputusan 8 L05-4) dan isian di antrean tidak hilang.
- `selesaikan()` dipanggil lewat `onClickCapture` pembungkus `PindahAnak`: komponen kit itu tidak menerima callback dan misi ini tidak boleh mengubahnya. PindahAnak tetap tautan biasa, jadi kirimannya tidak ditunggu layar; isian aman di antrean perangkat.
- Baris atas kertas rapor memakai teks "Halaman 6, seperti yang dicetak" + `StatusSimpan`, bukan ikon `Eye` seperti layar contoh.
- Wadah `relative overflow-x-auto` di sekitar `TabBagian`: judul elemen ketiga lebih lebar dari 375px dan label tab tidak boleh patah, jadi tanpa wadah itu SELURUH halaman melebar 507px. Diukur di peramban; sesudahnya 375px.
- Anak keluar/lulus: radio `disabled`, `Catatan ragam="info"`, `PindahAnak` tidak dirender (posisi null).

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Keputusan 7 menulis "Sebelum pindah anak, panggil `selesaikan()` seperti G3". Di G3, `selesaikan()` MENAHAN perpindahan bila antrean memori masih berisi; di sini perpindahannya tautan biasa, jadi tidak bisa ditahan. Isian tetap aman karena antrean perangkat, dan antrean memori sudah diberi Catatan perhatian.

## Berisiko
- HP belum dirapikan sesuai keputusan 8 (belum ada "Lihat rapor"/"Anak berikutnya" dan chip TabBagian di KepalaHP): itu misi 3. `BarisCeklis`/`ButirCeklisHP` belum punya prop `sorot` (misi 4).
- Data contoh foto (343 simpul kurikulum + 3 isian ceklis) ditanam langsung ke basis data lokal lalu dihapus lagi; tidak ada berkas repo yang berubah.

## Menutup butir tinjauan
Tidak ada (T-048 menyangkut G3, dikerjakan tersendiri).

## Belum selesai / langkah berikutnya
Misi 3 (layar HP + Dialog "Lihat rapor"), misi 4 (papan ketik bersama), misi 5 (e2e).

## Butuh keputusan
Tidak ada.
