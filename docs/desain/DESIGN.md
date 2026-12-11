# Sistem desain e-Rapor PAUD: "Lembar Resmi"

Dokumen ini adalah acuan tunggal untuk tampilan. Kalau ada yang bertentangan dengan dokumen lain, dokumen ini yang benar untuk urusan tampilan; PRD yang benar untuk urusan fitur dan data.

Arahnya: tenang, rapi, layak dipakai dinas. Navy untuk kerangka, satu biru ("pita") untuk aksi, kertas putih untuk isi rapor. Ceklis meniru buku rapor asli: kolom KM, SM, K dan pita biru per sub-elemen. Guru harus langsung merasa "ini buku rapor saya, versi layar".

Acuan visual: gambar semua layar di `docs/desain/layar/` (dari berkas FigCraft, lihat bagian 12). Layar acuan yang bisa dijalankan: `apps/web/app/(contoh)/contoh/isi-rapor` dan `.../contoh/kelas`.

## 1. Cara kerja (wajib dibaca sebelum menulis UI)

1. Semua warna, huruf, radius, dan bayangan ada di `apps/web/app/tokens.css`. Palet bawaan Tailwind dimatikan: `bg-blue-500`, `text-sm`, `rounded-lg`, `shadow-md` tidak menghasilkan apa pun.
2. Komponen jadi ada di `apps/web/components/ui/`. Cari di sana dulu (tabel di bagian 5). Jangan membuat tombol, tanda status, ceklis, tab, atau kartu sendiri.
3. Halaman hanya menyusun komponen + kelas tata letak (`flex`, `grid`, `gap-*`, `p-*`, `lg:*`). Kelas khusus dengan nilai arbitrer (`w-[13px]`) hanya boleh di dalam `components/ui/`.
4. Setelah menulis UI, jalankan `pnpm cek:desain`. Harus lolos sebelum commit.
5. Butuh komponen yang belum ada? Buat di `components/ui/` memakai token yang sama, tulis komentar kapan dipakai, lalu tambahkan barisnya di tabel bagian 5.

Pemasangan (sekali, di `apps/web`):

```bash
pnpm add lucide-react @fontsource-variable/source-sans-3 @fontsource-variable/source-serif-4
pnpm add -D tailwindcss @tailwindcss/postcss
```

```css
/* app/globals.css */
@import "tailwindcss";
@import "./tokens.css";
```

```tsx
// app/layout.tsx
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/source-serif-4";
import "./globals.css";
// <html lang="id"> ... <body>{children}</body>
```

```json
// package.json akar
"scripts": { "cek:desain": "node scripts/cek-desain.mjs" }
```

## 2. Warna

Selalu pakai nama token sebagai kelas: `bg-<token>`, `text-<token>`, `border-<token>`, `ring-<token>`.

| Token | Hex | Dipakai untuk |
|---|---|---|
| `tinta` | #1A2433 | Teks utama |
| `tinta-redup` | #5A6678 | Teks kedua, keterangan, nomor TP |
| `map` | #0F2340 | Menu samping, kepala HP, kepala tabel ceklis, pilihan terpilih |
| `map-aktif` | #1C3458 | Item menu terpilih, hover di atas map |
| `map-garis` | #23395C | Pemisah di atas map |
| `map-kontrol` | #6F87AB | Tepi chip/tombol di atas map |
| `map-teks` | #C9D4E5 | Teks menu di atas map |
| `map-teks-redup` | #9FB0C9 | Keterangan kecil di atas map |
| `pita` | #1F5FAF | SATU-SATUNYA warna aksi: tombol utama, tautan, tab aktif, fokus |
| `pita-tekan` | #184C8C | Hover/tekan tombol utama |
| `pita-muda` | #E8F0FB | Pita sub-elemen, kepala kotak narasi, catatan info |
| `pita-garis` | #C9DAF2 | Garis pita sub-elemen |
| `latar` | #F2F4F7 | Latar halaman |
| `kertas` | #FFFFFF | Panel, tabel, halaman rapor |
| `garis` | #D6DCE4 | Tepi panel, pemisah bagian |
| `garis-muda` | #EBEEF2 | Pemisah baris tabel |
| `garis-kontrol` | #7D8797 | Tepi kontrol yang BELUM dipilih (radio, input, tombol kedua). Jangan diganti yang lebih pucat: kontras minimal 3:1 |
| `berhasil` / `berhasil-muda` | #1E7A4C / #E6F4EC | Lengkap, siap diajukan, tersimpan |
| `perhatian` / `perhatian-muda` / `perhatian-garis` | #A15C00 / #FFF7E6 / #F2D49B | Komentar kepala sekolah, belum lengkap, perlu dicek |
| `bahaya` / `bahaya-muda` | #B42318 / #FDECEA | Wajib diperbaiki: dikembalikan, paragraf kembar, galat |
| `stempel` / `stempel-muda` | #5B3FA6 / #EFEAFB | Disetujui kepala sekolah (seperti tinta stempel) |
| `stabilo` | #FFE45E | Garis bawah paragraf mirip |
| `putih` | #FFFFFF | Teks di atas map/pita |

