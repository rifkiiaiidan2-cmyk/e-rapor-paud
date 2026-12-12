# L05-1 Server ceklis TP: tabel, simpan per sel, baca matriks dan per anak

Ditulis: peninjau (Claude Opus), 2026-12-08  |  Langkah PRD: 5 (F05, F06)  |  Skill: backend-rapor  |  Model: DeepSeek v4.1-flash  |  Effort: xhigh

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
Guru dan kepala satuan menyimpan nilai KM/SM/K per sel (anak × TP × semester) dan membacanya lagi, baik sebagai matriks satu sub-elemen untuk seluruh kelas maupun sebagai seluruh TP untuk satu anak. Simpanan tahan kiriman ganda dan kiriman telat dari antrean tanpa sinyal.

## Batas tugas
- Masuk: tabel `checklist_entries` + RLS, `server/layanan/ceklis.ts`, `server/actions/ceklis.ts`, `BATAS.selCeklisPerKirim`, teks galat, tes, penjaga koneksi.
- Tidak masuk: layar G1/G2/G3 dan papan ketik (L05-2, L05-4), antrean Dexie (L05-3), "Isi kosong dengan SM" (L05-5), dimensi kokurikuler (langkah 6), penguncian karena status rapor (langkah 8, tabel `reports` belum ada).

## Keputusan desain (sudah diambil, jangan diubah)
1. Satu baris per (enrollment, semester, node). **Kosong = baris tetap ada dengan `level` NULL**, bukan baris dihapus. Alasan: `client_updated_at` harus tetap tersimpan, supaya kiriman lama yang datang belakangan tidak menghidupkan nilai yang sudah dikosongkan (berbeda dari DDL PRD yang `level not null`; ini disengaja).
2. Perubahan terakhir menang: upsert hanya bila `client_updated_at` kiriman LEBIH BESAR (ketat) dari yang tersimpan. Sama atau lebih kecil = status `usang`, dan hasilnya membawa nilai yang ada di server.
3. `clientUpdatedAt` lebih dari 5 menit di depan jam server dipotong menjadi jam server (`now()`). Alasan: jam HP yang salah bisa mengunci sel selamanya.
4. Tidak ada kunci tanggal (keputusan pemilik produk 8 Des: semester PAUD tidak punya tanggal pasti). Kedua semester tahun ajaran kelas itu boleh diisi. Penguncian hanya lewat status rapor di langkah 8.
5. Anak berstatus `keluar` atau `lulus`: tidak muncul di matriks dan selnya ditolak; ceklis per anaknya tetap terbaca dengan `bisaDiubah: false` (keputusan pemilik produk 8 Des).
6. Tidak ada audit per sel. Audit ceklis hanya untuk isi massal (`checklist.bulk_fill`, L05-5).
7. Koneksi: semua fungsi memakai koneksi aplikasi bawaan (`db` = erapor_app) di dalam `denganLembaga(lembagaAktif(ctx), ...)`. JANGAN memakai `dbPlatform`; kurikulum (tanpa RLS) tetap dibaca lewat `tx` yang sama.

## Skema dan data
- Tabel `checklist_entries` di `db/schema.ts`:
  - `id uuid pk default random`;
  - `institution_id text not null` FK organization, restrict;
  - `enrollment_id` FK enrollments, restrict;
  - `semester_id` FK semesters, restrict;
  - `node_id` FK curriculum_nodes, restrict (aturan langkah 5+ di STATUS);
  - `level text` NULL boleh, `check (level is null or level in ('KM','SM','K'))`;
  - `client_updated_at timestamptz not null`;
  - `updated_by text not null` FK user;
  - `updated_at timestamptz not null default now()`.
  - Indeks unik `(enrollment_id, semester_id, node_id)`, indeks `(semester_id, node_id)`, indeks `(institution_id)`.
- Migrasi: `pnpm db:generate` (tabel), lalu `drizzle-kit generate --custom --name rls_ceklis` diisi `docs/kerja/tugas/L05-1/rls_ceklis.sql` apa adanya. Migrasi lama tidak disentuh. `kosongkanDb` di uji.ts menambah `checklist_entries`.
- `lib/batas.ts`: `selCeklisPerKirim: 200`.

## Berkas
- apps/web/db/schema.ts, db/migrations/ (dua migrasi baru), db/uji.ts (kosongkanDb)
- apps/web/server/layanan/ceklis.ts (baru), server/actions/ceklis.ts (baru: tiga action tipis, `konteksSesi()`)
- apps/web/lib/batas.ts, messages/id.ts (galat ceklis)
- apps/web/server/layanan/ceklis.test.ts, apps/web/server/penjaga-koneksi.test.ts (salin dari `docs/kerja/tugas/L05-1/tes/`)

