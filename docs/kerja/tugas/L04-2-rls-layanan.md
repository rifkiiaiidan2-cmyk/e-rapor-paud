# L04-2 RLS bagian aplikasi: web memakai erapor_app, layanan lewat denganLembaga

Ditulis: peninjau (Claude Opus), 2026-12-08  |  Langkah PRD: antara 4 dan 5  |  Skill: backend-rapor  |  Model: DeepSeek v4.1-flash  |  Effort: xhigh  |  Dikerjakan dalam TIGA sesi/commit (lihat "Urutan pengerjaan")

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
Proses web berhenti memakai koneksi pemilik (superuser). Layanan lembaga berjalan sebagai `erapor_app` di dalam `denganLembaga`, sehingga RLS dari L04-1 benar-benar berlaku. Pengelola platform dan aktivasi token memakai `erapor_platform`.

## Batas tugas
- Masuk: `server/db.ts`, `db/uji.ts`, `server/sesi.ts`, `server/scoped.ts`, semua `server/layanan/*.ts`, `app/(masuk)/pilih-peran/page.tsx`, penyesuaian fixture di berkas tes, tes baru.
- Tidak masuk: migrasi baru, kebijakan RLS, layar, e2e (skrip e2e tetap memakai `DATABASE_URL` pemilik untuk data uji).

## Keputusan desain (sudah diambil, jangan diubah)
1. `server/db.ts`:
   - `db` = pool `URL_DATABASE_APP` (max 10). Nama ekspor tetap `db`, supaya `dbBawaan` di layanan otomatis jadi erapor_app.
   - `dbPlatform` = pool `URL_DATABASE_PLATFORM` (max 3).
   - Proses web TIDAK lagi membuat koneksi ke `URL_DATABASE`. Ekspor `URL_DATABASE` boleh tetap ada untuk tes dan skrip.
   - URL bawaan diambil dari `scripts/konstanta.ts`, tidak ditulis ulang (catatan tinjauan [025]).
   - Pembungkus `globalThis` untuk hot reload dipakai untuk kedua pool.
2. Pola SETIAP fungsi layanan lembaga yang menyentuh basis data:
   `wajibBoleh` → `lembagaAktif(ctx)` → Zod → `return denganLembaga(institutionId, async (tx) => { ...semua kueri lewat tx... }, db)`.
   - `db.transaction` yang sudah ada di dalam fungsi DIHAPUS. Seluruh fungsi sudah satu transaksi; `FOR UPDATE` tetap di tempatnya.
   - Fungsi layanan publik TIDAK memanggil fungsi layanan publik lain dari dalam `tx`. Logika yang dipakai bersama dipindah ke fungsi privat `...Dalam(tx: PangkalanData, institutionId, ...)`. Contoh: `ubahPengaturanLembaga` dan `bacaPengaturanLembaga` sama-sama memakai `bacaPengaturanDalam`.
   Alasan: satu transaksi = satu konteks, tanpa savepoint bersarang.
3. `milikLembaga` dan semua pemeriksaan `wajib*Terlihat` TETAP dipakai. RLS adalah lapis kedua, bukan pengganti. Satu-satunya yang berubah: parameter `db` di `scoped.ts` menjadi `PangkalanData`, dan pemanggil mengoper `tx`.
4. Pembagian koneksi per fungsi (parameter bawaan `db` diganti sesuai kolom ini):

| Fungsi | Koneksi | Konteks |
|---|---|---|
| akademik.*, anak.*, impor.* (kecuali `unduhTemplatImporAnak`, yang tanpa db), lembaga.*, undangan.undangGuru | `db` | `denganLembaga(lembagaAktif(ctx))` |
| token.buatToken, batalkanToken, tambahKuota; kurikulum.imporKurikulum, daftarVersiKurikulum, pohonKurikulum | `dbPlatform` | tanpa konteks (super admin, `wajibBoleh` tetap pertama) |
| token.cekToken, aktifkanToken | `dbPlatform` | tanpa konteks (publik, sempit; batas percobaan = T-005) |
| undangan.bacaUndanganUntukLayar, daftarLewatUndangan, terimaUndangan | `db` | lihat Alur 2 |
| anak.kuotaLembaga, token.bacaKuotaLembaga/bacaKuota/hitungKuotaTerpakai | `db` lewat `tx` pemanggil | konteks pemanggil |
| sesi.konteksSesi | `db` | keanggotaan tanpa konteks (member tanpa RLS); kelas guru di `denganLembaga` |

5. Tes: fixture dan pemeriksaan langsung ke tabel memakai `dbPemilik` (baru, diekspor `db/uji.ts`, pool ke `URL_DATABASE`). Fungsi layanan dipanggil TANPA argumen `db`, supaya diuji sebagai erapor_app. Isi `expect` tes lama tidak boleh berubah; yang boleh berubah hanya sumber koneksi fixture dan pemeriksaan langsung.
   Pengecualian untuk pembantu tingkat rendah: tes yang memanggil `scoped.wajib*Terlihat` atau `token.bacaKuota`/`hitungKuotaTerpakai` langsung membungkus panggilannya dengan `denganLembaga(lembaga, (tx) => ..., db)`, bukan `dbPemilik`. Dengan begitu pembantunya tetap diuji di bawah RLS.

