# 050 Label "(n kosong)" pilihan TP G3 hidup (T-056)

Agent: Claude Opus (pengganti DeepSeek, token DeepSeek habis)  |  Langkah PRD: 5 (F05)  |  Rancangan: tidak ada (butir tinjauan T-056)  |  Commit: [050]

## Tugas
Menutup T-056: label "(n kosong)" di pilihan "Tujuan pembelajaran" G3 laptop ikut berubah begitu guru mengisi, tanpa memuat ulang. Sisa dari T-048.

## Mengikuti
Butir T-056 di docs/kerja/TINJAUAN.md. DESIGN.md 7.3 tidak berubah (teks label sama, hanya angkanya hidup).

## Berkas
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/page.tsx
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx
- apps/web/e2e/ceklis-per-tp.spec.ts

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di proyek hp-375, test.skip sesuai rancangan L05-4, sejak [037]).

## Keputusan yang diambil sendiri
- page.tsx mengirim `tpPilihan` sebagai bagian mentah (`PilihanTp`: nilai, kodeSub, kodeTp, judul, kosong peta); layar menyusun labelnya dengan `TEKS.ceklisPerTp.pilihanTp` yang sama.
- TP di sub-elemen yang dibuka: kosong = `max(0, jumlahAnak - terisi di layar)`, penyebut sama dengan "n dari m anak terisi" (T-048). TP sub-elemen lain tetap angka peta.
- `TpSekitar.terisi` dan `kosongPerTp` di page.tsx dibuang (tidak terpakai sejak T-048).

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.
## Berisiko
- Label dihitung ulang tiap render (±30 anak x ±10 TP, tanpa useMemo karena kecil). Server, db, components/ui, token, messages tidak disentuh.

## Bukti
- e2e ceklis-per-tp: laptop memeriksa opsi TP 1 "(3 kosong)" sebelum klik dan "(2 kosong)" sesudah klik, SEBELUM "Tersimpan otomatis".
- Tesnya menggigit: label dikembalikan ke angka peta (`tp.kosong`) → laptop gagal `Expected /\(2 kosong\)$/, Received "A.I 1. Murid menyebutkan nama Tuhannya (3 kosong)"`; dipulihkan, lulus 2/2.

## Menutup butir tinjauan
- Menutup T-056.

## Belum selesai / langkah berikutnya
- T-051 (kode "A.I" di G2) dikerjakan berikutnya di [051]. Terbuka lain: T-047, T-005. Sisa langkah 5: L05-6 G1.

## Butuh keputusan
- Tidak ada.
