# 048 Angka terisi G3 hidup di layar

Agent: ui-rapor  |  Langkah PRD: 5  |  Rancangan: tidak ada (butir tinjauan T-048)  |  Commit: [048]

## Tugas
Menutup T-048: "n dari m anak terisi" di G3 dihitung dari nilai di layar, bukan dari peta yang dimuat server, dan e2e ceklis-per-tp membuktikan angkanya naik tanpa muat ulang.

## Mengikuti
Butir T-048 di docs/kerja/TINJAUAN.md (jawaban peninjau atas "Butuh keputusan" laporan 035). DESIGN.md 7.3.

## Berkas
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx
- apps/web/e2e/ceklis-per-tp.spec.ts

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test: unit 313 lulus 0 dilewati; e2e 45 lulus, 2 dilewati (e2e/ceklis-luring.spec.ts di hp-375, sejak [037], bukan tugas ini). e2e ceklis-per-tp: 2 lulus (hp-375 + laptop-1280).
Tesnya menggigit: rumus lama dipasang kembali sementara, hp-375 gagal "Expected 1 dari 3 anak terisi / Received 0"; dipulihkan, lulus. Tanpa menaikkan timeout, tanpa melewati tes.

## Keputusan yang diambil sendiri
- Angka dari `nilai(enrollmentId, tpAktif) !== null` milik pengirim (state optimis + antrean), bukan dari server: itulah nilai yang tampil di radio.
- Penyebut tetap `jumlahAnak` dari peta (anak aktif), supaya pembilang dan penyebut menghitung kumpulan yang sama.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- TIDAK dikerjakan: label "(n kosong)" pilihan TP untuk TP sub-elemen yang sama. Teksnya disusun di page.tsx G3 (`pilihanTp(..., tp.kosong)`), di luar daftar berkas butir itu.
- `TpSekitar.terisi` dari page.tsx tidak lagi dipakai layar; dibiarkan berkomentar, boleh dibuang saat page.tsx disentuh.

## Berisiko
Tidak ada (tidak menyentuh db, server, components/ui, token).

## Menutup butir tinjauan
- Menutup T-048 untuk hitungan "n dari m anak terisi" dan langkah e2e-nya; bagian "(n kosong)" ditunda.

## Belum selesai / langkah berikutnya
- Label "(n kosong)" hidup: butuh misi yang boleh menyentuh page.tsx G3.
- Terbuka lain: T-051, T-049, T-047. Sisa langkah 5: L05-6 G1.

## Butuh keputusan
- Tidak ada.