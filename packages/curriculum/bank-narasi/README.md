# Bank narasi (draf)

Kalimat rapor per sub-elemen (45) dan dimensi kokurikuler (8), dipakai algoritma narasi langkah 7
(docs/prd/Spesifikasi-teknis.md, "Algoritma penyusunan narasi"). Draf ditulis Claude 9 Des 2026,
WAJIB ditinjau praktisi PAUD sebelum dipakai (PRD: AI hanya membuat draf).

- `draf/*.json`: sumber kebenaran. Satu slot = `kode` (mis. `1.A.I`, `K.3`) + enam bagian:
  capaian_K 4, capaian_SM 4, dikembangkan_KM 3, saran_KM 3, dikembangkan_SM 2, saran_SM 2
  (18 per slot, keputusan pemilik produk 9 Des: aman untuk kelas 30 anak; minimum PRD 11).
- `periksa.py`: jumlah, awalan, panjang <= 300, kalimat ganda, kemiripan antar-varian < 0,5.
  Jalankan setiap kali draf diubah.
- `buat-dokumen.py`: dokumen tinjauan Word di `../../../../bank-narasi-tinjauan/` (di luar repo).
  Kode kalimat di dokumen: `<kode slot>-<CK|CS|DK|SK|DS|SS><nomor>`, untuk memetakan koreksi
  tulisan tangan kembali ke JSON.

Alur: draf → dicetak dan ditinjau → koreksi dimasukkan ke JSON (periksa.py lolos) → diimpor ke
tabel narrative_bank di langkah 7.