Aturan warna:
- Satu tombol `utama` (pita) per layar. Aksi lain memakai `kedua` atau `teks`.
- Merah hanya untuk yang WAJIB diperbaiki. Belum lengkap itu `perhatian`, bukan merah.
- Warna tidak pernah sendirian: selalu ada ikon atau teks yang menyebut artinya.
- Tidak ada gradasi, bayangan dekoratif, latar berpola, atau warna per elemen (Agama, Jati Diri, dst. semuanya pita).

## 3. Huruf

Dua keluarga saja:
- `font-ui` (Source Sans 3): seluruh antarmuka. Sudah jadi bawaan `body`.
- `font-rapor` (Source Serif 4): HANYA isi rapor, yaitu paragraf narasi dan halaman cetak. Pengecualian: judul TP di layar ceklis tetap `font-ui`.

| Kelas | Ukuran | Dipakai untuk |
|---|---|---|
| `text-judul` | 26px | Judul layar di laptop (satu per layar, `<h1>`) |
| `text-judul-hp` | 22px | Judul layar di HP |
| `text-judul-kecil` | 17px | Judul bagian, nama di KepalaHP, angka ringkasan |
| `text-isi` | 15px | Isi di laptop (bawaan body di >= 768px) |
| `text-isi-hp` | 16px | Isi di HP (bawaan body di < 768px). Teks isi di HP tidak boleh lebih kecil dari ini |
| `text-narasi` | 14,5px | Paragraf narasi di KertasRapor |
| `text-kecil` | 14px | Teks kedua, remah roti, keterangan baris |
| `text-keterangan` | 13px | Label kolom, tanda status, keterangan di menu |

Ketebalan: 400 isi, 600 (`font-semibold`) label dan tombol, 700 (`font-bold`) judul. Angka di tabel/hitungan memakai kelas `angka` (angka sama lebar). Tidak ada huruf kapital semua, tidak ada miring untuk hiasan.

## 4. Jarak, ukuran, dan tata letak

- Jarak kelipatan 4px dengan skala Tailwind biasa: `gap-1` 4, `gap-2` 8, `gap-3` 12, `gap-4` 16, `gap-6` 24, `gap-8` 32.
- Radius: `rounded-kecil` (4px, tanda status), `rounded-sedang` (6px, tombol, panel, input, tabel), `rounded-bulat` (chip tab HP, titik pilihan). Tidak ada yang lain.
- Bayangan: hanya `shadow-kertas` pada KertasRapor.
- Target sentuh: semua yang bisa diklik minimal `min-h-sentuh` (44px); tombol utama di bilah bawah HP `ukuran="hp"` (48px). Jarak antartarget minimal 8px, kecuali segmen yang menyatu (ButirCeklisHP).
- Ikon: hanya `lucide-react`, garis 2. Di halaman pakai `size-4` (16px, di dalam teks) atau `size-5` (20px, ikon berdiri sendiri); ukuran ikon menu dan kepala HP sudah diatur di dalam komponennya. Ikon di samping teks diberi `aria-hidden="true"`; tombol ikon saja wajib `aria-label`.

Titik patah: satu saja, `lg` (1024px).

| Lebar | Kerangka |
|---|---|
| < 1024px (HP, tablet) | KepalaHP navy di atas, isi satu kolom penuh, NavBawah (maks. 4 item) |
| >= 1024px (laptop) | NavSamping navy 232px di kiri, KepalaLaptop, isi dengan padding `px-7` |

Di HP, tabel lebar digulir menyamping di dalam kotaknya (`TabelData` sudah begitu); halaman tidak pernah melebar.

## 5. Komponen

