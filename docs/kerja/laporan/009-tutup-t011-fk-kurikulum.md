# 009 Tutup T-011: kunci asing pohon kurikulum memakai restrict

Agent: backend-rapor  |  Langkah PRD: 3 (perbaikan)  |  Commit: [009]

## Tugas
Menutup T-011: curriculum_nodes.version_id dan parent_id memakai ON DELETE cascade, sehingga satu
DELETE pada curriculum_versions ikut menghapus pohon yang mulai langkah 5 ditunjuk ceklis rapor.

## Mengikuti
TINJAUAN.md T-011. Spesifikasi teknis bagian Skema database: skema berubah lewat migrasi baru.

## Berkas
- apps/web/db/schema.ts (dua FK curriculum_nodes -> restrict + aturan untuk FK baru)
- apps/web/db/migrations/0002_bright_black_bird.sql, meta/0002_snapshot.json, meta/_journal.json
- apps/web/db/uji.ts (komentar saja: TRUNCATE tidak menjalankan ON DELETE, urutan tetap)
- apps/web/server/layanan/kurikulum.test.ts (+3 tes, helper kodeGalatDb)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test (unit 113 lulus 0 dilewati; e2e 12 lulus 0 dilewati). Lint LOLOS.
Migrasi dicoba di basis data sementara kosong: 0000 -> 0002 jalan, kedua FK berakhir confdeltype 'r'.

## Keputusan yang diambil sendiri
- 0002 dibuat dengan `pnpm db:generate` (DROP + ADD CONSTRAINT restrict); 0001 tidak disentuh. db/uji.ts tidak perlu diubah isinya, hanya diberi komentar supaya jelas sudah diperiksa.
- Tes membaca SQLSTATE dari rantai `cause`, bukan galat terluar, karena Drizzle membungkus galat pg.

## Menyimpang dari DESIGN.md atau PRD: tidak ada

## Berisiko
- Tabel curriculum_nodes: FK version_id dan parent_id kini ON DELETE restrict; tidak ada kolom, indeks, atau tabel baru. Aturan baru: FK yang menunjuk curriculum_nodes wajib restrict.
- Tidak ada kode yang menghapus versi/simpul; larangan dijaga basis data, versi hanya diarsip. Otorisasi tidak berubah (kurikulum global, authorize kurikulum.kelola).

## Menutup butir tinjauan
- T-011. Bukti: migrasi 0002 baru (0001 utuh) dan 3 tes: versi bersimpul dan simpul beranak ditolak 23503, versi tanpa simpul tetap boleh dihapus.

## Belum selesai / langkah berikutnya
- Halaman P3 belum dikerjakan. T-003 dan T-009 untuk langkah 4, T-005 untuk langkah 12.

## Butuh keputusan
- Tidak ada.
