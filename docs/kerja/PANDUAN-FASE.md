# Panduan fase pembangunan (untuk pemilik produk)

Berkas ini untuk Anda, bukan untuk agent. Agent bekerja dari `STATUS.md`, PRD di `docs/prd/`, dan `docs/desain/`.

## Cara kerja setiap tugas

0. Mulai langkah 5: sebelum tugas baru, buka Claude Code dan ketik **rancang tugas langkah N** (atau `/rancang-tugas`). Claude menulis `docs/kerja/tugas/LNN-n-judul.md` (keputusan, skema, kasus tepi, tes penerimaan) dan memberi perintah siap tempel, termasuk effort (model: v4.1-flash; tugas besar dipecah jadi beberapa sesi). Perbaikan dari TINJAUAN tidak butuh rancangan.
1. Buka DeepSeek Harness di workspace `C:\Users\rifki\e-rapor-paud\app`, buat sesi baru, lalu ketik: **Pakai skill `<agent>`. `<perintah>`**, dengan agent dan perintah dari tabel di bawah. Contoh: "Pakai skill backend-rapor. Kerjakan langkah 1 di STATUS.md". Satu sesi untuk satu tugas. (Di OpenCode: pilih agent dengan Tab, lalu ketik perintahnya.)
2. Agent bekerja, menjalankan `pnpm periksa`, menulis laporan di `docs/kerja/laporan/`, dan membuat satu commit `[NNN] judul`. Agent tidak melakukan push; unggah ke GitHub dilakukan setelah tinjauan bersih (`git push`, atau minta Claude).
3. Buka Claude Code di folder yang sama dan ketik **periksa kerja opencode**. Claude menulis temuan ke `docs/kerja/TINJAUAN.md`.
4. Ada temuan terbuka? Sesi Harness baru: **Pakai skill ui-rapor (atau backend-rapor). Kerjakan butir Terbuka di TINJAUAN.md**. Ulangi langkah 3 sampai bersih.
5. Baru lanjut ke tugas berikutnya.

Aturan pegangan:
- Jangan minta DeepSeek mengubah PRD, DESIGN.md, `tokens.css`, atau `components/ui/` yang sudah ada. Perubahan desain lewat Claude.
- PRD di Claude Docs berubah → minta Claude mengekspor ulang ke `docs/prd/`.
- Agent bertanya soal hal di Pertanyaan terbuka → jawab di chat Harness, lalu minta Claude mencatatnya di PRD.

## Fase 0 · Persiapan

| Butir | Keadaan |
|---|---|
| PRD dua tab diperbarui ke model token, diekspor ke `docs/prd/` | Selesai (Claude) |
| Kit desain, DESIGN.md, 73 gambar layar di `docs/desain/layar/` | Selesai (Claude) |
| Data 266 TP dari buku di `packages/curriculum/` | Selesai (Claude) |
| Repo git, skill DeepSeek Harness di `.dsh/skills/` (juga agent OpenCode): `ui-rapor`, `backend-rapor`, `periksa-desain` | Selesai (Claude) |
| pnpm 10 terpasang | Selesai (Claude) |
| Docker Desktop 29.10 terpasang dan teruji (untuk PostgreSQL dan MinIO). Nyalakan Docker Desktop setiap kali mau koding | Selesai (Claude) |
| Identitas git (rifkiiaiidan2-cmyk, email noreply GitHub) dan repo privat github.com/rifkiiaiidan2-cmyk/e-rapor-paud | Selesai (Claude) |

## Fase 1 · Fondasi (langkah 1)

| Tugas | Skill | Perintah |
|---|---|---|
| 001 Monorepo pnpm, Next.js App Router, Tailwind v4 + kit desain, Drizzle, Docker Compose (postgres, minio), ESLint, Vitest, Playwright, CI | backend-rapor | Kerjakan langkah 1 di STATUS.md |

Selesai bila: `pnpm periksa` lolos, `/contoh/isi-rapor` dan `/contoh/kelas` tampil sama dengan gambar G2 dan G1.

## Fase 2 · Pintu masuk (langkah 2)

| Tugas | Skill | Perintah |
|---|---|---|
| 002 Better Auth, peran per lembaga, `authorize`, `scoped`, tabel token, aktivasi token, buat token minimal | backend-rapor | Kerjakan langkah 2 di STATUS.md, bagian server dan tes matriks hak akses |
| 003 Layar M0, M6-1 sampai M6-3, M1 sampai M5, menu tiap peran (Kerangka) | ui-rapor | Bangun layar M0, M6, dan M1 sampai M5 sesuai docs/desain/layar/1 Masuk dan aktivasi |

Selesai bila: PAUD baru bisa memasukkan token, mengisi data, lalu masuk; token kedua kali ditolak.

