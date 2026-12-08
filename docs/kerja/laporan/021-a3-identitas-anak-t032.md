# 021 A3 Identitas murid dan T-032 (wali tidak turun jadi pendamping)

Agent: backend-rapor | Langkah PRD: 4 | Rancangan: tidak ada | Commit: [021]

## Tugas
Butir Terbuka T-032, lalu sisa langkah 4 bagian server: A3 identitas anak (PRD F03) beserta
layanan, server action, tes, dan layarnya. Rute A3 mengikuti INDEKS.md (bersarang di kelasnya);
DESIGN.md 7.9, bagian 5 dan 9.

## Berkas
- server/layanan/undangan.ts (T-032) + undangan.test.ts (1 tes baru)
- server/layanan/anak.ts (SkemaIdentitasAnak, bacaAnakUntukLayar, bacaSatuAnak deterministik) + .test.ts
- server/actions/anak.ts; app/kelas-anak/[kelasId]/anak/[anakId]/{page,formulir}.tsx (baru)
- app/kelas-anak/[kelasId]/page.tsx (tautan Ubah); messages/id.ts; e2e/kelas.spec.ts; foto a3-*

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, test (unit 209, e2e 31, 0 dilewati). periksa-desain dijalankan
sendiri oleh penyusun laporan. Foto A3 hp 375 dan laptop 1280 tanpa gulir menyamping.
## Keputusan yang diambil sendiri
- Simpan sekali kirim, bukan StatusSimpan: tiga butir wajib membuat simpan setengah jadi tak terpakai.
- SkemaUbahAnak kini turun dari SkemaIdentitasAnak (tanpa classId); pindah kelas belum ada aksinya.
- bacaSatuAnak mengurutkan enrollments menurut tahun ajaran terbaru; dulu bergantung urutan baris.
- "Anak ke-" memakai BidangPilih 1..20: Bidang bertipe angka tetap dituntut maxLength cek:desain.
## Menyimpang dari DESIGN.md atau PRD
- Pasfoto belum diunggah (MinIO ditunda): kelompoknya tampil sebagai Catatan. Gambar A3 tidak ada
  di repo, jadi susunan mengikuti pola 7.9.

## Berisiko
- SkemaUbahAnak berubah bentuk (classId hilang); ubahAnak tak lagi memanggil wajibKelasTerlihat
  karena tidak ada classId. wajibAnakTerlihat tetap; otorisasi tidak dilonggarkan.
- T-032: pendamping ditulis onConflictDoNothing, wali onConflictDoUpdate. Tanpa migrasi/kolom baru.
- e2e kelas.spec.ts: pembersihan diperbaiki (enrollments/students sebelum classes); FK restrict.
- A3 menulis alamat dan HP sebagai teks biasa; keputusan 2026-12-08 (enkripsi di perangkat) belum berlaku.

## Menutup butir tinjauan
- T-032. Uji mutasi: perbaikan dikembalikan ke onConflictDoUpdate({ set: { role } }) → tes
  "wali menerima undangan pendamping ke kelasnya sendiri, tetap wali" GAGAL; dipulihkan → 28/28.
- Catatan T-031 di batas-isian.spec.ts ditutup tes A3 di kelas.spec.ts (maxLength 120 nama lengkap).
## Sisa
- Langkah 4: A4 impor, A7 pengaturan, A8 naik kelompok, pasfoto. Butuh keputusan: tidak ada.
