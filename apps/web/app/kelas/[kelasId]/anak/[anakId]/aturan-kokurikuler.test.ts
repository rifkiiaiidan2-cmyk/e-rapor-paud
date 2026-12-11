import { describe, expect, it } from "vitest";
import { kunciSel } from "../../ceklis/antrean";
import { awalCeklis, hitungKokurikuler } from "./aturan-kokurikuler";

/** Rancangan L06-2 misi 2: aturan murni tab Kokurikuler. */

const ENROLLMENT = "enr-1";

const anak = {
  enrollmentId: ENROLLMENT,
  elemen: [
    {
      id: "e1",
      kode: "1",
      judul: "Elemen 1",
      persen: 50,
      subelemen: [
        {
          id: "s1",
          kode: "I",
          kodeCapaian: "A",
          judul: "Sub 1",
          tp: [
            { id: "tp1", kode: "1", judul: "TP 1", level: "K" as const },
            { id: "tp2", kode: "2", judul: "TP 2", level: null },
          ],
        },
      ],
    },
  ],
  kokurikuler: [
    { id: "d1", kode: "1", judul: "Keimanan", level: "SM" as const },
    { id: "d2", kode: "2", judul: "Kewargaan", level: null },
  ],
};

describe("awalCeklis", () => {
  it("memuat kunci SEMUA TP dan SEMUA dimensi, dengan nilai tersimpannya", () => {
    expect(awalCeklis(anak)).toEqual({
      [kunciSel(ENROLLMENT, "tp1")]: "K",
      [kunciSel(ENROLLMENT, "tp2")]: null,
      [kunciSel(ENROLLMENT, "d1")]: "SM",
      [kunciSel(ENROLLMENT, "d2")]: null,
    });
  });

  it("kurikulum tanpa dimensi hanya memuat TP", () => {
    expect(Object.keys(awalCeklis({ ...anak, kokurikuler: [] })).sort()).toEqual(
      [kunciSel(ENROLLMENT, "tp1"), kunciSel(ENROLLMENT, "tp2")].sort(),
    );
  });
});

describe("hitungKokurikuler", () => {
  it("menghitung dimensi yang berisi menurut nilai di layar, penyebutnya jumlah dimensi", () => {
    const layar: Record<string, "KM" | "SM" | "K" | null> = { d1: "SM", d2: null };
    expect(hitungKokurikuler(anak.kokurikuler, (id) => layar[id] ?? null)).toEqual({ terisi: 1, total: 2 });
    /* isian baru (mis. dari antrean) langsung terhitung, tanpa menunggu server */
    layar.d2 = "KM";
    expect(hitungKokurikuler(anak.kokurikuler, (id) => layar[id] ?? null)).toEqual({ terisi: 2, total: 2 });
  });

  it("nilai TP tidak ikut terhitung walau berbagi pengirim yang sama", () => {
    const layar: Record<string, "KM" | "SM" | "K" | null> = { tp1: "K", tp2: "SM", d1: null, d2: null };
    expect(hitungKokurikuler(anak.kokurikuler, (id) => layar[id] ?? null)).toEqual({ terisi: 0, total: 2 });
  });

  it("tanpa dimensi: 0 dari 0", () => {
    expect(hitungKokurikuler([], () => "K")).toEqual({ terisi: 0, total: 0 });
  });
});
