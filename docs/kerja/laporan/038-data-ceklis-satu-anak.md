# 038 Data ceklis satu anak di kelas (L05-5 misi 1)

Agent: backend-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 1  |  Commit: [038]

## Tugas
Menyiapkan data layar G2: ceklis satu anak dicari dari KELAS + id ANAK (`students.id`, sama dengan rute A3), beserta urutan anak untuk tombol sebelumnya/berikutnya. Hanya sisi server; layar (misi 2-5) belum dibuat.

## Berkas
- apps/web/server/layanan/ceklis.ts (tambah `SkemaBacaCeklisAnakDiKelas`, `CeklisAnakDiKelas`, `bacaCeklisAnakDiKelas`)
- apps/web/server/layanan/ceklis-anak-di-kelas.test.ts (baru; SALIN APA ADANYA dari `docs/kerja/tugas/L05-5/tes/`, `expect` tidak diubah)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus; e2e 43 lulus, 2 dilewati). Dua yang dilewati = skenario L05-4 di proyek hp-375 (`test.skip` berpesan, sudah ada sejak [037]), bukan tes yang dimatikan. Tes baru dijalankan lebih dulu dan GAGAL (`bacaCeklisAnakDiKelas is not a function`), lalu lulus 5/5.

## Keputusan yang diambil sendiri
- Isi ceklis TIDAK disalin: sesudah enrollment ditemukan, `bacaCeklisAnak` dipanggil apa adanya (susunan elemen, persen, dan aturan semester tetap satu sumber). Akibatnya `authorize` + `wajibEnrollmentTerlihat` berjalan dua kali per panggilan (lihat Berisiko).
- Urutan anak diambil dari enrollment AKTIF kelas + tahun ajaran kelas itu, urut `students.full_name`, sama dengan urutan matriks G3 dan peta ceklis.
- Anak keluar/lulus tetap terbaca (`bisaDiubah: false`) tetapi tidak masuk urutan: `posisi: null`, `jumlah` = banyaknya anak aktif, kedua tetangga null (sesuai tes rancangan).
- Pencarian enrollment tidak menyaring `students.deleted_at`; anak terhapus sudah kehilangan baris enrollment (`hapusAnak` menghapusnya), jadi jawabannya FORBIDDEN yang sama.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
Tidak ada.

## Berisiko
- `authorize("ceklis.isi")` dan `wajibEnrollmentTerlihat` berjalan dua kali (sekali di `bacaCeklisAnakDiKelas`, sekali di dalam `bacaCeklisAnak`). Keduanya konsisten dan gagal-tertutup, tetapi menambah 2 kueri penjaga per muat layar G2.
- Penjaga hak memakai `{ classId }` dari URL (bukan `ctx.kelasGuru[0]` seperti `bacaCeklisAnak`); guru kelas lain ditolak di `authorize`, dan `wajibKelasTerlihat` tetap memeriksa kepemilikan kelas untuk semua peran.
- Kueri urutan membaca seluruh enrollment aktif kelas setiap kali layar dibuka; aman untuk ±30 anak, belum diukur untuk kelas jauh lebih besar.
- Kasus "anak dihapus karena salah input" tidak punya tes sendiri di misi ini.

## Menutup butir tinjauan
Tidak ada.

## Belum selesai / langkah berikutnya
Misi 2-5 (laptop, HP, papan ketik bersama, e2e). Tidak ada pembungkus di `server/actions/ceklis.ts` (tidak ada di daftar berkas misi 1): halaman G2 memanggil layanan langsung dari server component, seperti `app/kelas/[kelasId]/ceklis/[tpId]/page.tsx`.

## Butuh keputusan
Tidak ada.
