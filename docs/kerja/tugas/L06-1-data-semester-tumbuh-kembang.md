# L06-1 Data semester dan tumbuh kembang (G2-D)

Langkah PRD 6, bagian F08. Ditulis dan dikerjakan Claude (alur lama "Opus rancang, DeepSeek kerjakan" tidak dipakai sejak 9 Des malam; aturan misi kecil, laporan, STATUS, commit `[NNN]` tetap berlaku). Dirancang 11 Des 2026. Kokurikuler (F07) TIDAK di sini: lihat L06-2 di STATUS.

## Keputusan pemilik produk (11 Des, dijawab lewat pilihan)

1. Rentang wajar = SATU rentang longgar semua usia: berat 7-40 kg, tinggi 60-140 cm, lingkar kepala 40-60 cm, hari sakit/izin/tanpa keterangan masing-masing > 100 memberi peringatan. Hanya peringatan, tidak memblokir.
2. Data semester dan tumbuh kembang memakai ANTREAN PERANGKAT seperti ceklis (tahan sinyal putus-sambung dan muat ulang), bukan sekadar simpan otomatis.
3. Berat/tinggi/lingkar kepala/ketidakhadiran/tumbuh kembang = data kesehatan, TERBACA SERVER seperti nilai (tidak dienkripsi di perangkat); dilindungi RLS lembaga dan hak per kelas.
4. Nama kegiatan kokurikuler: jawaban "biar kosong dulu". Dibaca: tidak ada tabel `class_semester_settings` dan tombol "Ubah untuk kelas" sekarang. Dimensi KM/SM/K belum dikonfirmasi, jadi L06-2.

## Keputusan desain (Claude)

5. Tabel PRD diperbaiki agar sesuai aturan proyek: `institution_id` + semua FK `restrict` (PRD: tanpa institution_id, `cascade`); RLS `lembaga_sendiri` seperti 0008.
6. `weight_kg`, `height_cm`, `head_cm` semuanya `numeric(5,1)`. Contoh G2-D menulis 1080 cm dengan peringatan: kolom (4,1) PRD akan meluap (galat Postgres) alih-alih peringatan; berat ikut (5,1) agar "1840" (lupa koma) juga peringatan, bukan penolakan. Batas keras Zod 0..9999.9 satu desimal; di luar rentang wajar = peringatan, bukan galat.
7. Satuan kirim = SATU BIDANG (bukan paket per anak): berat, tinggi, kepala, sakit, izin, tanpa_keterangan, dan tiap butir tumbuh kembang. Alasan: wali yang menimbang dan pendamping yang mengisi tumbuh kembang tidak boleh saling menimpa. `semester_records.field_updated_at jsonb` menyimpan stempel waktu per bidang; server membaca baris `FOR UPDATE`, menerapkan hanya bidang yang `clientUpdatedAt`-nya lebih baru, lalu upsert. `growth_ratings` per baris (seperti ceklis): `rating` boleh NULL (dikosongkan), kolom baru `client_updated_at`.
8. Hak: pakai `ceklis.isi` (lingkup kelas), tanpa aksi baru; guru kelas lain FORBIDDEN lewat `wajibKelasTerlihat`. Tanpa audit per bidang (sama dengan ceklis). Anak keluar/lulus ditolak per bidang (`anak_tidak_aktif`), butir bukan `growth_item` dari versi kurikulum kelas ditolak (`butir_tidak_dikenal`).
9. Peringatan rentang dihitung di klien oleh fungsi murni `lib/semester/rentang.ts` (dites); server hanya menolak yang tak sah. Menyimpang dari PRD (API mengembalikan peringatan) agar peringatan tampil seketika dan tahan luring.
10. Ketikan "18,4" (koma) dan "18.4" sama-sama diterima (`uraiAngka`, `lib/semester/angka.ts`); lebih dari satu desimal DITOLAK (tidak dibulatkan diam-diam; hint layar "Satu angka di belakang koma"). Hari: bilangan bulat 0..366, bawaan 0 (tidak dihitung "terisi").
11. Antrean di basis data Dexie BARU `erapor-semester` (bukan menambah versi `erapor-ceklis`): antrean ceklis yang sudah teruji tidak disentuh. Kunci [pemilik+classId+semesterId+enrollmentId+bidang]; aturan (terbaru menang, hapus hanya bila masih yang dikirim, cadangan memori) disalin dari `lib/ceklis/antrean-perangkat.ts`. Kunci kirim tab SENDIRI (`denganKunciKirimIsian`, bukan `denganKunciKirim` ceklis): antreannya terpisah dan `lib/ceklis/*` tidak boleh disentuh; penghubung ke server disuntikkan ke `kirimSemuaIsian` supaya bisa dites tanpa menarik server action ke tes unit.
12. Hitungan tab "Data semester n/m": n = (berat, tinggi, kepala yang terisi) + butir tumbuh kembang yang terisi; m = 3 + jumlah butir kurikulum (7). Ketidakhadiran tidak dihitung.
13. Tab "Data semester" ditambahkan di G2 setelah tab elemen (komponen baru `data-semester.tsx`; `layar.tsx` hanya menambah tab dan satu cabang render). Data dibaca server-side bersama halaman (`bacaIsianSemesterAnak` di page.tsx), jadi ganti tab tetap tanpa sinyal.
14. Batas konflik yang diterima: dua guru mengubah BIDANG YANG SAMA pada anak yang sama = yang `clientUpdatedAt` terbaru menang (sama dengan ceklis).

