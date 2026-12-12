# L05-3 Layar G3 Ceklis per TP (laptop dan HP)

Ditulis: peninjau (Claude Opus), 2026-12-09  |  Langkah PRD: 5 (F05)  |  Skill: ui-rapor (+ backend-rapor untuk `bacaPetaCeklis`)  |  Model: DeepSeek v4.1-flash  |  Effort: high  |  DUA sesi (lihat "Urutan pengerjaan")

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Jangan menebak, jangan mengubah keputusan sendiri.

## Tujuan
Guru mengisi satu TP untuk seluruh kelas seperti mengisi absen. Setiap klik tersimpan sendiri tanpa tombol Simpan. Di laptop ada papan ketik; di HP satu TP per layar.

## Batas tugas
- Masuk: `bacaPetaCeklis` (server), tiga rute, dua komponen baru, pengirim simpanan sementara (di memori), papan ketik, e2e, T-044.
- Tidak masuk: antrean tanpa sinyal Dexie (L05-4; pengirim di tugas ini dirancang agar bisa diganti), "Isi yang kosong dengan SM" (L05-6, tautannya JANGAN ditampilkan dulu), kolom "Kegiatan kokurikuler kelas" di gambar (langkah 6), G1 Kelas saya (L05-6).

## Keputusan desain (sudah diambil, jangan diubah)
1. Rute:
   - `/kelas/ceklis` = pengalih. Guru → kelas pertama di `ctx.kelasGuru` (urut nama kelas) → `/kelas/[kelasId]/ceklis`. Tanpa kelas tugas: guru melihat `Kosong` "Anda belum ditugaskan ke kelas. Minta admin menambahkan Anda di detail kelas."; admin/kepala dialihkan ke `/kelas-anak`.
   - `/kelas/[kelasId]/ceklis` = pengalih ke TP pertama yang `kosong > 0` di semester terpilih. Kalau semua terisi: `Kosong` "Semua TP semester ini sudah terisi untuk semua anak." + tautan ke TP pertama.
   - `/kelas/[kelasId]/ceklis/[tpId]` = layar G3.
2. Semester:
   - dari `?semester=<id>`. Tanpa parameter: semester bernomor `semesterAktif` dari tahun ajaran KELAS itu (bukan tahun berjalan).
   - Pilihan semester = `BidangPilih` "Semester" (laptop: di tempat "Kegiatan kokurikuler kelas" pada gambar; HP: di atas daftar). Mengganti semester mengubah URL dan tetap di TP yang sama.
3. Data layar:
   - `bacaKelasUntukLayar` + `daftarTahunAjaran` (semester), `bacaPetaCeklis` (pilihan TP, "TP i dari n", tombol sebelum/berikut), `bacaMatriksCeklis` dengan `subelementId` = induk TP itu (anak dan nilai; layar hanya memakai kolom TP ini).
   - Halaman tidak membaca tabel sendiri.
   - Pilihan TP memakai `BidangPilih` yang ada. Labelnya datar: "<kode sub-elemen> <kode TP>. <judul TP dipotong 60 karakter> (n kosong)"; "(n kosong)" hanya bila n > 0. Kalau `BidangPilih` belum mendukung `<optgroup>`, JANGAN mengubah komponennya; label datar sudah cukup.
4. Penomoran "TP i dari n" dihitung di dalam ELEMEN. Sub-judul: "<judul elemen> · <kode sub-elemen> <judul sub-elemen> · TP i dari n". TP sebelumnya/berikutnya melintasi sub-elemen dan elemen menurut urutan peta.
   - Di TP pertama: tombol "TP sebelumnya" nonaktif.
   - Di TP terakhir: tombol utama menjadi "Selesai" → `/kelas/[kelasId]/ceklis?semester=…`.
5. Simpan:
   - pembantu klien `app/kelas/[kelasId]/ceklis/pengirim.ts` dengan antarmuka `usePengirimCeklis({ classId, semesterId })` → `{ ubah(enrollmentId, nodeId, level | null), keadaan: KeadaanSimpan, ditolak: { enrollmentId, alasan }[] }`.
   - Isinya: tampilan berubah SEKETIKA (optimis); perubahan ditampung di memori dan dikirim lewat `simpanSelCeklisAction` 600 ms sesudah perubahan terakhir, maksimal `BATAS.selCeklisPerKirim` per kiriman. `clientUpdatedAt = new Date().toISOString()` saat klik.
   - Hasil `usang`: nilai di layar diganti `level` dari server. Hasil `ditolak`: nilai dikembalikan ke sebelumnya, lalu `Catatan ragam="bahaya"` menyebut nama anak dan alasan (teks per alasan di messages/id.ts).
   - Galat jaringan/server: `keadaan = "gagal"`, kirim ulang otomatis 5 detik kemudian. L05-4 mengganti isi pembantu ini dengan Dexie TANPA mengubah antarmukanya.
6. Komponen baru di `components/ui/Ceklis.tsx` (komponen lama TIDAK diubah), dicatat di DESIGN.md bagian 5:
   - `BarisCeklisAnak` (laptop: nama anak + tiga radio KM/SM/K, kolom seperti gambar);
   - `ButirCeklisAnakHP` (HP: nama panggilan + segmen Kadang/Sering/Konsisten, tanpa nomor).
   Keduanya radio asli, `role="radiogroup"` berlabel nama anak.
