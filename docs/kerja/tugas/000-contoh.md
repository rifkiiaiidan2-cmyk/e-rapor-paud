# L00-1 Contoh: Simpan satu sel ceklis

Ditulis: peninjau (Claude Opus), 2026-12-08  |  Langkah PRD: 5  |  Skill: backend-rapor  |  Model: DeepSeek v4.1-flash (tugas besar dipecah jadi beberapa sesi)  |  Effort: tinggi

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
Guru mengklik KM/SM/K pada satu TP satu anak, lalu nilainya tersimpan di server dan terlihat lagi setelah halaman dimuat ulang.

## Batas tugas
- Masuk: tabel, migrasi, layanan, server action, tes.
- Tidak masuk: layar (tugas L00-2, ui-rapor), antrean tanpa sinyal (L00-3).

## Keputusan desain (sudah diambil, jangan diubah)
1. Satu baris per (enrollment, semester, TP). Alasan: ceklis diisi per sel, dan upsert per sel menghindari tabrakan dua guru di kelas yang sama.
2. Nilai kosong = baris dihapus, bukan kolom null. Alasan: hitungan "terisi" cukup `count(*)`.

## Skema dan data
- Tabel baru `checklist_scores`: `id uuid pk`, `institution_id uuid not null` (FK, restrict), `enrollment_id` (FK, restrict), `semester_id` (FK, restrict), `curriculum_node_id` (FK ke curriculum_nodes, restrict), `level text check in ('KM','SM','K')`, `updated_by`, `updated_at`.
- Indeks unik `(enrollment_id, semester_id, curriculum_node_id)`.
- Migrasi BARU lewat `drizzle-kit generate`.

## Berkas
- apps/web/db/schema.ts (ubah)
- apps/web/server/layanan/ceklis.ts (baru)
- apps/web/server/actions/ceklis.ts (baru)
- apps/web/server/layanan/ceklis.test.ts (salin dari `tes/` di folder rancangan ini)

## Alur dan aturan
1. `simpanSelCeklis({ enrollmentId, semesterId, nodeId, level | null })`: Zod, lalu `authorize("ceklis.isi")`, lalu `wajibEnrollmentTerlihat`.
2. Node harus TP (bukan sub-elemen) dari versi kurikulum tahun ajaran enrollment itu. Selain itu: VALIDATION.
3. Upsert `on conflict` pada indeks unik. `level` null = delete.

## Kasus tepi
| Keadaan | Perilaku yang diharapkan |
|---|---|
| Semester sudah dikunci (rapor diajukan) | CONFLICT, pesan dari messages/id.ts |
| Guru bukan pengajar kelas itu | FORBIDDEN, sama persis dengan ID yang tidak ada |
| Dua guru menyimpan sel yang sama bersamaan | Yang terakhir menang, tanpa galat |

## Tes penerimaan
Tes dari peninjau ada di folder `docs/kerja/tugas/L00-1/tes/`. Salin ke path yang disebut di baris pertama tiap berkas. Isi `expect`-nya JANGAN diubah. Boleh menyesuaikan import dan penyiapan data; sebutkan penyesuaiannya di laporan.
- simpan lalu baca → level sama
- level null → baris hilang
- lembaga lain → FORBIDDEN
- node sub-elemen → VALIDATION

Tes tambahan buatanmu sendiri boleh, dan dianjurkan.

## Dilarang
- Mengedit migrasi lama, `any`, `.skip`/`.only`, query tanpa `authorize` + `scoped`.

## Selesai bila
- Semua tes penerimaan lulus tanpa diubah, `pnpm periksa` lolos.
- Laporan menyebut `Rancangan: L00-1` dan mengisi "Menyimpang dari rancangan".
