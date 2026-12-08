# 034 Pengirim ceklis memakai antrean perangkat (L05-4 misi 2)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-4 misi 2  |  Commit: [034]

## Tugas
Pengirim ceklis G3 menyimpan ke antrean perangkat (Dexie) lebih dulu, mengirim sendiri saat sinyal kembali, dan menutup butir tinjauan T-046.

## Berkas
- app/kelas/[kelasId]/ceklis/pengirim.ts: usePengirimCeklis menerima `pemilik`, menulis ke antrean perangkat, kirim per kelompok, hapusTerkirim, keadaan luring/gagal, pemicu 600 ms + online + saat dibuka + 15 detik.
- app/kelas/[kelasId]/ceklis/antrean.ts (+ tes): timpaDenganAntrean, kelompokkanKiriman, KelompokKiriman; 7 tes baru.
- app/kelas/[kelasId]/ceklis/[tpId]/page.tsx (pemilik = userId|institutionId), [tpId]/layar.tsx (Catatan jenis memori), messages/id.ts (+penyimpananMemori).
- lib/ceklis/antrean-perangkat.ts + tes: T-046, hapusTerkirim membandingkan clientUpdatedAt DAN level; 1 kasus baru per jenis antrean.

## Layar untuk difoto
Dilewati. Data foto palsu tidak punya simpul kurikulum untuk kelas wali (pengalih /kelas/<id>/ceklis menjawab "semua TP terisi"), dan Catatan jenis memori hanya tampil bila IndexedDB tidak tersedia (tidak ada saklar di layar). Bukti tata letak dari e2e ceklis-per-tp di 375 dan 1280.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 308, e2e 41, 0 dilewati). pnpm lint lolos. Uji mutasi T-046: perbandingan level dicabut → 2 tes gagal, lalu dikembalikan.

## Keputusan yang diambil sendiri
- Pada antrean MEMORI, kegagalan jaringan dilaporkan "gagal", bukan "luring": tidak ada isian yang selamat saat halaman ditutup, jadi "tersimpan di HP" akan bohong.
- Menulis ke antrean lewat satu rantai promise, dan kirim() menunggu rantai itu, supaya dua klik berurutan tidak saling mendahului.
- Saat dibuka, nilai server ditimpa isi antrean sesudah antrean terbuka (bukan saat render); sel yang sudah diklik di layar ini dilewati agar tidak kembali ke nilai lama.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- Sisa antrean yang ditolak server terus dicoba tiap 15 detik selama layar terbuka (sesuai keputusan 7); belum ada batas percobaan.
- Kiriman G3 kini menunggu tulis IndexedDB lebih dulu; di perangkat sangat lambat jeda 600 ms bisa terasa.
- Percobaan foto memakai skrip sementara (sudah dihapus); data foto palsu sudah dibersihkan.

## Menutup butir tinjauan
T-046.

## Belum selesai / langkah berikutnya
Misi 3 [035] pindah TP di dalam sub-elemen tanpa server.

## Butuh keputusan
- Tidak ada.
