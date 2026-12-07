# 002 Better Auth, peran, authorize, scoped, token

Agent: backend-rapor  |  Langkah PRD: 2 (bagian server)  |  Commit: [002]

## Tugas
Better Auth + peran per lembaga, `authorize`/`scoped` dengan tes matriks hak akses, tabel access_tokens & quota_changes, aktivasi token sekali pakai, buat token minimal super admin, undangan guru. Layar M0/M1-M6 tidak dibangun (tugas 003). Mengikuti PRD F01/F17/F19, Spesifikasi teknis "Multi-lembaga dan hak akses", "Skema database", "API dan server actions", "Keamanan"; PANDUAN-FASE Fase 2.

## Berkas
- db/schema.ts (11 tabel: 7 Better Auth + institution_profiles, access_tokens, quota_changes, audit_logs), db/migrations/0000_awal.sql
- server/: auth.ts, db.ts, peran.ts, konteks.ts, galat.ts, authorize.ts, scoped.ts, audit.ts, sesi.ts, layanan/{token,undangan}.ts, actions/{token,undangan}.ts
- apps/web/package.json: + better-auth 1.7.30, @better-auth/drizzle-adapter 1.7.30, zod 4.6.7; - @eslint/eslintrc (tidak terpakai setelah config ESLint jadi flat)
- lib/tokens/kode.ts, messages/id.ts, app/api/auth/[...all]/route.ts, .github/workflows/ci.yml, apps/web/vitest.config.ts
- Tes: authorize, scoped, auth, layanan/token, layanan/undangan, lib/tokens/kode, db/skema-better-auth, db/uji.ts

## Layar untuk difoto: tidak ada (tidak menyentuh tampilan)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (68 lulus, 1 dilewati). Playwright 4 lulus. Diverifikasi juga lewat HTTP: sign-up, sign-in, get-session di /api/auth/* berjalan; data uji asap dihapus lagi.

## Keputusan yang diambil sendiri
- Peran lembaga `admin`/`kepala_satuan`/`guru` di `member.role` berkoma; super admin BUKAN peran lembaga, hanya email di SUPER_ADMIN_EMAILS. Akun pertama hasil aktivasi memegang `admin,kepala_satuan` sekaligus (PRD: akun pertama = kepala satuan dan admin).
- Aktivasi memakai `SELECT ... FOR UPDATE` + update bersyarat; token kedua ditolak `TOKEN_USED`. Dua aktivasi bersamaan diuji: tepat satu berhasil.
- `generateId: () => randomUUID()`, bukan `"uuid"` (yang mengandalkan default kolom basis data; skema kita tidak memakainya). `creatorRole: "admin"`, `allowUserToCreateOrganization: false`: lembaga hanya lahir dari aktivasi token.
- Kode token 12 karakter, alfabet 32 huruf tanpa O/0/I/1; ketikan diseragamkan. Tambah `data_agreement_at` di institution_profiles (PRD: persetujuan pemrosesan data saat aktivasi).
## Menyimpang dari DESIGN.md atau PRD
- Undangan: belum ada SMTP, `undangGuru` mengembalikan tautan `/undangan/<id>` untuk dibagikan admin; `sendInvitationEmail` kosong. Email menyusul langkah 12.
- Better Auth TIDAK melempar galat saat email sudah terpakai (anti-enumerasi): ia diam dan tidak membuat akun. Tes menyesuaikan perilaku itu.
- `kelasGuru` selalu kosong karena `class_teachers` baru dibuat langkah 4; guru belum bisa membuka kelas mana pun sampai itu ada.
## Berisiko
- db/schema.ts: 11 tabel baru. access_tokens (code unik, institution_id unik, check quota>0 & status), quota_changes (check delta>0), audit_logs (check actor_kind), institution_profiles (check program & paper_size).
- server/authorize.ts: satu tabel aturan untuk 17 aksi; menambah aksi tanpa memperbarui tes matriks akan menggagalkannya. server/scoped.ts: `lembagaAktif` melempar FORBIDDEN bila sesi tanpa lembaga.
- `bacaKuota` mengembalikan `terpakai: 0` (tabel students belum ada); jangan ditampilkan sebagai angka pasti sebelum langkah 4.
- vitest `fileParallelism: false` karena tes integrasi memakai satu basis data. Tes integrasi dilewati bila PostgreSQL mati di lokal; di CI wajib jalan lewat db/koneksi.test.ts.
## Menutup butir tinjauan: tidak ada (TINJAUAN.md kosong)

## Belum selesai / langkah berikutnya
- Layar M0, M6-1..M6-3, M1-M5, menu peran (tugas 003, ui-rapor).
- Rate limit aktivasi 10/jam per IP dan 5 gagal masuk per 10 menit belum ada (pengerasan langkah 12). Undangan: email dan `class_teachers` (langkah 4).
## Butuh keputusan
- Bolehkah admin lembaga mengisi ceklis/narasi seperti kepala satuan? PRD hanya menyebut kepala "semua hak admin", tidak sebaliknya. Sementara: admin tidak boleh.
