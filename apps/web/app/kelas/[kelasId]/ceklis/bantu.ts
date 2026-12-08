import type { PetaCeklis } from "@/server/layanan/ceklis";
import type { TahunAjaranTampil } from "@/server/layanan/akademik";

/**
 * Pembantu dua rute ceklis per TP (Rancangan L05-3): memilih semester dan meratakan pohon peta TP.
 * Murni perhitungan, tanpa kueri: halaman tetap membaca data lewat layanan di server/layanan/.
 */

export interface SemesterTerpilih {
  id: string;
  nomor: 1 | 2;
  tahun: TahunAjaranTampil;
}

/**
 * Semester yang dibuka layar ceklis.
 *
 * Urutan: semester dari URL bila memang milik tahun ajaran KELAS ITU, lalu semester aktif pilihan
 * admin (academic_years.active_semester, Rancangan L05-2), lalu semester pertama. Semester dari URL
 * tahun ajaran lain diabaikan, bukan diteruskan: semester itu bukan milik kelas ini.
 */
export function pilihSemester(
  tahun: readonly TahunAjaranTampil[],
  academicYearId: string,
  diminta?: string,
): SemesterTerpilih | null {
  const tahunKelas = tahun.find((t) => t.id === academicYearId);
  if (!tahunKelas) return null;
  const dariUrl = diminta ? tahunKelas.semester.find((s) => s.id === diminta) : undefined;
  const semester =
    dariUrl ??
    tahunKelas.semester.find((s) => s.number === tahunKelas.semesterAktif) ??
    tahunKelas.semester[0];
  if (!semester) return null;
  return { id: semester.id, nomor: semester.number, tahun: tahunKelas };
}

/** Satu TP pada urutan peta, beserta induknya. */
export interface TpDatar {
  id: string;
  kode: string;
  judul: string;
  kosong: number;
  elemen: { id: string; kode: string; judul: string };
  /** kode = kode tampil sub-elemen, sudah digabung dengan kode capaiannya ("A.I") */
  subelemen: { id: string; kode: string; judul: string };
}

/**
 * Pohon peta diratakan menurut urutan peta (elemen, sub-elemen, TP). Urutan inilah yang dipakai
 * tombol TP sebelumnya/berikutnya, jadi keduanya melintasi sub-elemen dan elemen.
 */
export function datarPeta(peta: PetaCeklis): TpDatar[] {
  return peta.elemen.flatMap((e) =>
    e.subelemen.flatMap((s) =>
      s.tp.map((tp) => ({
        id: tp.id,
        kode: tp.kode,
        judul: tp.judul,
        kosong: tp.kosong,
        elemen: { id: e.id, kode: e.kode, judul: e.judul },
        /* Buku rapor menyebut sub-elemen dengan kode capaian + sub-elemen: "A.I", bukan "I". */
        subelemen: { id: s.id, kode: `${s.kodeCapaian}.${s.kode}`, judul: s.judul },
      })),
    ),
  );
}
