# L04-1 RLS bagian basis data: peran, hak, kebijakan per lembaga

Ditulis: peninjau (Claude Opus), 2026-12-08  |  Langkah PRD: antara 4 dan 5 (pengerasan, keputusan pemilik produk 8 Des)  |  Skill: backend-rapor  |  Model: DeepSeek flash  |  Effort: xhigh

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
PostgreSQL sendiri menolak akses lintas lembaga, sehingga kueri yang lupa `milikLembaga` tetap tidak bisa membaca atau mengubah data lembaga lain. Tugas ini memasang peran, hak, dan kebijakan RLS beserta pembantu `denganLembaga`. Aplikasi BELUM pindah ke peran baru; itu tugas L04-2.

## Batas tugas
- Masuk: migrasi 0006, `server/rls.ts`, konstanta URL, pengatur kata sandi peran, `siapkanDb` dan `pnpm db:migrate` memanggilnya, CI, `.env.example`, LINGKUNGAN.md, tes.
- Tidak masuk: mengganti koneksi web (`server/db.ts` tetap memakai `DATABASE_URL` pemilik), membungkus layanan dengan `denganLembaga`, `server/sesi.ts`, skrip foto. Semua itu L04-2. Perilaku aplikasi dan semua tes lama TIDAK boleh berubah.

## Keputusan desain (sudah diambil, jangan diubah)
1. Tiga koneksi:
   - `DATABASE_URL`: pemilik/superuser, dipakai migrasi, skrip, dan fixture tes. Artinya tidak berubah.
   - `DATABASE_URL_APP`: peran `erapor_app`, tunduk RLS.
   - `DATABASE_URL_PLATFORM`: peran `erapor_platform`, BYPASSRLS, hanya untuk pengelola platform dan aktivasi token di L04-2.
   Alasan: setiap jalan pintas RLS di kode akan terlihat sebagai pemakaian `dbPlatform` yang bisa di-grep.
2. Konteks lembaga = `set_config('app.lembaga', <id>, true)` (lokal transaksi) di awal transaksi, lewat `denganLembaga`. Jangan pernah memakai `SET` tingkat sesi. Alasan: koneksi pool dipakai bergantian oleh banyak permintaan, jadi konteks sesi akan bocor ke lembaga lain.
3. Kebijakan gagal tertutup: tanpa konteks, `erapor_app` tidak melihat baris apa pun di tabel berlembaga.
4. Tabel Better Auth (user, session, account, verification, organization, member, invitation) dan kurikulum global TANPA RLS. Alasan: Better Auth memakai adaptornya sendiri dan tidak bisa memasang konteks, sedangkan kurikulum memang milik bersama. Penyaring tabel-tabel ini tetap di kode aplikasi.
5. `audit_logs` hanya SELECT dan INSERT untuk kedua peran aplikasi (menutup celah "audit bisa dihapus"). Kurikulum: `erapor_app` hanya SELECT.
6. Kata sandi peran TIDAK ditulis di migrasi. Kata sandi diambil dari URL di variabel lingkungan dan dipasang oleh `scripts/peran-db.ts` setiap kali migrasi dijalankan.

## Skema dan data
- Migrasi BARU: `pnpm --filter @erapor/web exec drizzle-kit generate --custom --name rls`, lalu isi berkas kosongnya dengan `docs/kerja/tugas/L04-1/0006_rls.sql` APA ADANYA (baris komentar pertama boleh dibuang). Migrasi 0000-0005 tidak disentuh. `schema.ts` tidak berubah.
- SQL itu sudah diuji peninjau di PostgreSQL 16 (basis data sementara, semua migrasi 0000-0005 lalu 0006).

## Berkas
- `apps/web/db/migrations/0006_*.sql` + `meta/` (hasil generate --custom, isi dari rancangan)
- `apps/web/scripts/konstanta.ts`: tambah `URL_DATABASE_APP_BAWAAN = "postgres://erapor_app:erapor_app@localhost:5432/erapor"` dan `URL_DATABASE_PLATFORM_BAWAAN = "postgres://erapor_platform:erapor_platform@localhost:5432/erapor"`
- `apps/web/scripts/peran-db.ts` (baru, bisa diimpor dari .mjs seperti konstanta.ts)
- `apps/web/scripts/migrasi.mjs`: panggil `aturSandiPeran` setelah `migrate`
- `apps/web/server/db.ts`: ekspor `URL_DATABASE_APP` dan `URL_DATABASE_PLATFORM` (env atau bawaan). Pool dan `db` TIDAK diubah.
- `apps/web/server/rls.ts` (baru)
- `apps/web/db/uji.ts`: `siapkanDb` memanggil `aturSandiPeran` setelah `migrate`
- `apps/web/server/rls.test.ts` (salin dari `docs/kerja/tugas/L04-1/tes/rls.test.ts`)
- `.env.example`, `.github/workflows/ci.yml` (env), `docs/kerja/LINGKUNGAN.md`

