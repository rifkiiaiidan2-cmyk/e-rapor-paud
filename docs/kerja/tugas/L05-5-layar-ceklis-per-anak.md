# L05-5 Layar G2 Ceklis satu anak (laptop dan HP)

Ditulis: peninjau (Claude Opus), 2026-12-09  |  Langkah PRD: 5 (F06)  |  Skill: backend-rapor (misi 1), ui-rapor (misi 2-5)  |  Model: DeepSeek v4.1-flash  |  Effort: high  |  LIMA misi kecil

Rancangan ini kontrak. Kalau bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu dan tulis "Butuh keputusan". Kerjakan HANYA misi yang disebut prompt (AGENTS.md no. 6).

## Tujuan
Guru membuka satu anak dan melihat SEMUA TP-nya per elemen, mengisinya, dan langsung melihat "rapor" anak itu ikut terisi di kertas sebelah kanan. Narasi sungguhan menyusul di langkah 7; untuk sekarang, kotak setiap elemen berisi kemajuan ceklis.

## Batas tugas
- Masuk: layanan `bacaCeklisAnakDiKelas`, rute G2, tampilan laptop + HP, komponen `KotakKemajuan`, papan ketik, e2e.
- Tidak masuk:
  - narasi, Ganti kalimat, Ajukan (langkah 7-8);
  - komentar kepala sekolah dan TandaStatus rapor (langkah 8);
  - tab Kokurikuler dan Data semester (langkah 6);
  - tautan dari G1 (L05-6).
  JANGAN menampilkan tombol atau tab untuk bagian-bagian itu.

## Keputusan desain (sudah diambil, jangan diubah)
1. Rute `/kelas/[kelasId]/anak/[anakId]`. `anakId` = `students.id` (sama dengan rute A3), BUKAN enrollment id. Semester dari `?semester=` dengan bawaan semester aktif tahun ajaran kelas (pola G3).
2. Kolom kanan (pemilik produk 9 Des): `KertasRapor` (judul "Narasi semester", nama, semester) berisi satu `KotakKemajuan` per elemen.
   - Isi kotak: "x dari y TP terisi" (HIDUP, dihitung dari nilai di layar) + "Narasi tersusun otomatis setelah bank kalimat disetujui."
   - `KotakKemajuan` = komponen BARU di `components/ui/KertasRapor.tsx`. Bingkai dan kepalanya sama dengan `KotakNarasi`, tanpa penghitung karakter. `KotakNarasi` TIDAK diubah. Dicatat di DESIGN.md bagian 5.
   - Di langkah 7, `KotakKemajuan` diganti `KotakNarasi`.
3. Tab = elemen kurikulum saja, memakai `TabBagian`. `terisi/total` = TP berisi / jumlah TP elemen, hidup dari nilai di layar.
4. Isi tab:
   - laptop: `TabelCeklis` + `PitaSubElemen` per sub-elemen + `BarisCeklis` per TP (komponen lama, apa adanya);
   - HP: `PitaSubElemen` + `ButirCeklisHP`.
   Nomor TP diulang dari 1 di setiap sub-elemen (seperti buku dan gambar).
5. Simpan memakai `usePengirimCeklis` yang SAMA dengan G3 (antrean perangkat, tahan sinyal); tidak ada jalur simpan baru.
6. Anak keluar/lulus (`bisaDiubah: false`): radio `disabled`, `Catatan ragam="info"` "Ananda sudah tidak aktif di kelas ini. Ceklis hanya bisa dilihat." `PindahAnak` disembunyikan (posisi null).
7. Navigasi anak:
   - laptop: `PindahAnak` (posisi/jumlah/sebelumnya/berikutnya dari layanan) di kepala;
   - HP: tombol utama "Anak berikutnya" di bilah bawah bersama `StatusSimpan`; di anak terakhir labelnya "Kembali ke ceklis kelas" → `/kelas/[kelasId]/ceklis`.
   Sebelum pindah anak, panggil `selesaikan()` seperti G3.
