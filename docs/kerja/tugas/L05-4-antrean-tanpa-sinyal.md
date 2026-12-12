# L05-4 Ceklis tahan sinyal putus-sambung

Ditulis: peninjau (Claude Opus), 2026-12-09  |  Langkah PRD: 5 (F05, syarat "tes ujung ke ujung tanpa sinyal lalu tersinkron")  |  Skill: ui-rapor  |  Model: DeepSeek v4.1-flash  |  Effort: high (misi 1-2: xhigh)  |  LIMA misi kecil

Rancangan ini kontrak. Ikuti keputusan dan tesnya. Kalau rancangan bertentangan dengan kode, PRD, atau DESIGN.md, BERHENTI di bagian itu, tulis di laporan "Butuh keputusan", dan kerjakan bagian lain. Kerjakan HANYA misi yang disebut prompt (AGENTS.md no. 6).

## Tujuan
Guru di kelas dengan sinyal naik-turun tetap bisa mengisi ceklis. Isian disimpan di HP (IndexedDB) dan terkirim sendiri saat sinyal kembali, juga kalau halaman ditutup atau dimuat ulang. Pindah TP di dalam sub-elemen yang sama tetap bisa tanpa sinyal.

## Keputusan desain (sudah diambil, jangan diubah)
1. Cakupan (pemilik produk 9 Des): **sinyal putus-sambung**, bukan mode luring penuh. Tanpa service worker/PWA. Membuka halaman dari nol tetap butuh sinyal.
2. Antrean di perangkat: Dexie `4.4.7` (dependensi web) di atas IndexedDB. Tes memakai `fake-indexeddb` `6.2.8` (devDependency). Versi persis, tanpa `^`.
3. **Aturan inti** (sama dengan T-045 dan server):
   - perubahan dengan `clientUpdatedAt` terbesar menang;
   - antrean tidak pernah menimpa perubahan yang lebih baru;
   - perubahan yang terkirim hanya dihapus bila nilainya masih yang dikirim (`clientUpdatedAt` sama).
4. Antrean dipisah per **pemilik** = `${userId}|${institutionId}`, supaya guru lain di HP yang sama tidak melihat atau mengirim isian orang lain.
5. IndexedDB tidak tersedia (mode privat, penyimpanan diblokir): cadangan di memori dengan antarmuka sama (`jenis: "memori"`). Pada jenis memori, perilaku T-045 lama tetap berlaku: penahan pindah TP dan `beforeunload`. Layar menampilkan `Catatan ragam="perhatian"`: "Penyimpanan di HP tidak tersedia. Jangan tutup halaman saat sinyal putus."
6. Keadaan simpan: `StatusSimpan` yang sudah ada.
   - `luring`: `navigator.onLine === false`, atau kiriman gagal karena jaringan (action melempar);
   - `gagal`: server menjawab `ok: false`;
   - `menyimpan`, `tersimpan`: seperti sekarang.
   Komponen kit tidak diubah.
7. Pemicu kirim:
   - 600 ms sesudah perubahan terakhir;
   - event `online`;
   - saat layar dibuka bila antrean berisi;
   - setiap 15 detik selama antrean berisi.
   Maksimal `BATAS.selCeklisPerKirim` per kiriman, dikelompokkan per (classId, semesterId) karena `simpanSelCeklisAction` menerima satu kelas dan satu semester.
8. Pindah TP tanpa sinyal: G3 sudah membaca matriks satu SUB-ELEMEN.
   - Pindah TP di dalam sub-elemen yang sama dilakukan di klien: state + `window.history.pushState` / `replaceState` untuk URL, tanpa memuat server.
   - Pindah ke sub-elemen lain = navigasi biasa (butuh sinyal). Tanpa sinyal: tetap di tempat dan tampilkan `Catatan ragam="perhatian"` "Butuh sinyal untuk pindah ke sub-elemen berikutnya. Isian sudah tersimpan di HP."

## Misi

**Misi 1 [033]: antrean di perangkat** (effort xhigh)
- Berkas:
  - `apps/web/package.json` + lockfile (dexie, fake-indexeddb);
  - `apps/web/lib/ceklis/antrean-perangkat.ts` (baru);
  - `apps/web/lib/ceklis/antrean-perangkat.test.ts` (salin dari `docs/kerja/tugas/L05-4/tes/`).
- API:
  - `bukaAntrean(pemilik, { namaDb?, paksaMemori? }) → Promise<AntreanPerangkat>`;
  - `AntreanPerangkat = { jenis, simpan(p), ambil(saring?, batas?), hapusTerkirim(daftar), hitung() }`.
  `ambil` mengembalikan objek `PerubahanPerangkat` persis (tanpa kolom tambahan), urut `clientUpdatedAt` naik.
- Nama DB bawaan: `erapor-ceklis`. Satu tabel; kunci = pemilik + classId + semesterId + enrollmentId + nodeId; indeks pemilik.
- Semua operasi `simpan` membaca lalu menulis dalam satu transaksi Dexie (`rw`), supaya dua tab tidak saling menimpa dengan nilai lama.
- Selesai bila tes salinan lulus tanpa `expect` diubah. Tidak ada perubahan layar.