## Misi (satu commit masing-masing; berkas lain = berhenti dan tulis "Butuh keputusan")

- MISI 1 [055] skema: `semester_records`, `growth_ratings`, migrasi 0010 (tabel, drizzle) + 0011 (RLS, tangan seperti 0008), pembantu fixture. Berkas: db/schema.ts, db/migrations/0010_*.sql + 0011_*.sql + meta, db/uji.ts, server/rls-isian-semester.test.ts (katalog RLS di rls.test.ts otomatis, tidak diubah).
- MISI 2 [056] pustaka murni: `uraiAngka`, `RENTANG` + `periksaRentang`, `BATAS` hari/angka, teks peringatan. Berkas: lib/semester/angka.ts, rentang.ts + tes, lib/batas.ts, messages/id.ts.
- MISI 3 [057] server ukuran: `simpanIsianSemester` jenis "ukuran" (per bidang, stempel per bidang), aksi server `simpanIsianSemesterAction`. Berkas: server/layanan/isian-semester.ts + .test.ts, server/actions/isian-semester.ts, messages/id.ts (tiga teks galat), server/layanan/ceklis.ts (HANYA menambah `export` pada `penggunaSesi`, `waktuKiriman`, `kelasDanVersi`, `wajibSemesterTahunAjaran`; menggandakan 35 baris lebih buruk).
- MISI 4 [058] server tumbuh kembang + baca: jenis "tumbuh" di layanan yang sama, `bacaIsianSemesterAnak` (ukuran, butir kurikulum, rating). Berkas: isian-semester.ts + .test.ts.
- MISI 5 [059] antrean perangkat: `lib/semester/antrean-isian.ts` (Dexie `erapor-semester` + cadangan memori, satuan = satu bidang/butir) + tes fake-indexeddb. Berkas: dua itu.
- MISI 6 [060] pengiriman ke server: `lib/semester/kirim-isian.ts` (`kelompokkanIsian`, `keInputServer`, `kirimSemuaIsian` dengan kunci sendiri dan pengirim disuntikkan) + tes. Berkas: dua itu.
- MISI 7 [061] pengirim React: `usePengirimIsian` (600 ms, `online`, 15 dtk, `selesaikan`, `timpaIsianDenganAntrean`) dan `SinkronCeklis` ikut mengirim antrean isian. Aturan murni dipisah ke `aturan-isian.ts` supaya tesnya tidak menarik server action (padanan ceklis/antrean.ts). Berkas: app/kelas/[kelasId]/anak/[anakId]/aturan-isian.ts + aturan-isian.test.ts, pengirim-isian.ts, components/sinkron/SinkronCeklis.tsx.
- MISI 8 [062] layar: tab Data semester (HP + laptop), peringatan, `PilihSegmen` K/C/B, kertas ringkas kanan, hitungan tab n/10. Berkas: page.tsx, layar.tsx, data-semester.tsx, messages/id.ts; tambahan yang ternyata perlu: aturan-isian.ts + tesnya (`hitungDataSemester`), pengirim-isian.ts (mengekspor `nilai`), apps/web/scripts/siapkan-foto.mjs (`--bersihkan` harus menghapus dua tabel baru, kalau tidak gagal karena kunci asing).
- MISI 9 [063] e2e (laptop + hp-375) termasuk luring, foto, laporan penutup. Berkas: e2e/data-semester.spec.ts, STATUS.md; tambahan: messages/id.ts + data-semester.tsx (huruf K/C/B ke messages, AGENTS 10). Foto tab Data diambil dengan skrip sekali pakai (pnpm foto tidak bisa mengeklik tab), bukan lewat e2e.

