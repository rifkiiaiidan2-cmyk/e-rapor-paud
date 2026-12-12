# AGENTS.md: e-Rapor PAUD

Aplikasi rapor PAUD untuk lembaga se-Kota Cimahi. Guru mengisi ceklis TP (KM/SM/K), narasi rapor tersusun otomatis, lalu kepala sekolah menyetujui dan rapor dicetak ke map anak.

Baca dulu sesuai tugas:
- Fitur, data, API, urutan pembangunan: `docs/prd/PRD.md` dan `docs/prd/Spesifikasi-teknis.md`. Jangan menebak hal di daftar Pertanyaan terbuka; tanyakan ke pemilik produk.
- SEMUA hal tampilan: `docs/desain/DESIGN.md`. Wajib dibaca sebelum menyentuh berkas `.tsx` atau `.css`.
- Gambar setiap layar: `docs/desain/layar/INDEKS.md` (kode layar → berkas PNG). Buka gambarnya sebelum membangun layar itu.
- Lingkungan kerja (mesin, port, perintah Windows): `docs/kerja/LINGKUNGAN.md`.

Stack: TypeScript strict (tanpa `any`), Next.js App Router, Tailwind CSS v4, Radix UI, Drizzle + PostgreSQL, pnpm workspace. Bahasa antarmuka: Indonesia.

## Fakta produk yang sering salah dipahami

1. **Tidak ada tagihan, pembayaran, invoice, atau langganan di aplikasi.** PAUD membeli map rapor di luar aplikasi dan mendapat SATU token berisi kuota anak (= jumlah map). PAUD mengaktifkan token sendiri (layar M0), lalu mengisi data lembaga dan akun pertama (M6). Hanya super admin yang membuat token dan menambah kuota. Tabel: `access_tokens`, `quota_changes`.
2. Satu kuota = satu anak sampai lulus. Kuota terpakai = jumlah `students` lembaga dengan `deleted_at is null`. Anak lulus atau keluar tetap dihitung. Hapus karena salah input (mengembalikan kuota) hanya boleh selama rapor anak itu belum pernah dicetak. Kuota habis hanya menahan penambahan anak baru, tidak mengunci rapor yang ada.
3. Isi rapor = buku "Laporan Asesmen Capaian Pembelajaran Murid PAUD" milik lembaga. Data lengkapnya sudah ada: `packages/curriculum/buku-lacp-paud-2025.json` (3 elemen, 14 capaian, 45 sub-elemen, 266 TP, 8 dimensi, 7 butir tumbuh kembang). Jangan mengarang TP.
4. Skala ceklis dan kokurikuler: KM, SM, K. Tumbuh kembang: K, C, B. Bukan BB/MB/BSH/BSB.
5. Narasi disusun per SUB-ELEMEN dan tingkat dari bank kalimat, bukan per TP, dan bukan ditulis AI saat runtime.
6. Peran: super admin (pengelola platform, dari variabel lingkungan), admin lembaga, kepala satuan (punya semua hak admin), guru, orang tua (tanpa akun: tautan + PIN). Satu akun boleh punya beberapa peran di satu lembaga.
7. Kode layar M/G/K/A/O/P/C/X mengacu ke `docs/desain/layar/`. Kalau gambar dan DESIGN.md berbeda, DESIGN.md yang benar; catat bedanya di laporan.

## Aturan tampilan (ringkas; rinciannya di DESIGN.md)

1. Pakai komponen di `apps/web/components/ui/` sebelum menulis markup sendiri: Kerangka, KepalaLaptop, KepalaHP, Remah, PindahAnak, Tombol, TandaStatus, TabBagian, TabelCeklis, PitaSubElemen, BarisCeklis, ButirCeklisHP, KertasRapor, KotakNarasi, Catatan, StatusSimpan, RingkasKelas, GrupAnak, BarisAnak, Bidang, BidangPilih, KelompokBidang, TabelData, Kosong.
2. Warna, huruf, radius, bayangan hanya dari token di `apps/web/app/tokens.css`: `text-tinta`, `text-tinta-redup`, `bg-map`, `bg-pita`, `bg-latar`, `bg-kertas`, `border-garis`, `border-garis-kontrol`, `text-berhasil`, `text-perhatian`, `text-bahaya`, `text-stempel`, `font-ui`, `font-rapor`, `text-judul`, `text-judul-hp`, `text-judul-kecil`, `text-isi`, `text-isi-hp`, `text-kecil`, `text-keterangan`, `rounded-kecil`, `rounded-sedang`, `rounded-bulat`, `shadow-kertas`, `min-h-sentuh`, `min-h-sentuh-hp`.
3. Dilarang di halaman: warna hex, `bg-blue-500` dan palet bawaan lain, `text-sm`/`text-lg` dan ukuran bawaan lain, `rounded-lg`, `shadow-md`, nilai arbitrer `w-[13px]`, atribut `style`, `uppercase`, gradasi, emoji. Palet bawaan sudah dimatikan, jadi kelas itu tidak menghasilkan apa pun.
4. Satu tombol `ragam="utama"` per layar. Label tombol menyebut hasilnya ("Ajukan 14 rapor ke kepala sekolah").
5. Status tidak pernah warna saja: selalu ikon atau teks.
6. Pilihan KM/SM/K selalu radio asli. Label formulir selalu terlihat. Target sentuh minimal 44px.
7. Satu titik patah: `lg` (1024px). Di bawahnya tata letak HP (KepalaHP + NavBawah), di atasnya laptop (NavSamping).
8. Layar baru: cari resepnya di DESIGN.md bagian 7. Tidak ada resepnya: pakai pola 7.8 (daftar), 7.9 (formulir), atau tiru `app/(contoh)/contoh/isi-rapor` dan `app/(contoh)/contoh/kelas`.
9. Butuh komponen baru: buat di `components/ui/` dengan token yang sama, beri komentar kapan dipakai, lalu tambahkan barisnya di tabel DESIGN.md bagian 5. Jangan menimpa gaya komponen lewat `className` (yang menang ditentukan urutan CSS, bukan urutan kelas); tambahkan ragam baru.
10. Semua teks antarmuka di `apps/web/messages/id.ts`.

