# 058 Server tumbuh kembang dan baca data semester satu anak (L06-1 misi 4)

Agent: Claude (menulis rancangan dan kode)  |  Langkah PRD: 6 (F08)  |  Rancangan: L06-1 misi 4  |  Commit: [058]

## Tugas
`simpanIsianSemester` kini juga menerima butir tumbuh kembang K/C/B (jenis "tumbuh"), dan `bacaIsianSemesterAnak` membaca seluruh data semester satu anak sekali jalan untuk tab G2.

## Mengikuti
Rancangan L06-1 keputusan 7, 8, 13. Tumbuh kembang memakai pola upsert ceklis (`setWhere client_updated_at < excluded`), ukuran tetap pola stempel per bidang dari [057].

## Berkas
- apps/web/server/layanan/isian-semester.ts, isian-semester.test.ts (kini 23 tes: 11 dari [057] + 12 baru)
- apps/web/server/actions/isian-semester.ts (tipe hasil menjadi `IsianHasil`), apps/web/messages/id.ts (dua teks galat)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 364 lulus; e2e 45 lulus, 2 dilewati = kedua skenario ceklis-luring di hp-375, sejak [037]).

## Keputusan yang diambil sendiri
- `bacaIsianSemesterAnak` menerima `enrollmentId` (bukan studentId): halaman G2 sudah memegangnya dari `bacaCeklisAnakDiKelas`. Enrollment yang bukan milik kelas + tahun ajaran itu = FORBIDDEN.
- Butir yang sah = `growth_item` dari versi kurikulum TAHUN AJARAN KELAS (bukan versi aktif global); bentuknya sama dengan aturan TP ceklis.
- Nilai tumbuh kembang selain K/C/B menggagalkan seluruh kiriman (VALIDATION, seperti level ceklis), sedangkan nilai ukuran yang janggal ditolak per bidang; keduanya sudah demikian pada pola aslinya.
## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.
## Berisiko
- Aksi server dan fungsi baca belum dipakai layar mana pun; tidak ada perilaku pengguna yang berubah.

## Bukti
- Tes menggigit, dua mutasi: (A) upsert tumbuh kembang `<` diubah `<=` membuat tes "terbaru menang per butir" gagal; (B) penyaring `kind = growth_item` dihapus membuat tes "simpul bukan growth_item, butir versi kurikulum lain, id acak" gagal. Keduanya dipulihkan (diff identik) lalu lulus.
- Tes ceklis lama (14) tetap lulus.
## Menutup butir tinjauan / Butuh keputusan
- Tidak ada / Tidak ada.