| Komponen | Berkas | Kapan dipakai | Jangan |
|---|---|---|---|
| `Kerangka`, `KepalaLaptop` | Kerangka.tsx | Pembungkus semua layar setelah masuk (di `layout.tsx` tiap peran) dan kepala layar laptop | Membuat menu atau header sendiri di halaman |
| `NavSamping`, `NavBawah` | Navigasi.tsx | Dipasang otomatis oleh Kerangka | Lebih dari 7 item (laptop) atau 4 item (HP) |
| `KepalaHP` | Navigasi.tsx | Paling atas setiap layar di HP; slot `aksi` untuk satu tombol `diAtasMap`, `children` untuk TabBagian | Dua kepala bertumpuk |
| `Remah`, `PindahAnak` | Navigasi.tsx | Laptop, layar sedalam 2 tingkat atau lebih; PindahAnak di layar per anak | Remah di HP (pakai tombol kembali di KepalaHP) |
| `Tombol` | Tombol.tsx | Semua tombol. Ragam: `utama`, `kedua`, `diAtasMap`, `bahaya`, `teks`. `memuat` saat aksi berjalan | Menimpa warna lewat `className` (hasilnya tidak pasti). Butuh tampilan lain = tambah ragam |
| `TandaStatus` | TandaStatus.tsx | Status rapor: `belum`, `siap`, `diajukan`, `dikembalikan`, `disetujui`, `terbit` | Lencana buatan sendiri |
| `TabBagian` | TabBagian.tsx | Bagian rapor satu anak. `ragam="hp"` di dalam KepalaHP | Tab tanpa hitungan terisi/total |
| `TabelCeklis`, `PitaSubElemen`, `BarisCeklis` | Ceklis.tsx | Ceklis TP di laptop, kolom KM/SM/K seperti buku. Tab Kokurikuler (G2-K) memakainya juga: `TabelCeklis kolomNama="Dimensi"`, `BarisCeklis jenis="Dimensi"`, `PitaSubElemen` tanpa `kode` | Tombol KM/SM/K besar berlabel di laptop; menimpa judul kolom lewat `className` |
| `ButirCeklisHP` | Ceklis.tsx | Ceklis TP di HP, segmen Kadang/Sering/Konsisten; `jenis="Dimensi"` untuk delapan dimensi kokurikuler | Tabel kolom di HP |
| `BarisCeklisAnak`, `ButirCeklisAnakHP` | Ceklis.tsx | Ceklis PER TP untuk seluruh kelas (G3): satu baris per anak, nama anak di kolom teks (laptop) atau di atas segmen (HP); radio berlabel nama anak | Ceklis satu anak (itu `BarisCeklis`/`ButirCeklisHP`); menambahkan kolom lain ke barisnya |
| `KertasRapor`, `KotakNarasi` | KertasRapor.tsx | Pratinjau rapor (isi rapor, cek dan ajukan, persetujuan, orang tua). `tanda="kembar"` / `"mirip"` | Menampilkan narasi di luar kertas |
| `KotakKemajuan` | KertasRapor.tsx | Satu kotak per ELEMEN di kertas rapor layar G2 selama narasi belum disusun: kemajuan ceklis elemen itu ("4 dari 8 TP terisi") + catatan bahwa narasi menyusul. Bingkai dan kepalanya sama dengan `KotakNarasi`, tanpa penghitung karakter | Menaruh paragraf narasi atau penghitung karakter di dalamnya (itu `KotakNarasi`); dipakai sesudah langkah 7 |
| `Catatan` | Umpan.tsx | Komentar kepala sekolah (`komentar`), peringatan, galat halaman, info, hasil pemeriksaan baik (`berhasil`, mis. "Token berlaku" di M0) | Notifikasi sementara (pakai Toast Radix, bagian 8) |
| `StatusSimpan` | Umpan.tsx | Wajib di setiap layar isian: tersimpan, menyimpan, luring, gagal | Tombol "Simpan" untuk ceklis (ceklis tersimpan otomatis) |
| `RingkasKelas`, `GrupAnak`, `BarisAnak` | Kelas.tsx | Beranda kelas, daftar anak menurut keadaan | Kartu per anak dalam grid |
| `Bidang`, `BidangPilih`, `KelompokBidang` | Formulir.tsx | Semua formulir: data semester, identitas anak, masuk, PIN | Placeholder sebagai pengganti label |
| `BidangPanjang` | Formulir.tsx | Bidang beberapa baris: alamat lembaga (M6-1), catatan kepala sekolah, refleksi orang tua | Menulis `textarea` sendiri tanpa label |
| `BidangCentang` | Formulir.tsx | Satu kotak centang berlabel: persetujuan pemrosesan data (M6-1), pilihan ganda di dialog | Pilihan KM/SM/K (itu selalu radio) |
| `BidangSandi` | Sandi.tsx | Bidang kata sandi dengan tombol tampilkan/sembunyikan: M1, M2, M6-2 | Memblokir tempel (paste) |
| `PilihSegmen` | PilihSegmen.tsx | Pilihan sedikit dan saling meniadakan berbentuk segmen: ukuran kertas A4/F4 dan cara cetak satu sisi/bolak-balik (A7), tumbuh kembang K/C/B, jenis kelamin | Pilihan banyak (itu `BidangCentang`); KM/SM/K di tabel ceklis (itu `BarisCeklis`/`ButirCeklisHP`) |
| `Panel` | Panel.tsx | Satu panel putih di layar masuk dan aktivasi (M0–M5) | Membungkus layar setelah masuk (itu Kerangka) |
| `TautanTombol` | Tombol.tsx | Tautan yang tampil sebagai tombol karena berpindah halaman ("Aktifkan PAUD dengan token", "Kembali ke halaman masuk") | Tombol untuk aksi; untuk aksi pakai `Tombol` |
| `BarisPilihan` | BarisPilihan.tsx | Baris lebar penuh berjudul + keterangan + panah: memilih peran/lembaga (M4) | Daftar anak (itu GrupAnak/BarisAnak) |
| `DaftarLangkah` | Langkah.tsx | Daftar langkah penyiapan bernomor di beranda sesudah aktivasi (M6-3) | Daftar tugas berulang di layar kerja |
| `TabelData` | Formulir.tsx | Tabel admin: anak, token, lembaga, log. Di HP disembunyikan (`hidden lg:block`) bila ada padanan `BarisDaftar` | Kepala tabel navy (navy khusus ceklis) |
| `BarisDaftar` | BarisDaftar.tsx | Baris daftar admin di HP (7.8): judul + kode, satu baris angka ringkas, tanda kanan (mis. keadaan ikon + kata), panah karena berpindah halaman | Tabel lebar di HP; daftar anak (itu `BarisAnak`) |
| `Kosong` | Formulir.tsx | Keadaan kosong: sebut apa yang belum ada + satu aksi | Layar kosong tanpa arahan |
| `UnggahBerkas` | UnggahBerkas.tsx | Layar yang menerima berkas dari perangkat: impor template kurikulum (P3), impor Excel (A4), pasfoto, bukti transfer | Kotak unggah buatan sendiri di halaman; input berkas tanpa label |