## Agent

- `ui-rapor` (utama): semua tugas tampilan. Menjalankan `periksa-desain` sebelum selesai.
- `backend-rapor` (utama): database, server action, otorisasi, token dan kuota, narasi, cetak, tes.
- `periksa-desain` (baca-saja): meninjau tampilan terhadap DESIGN.md, memakai foto layar.

Satu sesi untuk satu tugas. Instruksi lengkap tiap peran ada di dua tempat yang isinya sama:
- DeepSeek Harness: skill di `.dsh/skills/<nama>/SKILL.md`. Muat skill yang sesuai di awal tugas.
- OpenCode: agent di `.opencode/agents/<nama>.md`, dipilih dengan Tab.

## Serah terima (wajib di setiap tugas)

Pekerjaan ini ditinjau oleh model lain yang hanya membaca ringkasan, bukan seluruh kode. Karena itu:
1. Awal tugas: baca `docs/kerja/STATUS.md` dan bagian Terbuka di `docs/kerja/TINJAUAN.md`.
2. Akhir tugas: `pnpm periksa` lolos, tulis `docs/kerja/laporan/NNN-judul.md` (bentuk dari `000-contoh.md`, maksimal 40 baris), perbarui STATUS.md, jalankan `pnpm periksa --cepat` sekali lagi (langkah "laporan" menolak laporan lebih dari 40 baris), lalu SATU commit `[NNN] judul`.
3. Semua yang menyimpang, belum selesai, atau berisiko ditulis di laporan. Yang tidak ditulis dianggap tidak ada, dan bila ditemukan peninjau, laporan dianggap tidak jujur.
4. `docs/kerja/TINJAUAN.md` hanya ditulis peninjau. Agent tidak mengubahnya.
5. Rancangan tugas (mulai langkah 5): peninjau menulis `docs/kerja/tugas/LNN-n-judul.md` sebelum tugas dikerjakan. Rancangan itu kontrak: keputusan desain, skema, kasus tepi, dan tes penerimaannya diikuti apa adanya. Tes di folder `tes/` rancangan disalin tanpa mengubah `expect`. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, berhenti di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Agent tidak mengubah berkas rancangan.
6. Misi kecil (mulai 9 Des 2026). Prompt yang menyebut "Kerjakan HANYA MISI n" berarti:
   - kerjakan misi itu saja, lalu commit dan berhenti, walau misi berikutnya terlihat mudah;
   - sentuh hanya berkas di daftar misi itu; berkas lain = berhenti dan tulis "Butuh keputusan";
   - tes yang gagal sesudah 2 kali perbaikan = berhenti dan tulis "Butuh keputusan". Jangan menaikkan timeout, jangan membuat skrip coretan `.tmp-*`. Jangan `git commit --amend` atau menulis ulang commit yang sudah ada; perbaikan = commit baru.

## Perintah

```bash
pnpm dev            # menjalankan web
pnpm periksa        # typecheck + cek:desain + test, ringkasan ke docs/kerja/periksa-terakhir.json
pnpm periksa --cepat  # tanpa test, untuk perulangan saat bekerja
pnpm siapkan-foto   # data palsu lembaga/akun/token/anak + cookie ke docs/kerja/ (--bersihkan untuk hapus)
pnpm foto /rute     # foto layar 375 dan 1280 ke docs/kerja/foto/ (server dev harus jalan; --penuh, --sesi <berkas>)
pnpm typecheck      # tsc --noEmit
pnpm cek:desain     # pemeriksa konsistensi tampilan
pnpm test           # vitest + playwright
```

Skrip di package.json akar: `"periksa": "node scripts/periksa.mjs"`, `"foto": "node scripts/foto-layar.mjs"`, `"siapkan-foto": "node apps/web/scripts/siapkan-foto.mjs"`, `"cek:desain": "node scripts/cek-desain.mjs"`.

Layar baru TIDAK menambah skrip foto sendiri (butir tinjauan T-038): pakai `pnpm siapkan-foto` lalu `pnpm foto /rute`.

## Selesai berarti

Untuk setiap tugas yang menyentuh tampilan:
- [ ] `pnpm typecheck` dan `pnpm cek:desain` lolos.
- [ ] Dicek di lebar 375px dan 1280px; tidak ada gulir menyamping di level halaman.
- [ ] Hanya komponen dan token dari kit desain; tidak ada warna, ukuran, atau komponen tiruan baru.
- [ ] Setiap layar isian punya StatusSimpan; setiap daftar punya keadaan Kosong.
- [ ] Teks baru ada di `messages/id.ts`.

Jangan menonaktifkan atau melewati tes yang gagal. Jangan memakai data anak asli di lokal atau staging.
