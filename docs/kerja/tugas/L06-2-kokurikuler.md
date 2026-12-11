# L06-2 Kokurikuler 8 dimensi (G2-K)

Langkah PRD 6, bagian F07. Ditulis dan dikerjakan Claude (aturan misi kecil, laporan, STATUS, commit `[NNN]` berlaku). Dirancang 11 Des 2026, sesudah L06-1 ([055]-[063]) selesai.

## Keputusan pemilik produk (11 Des, dijawab lewat pilihan)

1. Kokurikuler "biar kosong dulu" = HANYA NAMA KEGIATAN yang belum dibangun. Delapan dimensi tetap diisi guru per anak dengan KM/SM/K. Tidak ada `class_semester_settings`, tidak ada "Ubah untuk kelas", tidak ada kalimat pembuka "mengikuti kegiatan kokurikuler X" (narasi = langkah 7).
2. Tes hp-375 dilewati sampai AKHIR LANGKAH 12; tata letak HP tetap dibangun dan dicatat di laporan.

## Keputusan desain (Claude)

3. Dimensi = simpul `kind='dimension'` (akar kurikulum, `parent_id` null; importer sudah menulisnya, kode "1".."8") dan disimpan di `checklist_entries` yang SAMA dengan TP (PRD F07, skema PRD baris 176). Tidak ada tabel baru, tidak ada migrasi, RLS sudah ada. Satu-satunya perubahan server: `simpanSelCeklis` menganggap `dimension` sah di samping `objective`; `growth_item`, `element`, dan simpul versi kurikulum lain tetap `tp_tidak_dikenal`.
4. Pembaca ceklis yang sudah ada TIDAK boleh berubah hasilnya karena sel dimensi. Sudah aman di SQL: `bacaMatriksCeklis` (inArray idTp), `bacaRingkasCeklisKelas` (join `tpVersi`), `catatIsiKosongSM` (kind objective, hanya menulis audit). Aman hanya karena dicari lewat `tp.id`: `bacaPetaCeklis` (group by semua node) dan `bacaCeklisAnak` (memuat semua baris). Yang kedua itu dikunci dengan tes regresi (misi 1), karena justru itu yang membuat "Ceklis n%" G1 bisa membengkak bila ada yang mengubahnya kelak.
5. `bacaCeklisAnak` menambah `kokurikuler: {id, kode, judul, level}[]` dari simpul akar kind dimension urut `sort_order`, memakai peta `nilai` yang sudah dimuat. `bacaCeklisAnakDiKelas` meneruskannya. Kurikulum tanpa dimensi = daftar kosong = tab Kokurikuler tidak tampil.
6. Pengirim = `usePengirimCeklis` yang SAMA (antrean perangkat `erapor-ceklis`, kunci "enrollmentId|nodeId"). Dimensi hanya ikut masuk `awal`; tanpa itu nilai antrean untuk kunci tak dikenal tak punya nilai awal. `selesaikan()` dan `pindahAnak` tidak berubah.
7. Tab "Kokurikuler" disisipkan SESUDAH tab elemen dan SEBELUM "Data semester" (urutan gambar G2-K). Hitungan tab n/8 hidup dari nilai di layar. Lima tab membungkus ke dua baris di 1280 px (sudah dicatat di laporan 063; `TabBagian` memang `flex-wrap`), dicatat lagi, tidak diperbaiki.
8. Tabel laptop dan butir HP memakai kit ceklis yang sama (`TabelCeklis`, `BarisCeklis`, `ButirCeklisHP`). Dua tambahan kit, bawaannya tidak berubah: kepala kolom ("Dimensi", bawaan "Tujuan pembelajaran"), dan jenis butir untuk `aria-label` ("Dimensi 3", bawaan "TP"). `PitaSubElemen.kode` jadi opsional untuk pita "8 dimensi profil lulusan". Barisnya ditulis di DESIGN.md bagian 5 (AGENTS aturan tampilan 9); tidak ada `className` yang menimpa gaya.
9. Papan ketik laptop (1/2/3, 0/Backspace, panah) berlaku juga di tab ini: `tpTabel`/`barisRef` dibuat berlaku untuk baris tab aktif, elemen maupun dimensi, bukan salinan fungsi baru.
10. Menyimpang dari gambar G2-K, dicatat di laporan: (a) kotak "Kegiatan: ... Ubah untuk kelas" dan kalimat HP "Diisi sekali per kelas di Ceklis per TP" TIDAK dibuat (fiturnya tak ada; tanpa nama kegiatan karangan); (b) kolom kanan BUKAN narasi 239/700 (langkah 7): kertas berisi KotakKemajuan "x dari 8 dimensi terisi" dan satu baris "Narasi menyusul"; (c) tombol utama HP tetap "Anak berikutnya" seperti tab lain, bukan "Data semester".
11. Konflik: dua guru mengubah dimensi yang sama pada anak yang sama = `clientUpdatedAt` terbaru menang (sama dengan TP).

