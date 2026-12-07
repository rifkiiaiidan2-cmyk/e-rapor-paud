import { describe, expect, it } from "vitest";
import { semesterBerjalan } from "@/lib/semester";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

/**
 * semesterBerjalan dipakai kaki menu samping layar admin langkah 4 (A1, A2, A6).
 * Yang dijaga: semester yang disebut memang yang memuat hari ini, dan tidak ada galat
 * saat lembaga belum punya tahun ajaran.
 */
function tahun(nama: string, mulai: string, selesai: string): TahunAjaranTampil {
  return {
    id: `id-${nama}`,
    nama,
    mulai,
    selesai,
    kurikulum: { id: "kur", nama: "Kurikulum", versi: 1 },
    jumlahKelas: 0,
    semester: [
      { id: `${nama}-1`, number: 1, mulai, selesai: "2026-12-18" },
      { id: `${nama}-2`, number: 2, mulai: "2027-01-04", selesai },
    ],
  };
}

describe("semesterBerjalan", () => {
  const daftar = [tahun("2026/2027", "2026-07-13", "2027-06-25")];

  it("mengembalikan null bila belum ada tahun ajaran", () => {
    expect(semesterBerjalan([], "2026-12-08")).toBeNull();
  });

  it("menyebut semester yang memuat hari ini", () => {
    expect(semesterBerjalan(daftar, "2026-12-08")?.label).toBe("Semester I 2026/2027");
    expect(semesterBerjalan(daftar, "2027-03-01")?.label).toBe("Semester II 2026/2027");
  });

  it("memakai tahun ajaran yang memuat hari ini, bukan yang pertama di daftar", () => {
    const dua = [tahun("2025/2026", "2025-07-14", "2026-06-26"), ...daftar];
    expect(semesterBerjalan(dua, "2026-12-08")?.tahun.nama).toBe("2026/2027");
  });

  it("memakai semester terakhir saat hari ini di luar kedua semester", () => {
    /* 27 Juni 2027: tahun ajaran sudah selesai, belum yang baru. */
    expect(semesterBerjalan(daftar, "2027-06-27")?.label).toBe("Semester II 2026/2027");
  });
});
