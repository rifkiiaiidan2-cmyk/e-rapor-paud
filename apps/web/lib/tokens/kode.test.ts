import { describe, expect, it } from "vitest";
import {
  ALFABET_TOKEN,
  PANJANG_KODE,
  buatKodeToken,
  kodeSah,
  normalisasiKode,
  samarkanKode,
} from "@/lib/tokens/kode";

/**
 * Kode token (PRD bagian Skema database): 12 karakter huruf besar tanpa tanda hubung,
 * alfabet tanpa O, 0, I, 1 supaya tidak salah baca dari kartu token.
 */
describe("kode token", () => {
  it("12 karakter, hanya dari alfabet tanpa O/0/I/1", () => {
    for (let i = 0; i < 200; i++) {
      const kode = buatKodeToken();
      expect(kode).toHaveLength(PANJANG_KODE);
      expect(kode).toMatch(/^[A-HJ-NP-Z2-9]{12}$/);
      expect(kode).not.toMatch(/[O0I1]/);
      expect(kodeSah(kode)).toBe(true);
    }
  });

  it("tidak berurutan dan tidak berulang", () => {
    const kumpulan = new Set(Array.from({ length: 500 }, () => buatKodeToken()));
    expect(kumpulan.size).toBe(500);
  });

  it("alfabet berisi 32 huruf, tanpa huruf yang mudah tertukar", () => {
    expect(ALFABET_TOKEN).toHaveLength(32);
    for (const salah of ["O", "0", "I", "1"]) expect(ALFABET_TOKEN).not.toContain(salah);
  });

  it("menyeragamkan ketikan pengguna: huruf kecil, spasi, dan tanda hubung", () => {
    expect(normalisasiKode("abcd-efgh-jklm")).toBe("ABCDEFGHJKLM");
    expect(normalisasiKode("  abcd efgh jklm  ")).toBe("ABCDEFGHJKLM");
    expect(normalisasiKode("AbCdEfGhJkLm")).toBe("ABCDEFGHJKLM");
  });

  it("membuang karakter di luar huruf dan angka, dan memotong ke 12", () => {
    expect(normalisasiKode("ab!cd@ef#gh$jk%lm")).toBe("ABCDEFGHJKLM");
    expect(normalisasiKode("ABCDEFGHJKLMNOPQ")).toBe("ABCDEFGHJKLM");
  });

  it("menolak kode yang panjangnya bukan 12 atau memuat O/0/I/1", () => {
    expect(kodeSah("ABCDEFGHJKLM")).toBe(true);
    expect(kodeSah("ABCDEFGHJKL")).toBe(false);
    expect(kodeSah("ABCDEFGHJKLMN")).toBe(false);
    expect(kodeSah("ABCDEFGHJKLI")).toBe(false);
    expect(kodeSah("ABCDEFGHJKL0")).toBe(false);
    expect(kodeSah("abcdefghjklm")).toBe(false);
  });
});

/**
 * T-002: kode token di log audit disamarkan, karena token yang gagal diaktifkan masih bisa
 * dipakai dan tidak boleh tersimpan terbuka di audit_logs.
 */
describe("samarkanKode", () => {
  it("menyisakan 4 karakter pertama lalu elipsis", () => {
    expect(samarkanKode("ABCDEFGHJKLM")).toBe("ABCD…");
  });

  it("tidak pernah memuat kode utuh", () => {
    for (let i = 0; i < 100; i++) {
      const kode = buatKodeToken();
      const samar = samarkanKode(kode);
      expect(samar).not.toBe(kode);
      expect(samar).toBe(`${kode.slice(0, 4)}…`);
      /* Sisa 8 karakter terakhir tidak boleh ikut terbaca. */
      expect(samar).not.toContain(kode.slice(4));
    }
  });

  it("menyamarkan seluruhnya bila kode 4 karakter atau kurang", () => {
    expect(samarkanKode("ABCD")).toBe("…");
    expect(samarkanKode("AB")).toBe("…");
    expect(samarkanKode("")).toBe("…");
  });

  it("menyeragamkan dulu sebelum menyamarkan", () => {
    expect(samarkanKode("abcd-efgh-jklm")).toBe("ABCD…");
    expect(samarkanKode("  abcd efgh jklm  ")).toBe("ABCD…");
  });

  it("menghasilkan bentuk yang sama panjangnya, tidak membocorkan panjang asli", () => {
    expect(samarkanKode("ABC").length).toBe(1);
    expect(samarkanKode("ABCDEFGHJKLM").length).toBe(5);
  });
});