8. HP: `KepalaHP` (kembali ke `/kelas/[kelasId]/ceklis`, judul nama lengkap, sub "Kelompok B, anak i dari n"), tombol "Lihat rapor" membuka `Dialog` ragam penuh berisi kolom kanan yang sama, chip `TabBagian ragam="hp"`.
9. Hak: semua lewat layanan (`ceklis.isi`). FORBIDDEN → `Catatan ragam="bahaya"` (pola G3).

## Misi

**Misi 1 [server]: data G2 dari kelas + id anak**
- Berkas: `server/layanan/ceklis.ts`, `server/layanan/ceklis-anak-di-kelas.test.ts` (salin dari `docs/kerja/tugas/L05-5/tes/`).
- `bacaCeklisAnakDiKelas(ctx, { classId, studentId, semesterId })` → `Hasil<{ enrollmentId, nama, panggilan, bisaDiubah, elemen (bentuk sama dengan bacaCeklisAnak), urutan: { posisi: number | null, jumlah, sebelumnya: string | null, berikutnya: string | null } }>`.
  - Urutan = enrollment AKTIF kelas itu, urut nama lengkap; `sebelumnya`/`berikutnya` = students.id.
  - Urutan hak: `wajibBoleh(ctx, "ceklis.isi", { classId })` → `denganLembaga` → `wajibKelasTerlihat` → cari enrollment (classId + studentId + tahun ajaran kelas). Tidak ada → FORBIDDEN `TEKS.galat.anakTidakAda` (sama untuk kelas lain dan id acak) → logika `bacaCeklisAnak` yang ada (pakai ulang, jangan salin).
  - Koneksi aplikasi, tanpa `dbPlatform`.

**Misi 2 [layar laptop]**
- Berkas: `app/kelas/[kelasId]/anak/[anakId]/page.tsx`, `.../layar.tsx`, `.../rapor-kemajuan.tsx` (kolom kanan, dipakai lagi di Dialog HP), `components/ui/KertasRapor.tsx` (tambah `KotakKemajuan` saja), `docs/desain/DESIGN.md` (bagian 5), `messages/id.ts`.
- Keputusan 1-7 dan 9 untuk lebar ≥ lg. HP cukup tidak rusak (satu kolom), dirapikan di misi 3.
- `pnpm foto` laptop.

**Misi 3 [layar HP]** dipecah jadi tiga misi kecil (permintaan user 9 Des). Kerjakan berurutan, satu prompt satu misi. Teks `lihatRapor`, `anakBerikutnya`, `kembaliKeCeklis` SUDAH ada di `TEKS.ceklisAnak`. Yang sudah jadi di misi 2 dan JANGAN dibangun ulang: `KepalaHP`, `PitaSubElemen` + `ButirCeklisHP`, `StatusSimpan` HP.

**Misi 3a [040]: pindah anak tidak menghilangkan isian (T-050)**
- Hasil: pindah anak menunggu kiriman selesai, dan tidak berpindah saat luring atau saat isian di antrean memori belum terkirim.
- Berkas: `.../anak/[anakId]/layar.tsx`, `messages/id.ts` (satu kunci baru saja).
- Buat SATU fungsi `pindahAnak(href)` di layar itu, salinan sikap `pindahJauh` G3 (`ceklis/[tpId]/layar.tsx` ±baris 226):
  1. `navigator.onLine === false` → tidak pindah, tampilkan `Catatan ragam="perhatian"` dengan `TEKS.ceklisPerTp.butuhSinyal(TEKS.ceklisAnak.tujuanAnakLain, jenis !== "memori")`. Kunci baru `ceklisAnak.tujuanAnakLain: "anak lain"`; nama anak tujuan tidak dikenal layar, jadi jangan dicari. Catatan hilang lagi saat pindah berikutnya dicoba (`setButuhSinyal(null)`, pola G3);
  2. `const beres = await selesaikan()`; bila `!beres` → tidak pindah;
  3. selain itu `router.push(href)`.
