import { describe, expect, it } from "vitest";
import { read as bacaXlsx, utils, write as tulisXlsx, type WorkBook } from "xlsx";
import {
  BATAS_BARIS_IMPOR,
  BATAS_BYTE_EXCEL,
  KOLOM_IMPOR,
  KOLOM_WAJIB,
  bacaAnakKe,
  bacaBerkasImporAnak,
  bacaJenisKelamin,
  bacaKelompokUsia,
  bacaTanggal,
  barisBermasalah,
  barisSiap,
  buatTemplatImporAnak,
  GalatBerkasImpor,
  rapatkanJudul,
  type KunciKolomImpor,
} from "@/lib/impor/anak";

/**
 * Pembaca dan validasi impor Excel (PRD F02, F03, layar A4 dan A4-P). Semua di memori:
 * tes membuat berkas .xlsx sungguhan dengan SheetJS lalu membacanya kembali, sehingga yang diuji
 * adalah jalur yang sama dengan berkas unggahan admin.
 */

/** Membuat berkas .xlsx dari array-of-array, dengan sel tanggal bertipe Date bila diminta. */
function berkas(baris: unknown[][]): Uint8Array {
  const lembar = utils.aoa_to_sheet(baris);
  const buku: WorkBook = { SheetNames: ["Data anak"], Sheets: { "Data anak": lembar } };
  return new Uint8Array(tulisXlsx(buku, { bookType: "xlsx", type: "array" }) as ArrayBuffer);
}

const JUDUL = KOLOM_IMPOR.map((k) => k.judul);

/** Satu baris data lengkap dengan kolom sejajar JUDUL. */
function barisLengkap(ubah: Partial<Record<KunciKolomImpor, unknown>> = {}): unknown[] {
  const dasar: Record<KunciKolomImpor, unknown> = {
    fullName: "Naura Zahira",
    nickname: "Naura",
    nisn: "0091234567",
    nis: "2026-014",
    birthPlace: "Cimahi",
    birthDate: "2021-04-12",
    sex: "P",
    religion: "Islam",
    childOrder: 2,
    admittedAgeGroup: "4-5",
    admittedOn: "2026-07-15",
    fatherName: "Asep Saepudin",
    fatherJob: "Karyawan swasta",
    motherName: "Rina Marlina",
    motherJob: "Ibu rumah tangga",
    guardianName: "",
    guardianJob: "",
    phone: "0812-3456-7890",
    addressStreet: "Jl. Melati 12",
    addressVillage: "Cibabat",
    addressDistrict: "Cimahi Utara",
    addressCity: "Cimahi",
    addressProvince: "Jawa Barat",
  };
  const gabung = { ...dasar, ...ubah };
  return JUDUL.map((judul) => {
    const kolom = KOLOM_IMPOR.find((k) => k.judul === judul);
    return kolom ? gabung[kolom.kunci] : "";
  });
}

const HARI_INI = "2026-12-08";

describe("templat impor anak", () => {
  it("bisa dibaca kembali oleh pembaca impor dan judul kolomnya sama dengan kontrak", () => {
    const isi = buatTemplatImporAnak();
    expect(isi.length).toBeGreaterThan(0);

    const buku = bacaXlsx(isi, { type: "array" });
    const lembar = buku.Sheets[buku.SheetNames[0] ?? ""];
    expect(lembar).toBeDefined();
    if (!lembar) return;

    const barisMentah = utils.sheet_to_json<unknown[]>(lembar, { header: 1, defval: "" });
    const judul = (barisMentah[0] ?? []).map((s) => String(s).replace(/\s*\*\s*$/, ""));
    expect(judul).toEqual(KOLOM_IMPOR.map((k) => k.judul));

    /* Templat kosong belum punya baris data: itu galat berkas, bukan baris bermasalah. */
    expect(() => bacaBerkasImporAnak(isi, { hariIni: HARI_INI })).toThrow(GalatBerkasImpor);
  });

  it("templat yang langsung diisi di bawah baris contoh terbaca tanpa ikut membaca baris contoh", () => {
    const buku = bacaXlsx(buatTemplatImporAnak(), { type: "array" });
    const lembar = buku.Sheets[buku.SheetNames[0] ?? ""];
    if (!lembar) throw new Error("lembar templat hilang");
    const barisMentah = utils.sheet_to_json<unknown[]>(lembar, { header: 1, defval: "" });

    /* Baris 1 judul, baris 2 keterangan, baris 3 contoh; tambah dua baris data di bawahnya. */
    const isi = berkas([
      ...barisMentah,
      barisLengkap({ fullName: "Arka Wijaya", nickname: "Arka" }),
      barisLengkap({ fullName: "Aulia Rahma", nickname: "Aulia", sex: "P" }),
    ]);

    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.baris).toHaveLength(2);
    expect(hasil.baris.map((b) => b.fullName)).toEqual(["Arka Wijaya", "Aulia Rahma"]);
    expect(barisBermasalah(hasil.baris)).toHaveLength(0);
  });
});

