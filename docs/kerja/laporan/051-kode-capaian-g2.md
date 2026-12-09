# 051 Kode "A.I" di pita sub-elemen G2 (T-051)

Agent: Claude Opus (pengganti DeepSeek, token DeepSeek habis)  |  Langkah PRD: 5 (F05)  |  Rancangan: tidak ada (butir tinjauan T-051)  |  Commit: [051]

## Tugas
Menutup T-051: G2 menulis "I Mengenal Ajaran Agama" padahal buku, gambar, dan G3 menulis "A.I". `bacaCeklisAnak` kini membawa kode capaian, G2 menampilkannya.

## Mengikuti
Butir T-051 di docs/kerja/TINJAUAN.md, pola `PetaCeklis.kodeCapaian` (laporan 031) dan `datarPeta` G3. DESIGN.md 7.3 (kode sub-elemen "A.I").

## Berkas
- apps/web/server/layanan/ceklis.ts
- apps/web/server/layanan/ceklis.test.ts
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx
- apps/web/e2e/ceklis-anak.spec.ts

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di proyek hp-375, test.skip sesuai rancangan L05-4, sejak [037]).

## Keputusan yang diambil sendiri
- `CeklisAnak.subelemen` mendapat `kodeCapaian` (nama dan isi sama dengan PetaCeklis); `CeklisAnakDiKelas` ikut karena memakai tipe yang sama.
- G2 menyusun label lewat satu fungsi `kodeSub(s)` = `${kodeCapaian}.${kode}`, dipakai pita laptop dan HP.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.
## Berisiko
- Layanan: hanya menambah satu bidang baca di `bacaCeklisAnak`; tidak ada tabel, kolom, kueri, atau aturan otorisasi yang berubah.
- Tidak ada components/ui, token, atau messages yang disentuh.

## Bukti
- Unit ceklis.test.ts: `kodeCapaian` subelemen pertama = "A". e2e ceklis-anak (laptop): heading level 3 "A.I Mengenal Ajaran Agama" tampil.
- Tes menggigit: `kodeSub` dikembalikan ke `s.kode` → e2e laptop gagal toBeVisible; layanan mengisi `kodeCapaian: ""` → unit gagal `expected '' to be 'A'`. Keduanya dipulihkan, lulus.

## Menutup butir tinjauan
- Menutup T-051.

## Belum selesai / langkah berikutnya
- Terbuka lain: T-047, T-005. Sisa langkah 5: L05-6 G1 + isi kosong SM (butuh rancangan peninjau).
## Butuh keputusan
- Tidak ada.
