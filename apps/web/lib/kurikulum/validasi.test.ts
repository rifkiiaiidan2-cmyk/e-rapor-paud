import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TEKS } from "@/messages/id";
import { bacaBerkasKurikulum, periksaKurikulum } from "./validasi";
import { SkemaKurikulum, type Kurikulum } from "./skema";

/**
 * Tes unit validator template kurikulum (F04, syarat selesai langkah 3).
 * Berkas acuan yang diuji adalah transkripsi buku asli di packages/curriculum/.
 */

const BERKAS_BUKU = new URL("../../../../packages/curriculum/buku-lacp-paud-2025.json", import.meta.url);
const TEKS_BUKU = readFileSync(BERKAS_BUKU, "utf8");

const G = TEKS.kurikulum.galat;

/** Kurikulum kecil yang sah, untuk diubah-ubah di setiap kasus. */
function kurikulumKecil(): Kurikulum {
  return {
    code: "uji-kecil",
    name: "Template Uji",
    elements: [
      {
        code: "1",
        title: "Elemen Satu",
        outcomes: [
          {
            code: "A",
            title: "Capaian A",
            subelements: [
              { code: "I", title: "Sub A-I", objectives: ["TP pertama", "TP kedua"] },
              { code: "II", title: "Sub A-II", objectives: ["TP ketiga"] },
            ],
          },
        ],
      },
    ],
    dimensions: ["Keimanan", "Kewargaan"],
    growthItems: ["Fisik", "Penglihatan"],
  };
}

describe("validator berkas buku LACP PAUD 2025", () => {
  it("berkas asli lolos dan jumlahnya cocok dengan buku", () => {
    const hasil = bacaBerkasKurikulum(TEKS_BUKU);
    expect(hasil.ok, hasil.ok ? "" : hasil.masalah.join(" | ")).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.ringkas.totalElemen).toBe(3);
    expect(hasil.ringkas.totalCapaian).toBe(14);
    expect(hasil.ringkas.totalSubElemen).toBe(45);
    expect(hasil.ringkas.totalTp).toBe(266);
    expect(hasil.ringkas.dimensi).toBe(8);
    expect(hasil.ringkas.butirTumbuhKembang).toBe(7);

    /* Jumlah TP per elemen dicetak untuk dicocokkan dengan buku (PRD). */
    expect(hasil.ringkas.elemen.map((e) => e.tp)).toEqual([57, 76, 133]);
    expect(hasil.ringkas.elemen.map((e) => e.subElemen)).toEqual([9, 14, 22]);
    expect(hasil.ringkas.elemen.map((e) => e.capaian)).toEqual([4, 5, 5]);
  });

  it("teks TP yang sama persis tetap diterima (3.D.I TP 4 dan TP 5 di buku)", () => {
    const kurikulum = SkemaKurikulum.parse(JSON.parse(TEKS_BUKU));
    const elemen = kurikulum.elements.find((e) => e.code === "3");
    const capaian = elemen?.outcomes.find((c) => c.code === "D");
    const sub = capaian?.subelements.find((s) => s.code === "I");
    expect(sub?.objectives[3]).toBe(sub?.objectives[4]);

    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(true);
  });

  it("ejaan buku disalin apa adanya: 'Kebiasaaan' dan 'rote counting'", () => {
    const kurikulum = SkemaKurikulum.parse(JSON.parse(TEKS_BUKU));
    const judul = kurikulum.elements.flatMap((e) => e.outcomes.flatMap((c) => c.subelements.map((s) => s.title)));
    expect(judul.some((t) => t.includes("Kebiasaaan"))).toBe(true);
    const semuaTp = kurikulum.elements.flatMap((e) =>
      e.outcomes.flatMap((c) => c.subelements.flatMap((s) => s.objectives)),
    );
    expect(semuaTp.some((t) => t.includes("rote counting"))).toBe(true);
  });
});

describe("aturan penolakan validator", () => {
  it("kode elemen ganda ditolak", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.elements.push({ code: "1", title: "Elemen Kembar", outcomes: kurikulumKecil().elements[0]!.outcomes });
    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.join(" ")).toContain(G.kodeGanda);
  });

  it("kode capaian ganda dalam satu elemen ditolak", () => {
    const kurikulum = kurikulumKecil();
    const elemen = kurikulum.elements[0]!;
    elemen.outcomes.push({ code: "A", title: "Capaian Kembar", subelements: [{ code: "I", title: "Sub", objectives: ["TP"] }] });
    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.join(" ")).toContain(G.kodeGanda);
  });

  it("kode capaian yang sama di elemen BERBEDA tetap boleh", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.elements.push({
      code: "2",
      title: "Elemen Dua",
      outcomes: [{ code: "A", title: "Capaian A elemen 2", subelements: [{ code: "I", title: "Sub", objectives: ["TP"] }] }],
    });
    expect(periksaKurikulum(kurikulum).ok).toBe(true);
  });

  it("sub-elemen tanpa TP ditolak", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.elements[0]!.outcomes[0]!.subelements[1]!.objectives = [];
    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.join(" ")).toContain(G.subElemenTanpaTp);
  });

  it("judul kosong ditolak lewat skema bentuk", () => {
    const mentah = { ...kurikulumKecil(), name: "   " };
    const bentuk = SkemaKurikulum.safeParse(mentah);
    expect(bentuk.success).toBe(false);
    if (!bentuk.success) expect(bentuk.error.issues[0]?.message).toBe(G.judulKosong);
  });

  it("TP kosong ditolak lewat skema bentuk", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.elements[0]!.outcomes[0]!.subelements[0]!.objectives = ["  "];
    const bentuk = SkemaKurikulum.safeParse(kurikulum);
    expect(bentuk.success).toBe(false);
    if (!bentuk.success) expect(bentuk.error.issues[0]?.message).toBe(G.tpKosong);
  });

  it("nama dimensi ganda ditolak", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.dimensions = ["Kreativitas", "kreativitas "];
    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.join(" ")).toContain(G.judulGanda);
  });

  it("butir tumbuh kembang ganda ditolak", () => {
    const kurikulum = kurikulumKecil();
    kurikulum.growthItems = ["Keamanan", "Keamanan"];
    const hasil = periksaKurikulum(kurikulum);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.join(" ")).toContain(G.judulGanda);
  });
});

describe("membaca berkas dari layar impor", () => {
  it("JSON rusak ditolak dengan pesan yang menyebut penyebabnya", () => {
    const hasil = bacaBerkasKurikulum('{"code": "a", ');
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah).toEqual([G.berkasBukanJson]);
  });

  it("berkas kosong ditolak", () => {
    const hasil = bacaBerkasKurikulum("   ");
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah).toEqual([G.berkasKosong]);
  });

  it("berkas di atas 1 MB ditolak sebelum diparse", () => {
    const besar = `{"code": "${"a".repeat(1_048_576)}"}`;
    const hasil = bacaBerkasKurikulum(besar);
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah).toEqual([G.berkasTerlaluBesar]);
  });

  it("bentuk yang tidak dikenal ditolak, bukan dilempar", () => {
    const hasil = bacaBerkasKurikulum(JSON.stringify({ code: "x", name: "X", elements: [] }));
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.masalah.length).toBeGreaterThan(0);
  });
});
