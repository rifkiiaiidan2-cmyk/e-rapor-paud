# 028 Web memakai erapor_app (T-039, L04-2 bagian C)

Agent: backend-rapor  |  Langkah PRD: antara 4 dan 5  |  Rancangan: L04-2 bagian C  |  Commit: [028]

## Tugas
Menutup T-039: proses web berhenti memakai koneksi pemilik. `db` di server/db.ts menjadi pool DATABASE_URL_APP (erapor_app, tunduk RLS); koneksi pemilik hanya tersisa di db/uji.ts sebagai `dbPemilik` dan di skrip.

## Berkas
- apps/web/server/db.ts: `db` = poolApp (erapor_app, max 10), `dbApp` alias objek yang SAMA, `dbPlatform` max 3 (dulu 4), URL bawaan dari scripts/konstanta.ts, pool pemilik dihapus (tinggal URL_DATABASE)
- apps/web/db/uji.ts: `dbPemilik` (pool DATABASE_URL) + seluruh pembantu (migrate, kosongkanDb, buatPengguna, buatAkunSandi, buatLembagaUji, buatVersiKurikulumUji, buatTokenAktifUji, buatTahunAjaranUji, buatKelasUji, jadikanAnggotaUji)
- 9 berkas tes: fixture dan pemeriksaan langsung pindah ke dbPemilik; anak.test.ts dan impor.test.ts membungkus hitungKuotaTerpakai dengan denganLembaga (keputusan 5)
- apps/web/server/koneksi-peran.test.ts (baru): salinan rancangan, expect tidak diubah
- apps/web/server/layanan/akademik.ts: komentar tes saja, kode tidak berubah

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 255, e2e 37, 0 dilewati).

## Keputusan yang diambil sendiri
- `dbApp` dipertahankan sebagai alias `db` (objek sama), sesuai bunyi T-039, supaya impor lama tidak pecah dan maksud "koneksi aplikasi" tetap terbaca.
- dbPlatform max 3 mengikuti keputusan 1 rancangan (sebelumnya 4).
- undangan.ts tetap mengimpor `db` (kini erapor_app), sesuai tabel keputusan 4; tidak diubah di sesi ini.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- apps/web/server/db.ts: seluruh proses web kini erapor_app. Kueri berlembaga yang lupa denganLembaga kini kosong atau 42501 (gagal tertutup). Uji mutasi: denganLembaga dicabut dari buatKelas, koneksi-peran.test.ts dan akademik.test.ts gagal (2 tes), lalu dikembalikan.
- Semua layanan (akademik, anak, impor, lembaga, undangan, scoped, sesi) kini berjalan di bawah RLS; kebenarannya bergantung pada denganLembaga di tiap fungsi.
- Bukti grep 1: `grep -rn dbPemilik apps/web/server apps/web/app` → apps/web/app 0 baris; di server hanya berkas *.test.ts.
- Bukti grep 2: `grep -rn dbPlatform apps/web/server apps/web/app` → hanya db.ts, layanan/token.ts, layanan/kurikulum.ts, dan tiga berkas tes.
- Better Auth (drizzleAdapter(db)) kini erapor_app; tabel Better Auth tanpa RLS, jadi masuk/keluar tetap jalan (koneksi-peran.test.ts dan e2e 37 membuktikannya).

## Menutup butir tinjauan
- T-039.

## Belum selesai / langkah berikutnya
- Berkas peninjau (TINJAUAN.md, PANDUAN-FASE.md, tugas/L04-*) tidak di-commit agent. Langkah 5 boleh mulai: setiap kueri berlembaga WAJIB di dalam denganLembaga.

## Butuh keputusan
- Tidak ada.
