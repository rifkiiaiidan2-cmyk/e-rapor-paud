# 027 RLS layanan bagian B: dbPlatform dan undangan (T-040, T-041)

Agent: backend-rapor  |  Langkah PRD: antara 4 dan 5  |  Rancangan: L04-2 bagian B + T-040, T-041  |  Commit: [027]

## Tugas
Menutup T-040 (dbPlatform dipakai untuk tabel yang sebenarnya tanpa RLS) dan T-041 (seluruh modul undangan berjalan di koneksi BYPASSRLS). Sesudah ini koneksi platform hanya tersisa di `token.ts`, `kurikulum.ts`, dan `db.ts`; modul undangan memakai koneksi aplikasi di dalam `denganLembaga`.

## Berkas
- apps/web/server/sesi.ts, apps/web/server/layanan/akademik.ts: enam pemakaian dbPlatform diganti koneksi aplikasi (`db`, atau `tx` yang sudah berkonteks)
- apps/web/server/layanan/lembaga.ts: `bacaKeanggotaan(userId)` baru; apps/web/app/(masuk)/pilih-peran/page.tsx memakainya, tidak lagi membaca tabel sendiri
- apps/web/server/layanan/undangan.ts: koneksi aplikasi + Alur 2 untuk tiga fungsi tanpa sesi
- apps/web/server/rls.ts: komentar saja
- Tes: lembaga.test.ts (+2), akademik.test.ts (+2), undangan.test.ts (+4)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS laporan, LOLOS test (unit 251, e2e 37, 0 dilewati).

## Keputusan yang diambil sendiri
- `undangGuru`: pemeriksaan kelas, anggota, dan undangan ganda dipindah ke dalam satu `denganLembaga` (sebelumnya di luar, insert di dalam), supaya satu transaksi = satu konteks. Pesan galatnya sama.
- `bacaKeanggotaan` tanpa aksi authorize: layar M4 memang belum punya lembaga aktif; penyaringnya user id dari sesi.
- Tes T-040/T-041 memanggil layanan dengan `dbApp` eksplisit karena `db` di server/db.ts masih koneksi pemilik sampai bagian C. Uji mutasi: `undangGuru` sementara dijalankan tanpa `denganLembaga` → 3 dari 4 tes T-041 gagal (42501), lalu dikembalikan.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Rancangan bagian B hanya menyebut akademik/anak/impor/lembaga. Perintah tugas menambahkan T-040 dan T-041, jadi sesi.ts, pilih-peran, lembaga.ts, dan undangan.ts ikut dikerjakan di sini, bukan di bagian A.

## Berisiko
- apps/web/server/db.ts TIDAK diubah: `db` masih koneksi pemilik sampai T-039/bagian C, jadi RLS belum berlaku pada jalur bawaan. Bukti bahwa layanan berjalan sebagai erapor_app baru mengikat sesudah bagian C.
- apps/web/server/layanan/undangan.ts: RLS kini ikut menjaga undangan. Lembaga diambil dari `invitation.organization_id` (bacaan awal tanpa kunci); komentar di berkas menjelaskan kenapa itu aman.
- apps/web/server/sesi.ts, akademik.ts, lembaga.ts: koneksi berubah, logika tidak. `aturWaliKelas` membaca `member` lewat `tx` berkonteks (tabel tanpa RLS, hasil sama).
- Bukti grep: `grep -rn dbPemilik apps/web` → hanya rls.test.ts. `grep -rn dbPlatform apps/web/server apps/web/app` → hanya db.ts, token.ts, kurikulum.ts, rls.test.ts.
- pilih-peran/page.tsx kini ter-commit dengan versi barunya; suntingan [026] yang tertinggal (db → dbPlatform) tergantikan, jadi T-042(a) tertutup.

## Menutup butir tinjauan
- T-040, T-041.

## Belum selesai / langkah berikutnya
- T-039 = bagian C: `db` menjadi erapor_app, `dbPemilik` di db/uji.ts, salin koneksi-peran.test.ts. Berkas peninjau (TINJAUAN.md, PANDUAN-FASE.md, tugas/L04-*) masih belum ter-commit dan tidak di-commit agent.

## Butuh keputusan
- Tidak ada.