Komponen di bawah ini **belum ada di kit** tetapi sudah digambar di berkas FigCraft (bagian 12). Buat di `components/ui/` saat pertama dibutuhkan, dengan token yang sama, lalu pindahkan barisnya ke tabel di atas.

| Komponen baru | Berkas | Kapan dipakai | Bentuk (lihat halaman Komponen di FigCraft) |
|---|---|---|---|
| `PilihanKalimat` | PilihanKalimat.tsx | Ganti kalimat (G2-G): varian dari bank narasi + "Tulis sendiri" | Daftar radio asli; tiap opsi kotak `rounded-sedang border-garis-kontrol p-3`, terpilih `border-2 border-map bg-pita-muda`; teks kalimat `font-rapor text-narasi`, keterangan "Dipakai n anak" `text-keterangan text-tinta-redup` |
| `Dialog` | Dialog.tsx | Konfirmasi, kembalikan dengan catatan, undang guru (A5), ganti kalimat di HP | Radix Dialog. Ragam `tengah` (bawaan), `bawah` (lembar bawah, sudut atas saja), `penuh` (Lihat rapor). Panel `bg-kertas p-5 border-garis`, latar `bg-map/60`, judul `text-judul-kecil font-bold`, tombol tutup 44px, kaki panel rata kanan. `DialogTutup` = tombol Batal |
| `KartuLembut` | KartuLembut.tsx | Satu blok isi di dalam halaman yang perlu dibedakan dari latar (kartu wali kelas di A2) | `rounded-sedang border-garis bg-kertas p-4`; ikon lucide kiri (disembunyikan di HP), judul tebal, keterangan `text-kecil text-tinta-redup`, slot aksi kanan yang turun ke baris sendiri di HP. Bukan untuk daftar anak (TabelData/GrupAnak) dan tidak boleh di dalam kartu lain |
| `BidangTanggal` | BidangTanggal.tsx | Isian tanggal berformat Indonesia (A6 tahun ajaran, data semester, impor) | Kotak teks ketikan `dd/mm/yyyy` (placeholder `hh/bb/tttt`, inputMode numeric) + tombol kalender 44px yang membuka pemilih bawaan (`lang="id-ID"`). Nilai yang dikirim ke pemanggil selalu ISO `YYYY-MM-DD`; tanggal yang tidak ada di kalender ditolak. Bukan `<input type="date">` polos |
| `BilahKuota` | BilahKuota.tsx | Pemakaian kuota anak: A1, A4, keadaan X5 | Batang 8px `bg-garis-muda` dengan bagian terpakai `bg-pita` (perbandingan lewat flexGrow, bukan persen); angka terpakai/total/sisa `text-kecil text-tinta-redup`. Habis: teks `text-perhatian` dan kata "habis" di kalimatnya |
| `Toast` | Toast.tsx | Hasil aksi (bagian 8), aksi massal yang bisa diurungkan (isi kosong dengan SM) | Radix Toast, dikendalikan `buka`/`onBukaBerubah`. `bg-map text-putih rounded-sedang`, ikon centang, aksi "Urungkan" bergaris bawah (`altText` wajib). 4 detik, 8 detik bila ada aksi. HP di atas NavBawah, laptop pojok kanan bawah |

