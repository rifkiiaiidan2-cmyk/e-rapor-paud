# 008 Tutup T-010: lint lolos, undangan dibaca lewat layanan

Agent: ui-rapor  |  Langkah PRD: 2 (perbaikan)  |  Commit: [008]

## Tugas
Menutup T-010: dua galat ESLint yang membuat CI merah sejak [004]/[005].

## Mengikuti
TINJAUAN.md T-010 (kedua usulnya dipakai). DESIGN.md 7.7 untuk layar M2.

## Berkas
- apps/web/app/(masuk)/aktivasi/{penjaga-token.tsx, akun/page.tsx, akun/formulir.tsx}
- apps/web/app/(masuk)/undangan/[token]/page.tsx dan apps/web/server/layanan/undangan.ts (+2 tes)
- apps/web/scripts/foto-undangan.mjs (baru; foto M2/M6-2, data palsu di DB lokal lalu dihapus)

## Layar untuk difoto
/undangan/<id>, /undangan/tidak-ada, /aktivasi/akun (berkas di docs/kerja/foto/, tidak ikut commit)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 110 lulus 0 dilewati; e2e 12 lulus 0 dilewati)
pnpm lint (tidak dijalankan pnpm periksa): LOLOS tanpa galat. Tidak ada aturan eslint dimatikan.

## Keputusan yang diambil sendiri
- Usul pertama T-010 dipakai: data lembaga dioper dari PenjagaToken, bukan useSyncExternalStore, karena PenjagaToken sudah membaca perangkat di effect async-nya. FormAkun kini wajib menerima prop data.
- Tautan di layar "Undangan tidak berlaku" memakai TEKS.undanganLayar.keMasuk (tidak ada kunci "masuk").

## Menyimpang dari DESIGN.md atau PRD: tidak ada

## Berisiko
- PenjagaToken ikut membaca isian lembaga; bila isian tidak ada (halaman dibuka langsung), FormAkun kembali ke /aktivasi seperti sebelumnya.
- server/layanan/undangan.ts tersentuh (bukan hanya tampilan): bacaUndanganUntukLayar TANPA sesi, mengembalikan keadaan undangan + nama pengundang, lembaga, dan email. Halaman tidak lagi membaca tabel sendiri (pola T-006).

## Menutup butir tinjauan
- T-010. Bukti: pnpm lint lolos; e2e/masuk.spec.ts 12 tes lulus (alur M0 -> M6-2 -> beranda tetap jalan).

## Belum selesai / langkah berikutnya
- Halaman P3 (langkah 3) belum dikerjakan. T-011, T-003, T-009, T-005 tetap terbuka.

## Butuh keputusan
- Tidak ada.