- Pembungkus `PindahAnak` (laptop): `onClickCapture` mengambil `href` dari `(e.target as Element).closest("a")`, memanggil `e.preventDefault()`, lalu `void pindahAnak(href)`. Berlaku untuk SEMUA jenis antrean (tidak lagi dibedakan memori/perangkat), supaya laptop dan HP satu aturan.
- Jangan ubah `PindahAnak` di kit. Jangan buat hook bersama dengan G3 (misi 4 yang menyentuh G3).
- Bukti: `pnpm periksa` lolos (e2e G2 yang ada tetap lulus). Di laporan tulis langkah uji manual: DevTools luring → klik panah kanan → tetap di anak yang sama + Catatan.
- Berhenti: gagal 2 kali = berhenti; jangan menaikkan timeout.

**Misi 3b [041]: bilah bawah HP dan tab chip**
- Hasil: di HP guru melihat tab elemen sebagai chip dan bisa pindah ke anak berikutnya dari bilah bawah.
- Berkas: `.../anak/[anakId]/layar.tsx`, `messages/id.ts` (satu kunci baru saja).
- Tab HP: `TabBagian ragam="hp"` diletakkan sebagai `children` `KepalaHP` (chip dirancang untuk latar navy kepala, lihat komentar TabBagian; JANGAN di latar kertas). Tab laptop tetap `ragam="laptop"` di tempatnya sekarang, dibungkus `hidden lg:block`; wadah `overflow-x-auto`-nya boleh dibuang karena chip HP sudah bergulir sendiri. `role="tabpanel"` tetap `aria-labelledby={"tab-" + id}` (id tab laptop).
- Label chip: judul elemen terlalu panjang untuk 375 px ("Dasar-dasar Literasi, ... dan Seni"). Isi `labelPendek` di `bagian` dengan `TEKS.ceklisAnak.elemenPendek(i + 1)` = `"Elemen 1"`, `"Elemen 2"`, ... (kunci baru). Nama lengkap tetap terbaca di `PitaSubElemen` dan di laptop. Kurikulum adalah data, jadi JANGAN memetakan judul ke nama pendek buatan sendiri.
- Bilah bawah HP (`lg:hidden`, pola bilah bawah G3 ±baris 430, `Tombol ukuran="hp"`):
  - `StatusSimpan` yang sekarang di atas tab DIPINDAH ke bilah ini (jangan sampai muncul dua kali di HP);
  - tombol `ragam="utama"`: bila `urutan.berikutnya` ada → `TEKS.ceklisAnak.anakBerikutnya`, `onClick={() => pindahAnak(keAnak(urutan.berikutnya))}`; bila tidak ada (anak terakhir, kelas 1 anak) → `TEKS.ceklisAnak.kembaliKeCeklis`, `onClick={() => pindahAnak(tautan.kembaliCeklis)}`;
  - anak keluar/lulus (`urutan.posisi === null`): tombol tetap ada dengan label "Kembali ke ceklis kelas".
- Bukti: `pnpm periksa` lolos; `pnpm foto` HP 375 halaman G2 (tanpa geser menyamping: ukur `scrollWidth <= 375` dan sebut angkanya di laporan).
- Berhenti: gagal 2 kali = berhenti; jangan menaikkan timeout.