## Alur dan aturan
Tipe: `Tingkat = "KM" | "SM" | "K"`.
1. `simpanSelCeklis(ctx, { classId, semesterId, sel: { enrollmentId, nodeId, level: Tingkat | null, clientUpdatedAt: string ISO }[] })` → `Hasil<{ sel: { enrollmentId, nodeId, status: "tersimpan" | "usang" | "ditolak", level: Tingkat | null, alasan: "anak_tidak_aktif" | "anak_bukan_kelas_ini" | "tp_tidak_dikenal" | null }[] }>`. Urutan hasil = urutan masukan.
   - Zod: 1..`BATAS.selCeklisPerKirim` sel, uuid, ISO datetime. Gagal: VALIDATION.
   - `wajibBoleh(ctx, "ceklis.isi", { classId })`, lalu `denganLembaga`, lalu `wajibKelasTerlihat(ctx, classId, tx)`.
   - Semester harus milik tahun ajaran kelas itu. Bila tidak (atau tidak ada): VALIDATION untuk seluruh kiriman.
   - Per sel:
     - enrollment tidak di kelas+tahun ajaran ini → `anak_bukan_kelas_ini`;
     - status bukan `aktif` → `anak_tidak_aktif`;
     - node bukan `kind='objective'` dari `curriculum_version_id` tahun ajaran kelas → `tp_tidak_dikenal`.
     Sel ditolak berisi `level: null`.
   - Sel ganda dalam satu kiriman: yang `clientUpdatedAt` terbesar yang diproses, sisanya `usang`.
   - Upsert sel sah dalam SATU pernyataan `insert ... on conflict (enrollment_id, semester_id, node_id) do update ... where checklist_entries.client_updated_at < excluded.client_updated_at returning`. Sel yang tidak kembali dari `returning` = `usang`; baca nilai servernya untuk hasil.
2. `bacaMatriksCeklis(ctx, { classId, semesterId, subelementId })` → `Hasil<{ tp: { id, kode, judul }[], anak: { enrollmentId, nama, panggilan }[], sel: { enrollmentId, nodeId, level: Tingkat }[] }>`.
   - Hak dan pemeriksaan kelas/semester sama dengan nomor 1.
   - `subelementId` harus `kind='subelement'` dari versi kurikulum kelas; selain itu VALIDATION.
   - `tp` urut `sort_order`. `anak` hanya enrollment `aktif` kelas itu, urut nama lengkap. `sel` hanya yang `level` bukan NULL.
3. `bacaCeklisAnak(ctx, { enrollmentId, semesterId })` → `Hasil<{ bisaDiubah: boolean, elemen: { id, kode, judul, persen, subelemen: { id, kode, judul, tp: { id, kode, judul, level: Tingkat | null }[] }[] }[] }>`.
   - `wajibBoleh(ctx, "ceklis.isi")`, `denganLembaga`, `wajibEnrollmentTerlihat(ctx, enrollmentId, tx)`.
   - Semester harus milik tahun ajaran enrollment.
   - Pohon elemen → (capaian dilewati) → sub-elemen → TP, semua urut `sort_order`.
   - `persen` = floor(TP berisi × 100 / jumlah TP elemen itu); 0 bila tidak ada TP.
   - `bisaDiubah` = status enrollment `aktif`.
4. Penjaga koneksi: tes `penjaga-koneksi.test.ts` memindai kode server/app/lib. `dbPlatform` hanya boleh di db.ts, kurikulum.ts, token.ts; `dbPemilik` tidak boleh ada; `URL_DATABASE` hanya di db.ts. Daftar izin itu diubah peninjau, bukan agent.

## Kasus tepi
| Keadaan | Perilaku |
|---|---|
| Kiriman lama tiba sesudah sel dikosongkan | `usang`, sel tetap kosong |
| Dua guru mengubah sel yang sama | `clientUpdatedAt` terbesar menang |
| Jam HP besok | Dipotong ke jam server |
| Anak pindah kelas di tengah semester | Sel di kelas lama ditolak `anak_bukan_kelas_ini` |
| Kelas lembaga lain / guru bukan pengajar / admin saja | FORBIDDEN untuk seluruh kiriman (sama persis dengan kelas tidak ada) |

## Tes penerimaan
Salin dua berkas di `docs/kerja/tugas/L05-1/tes/` ke path di baris pertamanya. `expect` dan daftar izin JANGAN diubah. Pembantu data di dalam berkas tes boleh disesuaikan; sebutkan di laporan. `rls.test.ts` (katalog) otomatis menuntut RLS di tabel baru.

## Dilarang
- `dbPlatform` di ceklis; mengedit migrasi lama; `sql.raw`; menghapus baris untuk "kosong"; `.skip`/`.only`; mengubah `expect`.

## Selesai bila
- Kedua tes lulus tanpa diubah, `pnpm periksa` lolos, `git status` bersih sesudah commit.
- Laporan menyebut `Rancangan: L05-1` dan mengisi "Menyimpang dari rancangan".