describe("bacaBerkasImporAnak: galat yang membatalkan seluruh berkas", () => {
  it("menolak berkas kosong, bukan zip, dan lebih dari 5 MB", () => {
    expect(() => bacaBerkasImporAnak(new Uint8Array(0))).toThrow(/kosong/i);
    /* CSV yang dinamai .xlsx tetap ditolak karena diperiksa dari ISI, bukan ekstensi. */
    const csv = new TextEncoder().encode("Nama lengkap,Nama panggilan\nNaura,Naura");
    expect(() => bacaBerkasImporAnak(csv)).toThrow(/bukan Excel/i);

    const besar = new Uint8Array(BATAS_BYTE_EXCEL + 1);
    besar.set([0x50, 0x4b, 0x03, 0x04]);
    expect(() => bacaBerkasImporAnak(besar)).toThrow(/5 MB/);
  });

  it("menyebut kolom wajib yang hilang alih-alih diam-diam mengabaikan berkas", () => {
    const isi = berkas([
      ["Nama lengkap", "Nama panggilan", "Alamat"],
      ["Naura Zahira", "Naura", "Jl. Melati 12"],
    ]);
    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.kolomHilang).toEqual(["Tanggal lahir", "Jenis kelamin"]);
    expect(hasil.baris).toHaveLength(0);
    expect(KOLOM_WAJIB).toContain("Tanggal lahir");
  });

  it("menolak berkas tanpa baris data dan berkas dengan lebih dari 200 baris", () => {
    expect(() => bacaBerkasImporAnak(berkas([JUDUL]), { hariIni: HARI_INI })).toThrow(/baris data/i);

    const banyak: unknown[][] = [JUDUL];
    for (let i = 0; i < BATAS_BARIS_IMPOR + 1; i += 1) {
      banyak.push(barisLengkap({ fullName: "Anak " + i, nickname: "A" + i }));
    }
    expect(() => bacaBerkasImporAnak(berkas(banyak), { hariIni: HARI_INI })).toThrow(/paling banyak 200/);
  });
});

