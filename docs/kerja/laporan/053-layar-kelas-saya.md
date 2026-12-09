# 053 Layar G1 Kelas saya (L05-6 misi 2)

Agent: Claude Opus (pengganti DeepSeek, token DeepSeek habis)  |  Langkah PRD: 5 (F05, F06)  |  Rancangan: L05-6 misi 2  |  Commit: [053]

## Tugas
Rute /kelas (beranda guru) yang tadinya 404: nama kelas, semester, kartu "Lanjut isi ceklis per TP" + "n% kelas terisi", lalu grup "Belum selesai" berisi semua anak aktif dengan "Ceklis n%", urut persen terkecil.

## Mengikuti
DESIGN.md 7.1 dan app/(contoh)/contoh/kelas, rancangan L05-6 keputusan 1, 2, 4, 5, 6. Tanpa RingkasKelas dan tanpa "Batas pengajuan" (keputusan 8 Des / T-030), walau gambar dan contoh memuatnya.

## Berkas
- apps/web/app/kelas/page.tsx (baru)
- apps/web/messages/id.ts (bagian `kelasSaya`)
- apps/web/e2e/ceklis-per-tp.spec.ts (langkah 2c dan 7b)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 315 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di proyek hp-375, sejak [037]). Satu periksa penuh untuk [052] dan [053] bersama. Run sebelumnya GAGAL karena: (1) spec e2e diubah saat tes jalan (2 gagal), (2) kurikulum.spec gagal acak 1 + 2 dilewati (T-047; lulus 3/3 bila sendiri).

## Keputusan yang diambil sendiri
- e2e G1 menumpang di ceklis-per-tp.spec.ts (langkah 2c sesudah isian pertama, 7b guru tanpa kelas), bukan berkas baru kelas-saya.spec.ts seperti rancangan: data ujinya sama persis, dan menyalinnya = ±150 baris persiapan kembar.
- Guru tanpa kelas memakai teks Kosong yang sama dengan /kelas/ceklis (`TEKS.ceklisPerTp.tanpaKelas`).
- Pilihan kelas lain = baris tautan teks "Kelas lain: ..." di bawah kepala, `?kelas=<id>`; id yang bukan kelas guru diabaikan (kembali ke kelas pertama).
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Nama berkas e2e (lihat atas). Admin dialihkan ke /kelas-anak TIDAK diuji e2e (data uji tidak punya akun admin); pengalihnya satu baris yang sama dengan /kelas/ceklis.
## Berisiko
- Halaman hanya membaca lewat layanan (bacaKelasUntukLayar, daftarTahunAjaran, bacaRingkasCeklisKelas dari [052]); tidak ada kueri sendiri, components/ui dan token tidak disentuh.

## Bukti
- e2e (kedua proyek): Aulia 0%, Bima 0%, Arka 50% urut begitu; "16% kelas terisi"; "Batas pengajuan" tidak ada; anak keluar tidak tampil; href baris ke G2 dengan ?semester=; guru tanpa kelas melihat Kosong.
- Tes menggigit: urutan dikembalikan ke nama saja → laptop gagal `Expected "Aulia RahmaCeklis 0%", Received "Arka WijayaCeklis 50%..."`; dipulihkan. Kesalahan tes pertama (kepala HP tersembunyi di laptop) diperbaiki dengan filter visible.

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- Misi 3 [054] isi kosong SM + Toast.
## Butuh keputusan
- Tidak ada.