## Fase 3 · Data dasar (langkah 3 dan 4)

| Tugas | Skill | Perintah |
|---|---|---|
| 004 Skema Zod template, validator, impor `buku-lacp-paud-2025.json`, layar P3 | backend-rapor | Kerjakan langkah 3 di STATUS.md memakai packages/curriculum/buku-lacp-paud-2025.json |
| 005 Tahun ajaran, kelas, guru, anak, identitas, batas kuota, impor Excel (server) | backend-rapor | Kerjakan langkah 4 di STATUS.md, bagian server |
| 006 Layar A1 sampai A8 dan X5 | ui-rapor | Bangun layar A1 sampai A8 dan X5 sesuai gambar di docs/desain/layar |

Selesai bila: validator mencetak 266 TP / 45 sub-elemen, impor 30 anak < 1 menit, kuota tidak bisa terlampaui.

## Fase 4 · Inti guru (langkah 5 dan 6)

| Tugas | Skill | Perintah |
|---|---|---|
| 007 Simpan ceklis per sel, antrean tanpa sinyal (Dexie), data semester, kokurikuler, tumbuh kembang | backend-rapor | Kerjakan langkah 5 dan 6 di STATUS.md, bagian server |
| 008 Layar G1, G2 (ceklis, kokurikuler, data semester), G3, G6, X1 sampai X3 | ui-rapor | Bangun layar G1, G2, G2-K, G2-D, G3, G6 sesuai gambar |

Selesai bila: tes ujung ke ujung tanpa sinyal lalu tersinkron lulus. Uji sendiri di HP lewat jaringan lokal.

## Fase 5 · Narasi dan persetujuan (langkah 7 dan 8)

Syarat sebelum mulai: **bank narasi** minimal untuk beberapa sub-elemen sudah disusun bersama ibu (Claude bisa membuat draf untuk ditinjau).

| Tugas | Skill | Perintah |
|---|---|---|
| 009 Bank narasi, penyusunan narasi, ganti dan edit kalimat (tes unit algoritma) | backend-rapor | Kerjakan langkah 7 di STATUS.md |
| 010 Layar G2-R, G2-G, G2-L, K4, P4 | ui-rapor | Bangun layar G2-R, G2-G, G2-L, K4, P4 sesuai gambar |
| 011 Anti-kembar, pengajuan, persetujuan, status, buka kunci, log | backend-rapor | Kerjakan langkah 8 di STATUS.md |
| 012 Layar G4, K1, K1-B, K1-D, K6, K7 | ui-rapor | Bangun layar G4, K1, K1-B, K1-D, K6, K7 sesuai gambar |

Selesai bila: paragraf kembar menahan pengajuan di tes ujung ke ujung.

## Fase 6 · Keluaran (langkah 9 dan 10)

| Tugas | Skill | Perintah |
|---|---|---|
| 013 Antrean cetak, worker Playwright, halaman cetak C1 sampai C7, uji visual | backend-rapor | Kerjakan langkah 9 di STATUS.md |
| 014 Layar K2 | ui-rapor | Bangun layar K2 sesuai gambar |
| 015 Tautan orang tua, PIN, refleksi | backend-rapor | Kerjakan langkah 10 di STATUS.md |
| 016 Layar O1, O1-G, O1-X, O2, O3, K3 | ui-rapor | Bangun layar O1 sampai O3 dan K3 sesuai gambar |

Selesai bila: Anda menyetujui hasil cetak C1 sampai C7 di kertas A4 sungguhan dan memasukkannya ke map.

## Fase 7 · Super admin dan pilot (langkah 11 dan 12)

| Tugas | Skill | Perintah |
|---|---|---|
| 017 Daftar token, tambah kuota, pantau lembaga, log audit (server) | backend-rapor | Kerjakan langkah 11 di STATUS.md |
| 018 Layar P1, P1-K, P2, P2-B, P5 | ui-rapor | Bangun layar P1, P2, P5 sesuai gambar |
| 019 Keamanan, uji beban k6, staging data palsu | backend-rapor | Kerjakan langkah 12 di STATUS.md |

Selesai bila: staging bisa didemokan ke PAUD pilot dan Dinas. Gate bisnis: 26 Februari 2027 (3 PAUD setuju pilot, jawaban Dinas soal BOP).

## Keputusan yang masih ditunggu dari Anda

- (Dijawab 7 Des, lihat STATUS.md) Tafsiran kuota, lembar isian kosong, MinIO, Dockerfile web. Pertanyaan terbuka di PRD Claude Docs belum ditandai terjawab.
- Isi bank narasi bersama ibu (sebelum Fase 5).
- Surat izin HIMPAUDI dan jawaban tertulis Dinas (sebelum pilot).
