# 017 Tutup T-023 dan T-024: celah xlsx dan batas unggah Server Action

Agent: backend-rapor  |  Langkah PRD: 4  |  Commit: [017]

## Tugas
- **T-023** (keamanan): `pnpm audit --prod` melaporkan 2 kerentanan high dari `xlsx`
  (GHSA-4r6h-8v6p-xvw6, GHSA-5pgg-2g8v-p4x9), tanpa versi perbaikan di registry npm.
- **T-024**: unggahan Excel 1-5 MB ditolak Next lebih dulu (batas Server Action bawaan 1 MB)
  dengan galat kerangka tanpa pesan, sebelum aplikasi sempat menjelaskan sebabnya.

## Mengikuti
PRD Keamanan (batas unggahan 5 MB). Docs Next 16: next-config-js/serverActions.md.

## Berkas
apps/web/package.json + pnpm-lock.yaml (xlsx `^0.18.5` -> tarball resmi 0.20.3);
apps/web/next.config.mjs (`experimental.serverActions.bodySizeLimit`); berkas-unggah.test.ts
(baru, 3 tes pengunci).

## Layar untuk difoto
Tidak ada (tidak menyentuh tampilan).

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 187, e2e 21)

## Bukti T-023 (diminta di instruksi)
Sebelum, `pnpm audit --prod` di apps/web: **3 kerentanan, 2 high**, keduanya `xlsx`. Sesudah:
**1 kerentanan, 1 moderate** (`esbuild` lewat `better-auth > drizzle-kit`, bukan xlsx, sudah ada
sebelumnya). Pencarian kata `xlsx` pada keluaran audit: **0 baris**. 0.20.3 dipasang dari
`cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (npm berhenti di 0.18.5); lock mencatat sha512-nya.
API tidak berubah, 25 tes impor lama lulus tanpa disentuh.

## Keputusan yang diambil sendiri
- **7 MB, bukan 5 MB**: isi dikirim base64 di JSON, berkas 5 MB jadi ~6,68 MB. Pemeriksaan
  sebenarnya tetap di `uraiBerkas`; Next hanya jaring pengaman akhir.
- Tes pengunci membaca setelan dari berkas sumber, bukan menyalin angka; dibuktikan dengan
  mencopot setelan (tes gagal) lalu memasangnya lagi (lulus).

## Menyimpang dari DESIGN.md atau PRD
Tidak ada.

## Berisiko
- **CDN di luar npm**: `pnpm install` butuh cdn.sheetjs.com; tanpa jaringan ke sana install
  gagal. Tak terhindarkan karena fix tidak ada di npm; alternatifnya ganti pustaka. Sisa 1
  moderate (`esbuild`) tidak disentuh: di luar T-023, dari rantai dev drizzle-kit.
- `bodySizeLimit` di bawah `experimental`; nama kunci bisa berubah di Next berikutnya. Tes
  menangkap setelan tak terbaca, tapi tidak membuktikan Next membacanya saat runtime.

## Menutup butir tinjauan
T-023 (xlsx hilang dari audit) dan T-024 (bodySizeLimit 7 MB cukup untuk base64 5 MB).

## Belum selesai / langkah berikutnya
Uji unggah 2 MB lewat peramban (Playwright) belum ada; perlu tugas e2e tersendiri bila dituntut.

## Butuh keputusan
Apakah ketergantungan pada CDN SheetJS diterima. Bila tidak, perlu keputusan mengganti pustaka.