**Misi 3c [042]: Dialog "Lihat rapor" di HP**
- Hasil: di HP guru menekan "Lihat rapor" dan melihat kertas rapor anak itu dengan hitungan yang sama dengan laptop.
- Berkas: `.../anak/[anakId]/layar.tsx` SAJA (`rapor-kemajuan.tsx` dipakai apa adanya).
- Tombol `TEKS.ceklisAnak.lihatRapor` di prop `aksi` `KepalaHP` dengan `Tombol ragam="diAtasMap"`, persis seperti `app/(contoh)/contoh/isi-rapor/page.tsx` baris 85 dan DESIGN.md 7.2 (KepalaHP: "< nama [Lihat rapor]"). KepalaHP menempel di atas, jadi tombol ini selalu terjangkau. Bilah bawah dari misi 3b TIDAK diubah. (Koreksi peninjau 9 Des: versi awal misi ini keliru menaruhnya di bilah bawah.)
- `Dialog ragam="penuh"` berisi `RaporKemajuan` dengan props yang SAMA dengan kolom kanan laptop (`kemajuan` yang sama, jadi isian di antrean ikut terhitung). Judul dialog = `TEKS.ceklisAnak.kertas`. Tutup dengan tombol tutup bawaan Dialog.
- Bukti: `pnpm periksa` lolos; `pnpm foto` HP 375 dengan Dialog terbuka (bila skrip foto tidak bisa membuka dialog, foto manual dan sebut di laporan; JANGAN ubah skrip foto).
- Berhenti: gagal 2 kali = berhenti; jangan menaikkan timeout.

**Misi 4 [papan ketik laptop]**
- Berkas:
  - `app/kelas/[kelasId]/ceklis/papan-ketik.ts` (baru: pindahkan logika papan ketik G3 ke hook bersama);
  - `app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx` (memakai hook itu, perilaku G3 TIDAK berubah);
  - `.../anak/[anakId]/layar.tsx`.
- Di G2 baris = TP:
  - `1`/`2`/`3` isi lalu pindah ke TP berikutnya di tab itu;
  - `0`/`Backspace` kosongkan;
  - panah atas/bawah pindah TP;
  - teks bantuan "Papan ketik: 1 = KM, 2 = SM, 3 = K, panah atas/bawah pindah TP, Backspace menghapus."
- e2e G3 lama harus tetap lulus.
- Juga butir Terbuka T-053 (tautan kembali lewat fungsi pindah, G2 dan G3), di berkas yang sama. Bila misi jadi melebihi ±300 baris, kerjakan T-053 sebagai commit terpisah sesudahnya.

**Misi 5 [e2e]**
- Berkas: `e2e/ceklis-anak.spec.ts` (baru) saja.
- Skenario, data lewat koneksi pemilik seperti e2e lain:
  1. Laptop: buka G2 anak pertama → klik K pada TP 1 → kotak elemen 1 di kertas kanan berubah "1 dari n TP terisi" TANPA muat ulang → tab menampilkan 1/n → muat ulang: K tetap.
  2. Laptop: `PindahAnak` berikutnya → URL anak kedua, posisi "2 dari …".
  3. Laptop: papan ketik `3` pada TP 1 → K dan fokus di TP 2.
  4. Anak keluar: radio nonaktif + Catatan.
  5. HP 375: segmen Kadang/Sering/Konsisten tersimpan; "Lihat rapor" membuka kertas dengan hitungan yang sama; "Anak berikutnya" pindah anak. Juga: gulir 2000 px, kepala HP tetap di `top 0` (T-054).
  6. Guru kelas lain membuka URL → pesan FORBIDDEN.
- Gagal sesudah 2 kali perbaikan = berhenti; jangan menaikkan timeout.

## Kasus tepi
| Keadaan | Perilaku |
|---|---|
| Kelas dengan 1 anak aktif | PindahAnak "1 dari 1", kedua panah nonaktif; HP: "Kembali ke ceklis kelas" |
| Elemen tanpa TP terisi | Kotak "0 dari y TP terisi", tab "0/y" tanpa centang |
| Semua TP elemen terisi | Tab bercentang (bawaan TabBagian) |
| Isian di antrean HP (belum terkirim) | Ikut terhitung di kotak dan tab (nilai di layar sudah menimpa server, misi L05-4) |

## Dilarang
- Jalur simpan baru; mengubah komponen kit selain menambah `KotakKemajuan`; tombol/tab langkah 6-8; `dbPlatform`; `.skip`/`.only` di luar pola PostgreSQL mati; menaikkan timeout; `.tmp-*`; amend.

## Selesai bila
- Setiap misi: `pnpm periksa` lolos, satu commit, laporan menyebut `Rancangan: L05-5 misi n`.
