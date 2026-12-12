"""Membuat dokumen tinjauan bank narasi (Word) dari draf JSON.

    python packages/curriculum/bank-narasi/buat-dokumen.py [folder-keluaran]

Hasil: Bank-Narasi-Draf-1.docx di folder keluaran (bawaan: ../../../../bank-narasi-tinjauan,
di luar repo). PDF dibuat terpisah dengan LibreOffice. Gaya: hitam putih, judul hitam penuh,
tabel tanpa isian warna (preferensi pemilik produk). Setiap kalimat diberi kode agar koreksi
tulisan tangan bisa dipetakan kembali ke berkas JSON.
"""
import json
import sys
from datetime import date
from pathlib import Path

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor

AKAR = Path(__file__).resolve().parent
KELUARAN = Path(sys.argv[1]) if len(sys.argv) > 1 else AKAR.parents[3] / "bank-narasi-tinjauan"
KURIKULUM = json.loads((AKAR.parent / "buku-lacp-paud-2025.json").read_text(encoding="utf-8"))
BERKAS = ["elemen-1.json", "elemen-2.json", "elemen-3a.json", "elemen-3b.json", "kokurikuler.json"]
HITAM = RGBColor(0, 0, 0)
HURUF = "Arial"

BAGIAN = [
    ("capaian_K", "CK", "Capaian, tingkat Konsisten (K)", "Dipakai untuk sub-elemen yang sudah Konsisten. Diawali \"Ananda {panggilan}\"."),
    ("capaian_SM", "CS", "Capaian, tingkat Sering Muncul (SM)", "Dipakai bila belum ada sub-elemen Konsisten. Diawali \"Ananda {panggilan}\"."),
    ("dikembangkan_KM", "DK", "Masih dikembangkan, tingkat Kadang Muncul (KM)", "Menyebut yang masih perlu dikembangkan. Diawali \"Ananda\"."),
    ("saran_KM", "SK", "Saran untuk orang tua, tingkat Kadang Muncul (KM)", "Kegiatan nyata di rumah. Diawali \"Ayah/Bunda\" atau \"Di rumah, Ayah/Bunda\"."),
    ("dikembangkan_SM", "DS", "Masih dikembangkan, tingkat Sering Muncul (SM)", "Cadangan bila tidak ada sub-elemen KM."),
    ("saran_SM", "SS", "Saran untuk orang tua, tingkat Sering Muncul (SM)", "Cadangan bila tidak ada sub-elemen KM."),
]


def tp_per_kode() -> dict[str, list[str]]:
    hasil = {}
    for e in KURIKULUM["elements"]:
        for c in e["outcomes"]:
            for s in c["subelements"]:
                hasil[f"{e['code']}.{c['code']}.{s['code']}"] = s["objectives"]
    return hasil


def atur_gaya(doc: Document) -> None:
    for nama, ukuran, tebal in [("Normal", 11, False), ("Heading 1", 16, True), ("Heading 2", 12.5, True), ("Title", 22, True)]:
        g = doc.styles[nama]
        g.font.name = HURUF
        g.font.size = Pt(ukuran)
        g.font.bold = tebal
        g.font.color.rgb = HITAM
        g.element.get_or_add_rPr().get_or_add_rFonts().set(qn("w:eastAsia"), HURUF)
        g.element.rPr.rFonts.set(qn("w:asciiTheme"), "") if False else None
        for atr in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
            g.element.rPr.rFonts.attrib.pop(qn(atr), None)
    doc.styles["Normal"].paragraph_format.space_after = Pt(4)
    h1 = doc.styles["Heading 1"].paragraph_format
    h1.space_before, h1.space_after, h1.keep_with_next = Pt(0), Pt(8), True
    h2 = doc.styles["Heading 2"].paragraph_format
    h2.space_before, h2.space_after, h2.keep_with_next = Pt(14), Pt(4), True
    t = doc.styles["Title"]
    t.paragraph_format.space_after = Pt(6)
    # Garis bawah biru bawaan gaya Title dibuang: dokumen hitam putih.
    for b in t.element.findall(qn("w:pPr")):
        for bdr in b.findall(qn("w:pBdr")):
            b.remove(bdr)


