# 036 Antrean ceklis terkirim dari halaman mana pun (L05-4 misi 4)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-4 misi 4  |  Commit: [036]

## Tugas
Isian ceklis yang tertunda di antrean perangkat dikirim dari halaman GURU MANA PUN di area /kelas, bukan hanya dari layar G3: saat halaman dibuka, saat sinyal kembali (event online), dan tiap 15 detik selama antrean berisi.

## Berkas
- apps/web/lib/ceklis/kirim-antrean.ts (baru): fungsi kirim bersama `kirimSemuaTertunda` + `denganKunciKirim` (satu kiriman serentak per tab), dipindah dari pengirim.ts tanpa mengubah perilaku.
- apps/web/app/kelas/[kelasId]/ceklis/pengirim.ts: memakai fungsi bersama itu; pembacaan antrean saat layar dibuka ikut memegang kunci kirim.
- apps/web/components/sinkron/SinkronCeklis.tsx (baru, klien, BUKAN components/ui): kirim saat dibuka, saat online, tiap 15 detik; tidak merender apa pun.
- apps/web/app/kelas/layout.tsx (baru): membaca sesi lalu memasang `<SinkronCeklis pemilik={userId|institutionId} />` di sekitar children.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 308, e2e 41, 0 dilewati). pnpm lint lolos.

## Bukti di peramban
G3 laptop: luring → klik "Konsisten" → StatusSimpan "Tersimpan di HP, dikirim saat ada sinyal", antrean perangkat berisi 1. Halaman G3 DITUTUP (masih luring), lalu daring dan membuka /kelas/ceklis: antrean menjadi kosong, baris `checklist_entries` level K ada di basis data, dan profil peramban baru tanpa IndexedDB menampilkan "Konsisten" terpilih.

## Keputusan yang diambil sendiri
- Fungsi kirim dipindah ke lib/ceklis/kirim-antrean.ts dan pengirim G3 memakainya (rancangan: "bila perlu"), supaya benar-benar satu jalur, bukan dua salinan.
- Kunci kirim juga dipakai pembacaan antrean G3 saat layar dibuka, dan SinkronCeklis dipasang SESUDAH children: effect layar berjalan lebih dulu, jadi isian yang belum terkirim sempat dipulihkan ke layar sebelum antrean dikirim.
- Pengirim G3 kini memasang keadaan "tersimpan" juga saat antrean bersih tanpa kiriman (mis. sudah dikirim halaman lain), supaya StatusSimpan tidak tertinggal di "menyimpan".

## Menyimpang dari rancangan, DESIGN.md, atau PRD
Tidak ada.

## Berisiko
- Tata letak /kelas memanggil konteksSesi() pada setiap navigasi area guru (satu bacaan keanggotaan tambahan per halaman).
- SinkronCeklis mengirim SELURUH antrean pemilik (semua kelas dan semester), bukan hanya kelas yang sedang dibuka; disengaja karena tata letak tidak tahu kelas mana yang aktif. Antrean memori hanya hidup selama halaman terbuka, jadi tidak ada yang perlu dikirim lintas halaman.

## Menutup butir tinjauan
Tidak ada (T-048 menyentuh layar.tsx, di luar daftar berkas misi ini).

## Belum selesai / langkah berikutnya
Misi 5 [037] e2e tanpa sinyal (e2e/ceklis-luring.spec.ts).

## Butuh keputusan
Tidak ada.
