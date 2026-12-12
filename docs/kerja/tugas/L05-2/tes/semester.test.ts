// tujuan: apps/web/lib/semester.test.ts   (MENGGANTI berkas lama: semester kini dari pilihan admin, bukan tanggal)
import { describe, expect, it } from "vitest";
import { semesterBerjalan } from "@/lib/semester";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

const kurikulum = { id: "kur", nama: "Kurikulum Merdeka", versi: 1 };

function tahun(id: string, nama: string, mulai: string, selesai: string, semesterAktif: 1 | 2): TahunAjaranTampil {
  return {
    id,
    nama,
    mulai,
    selesai,
    kurikulum,
    jumlahKelas: 0,
    semesterAktif,
    semester: [
      { id: `${id}-s1`, number: 1, mulai, selesai: mulai },
      { id: `${id}-s2`, number: 2, mulai: selesai, selesai },
    ],
  };
}

const ta2026 = tahun("ta-2026", "2026/2027", "2026-07-13", "2027-06-30", 2);
const ta2027 = tahun("ta-2027", "2027/2028", "2027-07-12", "2028-06-30", 1);

describe("semesterBerjalan (keputusan pemilik produk 8 Des: semester dipilih admin)", () => {
  it("mengembalikan null bila belum ada tahun ajaran", () => {
    expect(semesterBerjalan([], "2026-12-08")).toBeNull();
  });

  it("semester mengikuti pilihan admin, bukan tanggal hari ini", () => {
    const hasil = semesterBerjalan([ta2026], "2026-08-01");
    expect(hasil?.label).toBe("Semester II 2026/2027");
    expect(hasil?.semesterId).toBe("ta-2026-s2");
    expect(hasil?.nomor).toBe(2);
  });

  it("tahun ajaran tetap dipilih menurut tanggal hari ini", () => {
    const hasil = semesterBerjalan([ta2026, ta2027], "2027-08-01");
    expect(hasil?.tahun.nama).toBe("2027/2028");
    expect(hasil?.label).toBe("Semester I 2027/2028");
  });

  it("di luar semua tahun ajaran memakai tahun ajaran terakhir di daftar", () => {
    expect(semesterBerjalan([ta2026, ta2027], "2029-01-01")?.tahun.nama).toBe("2027/2028");
  });
});