**Misi 2 [034]: pengirim memakai antrean perangkat** (effort xhigh)
- Berkas:
  - `app/kelas/[kelasId]/ceklis/pengirim.ts`, `antrean.ts` (+ tesnya);
  - `[tpId]/page.tsx` (mengoper `pemilik` = userId|institutionId dari sesi);
  - `[tpId]/layar.tsx` (Catatan jenis memori), `messages/id.ts`.
  - `lib/ceklis/antrean-perangkat.ts` + tesnya, HANYA untuk T-046 (ditambahkan peninjau sesudah [033]).
- `usePengirimCeklis` menerima `pemilik` dan tetap mengembalikan antarmuka yang sama.
  - `ubah` → `simpan` ke antrean perangkat + state layar.
  - Kirim → `ambil` per kelompok → action → `hapusTerkirim` (dengan daftar yang terkirim) → `nilaiLayarDariHasil`.
- Saat dibuka:
  - nilai layar = nilai server DITIMPA perubahan antrean untuk kelas + semester ini;
  - fungsi murni baru `timpaDenganAntrean(awal, antrean, { classId, semesterId })` di `antrean.ts` dengan tes unit: antrean menimpa nilai server; antrean kelas/semester lain diabaikan; level null di antrean = kosong di layar.
- `selesaikan()`: jenis perangkat = boleh pindah walau kiriman gagal (isian aman di HP); jenis memori = perilaku T-045. `beforeunload` hanya untuk jenis memori.
- Keadaan `luring`/`gagal` sesuai keputusan 6; event `online` dan 15 detik sesuai keputusan 7.
- e2e lama tetap lulus.

**Misi 3 [035]: pindah TP di dalam sub-elemen tanpa server**
- Berkas: `[tpId]/layar.tsx`, `[tpId]/page.tsx`, `messages/id.ts`.
- Keputusan 8. Tombol sebelum/berikut dan pilihan TP yang masih di sub-elemen yang sama tidak memuat server; judul, sub-judul, "TP i dari n", dan nilai ikut berganti. Tombol Kembali browser tetap bekerja (`popstate`).
- e2e lama tetap lulus.

**Misi 4 [036]: kirim dari halaman mana pun di area guru**
- Berkas: `apps/web/components/sinkron/SinkronCeklis.tsx` (baru, klien, BUKAN di components/ui), `apps/web/app/kelas/layout.tsx` (baru; membaca sesi dan memasang `<SinkronCeklis pemilik=… />` di sekitar `children`).
- Bila antrean pemilik berisi: kirim saat dibuka, saat `online`, dan tiap 15 detik, untuk SEMUA kelas/semester di antrean, memakai fungsi kirim yang SAMA dengan pengirim G3 (pindahkan ke `lib/ceklis/kirim-antrean.ts` bila perlu, tanpa mengubah perilakunya).
- Tidak menampilkan apa pun (kaki menu ada di Kerangka/kit yang tidak boleh diubah; StatusSimpan di G3 sudah cukup).
- Satu kiriman serentak per tab (kunci sederhana di modul) supaya tidak bentrok dengan pengirim G3.

**Misi 5 [037]: e2e tanpa sinyal**
- Berkas: `e2e/ceklis-luring.spec.ts` (baru) saja. Pakai `context.setOffline`.
- Skenario (proyek laptop):
  1. buka G3 → luring → isi 2 anak → StatusSimpan "Tersimpan di HP, dikirim saat ada sinyal";
  2. pindah ke TP berikutnya di sub-elemen yang sama (tanpa sinyal) → isi 1 anak;
  3. daring → menunggu "Tersimpan otomatis" → muat ulang: ketiga nilai ada.
- Skenario 2:
  1. luring → isi 1 anak → muat ulang halaman sesudah daring lagi SEBELUM 600 ms terlewati (pakai `page.reload()` segera) → nilai tetap ada (dari antrean, lalu terkirim).
- Gagal sesudah 2 kali perbaikan = berhenti; jangan menaikkan timeout.

## Kasus tepi
| Keadaan | Perilaku |
|---|---|
| Dua tab G3 kelas sama | Keduanya mengirim; server LWW + `hapusTerkirim` bersyarat menjaga nilai terbaru |
| Guru A keluar, guru B masuk di HP yang sama | Antrean A tidak dikirim atas nama B (pemilik berbeda); terkirim saat A masuk lagi |
| Server menolak sel (anak keluar) | Dihapus dari antrean (jawaban final), layar kembali + Catatan alasan seperti sekarang |
| Server `ok: false` (mis. FORBIDDEN karena kelas dipindah) | Antrean TIDAK dihapus, keadaan `gagal`, dicoba lagi 15 detik |
| Jam HP maju | Server memotong (L05-1); antrean tetap memakai jam HP untuk urutan lokal |

## Dilarang
- Service worker; mengubah komponen `components/ui`; `localStorage` untuk antrean; mengubah `expect` tes rancangan; menaikkan timeout; `.tmp-*`; amend.

## Selesai bila
- Setiap misi: `pnpm periksa` lolos, satu commit, laporan menyebut `Rancangan: L05-4 misi n`.
