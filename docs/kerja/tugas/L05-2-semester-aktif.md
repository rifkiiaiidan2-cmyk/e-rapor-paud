# L05-2 Semester aktif dipilih admin (+ T-043)

Ditulis: peninjau (Claude Opus), 2026-12-08  |  Langkah PRD: 5  |  Skill: backend-rapor (server), lalu ui-rapor (tombol A1)  |  Model: DeepSeek v4.1-flash  |  Effort: high

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
Semester PAUD tidak punya tanggal pasti (keputusan pemilik produk 8 Des), jadi semester yang terbuka di ceklis dan yang tertulis di kaki menu ditentukan admin, bukan tanggal. Admin atau kepala satuan menekan satu tombol saat pindah semester, dan semua guru otomatis membuka semester itu. Guru tetap bisa beralih ke semester lain lewat pilihan semester di layar ceklis (L05-3).

## Batas tugas
- Masuk: kolom baru, layanan `aturSemesterAktif`, `semesterBerjalan` berbasis kolom, tombol + dialog di A1, T-043.
- Tidak masuk: layar ceklis (L05-3). Ceklis tetap menerima KEDUA semester; semester aktif hanya bawaan tampilan, BUKAN kunci.

## Keputusan desain (sudah diambil, jangan diubah)
1. Kolom `academic_years.active_semester smallint not null default 1`, `check (active_semester in (1, 2))`. Satu nilai per tahun ajaran. Alasan: tepat dua semester per tahun ajaran; nomor lebih sederhana daripada FK ke semesters.
2. TAHUN AJARAN berjalan tetap dipilih menurut tanggal tahun ajaran (`mulai`/`selesai`, diisi admin di A6). Yang tidak lagi memakai tanggal hanya SEMESTER. Tanggal di tabel `semesters` dibiarkan, tidak dipakai logika.
3. Hak: aksi authorize yang sudah ada, `tahunAjaran.kelola` (admin, kepala satuan). Tidak ada aksi baru.
4. Audit wajib: `academic_year.set_active_semester` (tambah ke `AksiAudit`), `entity: "academic_year"`, `entityId` = id tahun ajaran, `data: { dari, ke }`. Kalau tidak ada perubahan: tidak ada audit, tidak ada update.
5. Koneksi: koneksi aplikasi bawaan di dalam `denganLembaga`. JANGAN `dbPlatform` (penjaga-koneksi.test.ts akan gagal).

## Skema dan data
- `db/schema.ts`: kolom di atas. Migrasi BARU lewat `pnpm db:generate`. Baris lama otomatis bernilai 1.
- `TahunAjaranTampil` menambah `semesterAktif: 1 | 2`, diisi semua jalur baca tahun ajaran.

## Berkas
- apps/web/db/schema.ts, db/migrations/ (baru), server/audit.ts (AksiAudit)
- apps/web/server/layanan/akademik.ts (`aturSemesterAktif`, `semesterAktif` di TahunAjaranTampil), server/actions/akademik.ts (action tipis)
- apps/web/lib/semester.ts
- apps/web/app/kelas-anak/ (tombol + dialog A1), messages/id.ts
- apps/web/server/layanan/ceklis.ts + ceklis.test.ts (T-043)
- Tes: salin `docs/kerja/tugas/L05-2/tes/semester-aktif.test.ts`, dan `semester.test.ts` MENGGANTI `apps/web/lib/semester.test.ts` lama.

## Alur dan aturan
1. `aturSemesterAktif(ctx, { academicYearId, nomor: 1 | 2 })` → `Hasil<TahunAjaranTampil>`:
   - Zod (uuid; nomor literal 1 atau 2, selain itu VALIDATION);
   - `wajibBoleh(ctx, "tahunAjaran.kelola")`, lalu `denganLembaga`;
   - baca tahun ajaran dengan `milikLembaga`; tidak ada → `NOT_FOUND` + `TEKS.galat.tahunAjaranTidakAda` (pola `hapusTahunAjaran`);
   - sama dengan nilai sekarang → kembalikan apa adanya;
   - selain itu update + audit dalam transaksi yang sama.
2. `semesterBerjalan(daftar, hariIni = hariIniWib())` → `{ tahun, semesterId, nomor, label } | null`:
   - tahun = tahun ajaran yang memuat `hariIni`, selain itu yang terakhir di daftar;
   - semester = `tahun.semester` dengan `number === tahun.semesterAktif`;
   - `label` tetap "Semester I 2026/2027" / "Semester II 2026/2027".
   - Semua pemakai lama tetap jalan tanpa diubah selain tipe.
3. A1 (`/kelas-anak`, laptop dan HP), hanya untuk peran dengan `tahunAjaran.kelola`:
   - di baris judul, sebelah kalimat semester, ada `Tombol ragam="kedua"` berlabel `Pindah ke Semester II` (atau `Kembali ke Semester I` bila aktif II);
   - tombol membuka `Dialog` konfirmasi. Teks: "Semua guru akan membuka Semester II 2026/2027 saat mengisi ceklis. Isian Semester I tetap tersimpan dan masih bisa diubah." Tombol utama di dialog: "Pindah ke Semester II".
   - Berhasil → dialog tertutup dan data dimuat ulang (`router.refresh()`). Label semester di judul dan kaki menu yang berubah itulah umpan baliknya. JANGAN membuat komponen Toast: kit belum punya, dan komponen bersama baru butuh rancangan sendiri.
   - Gagal → galat tampil di dalam dialog (`Catatan ragam="bahaya"`).
   - Kalimat di bawah judul A1 tidak lagi menyebut tanggal selesai semester.
   - Teks di `messages/id.ts`.
4. T-043 (ceklis.ts), persis seperti butirnya di TINJAUAN:
   - `bacaCeklisAnak`: `wajibBoleh(ctx, "ceklis.isi")` tanpa classId PALING AWAL, baru penjaga, lalu `wajibBoleh` dengan classId;
   - tes tambahan "kepala satuan lembaga B + kelas A" dan "classId uuid acak" → FORBIDDEN di `simpanSelCeklis` dan `bacaMatriksCeklis`, dengan uji mutasi disebut di laporan.

## Kasus tepi
| Keadaan | Perilaku |
|---|---|
| Fixture tes lama `TahunAjaranTampil` tanpa `semesterAktif` | Tambahkan `semesterAktif: 1` di fixture; `expect` lama tidak diubah (mis. lib/tanggal.test.ts tetap "Semester I 2027/2028") |
| Guru membuka A1 (tanpa hak kelola) | Tombol tidak tampil |
| Dua admin menekan bersamaan | Nilai terakhir menang, audit dua baris, tanpa galat |

## Tes penerimaan
- `semester-aktif.test.ts` dan `semester.test.ts` (pengganti) disalin tanpa mengubah `expect`. Tes ceklis.test.ts L05-1 tidak diubah, hanya ditambah (T-043).
- e2e baru `e2e/semester-aktif.spec.ts`: admin di /kelas-anak menekan "Pindah ke Semester II", mengonfirmasi, lalu kaki menu menampilkan "Semester II"; guru tidak melihat tombolnya.

## Dilarang
- Kunci tanggal di ceklis; `dbPlatform`; mengedit migrasi lama; `.skip`/`.only`; mengubah `expect` selain mengganti `lib/semester.test.ts` dengan versi rancangan.

## Selesai bila
- `pnpm periksa` lolos, `pnpm foto /kelas-anak` (laptop dan HP) diambil, `git status` bersih.
- Laporan menyebut `Rancangan: L05-2` dan "Menutup T-043".