7. Papan ketik laptop (sesi B), berlaku saat fokus di dalam tabel:
   - `1`/`2`/`3` = KM/SM/K, lalu fokus pindah ke anak berikutnya;
   - `0` atau `Backspace` = kosongkan;
   - `ArrowUp`/`ArrowDown` = pindah anak, dengan `preventDefault` supaya radio tidak berganti nilai;
   - `ArrowLeft`/`ArrowRight` dibiarkan perilaku asli radio;
   - baris berfokus disorot `bg-pita-muda`, seperti gambar.
   Teks bantuan di bawah tabel: "Papan ketik: 1 = KM, 2 = SM, 3 = K, panah atas/bawah pindah anak, Backspace menghapus."
8. Hak: semua rute di atas memanggil layanan yang memakai `ceklis.isi`. FORBIDDEN → `Catatan ragam="bahaya"` (pola halaman lain), bukan halaman putih.

## Skema dan data
- Tidak ada tabel baru.
- `bacaPetaCeklis(ctx, { classId, semesterId })` di `server/layanan/ceklis.ts` → `Hasil<{ jumlahAnak, elemen: { id, kode, judul, subelemen: { id, kode, judul, tp: { id, kode, judul, kosong }[] }[] }[] }>`.
  - Hak dan pemeriksaan kelas/semester sama dengan `bacaMatriksCeklis`, di dalam `denganLembaga`, koneksi aplikasi. JANGAN `dbPlatform`.
  - `jumlahAnak` = enrollment aktif kelas itu.
  - `kosong` = `jumlahAnak` − jumlah enrollment aktif yang punya baris `level` bukan NULL untuk TP dan semester itu.
  - Capaian dilewati; urut `sort_order`.
  - Satu kueri hitung dengan `group by node_id`, bukan satu kueri per TP.

## Urutan pengerjaan (dua sesi, satu commit per sesi)
- **A [031]:** `bacaPetaCeklis` + tesnya, tiga rute, dua komponen, `pengirim.ts`, layar laptop dan HP (tanpa papan ketik), `pnpm foto` G3 laptop + HP.
- **B [032]:** papan ketik, e2e `e2e/ceklis-tp.spec.ts`, T-044.

## Tes penerimaan
- Salin `docs/kerja/tugas/L05-3/tes/peta-ceklis.test.ts` (sesi A); `expect` jangan diubah.
- e2e (sesi B), data lewat koneksi pemilik seperti e2e lain, guru wali satu kelas berisi 3 anak aktif + 1 keluar:
  1. `/kelas/ceklis` → dialihkan ke `/kelas/{kelas}/ceklis/{tp pertama}`; anak keluar tidak tampil.
  2. Klik K untuk anak pertama, tunggu "Tersimpan otomatis", muat ulang: K tetap terpilih.
  3. Papan ketik: fokus radio anak pertama, tekan `3` → K terpilih dan fokus di anak kedua; `Backspace` → anak kedua kosong.
  4. "TP berikutnya" → URL TP kedua, judul "TP 2 dari …".
  5. Ganti semester ke Semester II → nilai Semester I tidak tampil; kembali ke Semester I → tampil lagi.
  6. Lebar 375: segmen Kadang/Sering/Konsisten bisa diklik dan tersimpan.
  7. Guru kelas lain membuka URL kelas ini → pesan FORBIDDEN, bukan isi kelas.

## Dilarang
- Mengubah `BarisCeklis`/`ButirCeklisHP` lama; Toast atau komponen kit lain di luar dua komponen di atas; tombol Simpan; `dbPlatform`; tautan "Isi yang kosong dengan SM"; `.skip`/`.only`.

## Selesai bila
- `pnpm periksa` lolos tiap sesi, foto G3 laptop + HP ada di laporan sesi A, `git status` bersih.
- Laporan menyebut `Rancangan: L05-3 bagian A/B`.

## Misi (ditambahkan 9 Des sesudah tinjauan [031]; aturan misi kecil di AGENTS.md no. 6)
Bagian A dan e2e butir 1, 2, 4, 5, 7 sudah masuk di [031]. Sisanya dipecah menjadi tiga misi; kerjakan HANYA misi yang disebut prompt.

**Misi 1 [032]: pengirim tidak pernah menimpa klik terbaru (T-045)**
- Berkas yang boleh disentuh:
  - `app/kelas/[kelasId]/ceklis/pengirim.ts`;
  - `app/kelas/[kelasId]/ceklis/antrean.ts` (baru, fungsi murni tanpa React);
  - `app/kelas/[kelasId]/ceklis/antrean.test.ts` (baru);
  - `app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx` (hanya penahan pindah TP + `beforeunload`).
- Tes: `antrean.test.ts` minimal tiga kasus sesuai T-045; ceklis-per-tp.spec.ts tetap lulus.

**Misi 2 [033]: papan ketik laptop (keputusan 7)**
- Berkas yang boleh disentuh:
  - `app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx`;
  - `components/ui/Ceklis.tsx` (hanya prop sorot fokus di `BarisCeklisAnak`, komponen lain tidak diubah);
  - `messages/id.ts` (teks bantuan).
- Tanpa e2e di misi ini. Periksa manual di laptop: 3 → K lalu pindah anak, Backspace mengosongkan.

**Misi 3 [034]: e2e papan ketik dan HP**
- Berkas yang boleh disentuh: `e2e/ceklis-per-tp.spec.ts` saja.
- Tes: butir 3 (papan ketik) dan 6 (lebar 375) dari daftar e2e di atas.
- Gagal sesudah 2 kali perbaikan = berhenti dan tulis "Butuh keputusan". Jangan menaikkan timeout.
