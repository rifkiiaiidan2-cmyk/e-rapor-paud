import { describe, expect, it } from "vitest";
import { accessTokens } from "@/db/schema";
import { GalatAksi } from "@/server/galat";
import { konteksUji } from "@/db/uji";
import { kelasTerlihat, lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";

/**
 * Penyaring lembaga (scoped.ts). Aturan PRD: setiap kueri difilter dengan institution_id
 * DARI SESI, dan tidak boleh ada kueri lintas lembaga.
 *
 * Yang diuji: institution_id tidak pernah bisa kosong diam-diam, penyaring memakai nilai sesi,
 * dan guru tidak bisa menyentuh kelas yang bukan tugasnya.
 */
describe("scoped: penyaring lembaga dari sesi", () => {
  it("mengembalikan institution_id sesi", () => {
    expect(lembagaAktif(konteksUji({ institutionId: "lembaga-a" }))).toBe("lembaga-a");
  });

  it("menolak jalan tanpa lembaga di sesi, bukan mengembalikan string kosong", () => {
    expect(() => lembagaAktif(konteksUji({ institutionId: null }))).toThrow(GalatAksi);
    try {
      lembagaAktif(konteksUji({ institutionId: null }));
    } catch (e) {
      expect((e as GalatAksi).galat.code).toBe("FORBIDDEN");
    }
  });

  it("penyaring memakai kolom dan nilai yang diberikan, bukan nilai lain", () => {
    const syarat = milikLembaga("lembaga-a", accessTokens.institutionId);
    /* SQL yang dihasilkan menyebut kolom institution_id dengan parameter bernilai lembaga sesi. */
    expect(syarat.queryChunks.length).toBeGreaterThan(0);
    const teks = JSON.stringify(syarat.queryChunks.map((c) => String((c as { value?: unknown }).value ?? "")));
    expect(teks).toContain("lembaga-a");
  });

  it("guru hanya melihat kelas yang ditugaskan", () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: "lembaga-a", kelasGuru: ["kelas-b"] });
    expect(kelasTerlihat(guru)).toEqual(["kelas-b"]);
    expect(() => wajibKelasTerlihat(guru, "kelas-b")).not.toThrow();
    expect(() => wajibKelasTerlihat(guru, "kelas-lain")).toThrow(GalatAksi);
  });

  it("kepala satuan dan admin menjangkau semua kelas lembaga", () => {
    for (const peran of ["kepala_satuan", "admin"] as const) {
      const ctx = konteksUji({ peran: [peran], institutionId: "lembaga-a", kelasGuru: [] });
      expect(() => wajibKelasTerlihat(ctx, "kelas-apa-saja")).not.toThrow();
    }
  });
});
