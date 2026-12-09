# 054 Isi yang kosong dengan SM + Toast (L05-6 misi 3)

Agent: Claude Opus (pengganti DeepSeek, token DeepSeek habis)  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-6 misi 3  |  Commit: [054]

## Tugas
Tautan "Isi yang kosong dengan SM (n anak)" di G3 (HP dan laptop): mengisi anak aktif yang kosong di TP aktif dengan SM lewat jalur klik biasa, Toast "n anak diisi SM" + Urungkan, audit lewat `catatIsiKosongSMAction` ([052]). Komponen kit baru Toast.

## Mengikuti
Rancangan L05-6 keputusan 3, 7, 8, 9; DESIGN.md 7.3 dan 8 (aksi massal = Toast dengan Urungkan). Baris `Toast` di DESIGN.md bagian 5 sudah ada; diperbarui, tidak ditambah baris baru.

## Berkas
- apps/web/components/ui/Toast.tsx (baru), apps/web/package.json + pnpm-lock.yaml (`@radix-ui/react-toast` 1.3.1 tepat)
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx, apps/web/messages/id.ts
- apps/web/app/kelas/[kelasId]/ceklis/pengirim.ts (perbaikan bug, lihat Menyimpang)
- apps/web/e2e/ceklis-per-tp.spec.ts (langkah 2d), docs/desain/DESIGN.md (baris Toast)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 315 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di proyek hp-375, sejak [037]).

## Keputusan yang diambil sendiri
- Versi 1.3.1, bukan 1.3.3 (rilis 6 Des, baru 3 hari). Toast 4 detik, 8 detik bila ada aksi; ikon centang sesuai baris DESIGN lama.
- Luring: tautan tidak mengisi apa pun dan menampilkan Catatan perhatian sendiri (`isiKosongButuhSinyal`), bukan kalimat "pindah ke" milik butuhSinyal.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- pengirim.ts di luar daftar misi: `selesaikan()` kini menunggu rantai tulis `ubah()` sebelum menghitung sisa. Tanpa itu, ubah() lalu selesaikan() di detik yang sama membatalkan pewaktu kirim dan membaca sisa 0, jadi isian tidak pernah terkirim (StatusSimpan tertahan "Menyimpan"; terbukti lewat e2e 2d). Bug lama ini juga bisa kena klik + pindah TP dalam hitungan milidetik.
## Berisiko
- Audit dicatat atas permintaan layar sesudah selesaikan() berhasil (rancangan keputusan 7); bila sinyal putus di tengah, sel tetap terkirim belakangan tetapi audit-nya bisa hilang.
- Dependensi baru `@radix-ui/react-toast` 1.3.1.

## Bukti
- e2e 2d (kedua proyek): Aulia dan Bima jadi SM, K Arka tetap; DB ["Arka:K","SM","SM"]; audit fill:2; tautan hilang; Urungkan → DB kosong lagi, audit undo:2, tautan muncul lagi.
- Tes menggigit: (1) sebelum perbaikan pengirim, e2e gagal DB null; (2) `kosong` dibuat semua anak → laptop gagal (tautan "(2 anak)" tidak ada). Dipulihkan, lulus.
- Foto /kelas 375 dan 1280 dicek terhadap DESIGN 7.1 (G1 dari [053]); foto G3 dengan Toast TIDAK diambil.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada. Langkah 5 selesai (ditulis dan ditinjau Claude, belum tinjauan independen).
