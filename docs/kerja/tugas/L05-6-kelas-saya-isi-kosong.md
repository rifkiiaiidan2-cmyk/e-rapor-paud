# L05-6 G1 Kelas saya + Isi yang kosong dengan SM

Langkah PRD 5 (F05, F06), bagian terakhir. Ditulis peninjau (Claude) 9 Des 2026; dikerjakan Claude karena token DeepSeek habis. Tiga misi kecil, satu commit masing-masing.

## Keputusan pemilik produk (9 Des, dijawab lewat pilihan)

1. G1 sebelum ada status rapor (langkah 8): SEMUA anak aktif masuk satu grup "Belum selesai", keterangan "Ceklis n%", urut dari persen terkecil lalu nama. RingkasKelas (4 status) TIDAK tampil sampai langkah 8.
2. Guru dengan lebih dari satu kelas: /kelas membuka kelas pertama (urut nama, sama dengan /kelas/ceklis) dan menampilkan tautan ke kelas lainnya. Pilih kelas lain lewat `?kelas=<id>`.
3. "Isi yang kosong dengan SM" di G3: tanpa dialog konfirmasi, langsung terisi, Toast "n anak diisi SM" dengan tombol "Urungkan", tercatat di log audit. Tersedia di HP DAN laptop. Butuh sinyal.

## Keputusan desain (peninjau)

4. Tidak ada "Batas pengajuan" di G1 (keputusan 8 Des, T-030) walau DESIGN 7.1 dan contoh/kelas menulisnya. Sub = nama semester + tahun ajaran.
5. Admin dan kepala satuan yang membuka /kelas dialihkan ke /kelas-anak (pola /kelas/ceklis). Guru tanpa kelas: Kosong dengan teks yang sama dengan /kelas/ceklis.
6. Semester G1 = semester aktif tahun ajaran kelas (`pilihSemester` tanpa `diminta`). Tautan anak ke G2 `/kelas/<kelasId>/anak/<studentId>?semester=<id>`; kartu "Lanjut isi ceklis per TP" ke `/kelas/<kelasId>/ceklis?semester=<id>` (pengalih itu yang memilih TP kosong pertama), sub kartu "n% kelas terisi".
7. Isi kosong SM memakai JALUR SIMPAN YANG SAMA dengan klik (`ubah()` pengirim, antrean, last-write-wins), BUKAN aksi tulis massal di server. Alasan: tidak ada aturan simpan kedua, klik guru yang masih di antrean tidak bisa tertimpa (sel yang dicek kosong = `nilai()` layar, yang sudah memuat antrean), dan Urungkan cukup `ubah(null)` untuk sel yang masih SM. Audit lewat aksi server terpisah `catatIsiKosongSM` (hak ceklis.isi + wajibKelasTerlihat, `denganLembaga`, `catatAudit` action `checklist.fill_empty_sm` / `checklist.undo_fill_empty_sm`, data {semesterId, nodeId, jumlah}). Imbal balik yang diterima: audit ditulis atas permintaan klien, bukan oleh kueri tulisnya; karena itu tombol hanya jalan saat `navigator.onLine` (luring = Catatan butuhSinyal yang sudah ada) dan audit dikirim sesudah `selesaikan()` berhasil.
8. Yang diisi hanya anak AKTIF di layar yang selnya kosong untuk TP AKTIF. Tidak ada yang kosong: tautan nonaktif tidak perlu, cukup tidak ditampilkan.
9. Toast = komponen kit baru `components/ui/Toast.tsx` di atas `@radix-ui/react-toast` 1.3.1 (1.3.3 baru berumur 3 hari) (DESIGN.md 8: Toast Radix 4 detik, aria-live polite); Toast dengan aksi tampil 8 detik. Baris baru di tabel DESIGN.md bagian 5.

## Misi

- MISI 1 [052] server: `bacaRingkasCeklisKelas(ctx, {classId, semesterId})` di server/layanan/ceklis.ts → `{ jumlahTp, anak: {studentId, enrollmentId, nama, terisi}[] }`, anak aktif urut nama, `terisi` dari satu kueri group by enrollment (level not null, TP versi kelas). Plus `catatIsiKosongSM`. Tes unit: hitungan benar, anak keluar tidak ikut, guru kelas lain FORBIDDEN, audit tertulis. Berkas: ceklis.ts, ceklis.test.ts, messages/id.ts (galat bila perlu).
- MISI 2 [053] G1: `app/kelas/page.tsx` (baru) + teks di messages/id.ts + e2e/kelas-saya.spec.ts (baru, kedua proyek). Komponen kit: Kerangka, KepalaLaptop, GrupAnak, BarisAnak, TandaStatus, Kosong; kepala HP navy seperti contoh/kelas tanpa RingkasKelas.
- MISI 3 [054] isi kosong SM: Toast.tsx (baru) + DESIGN.md bagian 5, aksi `catatIsiKosongSMAction`, tautan di layar G3 (HP di bawah daftar, laptop di bawah tabel), teks, e2e di ceklis-per-tp.spec.ts (kedua proyek; DB berisi SM untuk anak yang kosong, klik anak lain tidak tertimpa, Urungkan mengembalikan kosong, baris audit ada).

## Tes penerimaan
- Unit: lihat misi 1. e2e: G1 menampilkan "Ceklis 0%" lalu "Ceklis 50%" sesudah isian, tautan anak membuka G2, admin dialihkan; isi kosong SM seperti misi 3.