def nomor_halaman(section) -> None:
    p = section.footer.paragraphs[0]
    p.alignment = 1
    run = p.add_run("Bank Narasi Rapor PAUD, Draf 1  |  Halaman ")
    run.font.size, run.font.name = Pt(9), HURUF
    for teks, jenis in (("PAGE", None),):
        r = p.add_run()
        r.font.size, r.font.name = Pt(9), HURUF
        mulai = OxmlElement("w:fldChar")
        mulai.set(qn("w:fldCharType"), "begin")
        instr = OxmlElement("w:instrText")
        instr.set(qn("xml:space"), "preserve")
        instr.text = teks
        akhir = OxmlElement("w:fldChar")
        akhir.set(qn("w:fldCharType"), "end")
        r._r.append(mulai)
        r._r.append(instr)
        r._r.append(akhir)


def lebar_tabel(t, lebar: tuple) -> None:
    """Lebar kolom harus ditulis di tblGrid (gridCol) dan tblW; Word dan LibreOffice membacanya dari situ."""
    for kol, cm in zip(t.columns, lebar):
        kol.width = Cm(cm)
    tblpr = t._tbl.tblPr
    for lama in tblpr.findall(qn("w:tblW")):
        tblpr.remove(lama)
    w = OxmlElement("w:tblW")
    w.set(qn("w:w"), str(int(sum(lebar) * 567)))
    w.set(qn("w:type"), "dxa")
    tblpr.append(w)
    tata = OxmlElement("w:tblLayout")
    tata.set(qn("w:type"), "fixed")
    tblpr.append(tata)


def lebar_sel(sel, cm: float) -> None:
    sel.width = Cm(cm)
    tcpr = sel._tc.get_or_add_tcPr()
    w = OxmlElement("w:tcW")
    w.set(qn("w:w"), str(int(cm * 567)))
    w.set(qn("w:type"), "dxa")
    for lama in tcpr.findall(qn("w:tcW")):
        tcpr.remove(lama)
    tcpr.append(w)


def ulang_kepala(baris) -> None:
    trpr = baris._tr.get_or_add_trPr()
    el = OxmlElement("w:tblHeader")
    el.set(qn("w:val"), "true")
    trpr.append(el)


def jangan_terpotong(baris) -> None:
    trpr = baris._tr.get_or_add_trPr()
    el = OxmlElement("w:cantSplit")
    el.set(qn("w:val"), "true")
    trpr.append(el)


def teks_sel(sel, teks: str, ukuran: float = 11, tebal: bool = False, miring: bool = False) -> None:
    p = sel.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    r = p.add_run(teks)
    r.font.size, r.font.bold, r.font.italic, r.font.name = Pt(ukuran), tebal, miring, HURUF


LEBAR = (2.3, 10.2, 4.5)


def tabel_slot(doc: Document, slot: dict) -> None:
    t = doc.add_table(rows=1, cols=3)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    lebar_tabel(t, LEBAR)
    kepala = t.rows[0]
    ulang_kepala(kepala)
    for sel, judul, cm in zip(kepala.cells, ("Kode", "Kalimat", "Tinjauan: ✓ setuju, atau tulis perbaikan"), LEBAR):
        lebar_sel(sel, cm)
        teks_sel(sel, judul, 9.5, tebal=True)
    for kunci, tag, judul, _ in BAGIAN:
        baris = t.add_row()
        jangan_terpotong(baris)
        gabung = baris.cells[0].merge(baris.cells[2])
        teks_sel(gabung, judul, 10, tebal=True)
        gabung.paragraphs[0].paragraph_format.keep_with_next = True
        for i, kalimat in enumerate(slot[kunci], 1):
            b = t.add_row()
            jangan_terpotong(b)
            for sel, cm in zip(b.cells, LEBAR):
                lebar_sel(sel, cm)
            teks_sel(b.cells[0], f"{slot['kode']}-{tag}{i}", 8.5)
            teks_sel(b.cells[1], kalimat, 10.5)