`BarisAnak` mendapat nada keempat `perhatian` (paragraf mirip, belum ada guru): teks `text-perhatian`, tetap dengan kata-kata.

Dialog, menu tarik-turun, popover, dan toast memakai Radix UI. Pembungkusnya mengikuti token: panel `bg-kertas rounded-sedang border border-garis`, latar gelap di belakang dialog `bg-map/60`, judul `text-judul-kecil font-bold`. Simpan pembungkusnya di `components/ui/` (mis. `Dialog.tsx`) saat pertama kali dibutuhkan.

## 6. Navigasi per peran

| Peran | Menu laptop (NavSamping) | Menu HP (NavBawah, maks. 4) |
|---|---|---|
| Guru | Kelas saya, Ceklis per TP, Cek dan ajukan, Data anak | Kelas, Ceklis, Ajukan, Akun |
| Kepala sekolah | Persetujuan, Kelas dan anak, Cetak, Tautan orang tua, Bank narasi, Log, Pengaturan | Persetujuan, Kelas, Cetak, Lainnya |
| Admin lembaga | Kelas dan anak, Impor, Cetak, Tautan orang tua, Pengaturan | Kelas, Cetak, Tautan, Lainnya |
| Pengelola platform (super admin) | Lembaga, Token, Kurikulum, Bank narasi, Log audit | (laptop saja) |
| Orang tua | Tanpa menu. Satu halaman rapor | Tanpa menu |

Blok nama di kaki NavSamping membuka menu Radix: Akun, Ganti peran, Keluar.

Tidak ada menu tagihan atau pembayaran: PAUD mendapat akses lewat token yang ikut bersama pembelian map (1 token per PAUD, kuota anak = jumlah map). Kuota tampil di Kelas dan anak dan di Pengaturan; aktivasi token ada di layar M0 dan M6.

"Lainnya" membuka daftar sisa menu. Item aktif ditandai `aktif: true` (latar map-aktif di laptop, tebal di HP).

## 7. Resep layar

Setiap resep = susunan komponen dari atas ke bawah. Layar yang belum punya resep dibangun dari pola terdekat (7.8 sampai 7.10).

### 7.1 G1 Kelas saya (guru)

Acuan: `app/(contoh)/contoh/kelas/page.tsx`.

```
HP                                   Laptop
+------------------------------+     +-----------+---------------------------------+
| map: KB Tunas Melati         |     | NavSamping| Kelompok B           (h1)       |
| Kelompok B           (h1)    |     |           | Rapor Semester II. Batas ...    |
| Semester II. Batas ...       |     |           | RingkasKelas (maks. lebar md)   |
| RingkasKelas diAtasMap       |     |           | [Lanjut isi ceklis per TP  >]   |
+------------------------------+     |           | Perlu diperbaiki  3 anak        |
| [Lanjut isi ceklis per TP >] |     |           |  BarisAnak ... TandaStatus  >   |
| Perlu diperbaiki  3 anak     |     |           | Belum selesai  3 anak           |
|  BarisAnak                 > |     |           | Siap diajukan  4 anak           |
| Belum selesai / Siap ...     |     |           | Sudah diajukan  4 anak          |
+------------------------------+     +-----------+---------------------------------+
| NavBawah                     |
```

Urutan grup tetap: Perlu diperbaiki, Belum selesai, Siap diajukan, Sudah diajukan. Grup kosong tidak ditampilkan.

### 7.2 G2 Isi rapor satu anak (guru)

