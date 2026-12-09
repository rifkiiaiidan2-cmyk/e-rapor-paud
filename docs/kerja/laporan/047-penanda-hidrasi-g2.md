# 047 Penanda hidrasi G2 dan e2e tanpa klik ulang

Agent: ui-rapor  |  Langkah PRD: 5  |  Rancangan: tidak ada (butir tinjauan T-055)  |  Commit: [047]

## Tugas
Misi kecil T-055: layar G2 memasang penanda hidrasi seperti G3, dan e2e berhenti mengulang klik untuk menutupi ketiadaan penanda itu.

## Berkas
- apps/web/app/kelas/[kelasId]/anak/[anakId]/layar.tsx (+23 -2)
- apps/web/e2e/ceklis-anak.spec.ts (+22 -41)
- docs/kerja/STATUS.md, laporan ini

## Layar untuk difoto
/kelas/<kelas-wali>/anak/<anak>: tidak berubah tampak (penanda hanya atribut data, tanpa teks dan tanpa gaya). Difoto 375 dan 1280; tidak ada gulir menyamping.

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus, 0 dilewati; e2e 45 lulus, 2 dilewati). 2 yang dilewati = e2e/ceklis-luring.spec.ts di proyek hp-375, sudah begitu sejak [037].
`playwright test e2e/ceklis-anak.spec.ts --repeat-ea` (3x tiap proyek, 6 jalan): 6/6 lulus, 37,6-45,1 dtk.

## Keputusan yang diambil sendiri
- Penanda dipasang pada div isi (`flex flex-col gap-4 …`), bukan pada pembungkus `contents` di atasnya: G3 memasangnya di div isi, dan `bantu.ts` mencari satu elemen ber-atribut itu saja.
- Blok "Lihat rapor" juga masih `toPass` dan sebabnya sama (klik sebelum hidrasi), jadi ikut dijadikan klik biasa. Itu di berkas yang disebut butir ini, bukan berkas lain.
- `tungguCeklisHidup` dipakai dari `e2e/bantu.ts` apa adanya, tidak ada pembantu baru.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada. Tidak ada berkas rancangan di docs/kerja/tugas/ untuk butir ini.

## Berisiko
- Dua kali `pnpm periksa` penuh GAGAL pada tes yang TIDAK disentuh tugas ini: `kelas.spec.ts` "admin mengubah identitas anak dari A2 lewat layar A3" (hp-375, 15 dtk menunggu "Identitas Naura R tersimpan.") dan "admin menetapkan guru kelas …" (hp-375, `page.goto /kelas-anak` kehabisan 30 dtk). Keduanya lulus saat dijalankan sendiri, dan `pnpm periksa` penuh lolos dua kali sesudahnya (satu di antaranya dengan perubahan ini distash sebagai pembanding, satu lagi dengan perubahan ini terpasang). Jadi ini gagal acak beban 8 pekerja, bukan akibat T-055; tidak ada timeout yang dinaikkan dan tidak ada tes yang dilewati.
- Penanda memakai ref + effect (pola G3), bukan state, supaya tidak ada render ulang tambahan.

## Menutup butir tinjauan
- Menutup T-055: G2 punya `data-ceklis-hidup` (belum → ya sesudah effect); `ketukSampaiBerubah` dan `pindahSampaiBerpindah` dihapus dan diganti satu klik + `expect`; setiap halaman yang sesudahnya ada ketukan menunggu `tungguCeklisHidup` lebih dulu.

## Belum selesai / langkah berikutnya
Butir kecil lain tetap terbuka: T-051 (kode capaian "A.I" di G2, butuh perubahan server), T-049, T-048, T-047. Sisa langkah 5: L05-6 G1.

## Butuh keputusan
- Tidak ada.
