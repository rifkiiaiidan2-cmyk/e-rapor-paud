import { describe, expect, it } from "vitest";
import { ALFABET_TOKEN, PANJANG_KODE, buatKodeToken, kodeSah, normalisasiKode } from "@/lib/tokens/kode";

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