Acuan: `app/(contoh)/contoh/isi-rapor/page.tsx`. Ini layar terpenting: saat guru mengetuk ceklis, paragraf rapor di sebelahnya langsung berubah.

```
Laptop
+-----------+----------------------------------------------------------------+
| NavSamping| Kelompok B / Zahra Aulia                 [<] Anak 14 dari 14 [>]|
|           | Zahra Aulia (h1)  [Dikembalikan kepala sekolah]                  |
|           | Catatan komentar: Bu Ratna: ...                                  |
|           | TabBagian: Agama 6/6 | Jati Diri 17/17 | ... | Data 9/10         |
|           | +--- 7 kolom ----------------------+ +--- 5 kolom -------------+ |
|           | | TabelCeklis                      | | Halaman 6   StatusSimpan| |
|           | |  PitaSubElemen A.I ...           | | KertasRapor             | |
|           | |  1 teks TP          o  o  (o)    | |  KotakNarasi 1 (berubah)| |
|           | |  PitaSubElemen A.II ...          | |  KotakNarasi 2          | |
|           | +----------------------------------+ | [Ganti kalimat] [Ajukan]| |
+-----------+--------------------------------------------------------------------+

HP
+------------------------------+
| KepalaHP: < Zahra Aulia  [Lihat rapor]
|  TabBagian ragam="hp" (chip) |
+------------------------------+
| Catatan komentar             |
| PitaSubElemen A.I            |
| ButirCeklisHP x n            |
| StatusSimpan  [Anak berikutnya] (utama, hp)
+------------------------------+
| NavBawah                     |
```

"Lihat rapor" di HP membuka KertasRapor sebagai lembar penuh (Dialog Radix) dengan tombol Tutup. Bagian Data semester memakai `KelompokBidang` + `Bidang` (berat, tinggi, lingkar kepala dengan `satuan`, ketidakhadiran), bukan ceklis.

### 7.3 G3 Ceklis per TP (satu TP untuk seluruh kelas)

- Laptop: KepalaLaptop (judul = teks TP, sub = "Jati Diri, D.I ... TP 4 dari 11"), lalu `TabelData` berkolom Anak | Tingkat, isi tiap baris memakai tiga radio seperti `BarisCeklis` (buat varian `BarisCeklisAnak` di components/ui bila diperlukan: kolom kiri nama anak, bukan teks TP). Bilah bawah: [TP sebelumnya] (kedua) dan [TP berikutnya] (utama).
- HP: KepalaHP (judul = "TP 4 dari 11", sub = sub-elemen), teks TP sebagai `<h2>` di atas daftar, lalu daftar anak dengan segmen yang sama seperti `ButirCeklisHP` (teks = nama anak). Tautan teks "Isi yang kosong dengan SM" di bawah daftar, dengan Toast "Urungkan".
- Papan ketik di laptop: 1 = KM, 2 = SM, 3 = K (lalu fokus pindah ke anak berikutnya), 0 atau Backspace mengosongkan sel, panah atas/bawah pindah anak, panah kiri/kanan seperti bawaan radio. Baris yang sedang difokus disorot `bg-pita-muda`; teks bantuannya di bawah tabel (lihat PRD bagian Ceklis).

### 7.4 G4 Cek dan ajukan (guru)

KepalaLaptop "Cek dan ajukan". `Catatan perhatian` bila ada paragraf kembar ("3 paragraf sama persis harus diganti dulu"). Daftar anak (GrupAnak/BarisAnak); memilih anak membuka KertasRapor di kanan (laptop) atau layar baru (HP) dengan `KotakNarasi tanda="kembar"` dan `keteranganTanda`. Satu tombol utama di akhir: "Ajukan 8 rapor ke kepala sekolah". Nonaktif selama masih ada paragraf kembar; alasannya ditulis di sampingnya.

### 7.5 K1 Persetujuan (kepala sekolah)

Kiri: daftar rapor diajukan per kelas (GrupAnak). Kanan (laptop): KertasRapor anak terpilih. Aksi di bawah kertas: [Kembalikan dengan catatan] (kedua, membuka Dialog dengan `Bidang` catatan, wajib diisi) dan [Setujui] (utama). Setelah disetujui, tanda berubah ke `disetujui` (stempel). "Setujui semua yang tidak bermasalah" boleh ada sebagai tombol `kedua` di atas daftar, dengan Dialog konfirmasi berisi jumlahnya.

### 7.6 O Orang tua (tautan r/[token])

