import { describe, expect, it } from "vitest";
import {
  kelompokkanKiriman,
  kembalikanKeAntrean,
  nilaiLayarDariHasil,
  timpaDenganAntrean,
  type Antrean,
  type HasilSel,
  type Perubahan,
} from "./antrean";
import type { Tingkat } from "@/components/ui/Ceklis";
import type { PerubahanPerangkat } from "@/lib/ceklis/antrean-perangkat";

/**
 * Tes aturan antrean ceklis (butir tinjauan T-045): kiriman yang gagal, "usang", dan "ditolak"
 * tidak boleh menimpa klik yang lebih baru dari guru.
 */

const ANAK = "enr-1";
const TP = "tp-1";
const KUNCI = `${ANAK}|${TP}`;

function perubahan(level: Tingkat | null, jam: string, anak = ANAK, tp = TP): Perubahan {
  return { enrollmentId: anak, nodeId: tp, level, clientUpdatedAt: jam };
}

function antrean(...isi: [string, Perubahan][]): Antrean {
  return new Map(isi);
}

function nilaiTersimpan(...isi: [string, Tingkat | null][]): Map<string, Tingkat | null> {
  return new Map(isi);
}

function hasil(status: HasilSel["status"], level: Tingkat | null, alasan: HasilSel["alasan"] = null): HasilSel {
  return { enrollmentId: ANAK, nodeId: TP, status, level, alasan };
}

describe("kembalikanKeAntrean (T-045a)", () => {
  it("mengembalikan sel yang gagal terkirim ke antrean", () => {
    const antre = antrean();
    const kiriman = [[KUNCI, perubahan("SM", "2026-12-09T01:00:00.000Z")]] as const;

    kembalikanKeAntrean(antre, kiriman);

    expect(antre.get(KUNCI)?.level).toBe("SM");
  });

  it("perubahan yang lebih baru menang: gagal kirim lalu sel yang sama diklik lagi", () => {
    const antre = antrean([KUNCI, perubahan("SM", "2026-12-09T01:00:00.000Z")]);
    /* kirim() mengeluarkan sel dari antrean sebelum mengirimnya. */
    const kiriman = [...antre.entries()];
    antre.delete(KUNCI);
    /* Guru mengeklik sel yang sama selagi kiriman berjalan. */
    antre.set(KUNCI, perubahan("K", "2026-12-09T01:00:01.000Z"));

    kembalikanKeAntrean(antre, kiriman);

    expect(antre.get(KUNCI)?.level).toBe("K");
    expect(antre.get(KUNCI)?.clientUpdatedAt).toBe("2026-12-09T01:00:01.000Z");
    expect(antre.size).toBe(1);
  });

  it("sel lain yang tidak diklik ulang tetap dikembalikan", () => {
    const antre = antrean([KUNCI, perubahan("K", "2026-12-09T01:00:01.000Z")]);
    const kiriman = [
      [KUNCI, perubahan("SM", "2026-12-09T01:00:00.000Z")],
      ["enr-2|tp-1", perubahan("KM", "2026-12-09T01:00:00.000Z", "enr-2")],
    ] as const;

    kembalikanKeAntrean(antre, kiriman);

    expect(antre.get(KUNCI)?.level).toBe("K");
    expect(antre.get("enr-2|tp-1")?.level).toBe("KM");
    expect(antre.size).toBe(2);
  });
});

function perangkat(over: Partial<PerubahanPerangkat> = {}): PerubahanPerangkat {
  return { classId: "k1", semesterId: "s1", enrollmentId: ANAK, nodeId: TP, level: "SM", clientUpdatedAt: "2026-12-09T01:00:00.000Z", ...over };
}

