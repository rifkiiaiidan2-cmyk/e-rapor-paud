# 029 Server ceklis TP (L05-1)

Agent: backend-rapor  |  Langkah PRD: 5  |  Rancangan: L05-1  |  Commit: [029]

## Tugas
Menyimpan nilai KM/SM/K per sel (anak × TP × semester) lalu membacanya lagi: matriks satu sub-elemen untuk seluruh kelas, dan seluruh TP untuk satu anak. Tahan kiriman ganda dan kiriman telat.

## Berkas
- apps/web/db/: schema.ts (tabel `checklist_entries`: `level` NULL boleh, 5 FK restrict, 3 indeks), migrations/0007_fantastic_blink.sql, migrations/0008_rls_ceklis.sql (salinan rancangan apa adanya), uji.ts (kosongkanDb)
- apps/web/lib/batas.ts: `selCeklisPerKirim: 200`; apps/web/messages/id.ts: 6 teks galat ceklis
- apps/web/server/: layanan/ceklis.ts (baru), actions/ceklis.ts (baru, tiga aksi tipis), layanan/ceklis.test.ts dan penjaga-koneksi.test.ts (salinan rancangan, `expect` tidak diubah)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 267, e2e 37, 0 dilewati).

## Keputusan yang diambil sendiri
- Penjaga kelas dipanggil SEBELUM `denganLembaga`, bukan di dalamnya: `wajibKelasTerlihat`/`wajibEnrollmentTerlihat` menerima `BasisData`, bukan `Transaksi`, dan membuka transaksinya sendiri (pola akademik.ts/anak.ts). Di `bacaCeklisAnak` penjaga itu juga yang memberi `classId` untuk `wajibBoleh(ctx, "ceklis.isi")`.
- Upsert memakai `setWhere` Drizzle (`client_updated_at < excluded.client_updated_at`), tanpa `sql.raw`.
- Sel ganda dibuang di memori sesudah waktu kiriman dipotong; yang kalah berstatus `usang` dan nilainya dibaca dari server.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada. DDL PRD `level not null` sengaja tidak diikuti, sesuai keputusan 1 rancangan.

## Berisiko
- Tabel baru `checklist_entries` + migrasi 0007/0008 (RLS `lembaga_sendiri` untuk erapor_app). Uji mutasi: RLS dimatikan → tes katalog gagal menyebut `checklist_entries`, lalu dipulihkan.
- Kolom yang lahir di sini: `institution_id`, `enrollment_id`, `semester_id`, `node_id`, `level` (NULL = sel dikosongkan), `client_updated_at` (dari klien, dipotong bila >5 menit di depan jam server), `updated_by`, `updated_at`. Tidak ada audit per sel (keputusan 6).
- Uji mutasi lain: `setWhere` dihapus → 2 tes gagal; potong jam perangkat dihapus → 1 tes gagal. Keduanya dipulihkan.
- Menghapus `wajibKelasTerlihat` dari `simpanSelCeklis` TIDAK menggagalkan tes (authorize sudah menolak guru bukan pengajar, admin saja, dan guru lembaga lain). Penjaganya tetap dipasang untuk kasus "kelas tidak ada", tetapi belum ada tes yang menutup kasus itu.

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- Layar G1-G3 (L05-2, L05-4), antrean Dexie (L05-3), "Isi kosong dengan SM" (L05-5), penguncian status rapor (langkah 8).

## Butuh keputusan
- Tidak ada.
