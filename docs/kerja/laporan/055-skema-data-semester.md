# 055 Skema data semester dan tumbuh kembang (L06-1 misi 1)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 1  |  Commit: [055]

## Tugas
Tabel `semester_records` (ukuran badan + ketidakhadiran) dan `growth_ratings` (tumbuh kembang K/C/B) dengan RLS, pembantu fixture tes, dan uji perilaku skema.

## Mengikuti
Rancangan L06-1 keputusan 5, 6, 7, 11. Pola RLS = migrasi 0008 (tabel di 0010 hasil drizzle, RLS di 0011 tangan).

## Berkas
- apps/web/db/schema.ts (impor `numeric`, bagian 6), db/migrations/0010_handy_donald_blake.sql, 0011_rls_isian_semester.sql, meta/ (jurnal + snapshot 0010)
- apps/web/db/uji.ts (`buatSimpulUji`, `buatAnakUji`, dua tabel masuk `truncate`)
- apps/web/server/rls-isian-semester.test.ts (baru, 7 tes)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 322 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]).

## Keputusan yang diambil sendiri
- `weight_kg` ikut `numeric(5,1)` (rancangan awal 4,1): salah ketik "1840" untuk berat harus peringatan, bukan penolakan; rancangan keputusan 6 sudah dikoreksi.
- `field_updated_at jsonb` (stempel waktu per bidang) dan `client_updated_at` di `growth_ratings`: tidak ada di DDL PRD, disengaja (keputusan 7).
- Tidak ada tabel `class_semester_settings` (nama kegiatan kokurikuler ditunda, keputusan 4).
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan menyebut `db/rls.test.ts` di daftar berkas; berkas itu tidak ada dan katalognya otomatis (`server/rls.test.ts` memeriksa semua tabel), jadi tidak diubah. Uji perilaku masuk berkas baru.
- Migrasi 0010 sempat ter-generate dengan weight (4,1), dihapus lalu di-generate ulang bersih (jurnal dikembalikan lewat git, tidak ada jejak 4,1).
## Berisiko
- Tabel baru belum dipakai layanan apa pun; tidak ada perilaku yang berubah bagi pengguna.

## Bukti
- Tes menggigit: `ALTER TABLE growth_ratings DISABLE ROW LEVEL SECURITY` membuat 4 tes gagal (katalog + tiga uji isolasi); RLS dipulihkan lalu lulus lagi.
- 1080 cm dan berat 1840 tersimpan; 10000 meluap 22003; negatif dan hari 367 ditolak 23514; rating "X" ditolak 23514; kunci ganda 23505; hapus enrollment berisi isian 23503.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
