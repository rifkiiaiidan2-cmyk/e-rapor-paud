# 044 Kepala HP menempel di G2 dan G3 (T-054)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: T-054 misi kecil  |  Commit: [044]

## Tugas
Menutup T-054: kepala HP di G2 (ceklis per anak) dan G3 (ceklis per TP) ikut tergulir hilang karena KepalaHP dibungkus div setinggi kepalanya sendiri sejak [043]. Pembungkus di kedua layar diberi `className="contents"`, jadi div itu tidak membuat kotak dan `sticky top-0` menempel lagi pada kolom halaman.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx (`pembungkusKembali`: `className="contents"` + komentar sebab)
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx (`pembungkusTautan`: `className="contents"` + komentar sebab)

## Bukti 375 px, gulir 2000 px (angka dari layar)
- G3 `/kelas/<kelasA>/ceklis/<tp>`: tinggi halaman 4022 px, `window.scrollTo(0, 2000)` -> scrollY 2000, `header.getBoundingClientRect().top === 0`.
- G2 `/kelas/<kelasA>/anak/<anak>`: tinggi halaman 3202 px, scrollY 2000, `header...top === 0`.
- Pembanding di layar yang sama (`contents` dilepas saat itu juga lalu dipasang lagi): top -2000 tanpa, top 0 dengan. Angka ini mengukur perbaikan ini, bukan kebetulan.
- Foto `docs/kerja/foto/t054-g2-375-gulir-2000.png` dan `t054-g3-375-gulir-2000.png`: kepala ("Arka Wijaya" + "Lihat rapor", chip elemen; "TP 1 dari 27") terlihat di atas setelah digulir.
- Tidak ada gulir menyamping: 375 px -> scrollWidth 360; 1280 px -> 1265 (kedua layar).

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus; e2e 43 lulus, 2 dilewati = skenario luring hp-375 sejak [037], bukan tes baru; T-049 belum dikerjakan). periksa-desain: LOLOS; perubahan tampilan hanya satu kelas `contents` di dua berkas, tanpa warna/ukuran/komponen baru.

## Keputusan yang diambil sendiri
Komentar sebab ditulis di kedua berkas, supaya pembungkus tidak dikembalikan menjadi div biasa oleh yang membaca salah satunya saja.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- **Butuh keputusan: "tambahkan langkah itu ke e2e misi 5 (skenario HP)" tidak dikerjakan**; misi kecil melarang berkas lain dan `e2e/ceklis-anak.spec.ts` belum ada. Langkahnya (di 375 px, halaman digulir `scrollTo(0, 2000)`, harapkan `header.getBoundingClientRect().top === 0` di G2 dan G3) dipasang saat misi 5. TINJAUAN.md tidak saya ubah (hanya peninjau).

## Berisiko
- **Dua perubahan basis data lokal saya tinggalkan** (data palsu, bukan kode): `curriculum_versions` 1b66075d (9 simpul uji) kini `status='aktif'`, dan `academic_years` 9a73958d menunjuk ke versi itu; `siapkan-foto --bersihkan` sudah menghapus lembaga fotonya. Halaman diukur panjang dengan 26 anak + 26 TP uji dari skrip di luar repo (sudah dihapus, 26/26/26 baris), karena `siapkan-foto` membuat kurikulum tanpa TP (T-052).
- `pnpm periksa` tetap melaporkan "33 berkas belum di-commit": perubahan peninjau (AGENTS.md, PANDUAN-FASE.md, TINJAUAN.md, tugas/) tidak ikut commit ini.

## Uji manual yang sudah dijalankan
1. G2 dan G3 di 375 px: gulir 2000 px, kepala HP (nama/chip/tombol, judul TP) tetap menempel di atas.
2. Panah kembali KepalaHP dan remah tetap membuka ceklis kelas (klik tetap tertangkap `onClickCapture`).

## Belum selesai / langkah berikutnya
Langkah e2e T-054 dipasang bersama misi 5 (`ceklis-anak.spec.ts`). T-052 (kurikulum contoh berisi TP) masih terbuka.

## Butuh keputusan
Langkah e2e T-054: bolehkah saya menyentuh `e2e/ceklis-anak.spec.ts` di luar dua berkas misi kecil ini?
