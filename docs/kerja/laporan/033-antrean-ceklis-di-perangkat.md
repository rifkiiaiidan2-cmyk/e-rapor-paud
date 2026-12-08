# 033 Antrean ceklis di perangkat (L05-4 misi 1)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-4 misi 1  |  Commit: [033]

## Tugas
Antrean isian ceklis di perangkat (IndexedDB lewat Dexie) dengan cadangan di memori, sebagai dasar L05-4. Tidak ada perubahan layar.

## Berkas
- apps/web/lib/ceklis/antrean-perangkat.ts (baru): bukaAntrean, AntreanPerangkat, PerubahanPerangkat, SaringPerubahan.
- apps/web/lib/ceklis/antrean-perangkat.test.ts (baru): salinan apa adanya dari docs/kerja/tugas/L05-4/tes/ (SHA-256 sama, 15 tes).
- apps/web/package.json + pnpm-lock.yaml: dexie 4.4.7 (dependensi), fake-indexeddb 6.2.8 (devDependensi), versi persis.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 299 lulus, e2e 41 lulus, 0 dilewati). pnpm lint lolos.

## Keputusan yang diambil sendiri
- Satu tabel `perubahan` di basis data `erapor-ceklis`, versi skema 1, kunci `[pemilik+classId+semesterId+enrollmentId+nodeId]`, indeks `pemilik`.
- Waktu kirim yang SAMA dianggap lebih baru (klik ganda dalam milidetik yang sama tetap tersimpan); hanya yang lebih tua diabaikan.
- Antrean memori dibagi per `namaDb|pemilik` di peta tingkat modul, supaya layar dan pengirim melihat antrean yang sama seperti Dexie.
- Membuka IndexedDB dibatasi 4 detik lalu jatuh ke memori: penyimpanan yang diblokir bisa menggantung, bukan menolak.
- `ambil` mengurutkan waktu yang sama menurut kunci sel supaya urutannya tetap.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- dexie jadi dependensi runtime baru di apps/web (menambah bundle klien); belum diukur.
- `namaDb` dan `paksaMemori` baru dipakai tes; pemakaian sebenarnya menyusul di misi 2.
- STATUS.md yang saya perbarui sudah memuat suntingan peninjau yang belum di-commit, jadi ikut di commit ini. AGENTS.md, TINJAUAN.md, docs/kerja/tugas/**, PANDUAN-FASE.md yang juga belum di-commit TIDAK saya sentuh.

## Menutup butir tinjauan
Tidak ada.

## Belum selesai / langkah berikutnya
Misi 2 [034]: pengirim ceklis memakai antrean perangkat ini.

## Butuh keputusan
- Tidak ada.
