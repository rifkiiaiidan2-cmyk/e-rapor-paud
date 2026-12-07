import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";

/**
 * Tes contoh langkah 1: memastikan Vitest, alias "@", dan TypeScript berjalan.
 * Tes nyata (narasi, kuota, otorisasi) menyusul di langkah berikutnya.
 */
describe("cn", () => {
  it("menggabungkan kelas dan membuang nilai kosong", () => {
    expect(cn("flex", false, undefined, null, "gap-2")).toBe("flex gap-2");
  });

  it("mengembalikan teks kosong bila semua nilai kosong", () => {
    expect(cn(false, undefined)).toBe("");
  });
});