describe("timpaDenganAntrean (L05-4 misi 2)", () => {
  it("perubahan yang masih di antrean menimpa nilai server", () => {
    const awal = { [KUNCI]: "K" as Tingkat | null };

    const hasil = timpaDenganAntrean(awal, [perangkat({ level: "KM" })], { classId: "k1", semesterId: "s1" });

    expect(hasil).toEqual({ [KUNCI]: "KM" });
  });

  it("perubahan kelas atau semester lain diabaikan", () => {
    const awal = { [KUNCI]: "K" as Tingkat | null };

    const hasil = timpaDenganAntrean(
      awal,
      [perangkat({ classId: "k2", level: "KM" }), perangkat({ semesterId: "s2", level: "SM" })],
      { classId: "k1", semesterId: "s1" },
    );

    expect(hasil).toEqual({ [KUNCI]: "K" });
  });

  it("level null di antrean berarti sel kosong di layar, bukan kembali ke nilai server", () => {
    const awal = { [KUNCI]: "SM" as Tingkat | null };

    const hasil = timpaDenganAntrean(awal, [perangkat({ level: null })], { classId: "k1", semesterId: "s1" });

    expect(hasil).toEqual({ [KUNCI]: null });
  });

  it("sel yang tidak ada di antrean tetap memakai nilai server", () => {
    const lain = "enr-2|tp-1";
    const awal = { [KUNCI]: "K" as Tingkat | null, [lain]: "SM" as Tingkat | null };

    const hasil = timpaDenganAntrean(awal, [perangkat({ level: "KM" })], { classId: "k1", semesterId: "s1" });

    expect(hasil).toEqual({ [KUNCI]: "KM", [lain]: "SM" });
  });
});

describe("kelompokkanKiriman (L05-4 keputusan 7)", () => {
  it("memisahkan kelompok per kelas dan semester", () => {
    const kelompok = kelompokkanKiriman(
      [perangkat({ nodeId: "n1" }), perangkat({ classId: "k2", nodeId: "n2" }), perangkat({ nodeId: "n3" })],
      200,
    );

    expect(kelompok.map((k) => [k.classId, k.semesterId, k.sel.map((p) => p.nodeId)])).toEqual([
      ["k1", "s1", ["n1", "n3"]],
      ["k2", "s1", ["n2"]],
    ]);
  });

  it("memotong kelompok yang lebih besar dari batas, urutannya dipertahankan", () => {
    const kelompok = kelompokkanKiriman(
      [perangkat({ nodeId: "n1" }), perangkat({ nodeId: "n2" }), perangkat({ nodeId: "n3" })],
      2,
    );

    expect(kelompok.map((k) => k.sel.map((p) => p.nodeId))).toEqual([["n1", "n2"], ["n3"]]);
  });

  it("antrean kosong tidak menghasilkan kiriman", () => {
    expect(kelompokkanKiriman([], 200)).toEqual([]);
  });
});

describe("nilaiLayarDariHasil (T-045b)", () => {
  it("hasil usang mengganti nilai di layar dengan nilai server", () => {
    const { layar, tersimpan } = nilaiLayarDariHasil([hasil("usang", "SM")], antrean(), nilaiTersimpan());

    expect(layar).toEqual({ [KUNCI]: "SM" });
    expect(tersimpan.get(KUNCI)).toBe("SM");
  });

  it("hasil usang DILEWATI bila sel itu punya perubahan lebih baru di antrean", () => {
    const antre = antrean([KUNCI, perubahan("K", "2026-12-09T01:00:02.000Z")]);

    const { layar, tersimpan } = nilaiLayarDariHasil([hasil("usang", "SM")], antre, nilaiTersimpan());

    /* Layar tetap menampilkan klik terakhir guru (K), bukan nilai server yang lebih lama. */
    expect(layar).toEqual({});
    /* Nilai server tetap dicatat: itu yang dipakai bila kiriman berikutnya ditolak. */
    expect(tersimpan.get(KUNCI)).toBe("SM");
  });

  it("hasil ditolak mengembalikan sel ke nilai terakhir yang tersimpan dan menyebut alasannya", () => {
    const { layar, ditolak } = nilaiLayarDariHasil(
      [hasil("ditolak", null, "anak_tidak_aktif")],
      antrean(),
      nilaiTersimpan([KUNCI, "K"]),
    );

    expect(layar).toEqual({ [KUNCI]: "K" });
    expect(ditolak).toEqual([{ enrollmentId: ANAK, alasan: "anak_tidak_aktif" }]);
  });

  it("hasil ditolak DILEWATI di layar bila sel itu punya perubahan lebih baru di antrean", () => {
    const antre = antrean([KUNCI, perubahan("SM", "2026-12-09T01:00:03.000Z")]);

    const { layar } = nilaiLayarDariHasil([hasil("ditolak", null, "anak_tidak_aktif")], antre, nilaiTersimpan());

    expect(layar).toEqual({});
  });

  it("hasil tersimpan hanya memperbarui nilai yang dipastikan server", () => {
    const { layar, tersimpan } = nilaiLayarDariHasil([hasil("tersimpan", "K")], antrean(), nilaiTersimpan());

    expect(layar).toEqual({});
    expect(tersimpan.get(KUNCI)).toBe("K");
  });
});
