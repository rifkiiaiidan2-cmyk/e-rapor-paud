# 035 Pindah TP di dalam sub-elemen tanpa server (L05-4 misi 3)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-4 misi 3  |  Commit: [035]

## Tugas
Pindah TP di dalam satu sub-elemen dilakukan di klien (tanpa memuat server), supaya guru bisa mengisi walau sinyalnya putus. Pindah ke sub-elemen/semester lain tetap butuh sinyal dan diberi Catatan perhatian.

## Berkas
- app/kelas/[kelasId]/ceklis/[tpId]/page.tsx: halaman mengirim SELURUH TP sub-elemen (tpSekitar: judul, posisi, terisi) dan nilai semua TP itu, bukan hanya TP yang dibuka; tautan tetangga kini {id, href}.
- app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx: TP aktif jadi state (tpDipilih), pindahTp memakai window.history.pushState + replaceState, popstate memulihkan TP dari alamat; KepalaHP pindah ke layar supaya judul/sub ikut berganti; pindahJauh menahan perpindahan tanpa sinyal dan menampilkan Catatan.
- messages/id.ts: butuhSinyal(tujuan, tersimpanDiHp) + tujuanSubelemen/tujuanSemester/tujuanPilihanTp.

## Layar untuk difoto
/kelas/<kelas>/ceklis/<tp> di 1280 dan 375, termasuk Catatan "Butuh sinyal untuk pindah ke semester lain…". Diambil lewat peramban MCP, bukan pnpm foto (data foto bawaan tidak punya simpul kurikulum untuk kelas wali). Data uji sementara sudah dihapus lagi.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 308, e2e 41, 0 dilewati). pnpm lint lolos.

## Keputusan yang diambil sendiri
- Tanpa sinyal, SEMUA perpindahan yang memuat server ditahan (sub-elemen, semester, Selesai), bukan hanya sub-elemen: memuat halaman saat luring berakhir di halaman galat dan isian antrean tidak terlihat lagi.
- Kalimat rancangan dipakai apa adanya untuk sub-elemen; tujuan lain menyebut tujuannya ("ke semester lain", "ke pilihan TP"). Pada antrean memori kalimat "Isian sudah tersimpan di HP" DIBUANG karena tidak benar.
- Popstate hanya memulihkan TP di sub-elemen yang sama; alamat lain ditangani router seperti biasa.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- KepalaHP dipindah dari page.tsx ke layar.tsx (rancangan hanya menyebut layar.tsx/page.tsx/messages, jadi masih di dalam daftar berkas). Tanpa itu judul HP tidak bisa berganti tanpa memuat server.

## Berisiko
- "terisi" per TP diambil dari peta saat halaman dimuat; angka itu tidak ikut naik saat guru mengisi TP lain tanpa memuat server, sampai halaman dimuat ulang.
- Perubahan semester tanpa sinyal juga ditahan, padahal rancangan hanya menyebut sub-elemen.
- Judul halaman (tab peramban) tidak ikut berganti saat pindah TP di klien.

## Menutup butir tinjauan
Tidak ada (T-047 di luar misi ini).

## Belum selesai / langkah berikutnya
Misi 4 [036] kirim dari halaman mana pun di area guru.

## Butuh keputusan
- Angka "n dari m anak terisi" per TP: cukup diperbarui saat halaman dimuat, atau harus ikut berubah selama pindah TP di klien?
