# 004 Layar masuk dan aktivasi (M0, M6-1..M6-3, M1-M5)

Agent: ui-rapor  |  Langkah PRD: 2 (bagian tampilan)  |  Commit: [004]

## Tugas
Layar M0, M6-1..M6-3, M1-M5 sesuai docs/desain/layar/1 Masuk dan aktivasi, disambungkan ke server action dari laporan 002 (cekToken, aktifkanToken, Better Auth, undangan). Sisi server tidak diubah. Mengikuti DESIGN.md 7.7, 7.9, bagian 2-6 dan 8-11; PRD F01, F17.

## Berkas
- app/(masuk)/: layout.tsx, aktivasi/{page,formulir}, aktivasi/data/{page,formulir}, aktivasi/akun/{page,formulir}, masuk/{page,formulir}, masuk/2fa/page, lupa-sandi/page, pilih-peran/{page,daftar}, undangan/[token]/{page,formulir}; app/kelas-anak/page.tsx (M6-3), app/page.tsx, lib/{auth-client,aktivasi,beranda,menu}.ts
- components/ui/: Panel, Sandi, BarisPilihan, Langkah (baru); Formulir (+BidangPanjang, BidangCentang, slot aksi); Tombol (+TautanTombol); Umpan (+ragam berhasil)
- messages/id.ts, e2e/masuk.spec.ts, docs/desain/DESIGN.md (tabel bagian 5)

## Layar untuk difoto
/aktivasi, /aktivasi/data?kode=…, /aktivasi/akun?kode=…, /kelas-anak, /masuk, /masuk/2fa, /lupa-sandi, /pilih-peran, /undangan/<id>

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, dan test (6 e2e baru membuktikan M0→M6-1→M6-2→M6-3 dan token kedua kali ditolak).
periksa-desain: 5 WAJIB dan 10 SARAN. Semua WAJIB diperbaiki (TautanTombol, BarisPilihan, Kosong di M4, teks menu pindah ke messages/id.ts). SARAN dikerjakan: DaftarLangkah, h2 judul kartu, readOnly tanpa disabled, "Pengaturan" ganti "Lainnya", menu aktif di beranda, tombol mati M3/M5 dihapus, nama program ke messages.

## Keputusan yang diambil sendiri
- Isian M6-1 disimpan di sessionStorage (lib/aktivasi.ts) sampai M6-2, karena aktifkanToken menerima lembaga+akun sekaligus; token baru terpakai setelah akun dibuat (sesuai catatan gambar M6-1).
- M4 hanya mengganti lembaga aktif dan menu; hak akses tetap dari SELURUH peran akun di server. Satu pilihan → langsung ke beranda peran.
- Beranda per peran: kepala/admin → /kelas-anak, guru → "/" (keadaan kosong sampai G1 di langkah 5).

## Menyimpang dari DESIGN.md atau PRD
- M6-1 belum memuat "Tahun ajaran berjalan" dan tautan "Baca perjanjian" dari gambar acuan: kolomnya tidak ada di SkemaAktifkanToken dan tahun ajaran dibuat di langkah 4. M2 menambah bidang "Nama" (Better Auth butuh name saat daftar).
- M3 dan M5 tampil dengan Catatan penjelas tanpa tombol kirim: SMTP (langkah 12) dan plugin two-factor belum ada.
- Menu HP memakai empat item pertama; "Lainnya" (lembar bawah Radix) belum ada, jadi item keempat berlabel "Pengaturan". Rute menu peran (A1, A4, K1-K4, K6, A7, /pengelola/*) dan "Keluar" di NavSamping belum dibangun; tautannya sudah ditulis.

## Berisiko
- Formulir.tsx, Tombol.tsx, Umpan.tsx berubah (komponen bersama): tambahan aditif, tes lama tetap lulus. M6-3 membaca access_tokens + bacaKuota langsung; kuota terpakai masih 0 sampai tabel students ada (langkah 4).
- e2e/masuk.spec.ts menulis dan menghapus data uji langsung di PostgreSQL; dilewati bila basis data mati.

## Menutup butir tinjauan: tidak ada (T-003 menyangkut langkah 4, bukan berkas ini)

## Belum selesai / langkah berikutnya
- Dialog Radix (Lainnya, Akun, Keluar), menu peran penuh, A1 (langkah 4), G1 (langkah 5), dasbor pengelola (langkah 11); plugin two-factor dan SMTP (langkah 12); rate limit aktivasi.

## Butuh keputusan
- Perlukah "Tahun ajaran berjalan" diisi saat aktivasi (M6-1), atau cukup dibuat admin di A6 (langkah 4)? Tombol butir 2-4 di M6-3 dibiarkan nonaktif sampai layarnya ada, atau disembunyikan?