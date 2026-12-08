# 000 Contoh: Layar Kelas saya (G1)

Agent: ui-rapor  |  Langkah PRD: 5  |  Rancangan: L05-2 (atau: tidak ada)  |  Commit: [000]

## Tugas
Membangun layar Kelas saya untuk guru, laptop dan HP, dengan data contoh.

## Mengikuti
DESIGN.md 7.1 (G1). PRD F05.

## Berkas
- app/(guru)/kelas/[classId]/page.tsx (baru)
- app/(guru)/kelas/[classId]/kelas.contoh.ts (baru, data contoh)
- messages/id.ts (tambah 9 teks)

## Layar untuk difoto
/kelas/b

## Hasil pnpm periksa
LOLOS typecheck, LOLOS cek:desain, LOLOS test (12)
periksa-desain: 1 WAJIB diperbaiki (h1 dobel di HP), 1 SARAN tidak dikerjakan (alasan di bawah)

## Keputusan yang diambil sendiri
- Grup "Sudah diajukan" disembunyikan bila kosong, sesuai DESIGN.md 7.1.

## Menyimpang dari rancangan, DESIGN.md, atau PRD
- Tidak ada.

## Berisiko
- Tidak ada (tidak menyentuh db, server, components/ui, tokens).

## Menutup butir tinjauan
- Tidak ada.

## Belum selesai / langkah berikutnya
- Data masih contoh; menunggu server action daftar anak dari backend-rapor (langkah 4).

## Butuh keputusan
- Tidak ada.