## Syarat UI misi 7-9 (hasil tinjauan 11 Des, diverifikasi di layar.tsx)

1. Papan ketik 1/2/3 G2 hanya dipasang di panel TabelCeklis (`onKeyDown={papanKetik}`), saudara panel Data, jadi tidak menangkap ketikan di input Data. Tetap ada e2e laptop: ketik "12" di Berat, `checklist_entries` anak itu tidak berubah.
2. `elemenAktif = find(...) ?? elemen[0]` jatuh ke elemen pertama bila `tabAktif` bukan elemen. Misi 8 menjadikan `tabAktif` sumber kebenaran (`aktif={tabAktif}`, konstanta `TAB_DATA`), `elemenAktif` hanya untuk tab elemen, dan chip tab HP tetap tampil di tab Data.
3. Teks setiap input disimpan TERPISAH dari angkanya. Masuk antrean hanya bila `uraiAngka`/`uraiHari` berhasil (jeda 600 ms + saat blur). Hasil server TIDAK menimpa teks input yang sedang difokus ("18," tidak boleh berubah jadi "18,4" saat mengetik). Aturan ini fungsi murni + tes, seperti `nilaiLayarDariHasil`.
4. Memulihkan antrean ke layar (`muat`) berjalan di dalam `denganKunciKirimIsian` (SinkronCeklis dipasang sesudah anak dan akan menguras antrean lebih dulu). `pindahAnak` menunggu `selesaikan()` KEDUA pengirim; antrean memori yang tidak beres menahan pindah. Isian yang belum bisa diurai ("abc") saat guru menekan "Anak berikutnya": layar TIDAK berpindah dan menampilkan Catatan "Perbaiki isian yang bertanda merah dulu". Hook memegang teks, galat, dan fokus kolom; sesudah `selesaikan()` bernilai false layar memilih Catatan lewat `takTerurai()` (dibaca dari ref), BUKAN `adaGalat` (nilainya di closure sudah basi saat itu). Layar memakai `teksInput` (tanpa titik ribuan), bukan `formatAngka`, untuk isi kolom; `formatAngka` hanya untuk teks peringatan.
5. Satu StatusSimpan per layar: keadaan TERBERAT dari kedua pengirim (gagal > luring > menyimpan > tersimpan), tampil di semua tab.
6. Skenario luring e2e dijalankan di proyek laptop saja (disengaja sejak L05-4 misi 5); hp-375 hanya menjalankan skenario bersinyal. Laporan [063] menyebutnya, supaya tidak ada tes dilewati tanpa diketahui.

## Kasus tepi (keadaan -> perilaku)

| Keadaan | Perilaku |
|---|---|
| Tinggi 1080 | Tersimpan, peringatan "di luar kewajaran, boleh tetap disimpan" |
| Tinggi 10000 / -1 / "abc" | Ditolak batas keras (layar menahan, server `ditolak`) |
| "18,4" dan "18.4" | Keduanya 18.4; "18,45" ditolak ("satu angka di belakang koma") |
| Bidang dikosongkan | Nilai NULL; hari kembali 0 |
| Anak keluar/lulus | Layar baca-saja; server `anak_tidak_aktif` |
| Dua guru, bidang berbeda, anak sama | Dua-duanya tersimpan (stempel per bidang) |
| Kiriman usang (waktu lebih tua) | `usang`, nilai server dikembalikan ke layar |
| Muat ulang saat luring | Nilai antrean menimpa nilai server (seperti `timpaDenganAntrean`) |
| Guru kelas lain / lembaga lain | FORBIDDEN; RLS tidak melihat baris |

## Tes penerimaan

Unit: `uraiAngka` (koma, titik, ribuan ditolak, 1 desimal), `periksaRentang` (batas pas = aman), simpan ukuran/tumbuh (stempel per bidang, usang, anak keluar, butir salah, lintas lembaga, guru kelas lain), antrean (terbaru menang, hapus hanya bila sama, memori). e2e: isi semua bidang lalu muat ulang = tetap; 1080 cm tampil peringatan dan tersimpan; luring: isi, kirim tertahan, muat ulang nilai tampil, lepas = DB berisi; tab "Data semester 10/10".

## Dilarang

Mengubah `lib/ceklis/*` atau antrean ceklis; menaikkan timeout; kolom NIK/alamat baru; tabel `class_semester_settings` (L06-2); `commit --amend`.

## Selesai bila

Tab Data semester terisi, tersimpan, tahan sinyal, peringatan rentang tampil; `pnpm periksa` lolos; e2e laptop dan hp-375 lulus.
