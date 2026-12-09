# 052 Server G1 + audit isi kosong SM (L05-6 misi 1)

Agent: Claude Opus (pengganti DeepSeek, token DeepSeek habis)  |  Langkah PRD: 5 (F05, F06)  |  Rancangan: L05-6 misi 1  |  Commit: [052]

## Tugas
Layanan baca `bacaRingkasCeklisKelas` (TP terisi per anak aktif, untuk G1) dan layanan audit `catatIsiKosongSM` (isi kosong SM dan urungkannya, untuk G3), beserta server action-nya.

## Mengikuti
docs/kerja/tugas/L05-6-kelas-saya-isi-kosong.md keputusan 1, 3, 7. Pola bacaPetaCeklis (hak, penjaga, satu kueri group by).

## Berkas
- apps/web/server/layanan/ceklis.ts
- apps/web/server/layanan/ceklis.test.ts
- apps/web/server/actions/ceklis.ts
- apps/web/server/audit.ts
- docs/kerja/tugas/L05-6-kelas-saya-isi-kosong.md (rancangan, ditulis peninjau)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 315 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di proyek hp-375, sejak [037]). Satu periksa penuh untuk [052] dan [053] bersama. Run sebelumnya GAGAL karena: (1) spec e2e diubah saat tes jalan (2 gagal), (2) kurikulum.spec gagal acak 1 + 2 dilewati (T-047; lulus 3/3 bila sendiri).

## Keputusan yang diambil sendiri
- Penyebut `jumlahTp` = seluruh TP versi kurikulum kelas; hitungan terisi di-join ke curriculum_nodes versi itu, jadi baris dari versi lain tidak ikut.
- Audit: entity "class", entityId = classId, data {semesterId, nodeId, jumlah}. nodeId bukan TP versi kelas = VALIDATION.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- server/audit.ts tidak disebut di daftar berkas misi 1; perlu untuk dua aksi audit baru (`checklist.fill_empty_sm`, `checklist.undo_fill_empty_sm`).
## Berisiko
- Tidak ada tabel, kolom, migrasi, atau aturan authorize baru. Dua fungsi baru memakai `ceklis.isi` + `wajibKelasTerlihat` + `denganLembaga` (koneksi aplikasi, RLS).
- Audit ditulis atas permintaan layar, bukan oleh kueri tulis sel (imbal balik di rancangan keputusan 7).

## Bukti
- Unit baru: ringkas (anak keluar tidak ikut, sel dikosongkan tidak terhitung, jumlahTp 3), audit (dua baris, TP versi lain VALIDATION, guru kelas lain FORBIDDEN untuk kedua fungsi).
- Tes menggigit: saringan `isNotNull(level)` dibuang + aksi audit dipaku "fill" → kedua tes baru gagal; dipulihkan, 14/14 lulus.

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- Misi 2 [053] layar G1 /kelas, misi 3 [054] tombol isi kosong SM + Toast.
## Butuh keputusan
- Tidak ada.
