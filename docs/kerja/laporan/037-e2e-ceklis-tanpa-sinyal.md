# 037 E2E ceklis tanpa sinyal (L05-4 misi 5)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-4 misi 5  |  Commit: [037]

## Tugas
Membuktikan dari peramban bahwa ceklis tetap bisa diisi saat sinyal putus-sambung: isian disimpan di HP, pindah TP di dalam sub-elemen tetap jalan tanpa sinyal, dan semuanya terkirim sendiri saat sinyal kembali — juga bila halaman dimuat ulang sebelum jeda kirim 600 ms habis.

## Berkas
- apps/web/e2e/ceklis-luring.spec.ts (baru): dua skenario, data palsu dibuat langsung di PostgreSQL lalu dihapus.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 308 lulus; e2e 43 lulus, 2 dilewati). Yang dilewati = kedua skenario ini di proyek hp-375 (test.skip sesuai rancangan "Skenario (proyek laptop)"), bukan tes yang dimatikan. Spec ini lulus 2/2 di proyek laptop-1280.

## Bukti di peramban
Skenario 1: luring → Arka "Konsisten" + Aulia "Sering Muncul" → StatusSimpan "Tersimpan di HP, dikirim saat ada sinyal", dan `checklist_entries` untuk TP itu masih KOSONG. "TP berikutnya" pindah ke TP 2 tanpa memuat server, Arka "Kadang Muncul" → masih luring. Daring → "Tersimpan otomatis" → tiga baris di DB (K, SM, KM) → muat ulang: ketiganya tampil.
Skenario 2: luring → Bima "Sering Muncul" (DB kosong) → daring lalu `page.reload()` segera → nilai tetap terpilih sesudah muat ulang (dari antrean) → "Tersimpan otomatis" dan DB berisi SM.

## Keputusan yang diambil sendiri
- Kedua skenario di-skip di proyek hp-375 lewat test.skip berpesan, bukan testIgnore global: rancangan menyebut "proyek laptop", dan tata letak HP memakai nama panggilan + segmen Kadang/Sering/Konsisten (layar berbeda).
- Menambah pemeriksaan "isian luring belum sampai ke server" (query DB kosong sesudah klik), supaya tes tidak lulus hanya karena kirimannya ternyata tetap jalan.
- Batas waktu describe 120 detik seperti e2e/ceklis-per-tp.spec.ts; tidak ada waitForTimeout dan timeout bawaan tidak dinaikkan.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
Tidak ada.

## Berisiko
- Skenario 2 bergantung pada muat ulang yang benar-benar terjadi dalam 600 ms sesudah sinyal kembali. Bila mesin sangat lambat, kiriman bisa mendahului muat ulang: tes tetap lulus (nilai ada), tetapi yang terbukti jalur server, bukan antrean. Di mesin ini konsisten di bawah 600 ms.
- Suite e2e bertambah ±17 detik (dua skenario).

## Menutup butir tinjauan
Tidak ada (T-048 menyentuh layar.tsx, di luar daftar berkas misi ini).

## Belum selesai / langkah berikutnya
Kelima misi L05-4 selesai; menunggu tinjauan. Berikutnya L05-5 G2 ceklis per anak (rancangan peninjau).

## Butuh keputusan
Tidak ada.
