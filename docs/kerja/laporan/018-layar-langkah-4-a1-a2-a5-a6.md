# 018 Layar langkah 4: A1, A2, A5, A6

Agent: ui-rapor | Langkah PRD: 4 | Commit: [018]

## Tugas
A1 (/kelas-anak, HP + laptop), A6 (/kelas-anak/tahun-ajaran/baru), A2 (/kelas-anak/[kelasId]),
A5 (dialog undang guru di A2), plus dialog Buat kelas di A1. Menyambung M6-3 dan menutup T-009.
DESIGN.md 7.8, 7.9, bagian 5 dan 8; gambar A1, A2, A5, A6, M6-3; PRD F01-F04.

## Berkas
- components/ui/{Dialog,KartuLembut,BilahKuota,BidangTanggal}.tsx (baru); Formulir.tsx (ekspor); DESIGN.md
- app/kelas-anak/{page,tampilan,awal,buat-kelas}.tsx, tahun-ajaran/baru/{page,formulir}.tsx, [kelasId]/{page,undang}.tsx
- lib/semester.ts + tes; server/{layanan,actions}/akademik.ts; messages/id.ts; e2e/masuk.spec.ts; lock + skrip foto

## Layar untuk difoto
/kelas-anak, /kelas-anak/<kelasId>, /kelas-anak/tahun-ajaran/baru, dialog A5 dan Buat kelas.
Foto: docs/kerja/foto/{a1,a2,a5,a6}-*-{hp,laptop}.png (data palsu).

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 191, e2e 21, 0 dilewati).

## Keputusan yang diambil sendiri
- BilahKuota jadi komponen ui karena batang persen butuh style, yang dilarang di halaman.
- M6-3 hanya tampil bila lembaga BELUM punya tahun ajaran; begitu ada, A1 yang tampil.
- Buat kelas = dialog dua bidang di A1; A6 memakai daftarKurikulumUntukLembaga.

## Menyimpang dari DESIGN.md atau PRD
- Kemajuan rapor di A1 berisi Belum ada rapor: tabel reports baru ada di langkah 5/8.
- Naik kelompok (A8), Impor Excel (A4), Tambah anak (A3) nonaktif + alasannya. A5 hanya mengirim
  undangan; aturWaliKelas berlaku setelah guru menjadi anggota (belum ada alurnya).
- Batas guru mengajukan rapor di A6 tampil NONAKTIF: academic_years belum punya kolomnya.

## Berisiko
- @radix-ui/react-dialog 1.3.3 baru (+24 transitif). Lockfile sempat kehilangan integrity xlsx saat
  pnpm add; sudah dikembalikan ke sha512 commit 1b0ddcc. daftarKurikulumUntukLembaga membaca
  curriculum_versions (global) dengan hak tahunAjaran.kelola.

## Menutup butir tinjauan dan langkah berikutnya
- T-009: beranda.sub kini "Sisa kuota N dari M anak"; foto /kelas-anak diperbarui; e2e diubah.
- Berikutnya: A3, A4 impor, A7, A8, alur tugaskan guru. Butuh keputusan: kolom batas di academic_years?