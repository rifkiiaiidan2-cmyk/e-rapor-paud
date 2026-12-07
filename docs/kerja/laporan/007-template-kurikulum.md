# 007 Template kurikulum: skema JSON, validator, dan impor (F04)

Agent: backend-rapor  |  Langkah PRD: 3  |  Commit: [007]

## Tugas
Sisi server langkah 3: skema JSON, validator, impor ke curriculum_versions/curriculum_nodes, dan server action untuk layar P3. Tampilan P3 dikerjakan terpisah oleh ui-rapor (task-1).

## Mengikuti
PRD F04; Spesifikasi teknis bagian "Data template kurikulum", "Skema database", "Log audit wajib"; layar P3 (docs/desain/layar/6 Super admin/P3 Template kurikulum.png).

## Berkas
- apps/web/db/schema.ts (curriculumVersions, curriculumNodes); db/migrations/0001_abandoned_diamondback.sql + meta/0001_snapshot.json (baru)
- apps/web/lib/kurikulum/skema.ts, validasi.ts, validasi.test.ts (baru; 15 tes unit) dan apps/web/server/layanan/kurikulum.ts + kurikulum.test.ts (baru; 9 tes integrasi), server/actions/kurikulum.ts (baru)
- apps/web/messages/id.ts (blok TEKS.kurikulum), apps/web/db/uji.ts (kosongkanDb ikut mengosongkan tabel kurikulum)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 108 lulus 0 dilewati, e2e 12 lulus 0 dilewati). Sebelum tugas ini unit 84.

## Keputusan yang diambil sendiri
- Seluruh berkas diperiksa dulu; satu masalah = nol baris ditulis. Berkas yang lolos langsung jadi versi aktif, versi aktif sebelumnya jadi arsip (catatan P3: "versi aktif tidak bisa diubah, hanya diganti"). Kode template yang sudah pernah diimpor ditolak CONFLICT.
- Nomor TP = urutan di array; kode elemen/capaian/sub-elemen disalin dari berkas; dimensi dan butir tumbuh kembang jadi simpul akar. jumlahLembaga (kolom "Dipakai") selalu 0 sampai langkah 4.

## Menyimpang dari DESIGN.md atau PRD
- curriculum_versions menambah version_number, status, created_at (PRD hanya code/name/source_note/published_at); tanpa itu kolom "Versi" dan "Keadaan" di P3 tidak bisa diisi.
- Keunikan simpul akar dijaga indeks parsial unique (version_id, kind, code) WHERE parent_id IS NULL, karena unique (version_id, parent_id, code) dari PRD tidak berlaku saat parent_id NULL (elemen "1" dan dimensi "1" sama-sama ada).
- Skema Zod + validator ada di apps/web/lib/kurikulum/, bukan packages/curriculum/ (Struktur proyek): tsc/vitest web sudah mencakupnya, sedangkan paket TS baru butuh transpilePackages dan skrip typecheck akar. packages/curriculum tetap hanya data. Tidak ada skrip impor CLI; berkas contoh diimpor lewat layar P3 atau tes integrasi.

## Berisiko
- Tabel baru: curriculum_versions (id, code unik, name, source_note, version_number unik, status aktif/arsip, published_at, created_at) dan curriculum_nodes (id, version_id, parent_id, kind, code, title, sort_order) + 4 indeks. Migrasi 0001.
- Kedua tabel GLOBAL tanpa institution_id, jadi tidak lewat scoped.ts; penjaganya hanya authorize("kurikulum.kelola") = pengelola platform. Pengecualian sadar dari aturan "setiap kueri lewat scoped" — jangan ditiru untuk tabel berlembaga. curriculum.import ditulis di transaksi yang sama.

## Menutup butir tinjauan
- Tidak ada (T-003 dan T-009 jatuh di langkah 4).

## Belum selesai / langkah berikutnya
- Halaman P3 belum ada; ditugaskan ke ui-rapor (task-1) dengan kontrak aksi di atas.
- pnpm lint GAGAL di dua berkas lama yang bukan dari tugas ini: app/(masuk)/aktivasi/akun/formulir.tsx:37 dan app/(masuk)/undangan/[token]/page.tsx:32; tidak diperbaiki di sini (milik layar langkah 2), dan pnpm periksa tidak menjalankan lint. "Satu versi per lembaga per tahun ajaran" (F04) baru ditegakkan di langkah 4 lewat academic_years.curriculum_version_id.

## Butuh keputusan
- Tidak ada.