describe("bacaBerkasImporAnak: baris", () => {
  it("membaca judul pengganti, kolom tak dikenal, dan baris kosong", () => {
    const isi = berkas([
      ["Nama", "Panggilan", "Tgl Lahir", "JK", "Kolom Asing"],
      ["Arka Wijaya", "Arka", "12/03/2021", "L", "abaikan saya"],
      ["", "", "", "", ""],
      ["Aulia Rahma", "Aulia", "2021-01-03", "Perempuan", ""],
    ]);

    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.baris).toHaveLength(2);
    expect(hasil.kolomDiabaikan).toEqual(["Kolom Asing"]);
    /* 12/03/2021 dibaca 12 Maret (urutan Indonesia), bukan 3 Desember. */
    expect(hasil.baris[0]?.birthDate).toBe("2021-03-12");
    expect(hasil.baris[0]?.sex).toBe("L");
    /* nomor baris = nomor baris Excel, baris kosong tidak menggeser */
    expect(hasil.baris[0]?.baris).toBe(2);
    expect(hasil.baris[1]?.baris).toBe(4);
    expect(hasil.baris[1]?.sex).toBe("P");
  });

  it("menandai baris bermasalah dengan alasan tanpa membatalkan baris lain", () => {
    const isi = berkas([
      JUDUL,
      barisLengkap({ fullName: "Arka Wijaya", nickname: "Arka" }),
      barisLengkap({ nickname: "" }),
      barisLengkap({ fullName: "Citra Lestari", nickname: "Citra", birthDate: "31/02/2021" }),
      barisLengkap({ fullName: "Bima Saputra", nickname: "Bima", sex: "X" }),
      barisLengkap({ fullName: "Muhammad Dimas Pratama", nickname: "Dimas" }),
    ]);

    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.baris).toHaveLength(5);

    const siap = barisSiap(hasil.baris);
    const bermasalah = barisBermasalah(hasil.baris);
    expect(siap.map((b) => b.fullName)).toEqual(["Arka Wijaya", "Muhammad Dimas Pratama"]);
    expect(bermasalah.map((b) => b.baris)).toEqual([3, 4, 5]);

    /* alasan menyebut sebabnya, bukan sekadar "salah", dan menyebut kolom yang harus diperbaiki */
    expect(bermasalah[0]?.galat[0]?.pesan).toMatch(/wajib/i);
    expect(bermasalah[0]?.galat[0]?.pesan).toMatch(/Nama panggilan/);
    expect(bermasalah[1]?.galat[0]?.pesan).toMatch(/kalender/i);
    expect(bermasalah[2]?.galat[0]?.pesan).toMatch(/L atau P/i);
  });

  it("menolak tanggal lahir di masa depan dan panjang kolom yang melebihi batas", () => {
    const isi = berkas([
      JUDUL,
      barisLengkap({ fullName: "Arka Wijaya", nickname: "Arka", birthDate: "2030-01-01" }),
      barisLengkap({ fullName: "A".repeat(121), nickname: "Panjang" }),
    ]);
    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.baris[0]?.galat.some((g) => /setelah hari ini/i.test(g.pesan))).toBe(true);
    /* Sel yang kepanjangan dilaporkan SEKALI saja: tidak ditambah "wajib diisi" yang membingungkan. */
    expect(hasil.baris[1]?.galat).toHaveLength(1);
    expect(hasil.baris[1]?.galat[0]?.pesan).toMatch(/120 karakter/);
  });

  it("menerima sel tanggal bertipe tanggal Excel tanpa bergeser satu hari", () => {
    const isi = berkas([
      JUDUL,
      barisLengkap({ fullName: "Arka Wijaya", nickname: "Arka", birthDate: new Date(Date.UTC(2021, 3, 12)) }),
    ]);
    const hasil = bacaBerkasImporAnak(isi, { hariIni: HARI_INI });
    expect(hasil.baris[0]?.birthDate).toBe("2021-04-12");
    expect(hasil.baris[0]?.galat).toHaveLength(0);
  });
});

describe("pembaca nilai sel", () => {
  it("bacaTanggal menerima YYYY-MM-DD, hari/bulan/tahun, dan menolak tanggal yang tidak ada", () => {
    expect(bacaTanggal("2021-04-12")).toEqual({ nilai: "2021-04-12", sebab: null });
    expect(bacaTanggal("12/04/2021")).toEqual({ nilai: "2021-04-12", sebab: null });
    expect(bacaTanggal("12-04-2021")).toEqual({ nilai: "2021-04-12", sebab: null });
    expect(bacaTanggal("12/04/21")).toEqual({ nilai: "2021-04-12", sebab: null });
    expect(bacaTanggal("31/02/2021")).toEqual({ nilai: null, sebab: "bukanTanggal" });
    expect(bacaTanggal("")).toEqual({ nilai: null, sebab: "kosong" });
    expect(bacaTanggal(null)).toEqual({ nilai: null, sebab: "kosong" });
    expect(bacaTanggal("besok")).toEqual({ nilai: null, sebab: "bukanTanggal" });
  });

  it("bacaJenisKelamin, bacaKelompokUsia, dan bacaAnakKe menerima kebiasaan menulis guru", () => {
    expect(bacaJenisKelamin("L")).toBe("L");
    expect(bacaJenisKelamin("laki-laki")).toBe("L");
    expect(bacaJenisKelamin("Perempuan")).toBe("P");
    expect(bacaJenisKelamin("wanita")).toBe("P");
    expect(bacaJenisKelamin("X")).toBeNull();
    expect(bacaJenisKelamin(null)).toBeNull();

    expect(bacaKelompokUsia("4-5")).toBe("4-5");
    expect(bacaKelompokUsia("4 - 5")).toBe("4-5");
    expect(bacaKelompokUsia("45")).toBe("4-5");
    expect(bacaKelompokUsia("6-7")).toBeNull();

    expect(bacaAnakKe(2)).toBe(2);
    expect(bacaAnakKe("3")).toBe(3);
    expect(bacaAnakKe("21")).toBeNull();
    expect(bacaAnakKe("dua")).toBeNull();
  });

  it("rapatkanJudul menyeragamkan huruf besar dan spasi", () => {
    expect(rapatkanJudul("  NAMA   Lengkap ")).toBe("nama lengkap");
    expect(rapatkanJudul("Tanggal_Lahir")).toBe("tanggal lahir");
  });
});
