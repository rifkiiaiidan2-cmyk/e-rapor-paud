"""Pemeriksa draf bank narasi.  python packages/curriculum/bank-narasi/periksa.py

Aturan dari PRD (Spesifikasi teknis, Algoritma narasi) + keputusan pemilik produk 9 Des 2026
(18 kalimat per slot supaya aman untuk kelas 30 anak):
- jumlah per bagian tepat sesuai JUMLAH;
- capaian diawali "Ananda {panggilan}", dikembangkan diawali "Ananda " tanpa {panggilan},
  saran diawali "Ayah/Bunda" atau "Di rumah, Ayah/Bunda";
- maksimal 300 karakter per kalimat (kolom narrative_bank.text);
- tidak ada kalimat ganda di seluruh bank;
- kemiripan antar-varian dalam satu bagian (Sorensen-Dice bigram kata, sama dengan anti-kembar)
  di bawah AMBANG_MIRIP, supaya pilihan varian benar-benar menghasilkan paragraf berbeda;
- semua 45 sub-elemen buku dan 8 dimensi kokurikuler punya slot.
Keluar dengan kode 1 bila ada pelanggaran.
"""
import json
import re
import sys
from pathlib import Path

AKAR = Path(__file__).resolve().parent
KURIKULUM = AKAR.parent / "buku-lacp-paud-2025.json"
JUMLAH = {"capaian_K": 4, "capaian_SM": 4, "dikembangkan_KM": 3, "saran_KM": 3, "dikembangkan_SM": 2, "saran_SM": 2}
PANJANG_MAKS = 300
AMBANG_MIRIP = 0.5


def normal(teks: str) -> str:
    teks = teks.lower().replace("{panggilan}", " ")
    teks = re.sub(r"[^\w\s]", " ", teks)
    return re.sub(r"\s+", " ", teks).strip()


def mirip(a: str, b: str) -> float:
    def bigram(s):
        w = s.split(" ")
        hasil = {}
        for i in range(len(w) - 1):
            g = w[i] + " " + w[i + 1]
            hasil[g] = hasil.get(g, 0) + 1
        return hasil

    A, B = bigram(normal(a)), bigram(normal(b))
    total = sum(A.values()) + sum(B.values())
    bersama = sum(min(n, B.get(g, 0)) for g, n in A.items())
    return 0.0 if total == 0 else 2 * bersama / total


def kode_wajib() -> set[str]:
    k = json.loads(KURIKULUM.read_text(encoding="utf-8"))
    hasil = set()
    for e in k["elements"]:
        for c in e["outcomes"]:
            for s in c["subelements"]:
                hasil.add(f"{e['code']}.{c['code']}.{s['code']}")
    for i, _ in enumerate(k["dimensions"], 1):
        hasil.add(f"K.{i}")
    return hasil


def main() -> int:
    galat: list[str] = []
    semua: dict[str, str] = {}
    ada: set[str] = set()
    jumlah_kalimat = 0
    mirip_tertinggi = (0.0, "")

    for berkas in sorted((AKAR / "draf").glob("*.json")):
        data = json.loads(berkas.read_text(encoding="utf-8"))
        for slot in data["slot"]:
            kode = slot["kode"]
            if kode in ada:
                galat.append(f"{kode}: slot ganda")
            ada.add(kode)
            for bagian, n in JUMLAH.items():
                daftar = slot.get(bagian, [])
                if len(daftar) != n:
                    galat.append(f"{kode} {bagian}: {len(daftar)} kalimat, harus {n}")
                for t in daftar:
                    jumlah_kalimat += 1
                    if len(t) > PANJANG_MAKS:
                        galat.append(f"{kode} {bagian}: {len(t)} karakter (> {PANJANG_MAKS}): {t[:60]}...")
                    if bagian.startswith("capaian") and not t.startswith("Ananda {panggilan} "):
                        galat.append(f"{kode} {bagian}: harus diawali 'Ananda {{panggilan}}': {t[:60]}")
                    if bagian.startswith("dikembangkan") and (not t.startswith("Ananda ") or "{panggilan}" in t):
                        galat.append(f"{kode} {bagian}: harus diawali 'Ananda' tanpa {{panggilan}}: {t[:60]}")
                    if bagian.startswith("saran") and not (t.startswith("Ayah/Bunda") or t.startswith("Di rumah, Ayah/Bunda")):
                        galat.append(f"{kode} {bagian}: harus diawali 'Ayah/Bunda' atau 'Di rumah, Ayah/Bunda': {t[:60]}")
                    if not t.endswith((".", "!", ".\"", "?\"")):
                        galat.append(f"{kode} {bagian}: tidak diakhiri titik: {t[-40:]}")
                    if "{" in t.replace("{panggilan}", ""):
                        galat.append(f"{kode} {bagian}: penanda selain {{panggilan}}: {t[:60]}")
                    n_t = normal(t)
                    if n_t in semua:
                        galat.append(f"{kode} {bagian}: kalimat ganda dengan {semua[n_t]}")
                    semua[n_t] = f"{kode} {bagian}"
                for i in range(len(daftar)):
                    for j in range(i + 1, len(daftar)):
                        m = mirip(daftar[i], daftar[j])
                        if m > mirip_tertinggi[0]:
                            mirip_tertinggi = (m, f"{kode} {bagian} #{i + 1}/#{j + 1}")
                        if m >= AMBANG_MIRIP:
                            galat.append(f"{kode} {bagian}: varian #{i + 1} dan #{j + 1} terlalu mirip ({m:.2f})")

    kurang = sorted(kode_wajib() - ada)
    lebih = sorted(ada - kode_wajib())
    for k in kurang:
        galat.append(f"{k}: slot belum ditulis")
    for k in lebih:
        galat.append(f"{k}: kode tidak dikenal di buku")

    print(f"{len(ada)} slot, {jumlah_kalimat} kalimat, kemiripan tertinggi antar-varian {mirip_tertinggi[0]:.2f} ({mirip_tertinggi[1]})")
    for g in galat:
        print("  -", g)
    print("LOLOS" if not galat else f"{len(galat)} masalah")
    return 1 if galat else 0


if __name__ == "__main__":
    sys.exit(main())