## Misi (satu commit masing-masing; berkas lain = berhenti dan tulis "Butuh keputusan")

- MISI 1 [064] server: `simpanSelCeklis` menerima dimensi, `bacaCeklisAnak`/`bacaCeklisAnakDiKelas` membawa `kokurikuler`, tes regresi butir 4. Berkas: server/layanan/ceklis.ts + ceklis.test.ts.
- MISI 2 [065] kit dan aturan murni: dua tambahan kit + `PitaSubElemen.kode` opsional + baris DESIGN.md; `aturan-kokurikuler.ts` (`awalCeklis(anak)` memuat TP + dimensi, `hitungKokurikuler`) + tes; teks di messages/id.ts. Berkas: components/ui/Ceklis.tsx, docs/desain/DESIGN.md, app/kelas/[kelasId]/anak/[anakId]/aturan-kokurikuler.ts + .test.ts, messages/id.ts.
- MISI 3 [066] layar: tab Kokurikuler (HP + laptop), kertas kanan, papan ketik, "Lihat rapor" HP memilih kertas menurut tab. Berkas: layar.tsx, kokurikuler.tsx (baru), messages/id.ts.
- MISI 4 [067] e2e laptop (hp-375 dilewati dan dicatat), foto layar HP + laptop lewat skrip sekali pakai, laporan penutup, STATUS.md. Berkas: e2e/kokurikuler.spec.ts (fixture lembaga palsu sendiri dengan 8 simpul dimensi), STATUS.md; `scripts/siapkan-foto.mjs` hanya bila perlu data dimensi.

## Tes penerimaan

- Server (misi 1): simpan satu sel dimensi tersimpan; `growth_item` ditolak; dimensi versi lain ditolak; anak keluar `anak_tidak_aktif`; kosongkan lalu kiriman lama usang (terbaru menang). Sesudah SATU sel dimensi tersimpan: `terisi` di `bacaRingkasCeklisKelas`, `kosong` di `bacaPetaCeklis`, `persen` di `bacaCeklisAnak`, dan `sel` di `bacaMatriksCeklis` TIDAK berubah; `catatIsiKosongSM` dengan simpul dimensi = VALIDATION. Uji gigit: perluas filter ke `growth_item`, hapus pemeriksaan versi, dan dua-duanya harus menggagalkan tes.
- Aturan murni (misi 2): `awalCeklis` memuat kunci semua TP dan 8 dimensi; `hitungKokurikuler` menghitung dari nilai layar, bukan dari server.
- E2E laptop (misi 4): isi 8 dimensi, DB berisi 8 baris di simpul dimensi (diperiksa `expect.poll`), "Ceklis n%" di G1 anak itu tidak berubah, anak keluar kolomnya nonaktif, muat ulang mempertahankan nilai, tanpa sinyal lalu kirim ditahan (pola data-semester skenario 5). Uji gigit e2e: dimensi tidak masuk `awal` harus menggagalkan "muat ulang mempertahankan".