## Alur dan aturan
1. `uji.ts`: semua pembantu (`buatLembagaUji`, `buatTokenAktifUji`, `kosongkanDb`, `siapkanDb`, ...) memakai `dbPemilik`. `migrate` juga lewat `dbPemilik`.
2. Undangan (pengguna belum masuk, lembaga belum ada di sesi):
   - Baca `invitation.organizationId` lebih dulu dengan `db` (tabel Better Auth, tanpa RLS). Tidak ada: NOT_FOUND yang sama dengan sekarang.
   - Lalu `denganLembaga(organizationId, tx => ...)`. Di dalamnya baca ulang `invitation` `FOR UPDATE` dengan syarat `id` DAN `organization_id`, lalu jalankan sisa logika yang sudah ada (user, account, member, class_teachers, audit).
   - Lembaga undangan tidak pernah berubah, jadi baca awal tanpa kunci itu aman. Tulis alasan ini di komentar.
3. `sesi.ts`: `kelasYangDitugaskan` berjalan di dalam `denganLembaga(institutionId, ...)`. Kueri `member` tetap di luar.
4. `pilih-peran/page.tsx` membaca `member` langsung. Pindahkan ke fungsi `bacaKeanggotaan(userId)` di `server/layanan/lembaga.ts` (koneksi `db`, tanpa konteks, karena member tanpa RLS), supaya halaman tidak membaca tabel sendiri (aturan laporan 006).
5. Audit: `catatAudit` di dalam `tx` lembaga selalu mengisi `institutionId` = lembaga konteks. Audit tanpa lembaga (`institutionId` null) hanya boleh lewat `dbPlatform`; lewat erapor_app, RLS akan menolaknya dengan 42501.
6. Kerjakan per berkas layanan. Setelah tiap berkas, jalankan `pnpm --filter @erapor/web exec vitest run <berkas tes itu>`, lalu lanjut. Konteks sesi boleh di-`/compact` di antara berkas.

## Urutan pengerjaan (tiga sesi, satu commit per sesi)
Selama `db` di `server/db.ts` masih koneksi pemilik (superuser), RLS belum berlaku, jadi bagian A dan B tidak mengubah hasil tes. Bagian C membalik koneksi dan menjadi ujiannya.
- **A — [026]:** `server/db.ts` menambah `dbPlatform` (+ URL dari konstanta.ts) TANPA mengubah `db`; `db/uji.ts` mengekspor `dbPemilik` dan semua pembantunya memakainya; semua berkas tes memindahkan fixture dan pemeriksaan langsung ke `dbPemilik` (aturan keputusan 5); `scoped.ts` (`PangkalanData`), `sesi.ts`, `pilih-peran` + `bacaKeanggotaan`, `token.ts`, `kurikulum.ts`, `undangan.ts` mengikuti tabel keputusan 4 dan Alur 2-5.
- **B — [027]:** `akademik.ts`, `anak.ts`, `impor.ts`, `lembaga.ts` mengikuti pola keputusan 2 dan tabel keputusan 4.
- **C — [028]:** `db` di `server/db.ts` beralih ke `URL_DATABASE_APP`; salin `koneksi-peran.test.ts`; perbaiki setiap fungsi yang tesnya gagal (biasanya karena lupa `denganLembaga`) sampai semua lulus; dua bukti grep di laporan.
Setiap bagian: `pnpm periksa` lolos sebelum commit; laporan menyebut `Rancangan: L04-2 bagian A/B/C`.

## Kasus tepi
| Keadaan | Perilaku yang diharapkan |
|---|---|
| Layanan lupa `denganLembaga` | Kuerinya kosong / insert 42501, jadi tes berkas itu gagal. Perbaiki fungsinya, JANGAN pindahkan tes ke `dbPemilik`. |
| FK ke baris lembaga lain (mis. `academic_year_id` milik B) | RLS TIDAK menahan pemeriksaan FK. Pemeriksaan kepemilikan di kode tetap wajib (sudah ada; tes "lintas" di koneksi-peran menjaganya). |
| Galat 42501 karena bug | Tetap jadi galat INTERNAL lewat `bungkus`. Jangan ditangkap lalu diubah jadi hasil kosong. |
| Hot reload Next | Tidak menumpuk pool (globalThis untuk kedua pool). |

## Tes penerimaan
- Salin `docs/kerja/tugas/L04-2/tes/koneksi-peran.test.ts` ke `apps/web/server/koneksi-peran.test.ts`; `expect` jangan diubah.
- Semua tes lama (unit dan e2e) lulus. `expect`-nya tidak berubah; hanya fixture yang pindah ke `dbPemilik`.
- `rls.test.ts` dari L04-1 tetap lulus tanpa diubah (boleh mengimpor `dbPemilik` dari uji.ts bila `db` tidak lagi pemilik).
- Bukti di laporan:
  - `grep -rn "dbPemilik" apps/web/server/layanan apps/web/server/*.ts apps/web/app` hanya muncul di berkas `*.test.ts`;
  - `grep -rn "dbPlatform" apps/web/server apps/web/app` hanya muncul di fungsi kolom platform tabel keputusan 4, di `db.ts`, dan di tes.

## Dilarang
- Mengubah migrasi atau kebijakan RLS; `sql.raw`; mengoper `dbPemilik` atau `dbPlatform` ke fungsi layanan lembaga di tes; `.skip`/`.only`; mengubah `expect` tes lama; memakai `dbPlatform` di luar tabel keputusan 4.

## Selesai bila
- `pnpm periksa` lolos (unit + e2e), `koneksi-peran.test.ts` lulus tanpa diubah.
- Laporan menyebut `Rancangan: L04-2`, berisi dua bukti grep di atas, dan bagian Berisiko menyebut `server/db.ts` serta semua layanan.