def paragraf(doc: Document, teks: str, ukuran: float = 11, tebal: bool = False, miring: bool = False):
    p = doc.add_paragraph()
    r = p.add_run(teks)
    r.font.size, r.font.bold, r.font.italic = Pt(ukuran), tebal, miring
    return p


def butir(doc: Document, teks: str) -> None:
    p = doc.add_paragraph(style="List Bullet")
    p.add_run(teks).font.size = Pt(11)


def contoh_paragraf(slot_per_kode: dict) -> str:
    """Contoh paragraf rapor Elemen 1 untuk anak bernama panggilan Zahra (mengikuti urutan algoritma)."""
    k = [slot_per_kode["1.B.I"]["capaian_K"][0], slot_per_kode["1.C.II"]["capaian_K"][1]]
    d = slot_per_kode["1.A.II"]["dikembangkan_KM"][0]
    s = slot_per_kode["1.A.II"]["saran_KM"][0]
    return " ".join(k + [d, s]).replace("{panggilan}", "Zahra")


def main() -> None:
    data = [json.loads((AKAR / "draf" / b).read_text(encoding="utf-8")) for b in BERKAS]
    slot_per_kode = {s["kode"]: s for d in data for s in d["slot"]}
    tp = tp_per_kode()
    jumlah = sum(len(s[k]) for s in slot_per_kode.values() for k, *_ in BAGIAN)

    doc = Document()
    atur_gaya(doc)
    sec = doc.sections[0]
    sec.orientation = WD_ORIENT.PORTRAIT
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    for sisi in ("left_margin", "right_margin", "top_margin", "bottom_margin"):
        setattr(sec, sisi, Cm(2))
    nomor_halaman(sec)

    doc.add_paragraph("Bank Narasi Rapor PAUD", style="Title")
    paragraf(doc, "Draf 1 untuk ditinjau praktisi PAUD", 13, tebal=True)
    paragraf(doc, f"Disusun {date.today().strftime('%d-%m-%Y')}. Dasar: buku Laporan Asesmen Capaian Pembelajaran Murid PAUD 2025. "
                  f"Isi: {len(slot_per_kode)} kelompok (45 sub-elemen dan 8 dimensi kokurikuler), {jumlah} kalimat.", 10.5)

    doc.add_heading("Untuk apa kalimat ini", level=2)
    paragraf(doc, "Aplikasi e-Rapor menyusun paragraf rapor setiap anak secara otomatis dari hasil ceklis guru. Kalimatnya diambil "
                  "dari bank ini, tidak ditulis mesin saat rapor dibuat. Satu paragraf elemen berisi 2 sampai 4 kalimat: kalimat "
                  "capaian, kalimat yang masih dikembangkan, lalu saran untuk orang tua. Setiap bagian punya beberapa variasi "
                  "kalimat supaya tidak ada dua anak sekelas yang menerima paragraf yang sama persis.")
    paragraf(doc, "Contoh paragraf Elemen 1 untuk anak dengan nama panggilan Zahra:", tebal=True)
    p = paragraf(doc, contoh_paragraf(slot_per_kode), 10.5, miring=True)
    p.paragraph_format.left_indent = Cm(0.8)

    doc.add_heading("Cara meninjau", level=2)
    butir(doc, "Baca setiap kalimat. Bila setuju, beri tanda ✓ di kolom Tinjauan.")
    butir(doc, "Bila perlu diubah, coret bagian yang salah dan tulis perbaikannya di kolom Tinjauan.")
    butir(doc, "Bila kalimat sebaiknya dibuang, tulis X. Bila ingin menambah kalimat, tulis di halaman catatan di akhir dokumen, sebutkan kodenya.")
    butir(doc, "{panggilan} akan diganti otomatis dengan nama panggilan anak, misalnya Zahra. Tidak perlu diubah.")
    butir(doc, "Kode di kolom pertama (misalnya 1.A.I-CK1) dipakai untuk mencocokkan perbaikan. Mohon jangan dicoret.")

    doc.add_heading("Arti bagian kalimat", level=2)
    t = doc.add_table(rows=1, cols=3)
    t.style = "Table Grid"
    t.autofit = False
    lebar_tabel(t, (1.5, 6.5, 9.0))
    for sel, judul, cm in zip(t.rows[0].cells, ("Kode", "Bagian", "Kapan dipakai"), (1.5, 6.5, 9.0)):
        lebar_sel(sel, cm)
        teks_sel(sel, judul, 10, tebal=True)
    for _, tag, judul, keterangan in BAGIAN:
        b = t.add_row()
        for sel, isi, cm in zip(b.cells, (tag, judul, keterangan), (1.5, 6.5, 9.0)):
            lebar_sel(sel, cm)
            teks_sel(sel, isi, 10)

    doc.add_heading("Yang perlu diperhatikan", level=2)
    butir(doc, "Apakah kalimat sesuai dengan isi TP di buku (daftar TP dicantumkan di setiap kelompok)?")
    butir(doc, "Apakah bahasanya wajar dibaca orang tua, tidak terlalu kaku dan tidak berlebihan?")
    butir(doc, "Elemen Agama sengaja ditulis netral (\"Tuhan\", \"agama yang dianut\") karena dipakai semua lembaga. "
               "Kalimat khas agama tertentu bisa ditambahkan lembaga masing-masing.")
    butir(doc, "Saran untuk orang tua sebaiknya kegiatan yang mudah dilakukan di rumah tanpa biaya.")

    for d in data:
        run = doc.add_paragraph().add_run()
        run.add_break(WD_BREAK.PAGE)
        judul = f"Kokurikuler: 8 dimensi profil lulusan" if d["elemen"] == "K" else f"Elemen {d['elemen']}. {d['judul']}"
        doc.add_heading(judul, level=1)
        if d.get("catatan"):
            paragraf(doc, "Paragraf kokurikuler selalu dibuka dengan kalimat tetap: \"Ananda {panggilan} mengikuti kegiatan kokurikuler "
                          "(nama kegiatan).\" Karena itu kalimat di bawah menyebut \"kegiatan ini\" tanpa nama kegiatan.", 10.5, miring=True)
        for slot in d["slot"]:
            doc.add_heading(f"{slot['kode']}  {slot['judul']}", level=2)
            daftar = tp.get(slot["kode"])
            if daftar:
                ringkas = "; ".join(f"{i}) {o.removeprefix('Murid ')}" for i, o in enumerate(daftar, 1))
                p = paragraf(doc, f"TP di buku: {ringkas}.", 9, miring=True)
                p.paragraph_format.keep_with_next = True
            tabel_slot(doc, slot)

    run = doc.add_paragraph().add_run()
    run.add_break(WD_BREAK.PAGE)
    doc.add_heading("Catatan umum dan usulan kalimat baru", level=1)
    paragraf(doc, "Tulis kode kelompok (misalnya 2.C.III) dan bagian (misalnya CK) untuk setiap usulan kalimat baru.", 10.5, miring=True)
    for _ in range(26):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(0)
        bawah = OxmlElement("w:pBdr")
        garis = OxmlElement("w:bottom")
        for k, v in (("w:val", "single"), ("w:sz", "4"), ("w:space", "1"), ("w:color", "000000")):
            garis.set(qn(k), v)
        bawah.append(garis)
        p._p.get_or_add_pPr().append(bawah)
        p.add_run(" ").font.size = Pt(14)

    KELUARAN.mkdir(parents=True, exist_ok=True)
    tujuan = KELUARAN / "Bank-Narasi-Draf-1.docx"
    doc.save(tujuan)
    print(f"{tujuan}  ({len(slot_per_kode)} kelompok, {jumlah} kalimat)")


if __name__ == "__main__":
    main()
