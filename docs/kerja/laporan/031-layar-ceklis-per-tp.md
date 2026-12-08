# 031 Layar ceklis per TP bagian A (L05-3)

Agent: ui-rapor + backend-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-3 bagian A  |  Commit: [031]

## Tugas
Layar G3 Ceklis per TP: satu TP untuk seluruh kelas, tersimpan sendiri tanpa tombol Simpan, laptop (tabel) dan HP (satu anak satu segmen). Mengikuti DESIGN.md 7.3 dan 5, Rancangan L05-3 keputusan 1-6 dan 8 (keputusan 7, papan ketik, milik sesi B).

## Berkas
- server/layanan/ceklis.ts, peta-ceklis.test.ts (baru), actions/ceklis.ts: `bacaPetaCeklis` + tes salinan rancangan.
- app/kelas/ceklis/page.tsx, app/kelas/[kelasId]/ceklis/{page,bantu}.ts(x), [tpId]/{page,layar}.tsx, pengirim.ts (baru).
- components/ui/Ceklis.tsx (+BarisCeklisAnak, ButirCeklisAnakHP, KOLOM_ANAK), DESIGN.md 5, messages/id.ts (+ceklisPerTp).
- e2e/{bantu,ceklis-per-tp.spec}.ts (baru), scripts/siapkan-foto.mjs, .gitignore.

## Layar untuk difoto
/kelas/9bec494f-2e39-4c87-9ed6-2c31abbd246a/ceklis — docs/kerja/foto/g3-ceklis-tp-{laptop,hp}.png (kurikulum asli 266 TP, 3 anak).

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 276, e2e 41, 0 dilewati). pnpm lint lolos.

## Keputusan yang diambil sendiri
- `usePengirimCeklis` menerima `awal` dan mengembalikan `nilai`, `selesaikan` di luar antarmuka rancangan: layar butuh nilai awal server dan kirim-terakhir sebelum pindah TP.
- `PetaCeklis.subelemen` menambah `kodeCapaian`; label tampil "A.I 1. ..." seperti gambar dan DESIGN.md 7.3 ("D.I"), bukan "I 1.".
- Kepala tabel ceklis ditulis di layar dengan `KOLOM_ANAK` dari kit, bukan `TabelData`: DESIGN.md 5 melarang kepala navy di TabelData dan kepala ceklis justru navy. Pilihan semester memakai `router.replace`; penanda `data-ceklis-hidup`/`data-ke-tp` hanya untuk tes.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- e2e dikerjakan di sesi A, bukan B: tanpa e2e, dua bug di bawah tidak ketahuan. Papan ketik tetap sesi B.
- Rancangan tidak menyebut dua bug yang ditemukan e2e dan sudah diperbaiki: (1) radio laptop dan HP harus beda nama grup, (2) layar harus dipasang `key` per TP+semester, kalau tidak nilai TP lama terbawa.

## Berisiko
- Tidak ada tabel baru. `bacaPetaCeklis` memakai koneksi aplikasi di `denganLembaga`, hak `ceklis.isi` + `wajibKelasTerlihat`; tanpa `dbPlatform`.
- siapkan-foto kini membuat 3 anak di kelas wali dan cookie guru (`.cookie-guru-foto`, masuk .gitignore). `git status` masih memuat berkas peninjau (PANDUAN-FASE, TINJAUAN, docs/kerja/tugas/, bank-narasi), bukan tulisan saya.

## Menutup butir tinjauan
T-044 (teks "Naik kelompok" di A1).

## Belum selesai / langkah berikutnya
Sesi B: papan ketik laptop (1/2/3, 0/Backspace, panah atas-bawah, sorot `bg-pita-muda`), e2e butir 3 dan 6, teks bantuan papan ketik.

## Butuh keputusan
Tidak ada.