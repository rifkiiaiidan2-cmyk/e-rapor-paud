# AGENTS.md: e-Rapor PAUD

Aplikasi rapor PAUD untuk lembaga se-Kota Cimahi. Guru mengisi ceklis TP (KM/SM/K), narasi rapor tersusun otomatis, lalu kepala sekolah menyetujui dan rapor dicetak ke map anak.

Baca dulu sesuai tugas:
- Fitur, data, API, urutan pembangunan: `docs/prd/` (ekspor PRD). Jangan menebak hal di daftar Pertanyaan terbuka; tanyakan ke pemilik produk.
- SEMUA hal tampilan: `docs/desain/DESIGN.md`. Wajib dibaca sebelum menyentuh berkas `.tsx` atau `.css`.

Stack: TypeScript strict (tanpa `any`), Next.js App Router, Tailwind CSS v4, Radix UI, Drizzle + PostgreSQL, pnpm workspace. Bahasa antarmuka: Indonesia.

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
2. Akhir tugas: `pnpm periksa` lolos, tulis `docs/kerja/laporan/NNN-judul.md` (bentuk dari `000-contoh.md`, maksimal 40 baris), perbarui STATUS.md, lalu SATU commit `[NNN] judul`.
3. Semua yang menyimpang, belum selesai, atau berisiko ditulis di laporan. Yang tidak ditulis dianggap tidak ada, dan bila ditemukan peninjau, laporan dianggap tidak jujur.
4. `docs/kerja/TINJAUAN.md` hanya ditulis peninjau. Agent tidak mengubahnya.

## Perintah

```bash
pnpm dev            # menjalankan web
pnpm periksa        # typecheck + cek:desain + test, ringkasan ke docs/kerja/periksa-terakhir.json
pnpm periksa --cepat  # tanpa test, untuk perulangan saat bekerja
pnpm foto /rute     # foto layar 375 dan 1280 ke docs/kerja/foto/ (server dev harus jalan)
pnpm typecheck      # tsc --noEmit
pnpm cek:desain     # pemeriksa konsistensi tampilan
pnpm test           # vitest + playwright
```

Skrip di package.json akar: `"periksa": "node scripts/periksa.mjs"`, `"foto": "node scripts/foto-layar.mjs"`, `"cek:desain": "node scripts/cek-desain.mjs"`.

## Selesai berarti

Untuk setiap tugas yang menyentuh tampilan:
- [ ] `pnpm typecheck` dan `pnpm cek:desain` lolos.
- [ ] Dicek di lebar 375px dan 1280px; tidak ada gulir menyamping di level halaman.
- [ ] Hanya komponen dan token dari kit desain; tidak ada warna, ukuran, atau komponen tiruan baru.
- [ ] Setiap layar isian punya StatusSimpan; setiap daftar punya keadaan Kosong.
- [ ] Teks baru ada di `messages/id.ts`.

Jangan menonaktifkan atau melewati tes yang gagal. Jangan memakai data anak asli di lokal atau staging.
