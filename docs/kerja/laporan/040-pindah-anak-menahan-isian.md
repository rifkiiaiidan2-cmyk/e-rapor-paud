# 040 Pindah anak di G2 menahan isian (L05-5 misi 3a)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 3a  |  Commit: [040]

## Tugas
Pindah anak di layar G2 tidak menghilangkan isian: menunggu kiriman selesai, dan tidak berpindah saat luring atau saat isian di antrean memori belum terkirim (T-050). Tidak ada perubahan tata letak, jadi tidak ada foto layar.

## Berkas
- app/kelas/[kelasId]/anak/[anakId]/layar.tsx (fungsi `pindahAnak`, pembungkus `PindahAnak`, satu Catatan perhatian)
- messages/id.ts (satu kunci baru `ceklisAnak.tujuanAnakLain`)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus 0 dilewati; e2e 43 lulus, 2 dilewati = skenario luring proyek hp-375 sejak [037]).
Lingkungan: Docker Desktop mati saat pemeriksaan pertama, jadi tes PostgreSQL dilewati dan scripts/peran-db.test.ts gagal. Docker dinyalakan (bukan dipasang ulang), `pnpm periksa` diulang, lolos. Tidak ada berkas repo yang berubah karena itu.

## Keputusan yang diambil sendiri
- `closest("a")` bisa null (panah mati dirender span), jadi href kosong = klik diabaikan tanpa preventDefault; tanpa penjaga itu router.push menerima null. Urutan lain sama dengan rancangan.
- `setButuhSinyal(null)` diletakkan SESUDAH cek luring, persis urutan `pindahJauh` G3: percobaan luring berulang tetap menampilkan Catatan.
- `pindahAnak` baru dipakai pembungkus `PindahAnak` laptop; tombol HP memakainya di misi 3b (rancangan: satu fungsi).

## Menyimpang dari rancangan, DESIGN.md, atau PRD
Tidak ada.

## Berisiko
- Perilaku luring baru dibaca dari kode; belum dijalankan di peramban (langkah manual di bawah). e2e G2 belum ada sampai misi 5, jadi tidak ada tes yang menutupnya.

## Menutup butir tinjauan
- T-050 (SARAN): semua jenis antrean kini satu aturan; pindah anak ditahan saat luring dan saat selesaikan() mengembalikan false (antrean memori berisi / server menolak).

## Uji manual yang harus dijalankan
1. `pnpm siapkan-foto`, `pnpm dev`, buka /kelas/<kelas-wali>/anak/<anak-pertama>; DevTools > Network > Offline.
2. Klik panah kanan PindahAnak: tetap di anak yang sama + Catatan "Butuh sinyal untuk pindah ke anak lain. Isian sudah tersimpan di HP."; klik lagi, tetap begitu.
3. Online lagi lalu klik panah: pindah ke anak kedua, Catatan hilang.

## Belum selesai / langkah berikutnya
Misi 3b (bilah bawah HP + chip tab), 3c (Dialog Lihat rapor), 4 (papan ketik), 5 (e2e).

## Butuh keputusan
Tidak ada.
