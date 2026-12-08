# 020 Batas panjang semua isian (T-031) dan tes daftar kurikulum (T-028)

Agent: backend-rapor  |  Langkah PRD: 4  |  Rancangan: tidak ada  |  Commit: [020]

## Tugas
T-031 (WAJIB): setiap kolom isian punya batas panjang dan pengguna tertahan saat mengetik.
Lalu T-028 (SARAN): tes `daftarKurikulumUntukLembaga`.
Butir T-031 dan T-028 di docs/kerja/TINJAUAN.md; PRD F03, F04, F17, layar A4 (200 baris impor).

## Berkas
- apps/web/lib/batas.ts (baru: objek `BATAS`, satu sumber angka batas untuk Zod dan layar)
- server/layanan/{anak,token,undangan,akademik,impor}.ts (semua `.max(angka)` -> `.max(BATAS.x)`)
- components/ui/{Formulir,BidangTanggal}.tsx, app/(masuk)/*, kelas-anak/*, messages/id.ts,
  scripts/cek-desain.mjs, tes anak/impor/akademik, e2e/batas-isian.spec.ts (baru)

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (unit 202 lulus, e2e 29 lulus, 0 dilewati).

## Keputusan yang diambil sendiri
- **BATAS.sandi = 200**, bukan 128: Zod sekarang 200 dan butir menuntut "SAMA dengan Zod"; 128
  memotong kata sandi frase panjang.
- Bidang ber-batas < 120 juga diberi `maxLength`; penghitung sisa muncul hanya saat sisa < 20.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- **Contoh e2e memakai "Nama guru", bukan "nama anak"**: layar A3 belum dibangun (sisa langkah 4
  di STATUS.md). Tes memakai bidang ber-batas 120 di dialog A5 dengan konstanta dan komponen sama.

## Berisiko
- `cek-desain.mjs` kini memeriksa per TAG, bukan per baris; `isiTag()` melacak kutip dan kedalaman
  kurawal, diuji dengan 11 bentuk (5 harus galat, 6 harus lolos) dan hasilnya tepat.
- Penghitung sisa membaca `value` yang dioper ke Bidang; Bidang tak terkendali tidak menampilkannya.
- Tes e2e nama anak menunggu layar A3. Layar A3/A4/A7/A8 otomatis wajib ber-`maxLength`.

## Menutup butir tinjauan
- **T-031** (1)-(5) seluruhnya. Panjang kolom DB tidak disentuh (semua `text`).
- **T-028**. **Temuan**: tes menangkap bug nyata — komentar `daftarKurikulumUntukLembaga` menjanjikan
  "versi aktif didahulukan", tetapi kodenya hanya mengurutkan nomor versi. Diperbaiki: `orderBy` dua kunci.

## Butuh keputusan
- Tidak ada.