## Alur dan aturan
1. `aturSandiPeran(klien: pg.Client | pg.Pool, urlApp: string, urlPlatform: string): Promise<void>`:
   - Untuk pasangan (urlApp, "erapor_app") dan (urlPlatform, "erapor_platform"): urai URL dengan `new URL()`. Nama pengguna harus sama dengan nama peran; kalau beda, lempar Error yang menyebut variabelnya.
   - Kata sandi kosong: lempar Error.
   - Jalankan `ALTER ROLE <peran> WITH LOGIN PASSWORD <literal>`. Literal dibuat dengan `escapeLiteral` dari pustaka pg; jangan merangkai string sendiri.
   - Idempoten.
2. `denganLembaga<T>(institutionId: string, fn: (tx: Transaksi) => Promise<T>, db: BasisData = dbBawaan): Promise<T>`:
   - `institutionId` kosong atau bukan string: lempar `galat("FORBIDDEN", TEKS.galat.tanpaLembaga)` lewat `lempar`, SEBELUM menyentuh basis data.
   - Selain itu `db.transaction(async (tx) => { await tx.execute(sql\`select set_config('app.lembaga', ${institutionId}, true)\`); return fn(tx); })`. Nilai lewat parameter, bukan `sql.raw`.
   - Beri komentar di berkas: kenapa lokal transaksi (keputusan 2), dan bahwa transaksi bersarang di dalam `fn` (savepoint) tetap membawa konteksnya.
3. `migrasi.mjs` dan `siapkanDb` membaca `DATABASE_URL_APP` dan `DATABASE_URL_PLATFORM` (bawaan dari konstanta).
4. CI: tambah `DATABASE_URL_APP` dan `DATABASE_URL_PLATFORM` (nilai bawaan) di env job. Peran dibuat migrasi, kata sandi dipasang `siapkanDb`, jadi layanan postgres CI tidak perlu diubah.
5. LINGKUNGAN.md: tiga URL dan gunanya; pengembang menjalankan `pnpm db:migrate` sekali setelah menarik commit ini. Catatan produksi: migrasi dijalankan peran superuser (dibutuhkan untuk BYPASSRLS), dan proses web hanya menerima `DATABASE_URL_APP` dan `DATABASE_URL_PLATFORM`, bukan `DATABASE_URL`.

## Kasus tepi
| Keadaan | Perilaku yang diharapkan |
|---|---|
| Peran sudah ada di klaster (basis data lain, CI ulang) | Migrasi tidak gagal (`IF NOT EXISTS`), kata sandi dipasang ulang |
| `DATABASE_URL_APP` memakai pengguna selain erapor_app | `aturSandiPeran` gagal dengan pesan yang menyebut variabelnya |
| Tes lama (layanan, e2e) | Tetap lulus tanpa diubah: web masih memakai koneksi pemilik |
| Konteks setelah transaksi selesai | Kosong lagi; koneksi yang sama tidak melihat baris (tes "tidak bocor") |

## Tes penerimaan
Salin `docs/kerja/tugas/L04-1/tes/rls.test.ts` ke `apps/web/server/rls.test.ts`. Isi `expect` dan daftar `TANPA_RLS` JANGAN diubah. Import dan penyiapan data boleh disesuaikan; sebutkan di laporan. Tes ini memastikan:
- katalog RLS dan daftar tabel yang sengaja tanpa RLS;
- atribut peran;
- isolasi baca, ubah, hapus, dan tambah lintas lembaga, termasuk tabel turunan;
- gagal tertutup tanpa konteks, dan konteks tidak bocor;
- audit hanya bisa ditambah;
- kurikulum hanya bisa dibaca;
- platform melihat semua lembaga;
- tabel Better Auth tetap terbaca;
- `denganLembaga("")` ditolak.

Tambahkan tes unit untuk `aturSandiPeran`: pengguna URL salah ditolak, kata sandi dengan tanda kutip tunggal tetap bisa dipakai masuk.

## Dilarang
- Mengedit migrasi 0000-0005; `FORCE ROW LEVEL SECURITY`; `sql.raw`; kata sandi di migrasi atau kode (selain nilai bawaan lokal di konstanta.ts); `.skip`/`.only`; mengubah `server/db.ts` selain menambah dua ekspor URL.

## Selesai bila
- `rls.test.ts` lulus tanpa `expect` diubah, semua tes lama lulus tanpa diubah, `pnpm periksa` lolos.
- Laporan menyebut `Rancangan: L04-1`, mengisi "Menyimpang dari rancangan", dan bagian Berisiko menyebut migrasi 0006 dan peran basis data.
