# Status proyek

Satu halaman, selalu terkini. Diperbarui oleh agent di akhir SETIAP tugas (sebelum commit) dan oleh peninjau setelah meninjau. Maksimal 60 baris: ganti isinya, jangan menumpuk riwayat (riwayat ada di laporan/ dan git log).

Diperbarui: 2026-12-07, oleh: backend-rapor (laporan 001)

## Sekarang

- Langkah aktif: 2. Masuk, aktivasi token dan isian awal PAUD (M0, M6)
- Sedang dikerjakan: belum ada
- Tertahan: MinIO belum bisa dinyalakan (Docker Hub menolak gambar minio/minio; lihat laporan 001 "Butuh keputusan")

## Urutan pembangunan (PRD, tab Spesifikasi teknis)

| No | Langkah | Fitur | Syarat selesai | Keadaan |
|---|---|---|---|---|
| 1 | Fondasi: monorepo, Next.js, Drizzle, Docker Compose, CI, kit desain terpasang | | `pnpm test` dan lint lulus di CI, /contoh/isi-rapor dan /contoh/kelas tampil | selesai (menunggu tinjauan) |
| 2 | Masuk, aktivasi token dan isian awal PAUD (M0, M6), peran, undangan guru, `authorize`, buat token minimal | F01, F17 | Tes matriks hak akses lulus; token sekali pakai | belum |
| 3 | Template kurikulum: skema JSON, validator, impor, halaman pengelola | F04 | Contoh Data template terimpor dan pohonnya tampil | belum |
| 4 | Tahun ajaran, semester, kelas, guru, anak, identitas, impor Excel, batas kuota | F02, F03, F17 | Impor 30 anak < 1 menit, baris salah ditandai, kuota tidak terlampaui | belum |
| 5 | Ceklis kelas di HP dan laptop, simpan otomatis, antrean tanpa sinyal | F05, F06 | Tes ujung ke ujung tanpa sinyal lalu tersinkron lulus | belum |
| 6 | Data semester, kokurikuler, tumbuh kembang | F07, F08 | Isian tersimpan, peringatan rentang tampil | belum |
| 7 | Bank narasi, penyusunan narasi, ganti dan edit kalimat | F09, F10, F12 | Semua tes unit algoritma lulus | belum |
| 8 | Anti-kembar, pengajuan, persetujuan, status, log audit | F11, F13, F19 | Paragraf kembar menahan pengajuan (tes e2e) | belum |
| 9 | Cetak halaman 1–7, antrean, unduhan | F14 | Gambar acuan disetujui pemilik produk, 15 anak < 60 detik | belum |
| 10 | Tautan orang tua, PIN, refleksi | F15, F16 | Kunci setelah 5 PIN salah, refleksi tercetak di hal. 7 | belum |
| 11 | Dasbor super admin: daftar token, tambah kuota, pantau lembaga (P1, P2) | F17, F18 | Token, batas kuota, dan tambah kuota lulus tes | belum |
| 12 | Pengerasan keamanan, uji beban, staging pilot | | k6 lulus, staging berisi data palsu siap demo | belum |

Keadaan: belum, dikerjakan, selesai (menunggu tinjauan), diterima (sudah ditinjau).

## Keputusan yang sudah diambil

- 2026-12-07 Tampilan: arah "Lembar Resmi", kit di docs/desain/DESIGN.md. Tailwind v4, lucide-react, Source Sans 3 + Source Serif 4.
- 2026-12-07 Gambar 73 layar di docs/desain/layar/ (INDEKS.md). Kode layar M/G/K/A/O/P/C/X.
- 2026-12-07 Model akses: token per PAUD + kuota anak, dibuat super admin. TIDAK ada tagihan, pembayaran, atau invoice di aplikasi (PRD bagian Model bisnis).
- 2026-12-07 Susunan TP buku boleh dipakai (buku milik lembaga).
- 2026-12-07 Fondasi: Next 16.5, React 19.3, Tailwind 4.3, Drizzle 0.45, Vitest 5.1, Playwright 1.65, TS 5.9 (bukan 7.x). Skrip lewat Node (.mjs) agar jalan di PowerShell dan Git Bash.

## Butuh keputusan pemilik produk

- Tafsiran kuota: anak lulus tidak mengembalikan kuota; anak dihapus karena salah input mengembalikan kuota. Bangun sesuai ini sampai dijawab.
- Lembar isian kosong untuk tulis tangan: perlu atau tidak (belum masuk langkah mana pun).
- MinIO: Docker Hub menolak gambar minio/minio dan minio/mc (7 Des 2026). Pakai cermin lain atau tunda ke langkah 4?
- Web sebagai layanan Docker Compose: perlu sekarang (butuh Dockerfile) atau cukup `pnpm dev` sampai staging langkah 12?

## Data yang belum siap

- (Sudah siap) Teks seluruh TP ada di packages/curriculum/buku-lacp-paud-2025.json: 266 TP, 45 sub-elemen. Baca README di folder itu.
- Bank narasi baru draf; isi final disusun bersama praktisi PAUD sebelum langkah 7 dianggap selesai.