Tanpa Kerangka dan tanpa menu. Kepala putih tipis: nama lembaga + nama anak. Masuk dengan PIN: satu `Bidang` (`inputMode="numeric"`, `autoComplete="one-time-code"`), tombol utama "Buka rapor", galat menyebut sisa percobaan. Setelah masuk: `KertasRapor` selebar layar (maks. `max-w-3xl`, tengah), lalu kotak Refleksi Orang Tua (`Bidang` multi-baris) dan tombol utama "Kirim refleksi".

### 7.7 Masuk dan undangan

Latar `latar`, satu panel `kertas rounded-sedang border border-garis` maks. `max-w-sm` di tengah. Judul `text-judul-hp` "Masuk ke e-Rapor". Bidang Email (`type="email"`, `autoComplete="email"`) dan Kata sandi (`autoComplete="current-password"`, tombol tampilkan/sembunyikan). Tombol utama selebar panel. Tautan teks "Lupa kata sandi". Tempel (paste) tidak boleh diblokir.

### 7.8 Pola daftar/tabel admin (data anak, token, lembaga, log)

KepalaLaptop (judul + tombol utama di `kanan`, mis. "Tambah anak") → baris saring (BidangPilih/Bidang cari, sebaris) → `TabelData` → `Kosong` bila tidak ada data. Di HP: KepalaHP + daftar (`GrupAnak`/`BarisAnak` untuk anak, `BarisDaftar` untuk daftar admin lain), bukan tabel lebar: kolom terakhir tabel selalu terpotong di 375px. Tabel hanya di laptop (`hidden lg:block`).

**Aksi yang mengubah keadaan untuk seluruh lembaga** (contoh: "Pindah ke Semester II" di A1, yang membuka semester itu untuk semua guru) memakai tombol `ragam="kedua"` + `Dialog` konfirmasi yang menyebut akibatnya ("Semua guru akan membuka Semester II …"), bukan tombol utama layar. Di laptop tombolnya duduk sebaris dengan kalimat semester di kepala layar; di HP ia mendapat bilah sendiri di bawah KepalaHP, karena KepalaLaptop tidak tampil di HP.

### 7.9 Pola formulir (data semester, identitas anak, pengaturan, impor)

KepalaLaptop/KepalaHP → `KelompokBidang` per kelompok → bidang satu kolom di HP, dua kolom di laptop (`grid lg:grid-cols-2 gap-4`) → StatusSimpan (simpan otomatis) atau satu tombol utama di akhir yang menyebut hasilnya ("Simpan identitas Zahra"). Galat di bawah bidangnya; bila galat lebih dari satu setelah dikirim, `Catatan ragam="bahaya"` di atas berisi daftar tautan ke tiap bidang.

### 7.10 Pola cetak (print/[jobId]/[part])

Ukuran A4 sesuai PRD (bagian Spesifikasi cetak). Isi memakai `font-rapor`, garis dan kepala kotak `map` + `pita-muda` seperti KertasRapor. Tanpa Kerangka, tanpa tombol.

## 8. Umpan balik dan keadaan

| Keadaan | Tampilan |
|---|---|
| Menyimpan otomatis | `StatusSimpan` (menyimpan, tersimpan) |
| Tanpa sinyal | `StatusSimpan keadaan="luring"`; ceklis tetap bisa diisi |
| Aksi berjalan | `Tombol memuat` |
| Berhasil (ajukan, setujui, terbitkan) | Toast Radix 4 detik, `aria-live="polite"`, kata kerja sama dengan tombolnya: tombol "Ajukan 8 rapor" → "8 rapor diajukan" |
| Aksi massal (isi kosong dengan SM, setujui semua) | Toast dengan tombol "Urungkan" |
| Hapus atau tindakan yang tidak bisa dibatalkan | Dialog konfirmasi, tombol `bahaya` menyebut objeknya ("Hapus data Zahra") |
| Galat simpan | `StatusSimpan keadaan="gagal"` + coba lagi otomatis |
| Galat halaman | `Catatan ragam="bahaya"`: apa yang terjadi + apa yang bisa dilakukan |
| Data kosong | `Kosong` |
| Memuat > 1 detik | Kerangka abu (`bg-garis-muda rounded-sedang animate-pulse`) setinggi isinya, bukan putaran di tengah layar |

## 9. Teks antarmuka

