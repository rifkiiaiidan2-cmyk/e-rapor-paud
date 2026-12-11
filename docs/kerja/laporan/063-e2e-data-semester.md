# 063 E2E data semester dan penutup L06-1 (L06-1 misi 9)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 9  |  Commit: [063]

## Tugas
Tes e2e tab Data semester (laptop dan hp-375), foto layar, dan penutup L06-1 (F08).

## Mengikuti
Rancangan L06-1 "Tes penerimaan" dan "Syarat UI misi 7-9" butir 1 dan 6. Pola `ceklis-anak.spec.ts` dan `ceklis-luring.spec.ts`.

## Berkas
- apps/web/e2e/data-semester.spec.ts (baru, 5 skenario)
- apps/web/messages/id.ts + .../data-semester.tsx (huruf K/C/B pindah ke messages, AGENTS 10)
- docs/kerja/STATUS.md, rancangan L06-1

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 430 lulus; e2e 53 lulus, naik 8 dari 45; 4 dilewati: 2 lama ceklis-luring dan 2 baru skenario 2 dan 5, semuanya khusus laptop di hp-375). Periksa ini sudah berjalan penuh (dua proyek) saat pemilik produk menunda tes HP; mulai misi berikutnya e2e hp-375 dilewati dan dicatat, dijalankan penuh setelah semua selesai.

## Skenario (laptop dan HP kecuali disebut)
1. Isi semua bidang: peringatan 1080 cm tampil, DB berisi 18,4/1080/50/2/1/0 dan 7 penilaian, tab 10/10, kertas halaman 7 (laptop: kolom kanan; HP: Lihat rapor), tetap sesudah muat ulang.
2. Laptop: ketik "12" di Berat, `checklist_entries` anak itu tetap kosong.
3. "abc" menahan pindah anak (URL tetap, Catatan tampil, isian sah tetap tersimpan); setelah "19" Catatan hilang dan pindah berjalan.
4. Anak keluar: kolom dan segmen nonaktif, Catatan "hanya bisa dilihat".
5. Laptop: tanpa sinyal, kirim ditahan, muat ulang menampilkan nilai dari antrean perangkat, dilepas = DB berisi.

## Keputusan yang diambil sendiri
- Skenario 2 dan 5 hanya di laptop (papan ketik milik laptop; luring sengaja hanya laptop sejak L05-4 misi 5): itu 2 tes dilewati di hp-375, bukan kegagalan.
- Hasil tersimpan diperiksa dengan `expect.poll` ke DB, bukan dari StatusSimpan: status awal sudah "Tersimpan otomatis" sebelum ketikan sempat masuk antrean (jeda 600 ms).
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Foto: `pnpm foto` tidak bisa mengeklik tab, jadi foto tab Data diambil dengan skrip sekali pakai (docs/kerja/foto/data-semester-*.png, di luar git).
## Berisiko
- Spec memakai lembaga palsu sendiri dan menghapus `growth_ratings` + `semester_records` lebih dulu di afterAll; spec ceklis lain tidak menulis ke tabel itu.
- Belum ada tes e2e untuk anak tanpa butir tumbuh kembang di kurikulum, dan untuk guru kelas lain (keduanya teruji di unit server).

## Bukti
- Uji gigit e2e (kode aplikasi dirusak sementara, lalu dipulihkan): `takTerurai` dimatikan membuat skenario 3 gagal; antrean tidak menimpa layar saat dibuka membuat skenario 5 gagal; peringatan rentang dihapus dan ketikan sah tidak masuk antrean masing-masing membuat skenario 1 gagal.
## Ringkas L06-1 ([055]-[063])
Skema+RLS, pustaka angka/rentang, server ukuran dan tumbuh kembang, antrean perangkat, pengiriman, pengirim React, tab G2, e2e. Sisa: tinjauan independen, kokurikuler (L06-2).
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / kokurikuler (a hanya nama kegiatan, b seluruh tab) masih menunggu jawaban pemilik produk.
