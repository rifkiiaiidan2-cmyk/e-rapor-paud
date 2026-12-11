import { describe, expect, it } from "vitest";
import { formatAngka, HARI_MAKS, UKURAN_MAKS, uraiAngka, uraiHari } from "./angka";

const nilaiDari = (teks: string): number | null | "galat" => {
  const h = uraiAngka(teks);
  return h.ok ? h.nilai : "galat";
};
const sebabDari = (teks: string): string | null => {
  const h = uraiAngka(teks);
  return h.ok ? null : h.sebab;
};

describe("uraiAngka (ukuran badan)", () => {
  it("koma dan titik sama-sama pemisah desimal", () => {
    expect(nilaiDari("18,4")).toBe(18.4);
    expect(nilaiDari("18.4")).toBe(18.4);
    expect(nilaiDari("0,5")).toBe(0.5);
  });

  it("bilangan bulat dan angka nol di depan diterima", () => {
    expect(nilaiDari("108")).toBe(108);
    expect(nilaiDari("007")).toBe(7);
    expect(nilaiDari("0")).toBe(0);
  });

  it("kosong berarti belum diisi (null), spasi di tepi dibuang", () => {
    expect(nilaiDari("")).toBeNull();
    expect(nilaiDari("   ")).toBeNull();
    expect(nilaiDari("  18,4 ")).toBe(18.4);
  });

  it("lebih dari satu desimal ditolak, tidak dibulatkan; titik ribuan Indonesia ikut ditolak", () => {
    expect(sebabDari("18,45")).toBe("terlalu_banyak_desimal");
    expect(sebabDari("18.45")).toBe("terlalu_banyak_desimal");
    expect(sebabDari("1.080")).toBe("terlalu_banyak_desimal");
    expect(sebabDari("1,080")).toBe("terlalu_banyak_desimal");
  });

  it("bukan angka ditolak", () => {
    for (const teks of ["abc", "18,4,5", "18 4", "1e3", "+18", ".5", ",5", "18,", "18.", "٣"]) {
      expect(sebabDari(teks), teks).toBe("bukan_angka");
    }
  });

  it("negatif ditolak dengan sebabnya sendiri", () => {
    expect(sebabDari("-1")).toBe("negatif");
    expect(sebabDari("-0,5")).toBe("negatif");
  });

  it("batas keras kolom: 9999,9 diterima, di atasnya ditolak; 1080 lolos (itu urusan peringatan)", () => {
    expect(nilaiDari("9999,9")).toBe(UKURAN_MAKS);
    expect(sebabDari("10000")).toBe("terlalu_besar");
    expect(sebabDari("9999,95")).toBe("terlalu_banyak_desimal");
    expect(nilaiDari("1080")).toBe(1080);
  });

  it("pesan galat siap tampil dan berbahasa Indonesia", () => {
    const h = uraiAngka("abc");
    expect(h.ok).toBe(false);
    if (!h.ok) expect(h.pesan).toBe("Isi dengan angka, misalnya 18,4.");
    const besar = uraiAngka("10000");
    if (!besar.ok) expect(besar.pesan).toContain("9.999,9");
  });
});

describe("uraiHari (ketidakhadiran)", () => {
  it("kosong dibaca 0 karena kolomnya NOT NULL bawaan 0", () => {
    expect(uraiHari("")).toEqual({ ok: true, nilai: 0 });
    expect(uraiHari("  ")).toEqual({ ok: true, nilai: 0 });
  });

  it("bilangan bulat 0 sampai 366", () => {
    expect(uraiHari("2")).toEqual({ ok: true, nilai: 2 });
    expect(uraiHari("0")).toEqual({ ok: true, nilai: 0 });
    expect(uraiHari(String(HARI_MAKS))).toEqual({ ok: true, nilai: 366 });
    const lewat = uraiHari("367");
    expect(lewat.ok).toBe(false);
    if (!lewat.ok) expect(lewat.sebab).toBe("terlalu_besar");
  });

  it("desimal, negatif, dan bukan angka ditolak dengan sebab yang tepat", () => {
    const sebab = (t: string) => {
      const h = uraiHari(t);
      return h.ok ? null : h.sebab;
    };
    expect(sebab("2,5")).toBe("bukan_bulat");
    expect(sebab("-1")).toBe("negatif");
    expect(sebab("dua")).toBe("bukan_angka");
  });
});

describe("formatAngka", () => {
  it("titik ribuan dan koma desimal Indonesia", () => {
    expect(formatAngka(1080)).toBe("1.080");
    expect(formatAngka(18.4)).toBe("18,4");
    expect(formatAngka(50)).toBe("50");
    expect(formatAngka(9999.9)).toBe("9.999,9");
  });
});
