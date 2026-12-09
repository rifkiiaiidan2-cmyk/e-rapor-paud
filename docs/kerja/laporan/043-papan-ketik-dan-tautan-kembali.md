# 043 Papan ketik ceklis dan tautan kembali lewat antrean (L05-5 misi 4)

Agent: ui-rapor  |  Langkah PRD: 5 (F06)  |  Rancangan: L05-5 misi 4  |  Commit: [043]

## Tugas
Papan ketik laptop untuk G2 (satu anak, banyak TP) dan G3 (satu TP, banyak anak) dengan aturan yang sama, ditambah T-053: tautan kembali (remah laptop, panah kembali KepalaHP) di kedua layar lewat fungsi pindah yang sudah ada, bukan muat halaman biasa.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx (papan ketik 1/2/3, 0/Backspace, panah atas/bawah, sorot fokus, pembungkus tautan kembali)
- apps/web/app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx (pembungkus remah + KepalaHP, ekspor `bukaDiTempatLain`)
- apps/web/messages/id.ts (`tujuanCeklis`, `bantuanPapanKetik` G2, kalimat bantuan G3)

## Layar untuk difoto
/kelas/<kelas-wali>/anak/<anak-pertama> dan /kelas/<kelas-wali>/ceklis/<tp-pertama> (laptop 1280)

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, lint, laporan, test (unit 313 lulus; e2e 43 lulus, 2 dilewati = skenario luring hp-375 sejak [037], bukan tes baru). 375 dan 1280: tidak ada gulir menyamping.

## Keputusan yang diambil sendiri
- `bukaDiTempatLain` (Ctrl/Meta/Shift/Alt/tombol tengah) diekspor dari layar G3 lalu diimpor G2, bukan disalin: aturannya harus sama persis di ketiga pembungkus. G2 memakai `TOMBOL_TINGKAT` dan pola `barisRef`/`radioBaris` yang disalin dari G3 supaya urutan tombol dan urutan kolom tidak bisa berbeda diam-diam.
- Kalimat "Butuh sinyal" tautan kembali memakai kunci baru `tujuanCeklis` ("ceklis kelas"), bukan `tujuanAnakLain`, karena tautannya bukan pindah anak.
- Papan ketik G2 dibatasi ke tab elemen yang sedang dibuka; TP terakhir tab tidak melompat ke tab berikutnya, supaya guru tidak berpindah elemen tanpa sengaja.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- **Butuh keputusan: panah atas/bawah di G3.** Rancangan misi 4 meminta panah atas/bawah pindah TP di G3 juga, tetapi `e2e/ceklis-per-tp.spec.ts` butir 3 (baris 279-281) menegaskan panah atas pindah ANAK, dan rancangan yang sama menuntut "e2e G3 lama harus tetap lulus" serta tidak mengizinkan e2e diubah di misi ini. Saya sudah mencobanya: e2e laptop-1280 GAGAL di baris 280 (`toBeFocused` "Adekat inactive"), lalu perubahan itu saya BATALKAN dan G3 kembali seperti L05-3 (1/2/3 pindah anak, panah pindah anak, Backspace mengosongkan). Tesnya hijau lagi. G2 dikerjakan penuh sesuai rancangan.
- Kalimat bantuan papan ketik G3 TIDAK diubah (tetap "panah atas/bawah pindah anak"), karena perilakunya memang masih begitu.

## Berisiko
- **Pesan commit [043] berawalan BOM** (`EF BB BF` sebelum `[043]`). Saya menulisnya lewat berkas UTF-8 di PowerShell dan BOM ikut tersimpan di objek commit. Aturan melarang `--amend`, jadi tidak saya perbaiki sendiri; perlu keputusan peninjau (dibiarkan, atau diperbaiki di commit baru).
- Commit [043] hanya memuat tiga berkas di atas, laporan ini, dan STATUS.md; perubahan peninjau yang belum di-commit (AGENTS.md, PANDUAN-FASE.md, TINJAUAN.md, tugas/000-contoh.md) tidak ikut.

## Uji manual yang sudah dijalankan
1. G2 laptop: klik Konsisten di TP 1 -> fokus TP 2, ketik `1` -> KM di TP 2 dan fokus TP 3. Panah atas/bawah memindah TP tanpa mengubah nilai; Backspace mengosongkan.
2. T-053: remah "Kelompok B" di G2 dan G3 serta panah kembali KepalaHP tetap membuka ceklis kelas; dengan Ctrl terbuka di tab baru.

## Belum selesai / langkah berikutnya
Misi 5 (e2e `ceklis-anak.spec.ts`). Panah G3 menunggu keputusan peninjau.

## Butuh keputusan
Papan ketik G3: panah atas/bawah pindah TP (rancangan misi 4) atau tetap pindah anak (e2e lama baris 279-281)? Bila ikut rancangan, e2e `ceklis-per-tp.spec.ts` baris 279-281 harus diubah di misi terpisah yang mengizinkannya.
