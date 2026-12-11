# 057 Server ukuran badan dan ketidakhadiran (L06-1 misi 3)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 3  |  Commit: [057]

## Tugas
Layanan `simpanIsianSemester` untuk bidang berat, tinggi, kepala, sakit, izin, tanpa_keterangan (per bidang, stempel waktu per bidang) dan aksi servernya `simpanIsianSemesterAction`.

## Mengikuti
Rancangan L06-1 keputusan 5-8, 10, 14. Pola `simpanSelCeklis` (L05-1): terbaru menang ketat, NULL = dikosongkan, jam maju dipotong, penolakan per bidang.

## Berkas
- apps/web/server/layanan/isian-semester.ts + isian-semester.test.ts (11 tes), apps/web/server/actions/isian-semester.ts
- apps/web/messages/id.ts (tiga teks galat), apps/web/server/layanan/ceklis.ts (hanya `export` pada empat pembantu)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 352 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]).

## Keputusan yang diambil sendiri
- Baris `semester_records` dibuat (INSERT ON CONFLICT DO NOTHING) hanya untuk anak yang punya minimal satu bidang sah, lalu dikunci `FOR UPDATE` sebelum stempel dibandingkan; dua kiriman serentak untuk anak yang sama jadi berurutan.
- Hari (sakit/izin/tanpa_keterangan) tidak boleh null: dikosongkan di layar = 0 (`uraiHari`), jadi `null` untuk hari ditolak `nilai_tidak_sah`.
- Nilai tidak sah (di luar batas kolom, desimal lebih dari satu) ditolak PER BIDANG (`nilai_tidak_sah`), bukan menggagalkan seluruh kiriman, supaya antrean tidak macet oleh satu isian rusak.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- ceklis.ts di luar daftar berkas awal misi: hanya menambah kata `export` pada `penggunaSesi`, `waktuKiriman`, `kelasDanVersi`, `wajibSemesterTahunAjaran` (rancangan sudah diperbarui). Alternatifnya menggandakan ±35 baris.
- PRD menulis API `saveSemesterRecord` mengembalikan peringatan rentang; di sini server tidak menghitung peringatan (rancangan keputusan 9, dihitung di klien).
## Berisiko
- Aksi server belum dipakai layar mana pun; tidak ada perilaku pengguna yang berubah.

## Bukti
- Tes menggigit: pembanding stempel diganti "stempel terbaru satu baris" membuat tes "bidang berbeda dari kiriman tak berurutan" gagal (1 dari 11); dipulihkan, lulus.
- ceklis.test.ts (14 tes) tetap lulus sesudah `export` ditambahkan.
- 1080 cm dan 9999,9 tersimpan; 10000, negatif, 18,45, 367 hari, hari kosong ditolak per bidang tanpa galat basis data; anak ditolak tidak meninggalkan baris kosong.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
