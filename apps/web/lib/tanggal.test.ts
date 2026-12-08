import { afterEach, describe, expect, it, vi } from "vitest";
import { utils, write as tulisXlsx, type WorkBook } from "xlsx";
import { hariIni, tanggalWib } from "@/lib/tanggal";
import { semesterBerjalan } from "@/lib/semester";
import { KOLOM_IMPOR, bacaBerkasImporAnak, barisBermasalah } from "@/lib/impor/anak";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

/**
 * Butir tinjauan T-037: "hari ini" harus tanggal WIB, bukan UTC.
 *
 * Yang dijaga di sini: pukul 00.00-06.59 WIB sudah tanggal berikutnya walau tanggal UTC masih
 * kemarin, dan dua pemakai bawaan (semester berjalan, tanggal lahir impor) benar-benar memakai
 * lib/tanggal.ts. Waktu tetap 2027-06-30T18:00:00Z = 1 Juli 2027 pukul 01.00 WIB.
 */
const TENGAH_MALAM_WIB = "2027-06-30T18:00:00Z";

afterEach(() => {
  vi.useRealTimers();
});

describe("tanggalWib", () => {
  it("menghitung 2027-06-30T18:00:00Z sebagai 1 Juli 2027 (WIB)", () => {
    expect(tanggalWib(new Date(TENGAH_MALAM_WIB))).toBe("2027-07-01");
  });

  it("bergeser tepat pada pukul 00.00 WIB, bukan 00.00 UTC", () => {
    /* 16.59.59 UTC = 23.59.59 WIB (masih 30 Juni), 17.00.00 UTC = 00.00 WIB (sudah 1 Juli). */
    expect(tanggalWib(new Date("2027-06-30T16:59:59Z"))).toBe("2027-06-30");
    expect(tanggalWib(new Date("2027-06-30T17:00:00Z"))).toBe("2027-07-01");
  });

  it("selalu berbentuk YYYY-MM-DD, sama dengan kolom date", () => {
    for (const waktu of ["2026-01-05T03:00:00Z", "2027-12-31T20:00:00Z", "2028-02-29T00:00:00Z"]) {
      expect(tanggalWib(new Date(waktu))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(tanggalWib(new Date("2027-12-31T20:00:00Z"))).toBe("2028-01-01");
  });
});

describe("hariIni", () => {
  it("memakai WIB saat jam sistem masih tanggal kemarin di UTC", () => {
    vi.useFakeTimers({ now: new Date(TENGAH_MALAM_WIB) });
    expect(hariIni()).toBe("2027-07-01");
  });

  it("dipakai semesterBerjalan: 1 Juli 2027 WIB sudah tahun ajaran 2027/2028", () => {
    const kurikulum = { id: "kur", nama: "Kurikulum Merdeka", versi: 1 };
    const daftar: TahunAjaranTampil[] = [
      {
        id: "ta-2026",
        nama: "2026/2027",
        mulai: "2026-07-13",
        selesai: "2027-06-30",
        kurikulum,
        jumlahKelas: 0,
        semesterAktif: 1,
        semester: [
          { id: "s1", number: 1, mulai: "2026-07-13", selesai: "2026-12-18" },
          { id: "s2", number: 2, mulai: "2027-01-04", selesai: "2027-06-30" },
        ],
      },
      {
        id: "ta-2027",
        nama: "2027/2028",
        mulai: "2027-07-01",
        selesai: "2028-06-23",
        kurikulum,
        jumlahKelas: 0,
        semesterAktif: 1,
        semester: [
          { id: "s3", number: 1, mulai: "2027-07-01", selesai: "2027-12-17" },
          { id: "s4", number: 2, mulai: "2028-01-03", selesai: "2028-06-23" },
        ],
      },
    ];
    vi.useFakeTimers({ now: new Date(TENGAH_MALAM_WIB) });
    expect(semesterBerjalan(daftar)?.label).toBe("Semester I 2027/2028");
  });

  it("dipakai bacaBerkasImporAnak: tanggal lahir 1 Juli 2027 belum dianggap masa depan", () => {
    const isi: Record<string, string> = {
      fullName: "Naura Zahira",
      nickname: "Naura",
      birthDate: "2027-07-01",
      sex: "P",
    };
    const lembar = utils.aoa_to_sheet([KOLOM_IMPOR.map((k) => k.judul), KOLOM_IMPOR.map((k) => isi[k.kunci] ?? "")]);
    const buku: WorkBook = { SheetNames: ["Data anak"], Sheets: { "Data anak": lembar } };
    const berkas = new Uint8Array(tulisXlsx(buku, { bookType: "xlsx", type: "array" }) as ArrayBuffer);
    /* Tanpa opsi hariIni: yang diuji parameter bawaan, jalur yang dipakai layar A4. */
    vi.useFakeTimers({ now: new Date(TENGAH_MALAM_WIB) });
    const terbaca = bacaBerkasImporAnak(berkas);
    expect(barisBermasalah(terbaca.baris)).toHaveLength(0);
    expect(terbaca.baris[0]?.birthDate).toBe("2027-07-01");
  });
});
