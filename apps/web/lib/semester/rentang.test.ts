import { describe, expect, it } from "vitest";
import { HARI_WAJAR_MAKS, periksaRentang, RENTANG_WAJAR, saranPerbaikan } from "./rentang";

describe("periksaRentang", () => {
  it("kosong (null) tidak pernah diperingatkan", () => {
    for (const bidang of ["berat", "tinggi", "kepala", "sakit", "izin", "tanpa_keterangan"] as const) {
      expect(periksaRentang(bidang, null)).toBeNull();
    }
  });

  it("batas pas aman, satu langkah di luar memberi peringatan", () => {
    for (const bidang of ["berat", "tinggi", "kepala"] as const) {
      const { min, max } = RENTANG_WAJAR[bidang];
      expect(periksaRentang(bidang, min)).toBeNull();
      expect(periksaRentang(bidang, max)).toBeNull();
      expect(periksaRentang(bidang, min - 0.1)?.arah).toBe("rendah");
      expect(periksaRentang(bidang, max + 0.1)?.arah).toBe("tinggi");
    }
    expect(periksaRentang("berat", 7)).toBeNull();
    expect(periksaRentang("berat", 40)).toBeNull();
    expect(periksaRentang("tinggi", 60)).toBeNull();
    expect(periksaRentang("tinggi", 140)).toBeNull();
    expect(periksaRentang("kepala", 40)).toBeNull();
    expect(periksaRentang("kepala", 60)).toBeNull();
  });

  it("contoh G2-D: tinggi 1080 cm diperingatkan dengan saran 108 dan boleh tetap disimpan", () => {
    const p = periksaRentang("tinggi", 1080);
    expect(p).not.toBeNull();
    expect(p?.arah).toBe("tinggi");
    expect(p?.pesan).toBe("1.080 cm di luar kewajaran. Periksa lagi, misalnya 108. Boleh tetap disimpan.");
  });

  it("angka yang terlalu kecil diperingatkan tanpa saran", () => {
    const p = periksaRentang("berat", 1.8);
    expect(p?.arah).toBe("rendah");
    expect(p?.pesan).toBe("1,8 kg di luar kewajaran. Periksa lagi. Boleh tetap disimpan.");
    expect(periksaRentang("berat", 0)?.arah).toBe("rendah");
  });

  it("hari sakit, izin, dan tanpa keterangan: lebih dari 100 diperingatkan, tepat 100 aman", () => {
    for (const bidang of ["sakit", "izin", "tanpa_keterangan"] as const) {
      expect(periksaRentang(bidang, 0)).toBeNull();
      expect(periksaRentang(bidang, HARI_WAJAR_MAKS)).toBeNull();
      const p = periksaRentang(bidang, 101);
      expect(p?.arah).toBe("tinggi");
      expect(p?.pesan).toBe("101 hari terlalu banyak untuk satu semester. Periksa lagi. Boleh tetap disimpan.");
    }
  });
});

describe("saranPerbaikan (koma salah tempat)", () => {
  it("membagi 10 dulu, lalu 100, memakai yang jatuh di rentang wajar", () => {
    expect(saranPerbaikan("tinggi", 1080)).toBe(108);
    expect(saranPerbaikan("berat", 184)).toBe(18.4);
    expect(saranPerbaikan("berat", 1840)).toBe(18.4);
    expect(saranPerbaikan("kepala", 500)).toBe(50);
  });

  it("tidak menyarankan bila tidak ada pembagi yang cocok atau angkanya tidak terlalu besar", () => {
    expect(saranPerbaikan("tinggi", 9999)).toBeNull();
    expect(saranPerbaikan("berat", 1.8)).toBeNull();
    expect(saranPerbaikan("berat", 40)).toBeNull();
  });
});
