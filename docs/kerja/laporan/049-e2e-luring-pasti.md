# 049 Skenario luring 2 pasti (T-049)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: tidak ada (butir tinjauan T-049)  |  Commit: [049]

## Tugas
Menutup T-049: skenario 2 e2e ceklis luring tidak lagi bergantung waktu. Kiriman server action ditahan `page.route` selama muat ulang, jadi terbukti nilai tampil DAN basis data masih kosong sebelum route dilepas.

## Mengikuti
Butir T-049 di docs/kerja/TINJAUAN.md dan laporan 037 bagian Berisiko. DESIGN.md tidak tersentuh (tidak ada tampilan yang berubah).

## Berkas
- apps/web/e2e/ceklis-luring.spec.ts

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 313 lulus 0 dilewati; e2e 45 lulus, 2 dilewati = kedua skenario berkas ini di proyek hp-375, test.skip berpesan sesuai rancangan L05-4, sejak [037]). Tanpa menaikkan timeout, tanpa waitForTimeout.

## Keputusan yang diambil sendiri
- Pembantu `tahanKirimKeHalaman`: `page.route("**/kelas/**")` menahan POST ke URL halaman ceklis dan meneruskan GET apa adanya; `lepas()` melepas route lalu meneruskan kiriman yang tertahan.
- `waitUntil: "load"`, bukan "networkidle": kiriman yang sengaja ditahan membuat jaringan tidak pernah idle, jadi "networkidle" hanya menunggu sampai batas waktunya habis.
- Pemeriksaan "ada kiriman yang tertahan" memakai `expect.poll`, bukan baca sekali, supaya tidak goyah bila kirimannya berangkat sesudah status berganti. Selama ditahan, StatusSimpan diharapkan "Menyimpan": itu tanda kiriman menunggu, bukan bukti tersimpan.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- Hanya satu berkas e2e; tidak menyentuh db, server, components/ui, token, messages.
- Bila Playwright berhenti mengirim POST server action ke URL halaman (bukan endpoint terpisah), route tidak lagi menangkapnya dan `expect.poll` jumlah tertahan akan gagal — kegagalan itu disengaja (tes jujur), bukan lolos diam-diam. Suite e2e tidak bertambah lama.

## Bukti
- Sesudah perubahan: `--project=laptop-1280` lulus 2/2; `--repeat-each=3` (sebelum perubahan poll) 6/6 lulus; `--repeat-each=2` sesudahnya 4/4 lulus.
- Tesnya menggigit: route dilepas SEBELUM muat ulang (perilaku lama) → skenario 2 gagal `Expected /Menyimpan/, Received "Tersimpan otomatis"` di baris pemeriksaan; dikembalikan, lulus.

## Menutup butir tinjauan
- Menutup T-049.

## Belum selesai / langkah berikutnya
- Terbuka lain: T-051, T-056, T-047, T-005. Sisa langkah 5: L05-6 G1.

## Butuh keputusan
- Tidak ada.