- Semua teks di `messages/id.ts`, bukan ditulis langsung di komponen halaman.
- Bahasa Indonesia baku yang santai, kalimat aktif, huruf kapital hanya di awal kalimat. Hindari kata ganti; bila perlu, pakai "Anda".
- Tombol menyebut hasilnya: "Ajukan 14 rapor ke kepala sekolah", "Kembalikan ke guru", "Terbitkan rapor Kelompok B". Bukan "Kirim", "OK", "Submit".
- Istilah tetap: ceklis, TP (tujuan pembelajaran), sub-elemen, narasi, paragraf, ajukan, kembalikan, setujui, terbitkan, map, Kadang Muncul (KM), Sering Muncul (SM), Konsisten (K).
- Galat menyebut sebab dan cara memperbaikinya: "Tinggi badan diisi dalam cm, misalnya 108", bukan "Input tidak valid". Tidak meminta maaf.
- Keadaan kosong mengajak bertindak: "Belum ada anak di kelas ini. Impor dari Excel atau tambah satu per satu."
- Nama anak memakai nama panggilan di daftar HP bila tersedia, nama lengkap di laptop dan di rapor.

## 10. Aksesibilitas (sudah diaudit, jangan dilonggarkan)

- Kontras teks minimal 4,5:1 dan kontrol minimal 3:1. Semua pasangan token di bagian 2 sudah lolos. Jangan membuat pasangan baru tanpa mengukurnya.
- Pilihan KM/SM/K selalu radio asli (`input type="radio"`) di dalam `role="radiogroup"` berlabel.
- Fokus terlihat (bawaan `tokens.css`: garis pita 2px). Jangan `outline-none` tanpa pengganti.
- Satu `<h1>` per layar; judul berurutan tanpa melompat.
- Ikon hiasan `aria-hidden="true"`; tombol ikon saja wajib `aria-label`.
- Label formulir selalu terlihat; galat memakai `aria-describedby` (komponen `Bidang` sudah begitu).
- Status tidak pernah warna saja (TandaStatus, TabBagian, BarisAnak sudah memasangkan ikon atau teks).
- Gerakan menghormati `prefers-reduced-motion` (bawaan `tokens.css`). Tidak ada animasi hiasan; animasi hanya untuk menunjukkan perubahan (paragraf berganti, toast muncul).
- Gestur geser selalu punya tombol pengganti.
- Diuji di lebar 375px, 768px, 1024px, dan 1440px, tanpa gulir menyamping di level halaman.

## 11. Dilarang

- Warna hex di luar `tokens.css`; palet bawaan Tailwind; nilai arbitrer di luar `components/ui/`; atribut `style` di halaman.
- Gradasi, glassmorphism, bayangan selain `shadow-kertas`, sudut lebih bulat dari `rounded-sedang` (kecuali chip HP dan titik pilihan).
- Huruf kapital semua, label kecil berspasi lebar di atas judul, emoji, ilustrasi kartun, maskot.
- Kartu seragam dalam grid untuk daftar anak; kartu di dalam kartu.
- Lebih dari satu tombol utama per layar; tombol tanpa label hasil.
- Warna berbeda per elemen kurikulum.
- Font selain Source Sans 3 dan Source Serif 4.

## 12. Gambar layar (FigCraft)

Semua layar sudah digambar di FigCraft dengan token dan komponen di atas. Gambarnya ada di `docs/desain/layar/<halaman>/<kode> <judul>.png`; setiap gambar memuat label (kode, rute, resep, fitur PRD) dan catatan perilaku di bawah layar. Daftar lengkap ada di `docs/desain/layar/INDEKS.md`.

Cara memakai:
1. Sebelum membangun layar, buka gambarnya dan resep di bagian 7. Gambar menunjukkan susunan; DESIGN.md dan komponen kit menentukan ukuran dan warna. Bila berbeda, DESIGN.md yang benar; catat bedanya di laporan.
2. Nama lapisan di FigCraft = nama komponen (mis. `Tombol/utama`, `TandaStatus/diajukan`, `KotakNarasi 1 (tanda=kembar)`). Jangan meniru piksel; pakai komponennya.
3. Kode layar: M (masuk, aktivasi token M0, isian awal PAUD M6), G (guru), K (kepala satuan), A (admin lembaga), O (orang tua), P (pengelola platform), C (cetak A4), X (keadaan kosong, memuat, galat). Kode ini menggantikan daftar layar lama di PRD.
4. Teks di gambar contoh fiktif, tetapi pola kalimatnya (tombol menyebut hasil, galat menyebut cara memperbaiki) diikuti di `messages/id.ts`.

Berkas sumber `e-rapor-lembar-resmi.figcraft` dan skrip pembangunnya disimpan pemilik produk di luar repo; jangan diedit oleh agent.
