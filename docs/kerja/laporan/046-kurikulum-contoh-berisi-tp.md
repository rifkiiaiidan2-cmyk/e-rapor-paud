# 046 Kurikulum contoh berisi TP dan keadaan kosong G2/G3

Agent: ui-rapor  |  Langkah PRD: 5  |  Rancangan: tidak ada (butir tinjauan T-052)  |  Commit: [046]

## Tugas
Misi kecil T-052: `pnpm siapkan-foto` membuat kurikulum contoh berisi TP sungguhan, `--bersihkan` merapikan ceklis dan simpulnya, dan G2/G3 dengan kurikulum tanpa TP menampilkan keadaan kosong "Kurikulum tahun ajaran ini belum berisi TP".

## Berkas
- apps/web/scripts/siapkan-foto.mjs
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx
- apps/web/app/kelas/[kelasId]/ceklis/page.tsx
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/page.tsx
- apps/web/messages/id.ts (2 teks baru), docs/kerja/STATUS.md, laporan ini

## Layar untuk difoto
/kelas/<kelas-wali>/ceklis dan /kelas/<kelas-wali>/anak/<anak>: berisi TP, lalu diulang dengan versi kurikulum tanpa TP.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus, 0 dilewati; e2e 45 lulus, 2 dilewati). 2 yang dilewati = e2e/ceklis-luring.spec.ts di proyek hp-375, sudah begitu sejak [037], bukan tes baru.

## Keputusan yang diambil sendiri
- Versi yang dipakai adalah versi BERKAS BUKU (kode `buku-lacp-paud-2025`), bukan "versi aktif apa pun yang kebetulan ada" seperti sebelumnya: basis data pengembangan sering menyisakan versi uji beberapa simpul dari e2e, dan versi seperti itu membuat layar foto berisi "objective 1" (terbukti saat mengerjakan butir ini).
- Bentuk baris `curriculum_nodes` disalin dari `susunSimpul()` di server/layanan/kurikulum.ts karena skrip .mjs tidak bisa mengimpor modul TypeScript server; komentar di kedua tempat menyebut pasangannya.
- Teks keadaan kosong ditaruh di `TEKS.ceklisPerTp` (dipakai G3 dan G2) supaya G2 tidak menambah awalan kedua. G2 tanpa TP: tab dan panel tidak dirender dan tombol "Lihat rapor" disembunyikan, tetapi bilah bawah tetap ada supaya guru bisa pindah anak.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada. Tidak ada berkas rancangan di docs/kerja/tugas/ untuk butir ini.

## Berisiko
- Skrip menyentuh tabel GLOBAL curriculum_versions/curriculum_nodes. `--bersihkan` hanya menghapus versi yang DIBUATNYA; versi buku yang sudah ada hanya diaktifkan/diarsipkan lalu dikembalikan (diuji dua jalur).
- `--bersihkan` kini menghapus `checklist_entries` lembaga contoh sebelum enrollments (kunci asing restrict sejak langkah 5). Basis data lokal dikosongkan dan diisi ulang oleh `pnpm periksa`, jadi versi kurikulum yang tersisa sesudah tugas berasal dari tes.

## Menutup butir tinjauan
- Menutup T-052: data contoh berisi 3 elemen, 14 capaian, 45 sub-elemen, 266 TP, 8 dimensi, 7 butir tumbuh kembang dari packages/curriculum/buku-lacp-paud-2025.json; `--bersihkan` menghapus checklist_entries dan simpul versi itu lebih dulu; G2 dan G3 tanpa TP menampilkan `Kosong` "Kurikulum tahun ajaran ini belum berisi TP. Hubungi admin lembaga."

## Belum selesai / langkah berikutnya
Tidak ada skrip coretan kurikulum yang tersisa di repo (tidak pernah di-commit). Butir kecil lain tetap terbuka: T-055, T-051, T-049, T-048, T-047.

## Butuh keputusan
- Tidak ada.
