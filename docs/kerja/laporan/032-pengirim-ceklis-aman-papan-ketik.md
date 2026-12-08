# 032 Pengirim ceklis aman (T-045) dan papan ketik (L05-3 bagian B)

Agent: ui-rapor  |  Langkah PRD: 5 (F05)  |  Rancangan: L05-3 bagian B  |  Commit: [032]

## Tugas
Menutup T-045 (kiriman ceklis tidak boleh menimpa klik terbaru) dan sisa bagian B L05-3: papan ketik laptop, e2e butir 3 dan 6, teks bantuan.

## Berkas
- app/kelas/[kelasId]/ceklis/antrean.ts + antrean.test.ts (baru): kembalikanKeAntrean, nilaiLayarDariHasil, 8 tes.
- app/kelas/[kelasId]/ceklis/pengirim.ts dan [tpId]/layar.tsx: memakai antrean.ts, selesaikan() mengembalikan boolean, beforeunload, papan ketik, sorot baris, tidak pindah bila antrean tersisa.
- components/ui/Ceklis.tsx (BarisCeklisAnak: prop sorot), messages/id.ts (+bantuanPapanKetik), DESIGN.md 7.3.
- e2e/ceklis-per-tp.spec.ts: butir 3 (laptop) dan 6 (HP), enrollment id per anak.

## Layar untuk difoto
/kelas/<kelas-wali>/ceklis — docs/kerja/foto/kelas-<id>-ceklis-{laptop,hp}.png dan g3-papan-ketik-{sorot,isi}.png (kurikulum asli 266 TP, 3 anak).

## Hasil pnpm periksa
LOLOS typecheck, cek:desain, laporan, test (unit 284, e2e 41, 0 dilewati). pnpm lint lolos.

## Keputusan yang diambil sendiri
- Aturan (a) dan (b) jadi fungsi murni bertipe di antrean.ts; pengirim.ts hanya menyambung ke React.
- BarisCeklisAnak diberi prop `sorot` (kit), bukan className dari halaman.
- e2e butir 3 hanya proyek laptop, butir 6 hanya HP: tata letak satunya disembunyikan CSS.
- Uji mutasi: perpindahan fokus dimatikan sementara → e2e butir 3 gagal di toBeFocused, lalu dikembalikan.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Gambar G3 laptop menambah "Baris bersorot = fokus." pada teks bantuan; teks rancangan dipakai apa adanya. PRD juga mencantumkan Enter (TP berikutnya) dan Tab/Shift+Tab (pindah anak) yang tidak ada di keputusan 7 rancangan, jadi belum dibuat.

## Berisiko
- `pnpm siapkan-foto --bersihkan` GAGAL (kunci asing checklist_entries) bila kelas contoh pernah diisi; 2 baris checklist_entries palsu saya hapus manual lalu bersihkan. Skrip itu belum menghapus checklist_entries.
- Foto butuh kurikulum asli: versi 266 TP diimpor ke DB lokal lewat skrip coretan (sudah dihapus), lalu versi dan 343 simpulnya dihapus lagi. Tidak ada tabel baru; server/layanan tidak disentuh.

## Menutup butir tinjauan
T-045.

## Belum selesai / langkah berikutnya
L05-4 antrean Dexie menggantikan isi pengirim.ts tanpa mengubah antarmukanya.

## Butuh keputusan
- Enter (pindah TP) dan Tab/Shift+Tab (pindah anak) dari tabel PRD: dibuat sekarang atau menunggu rancangan?
