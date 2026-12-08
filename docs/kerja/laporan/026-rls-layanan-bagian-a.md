# 026 RLS layanan bagian A (L04-2)

Agent: backend-rapor  |  Langkah PRD: antara 4 dan 5  |  Rancangan: L04-2 bagian A  |  Commit: [026]

## Tugas
Memindahkan proses web dari koneksi pemilik ke dua peran basis data: `dbApp` (erapor_app, tunduk RLS) sebagai bawaan layanan dan `dbPlatform` (erapor_platform, BYPASSRLS) untuk yang memang lintas lembaga. Setiap kueri berlembaga kini berjalan di dalam `denganLembaga()`, sehingga kueri yang lupa dipasangi konteks gagal tertutup (nol baris), bukan membocorkan baris lembaga lain.

## Berkas
- apps/web/server/db.ts: poolApp/dbApp dan poolPlatform/dbPlatform; `db` (pemilik) tetap untuk migrasi, tes, skrip
- apps/web/server/sesi.ts, apps/web/server/scoped.ts: keanggotaan lewat dbPlatform; penjaga kelas/anak lewat denganLembaga
- apps/web/server/layanan/{lembaga,akademik,anak,impor}.ts: bawaan dbApp, kueri berlembaga dibungkus denganLembaga
- apps/web/server/layanan/{token,undangan,kurikulum}.ts, apps/web/app/(masuk)/pilih-peran/page.tsx: dbPlatform
- apps/web/server/rls.test.ts: 3 tes baru "L04-2 bagian A" (12 tes lama tidak diubah)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 243, e2e 37).

## Keputusan yang diambil sendiri
- Modul yang `denganLembaga`-nya bersarang tetap memanggil helper di tx yang sama (SAVEPOINT), bukan transaksi baru, supaya konteks lembaga tidak hilang di tengah jalan.
- `daftarAnggotaLembaga` dan `daftarKurikulumUntukLembaga` kehilangan parameter `db` karena keduanya kini membaca dbPlatform; parameter yang tidak terpakai akan menyesatkan pemanggil.
- Tes "keanggotaan" menguji bahwa member/organization terbaca lewat dbPlatform, bukan bahwa dbApp menolaknya: tabel Better Auth memang tanpa RLS.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan menyebut "layanan berlembaga lewat denganLembaga". `token.ts`, `undangan.ts`, dan `kurikulum.ts` memakai dbPlatform tanpa denganLembaga, karena ketiganya memang bekerja sebelum/ tanpa lembaga aktif (aktivasi token, penerimaan undangan, impor kurikulum global). Penjaganya authorize() dan scoped.ts.

## Berisiko
- `dbPlatform` melewati RLS. Setiap pemakaiannya harus benar-benar lintas lembaga; yang sekarang: keanggotaan sesi, pilih-peran, token+kuota, undangan, kurikulum. Peninjau perlu memastikan tidak ada tambahan tanpa alasan.
- `denganLembaga` memakai transaksi, jadi setiap pembacaan berlembaga sekarang satu transaksi. Beban koneksi naik; pool dbApp 10 dan dbPlatform 4.
- Tes integrasi menulis fixture lewat koneksi pemilik; perilaku aplikasi diuji lewat jalur layanan dengan konteks uji, bukan lewat sesi Better Auth sungguhan.

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- `periksa --cepat` menandai `apps/web/server/scoped.ts` sebagai berkas [otorisasi] yang berubah (+50 -24): tiga penjaga (wajibKelasTerlihat, wajibAnakTerlihat, wajibEnrollmentTerlihat) kini membaca di dalam denganLembaga. Logikanya tidak berubah; yang berubah hanya koneksi dan konteksnya. Peninjau perlu memastikan ini.
- `apps/web/server/layanan/anak.ts` masih punya `db.transaction` bersarang di dalam denganLembaga (SAVEPOINT); sah, tetapi bisa disederhanakan nanti.

## Butuh keputusan
- Tidak ada.
