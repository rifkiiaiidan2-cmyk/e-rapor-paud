import type { KeadaanSimpan } from "@/components/ui/Umpan";
import { uraiAngka, uraiHari, type HasilUrai } from "@/lib/semester/angka";
import type { PerubahanIsian } from "@/lib/semester/antrean-isian";
import type {
  AlasanTolakIsian,
  BidangUkuranSemester,
  IsianHasil,
  IsianSemesterAnak,
  RatingTumbuh,
} from "@/server/layanan/isian-semester";

/**
 * Aturan isian data semester satu anak di layar (Rancangan L06-1 misi 7, syarat UI 3 dan 5).
 *
 * Fungsi MURNI, dipisah dari pengirim-isian.ts supaya bisa dites tanpa React dan tanpa menarik
 * server action ke tes unit (padanan ceklis/antrean.ts). Dua hal yang dijaga semuanya:
 *
 *   1. SEMUA yang datang dari antrean atau dari jawaban server disaring `enrollmentId`. Kunci
 *      "u:berat" dan "t:<butir>" sama untuk setiap anak, dan antrean memuat banyak anak sekaligus:
 *      tanpa saringan itu, berat anak A yang menunggu kirim tampil di layar anak B.
 *   2. Yang sedang diketik guru tidak pernah ditimpa. Teks input dipegang TERPISAH dari angkanya,
 *      angka baru masuk antrean hanya bila teksnya terurai dan berbeda dari yang diketahui, dan
 *      jawaban server tidak menyentuh bidang yang sedang difokus (ditunda sampai fokus lepas).
 */

/** Jenis tiap bidang. Bentuk Record membuat kompilasi gagal bila server menambah bidang baru. */
const JENIS_BIDANG: Record<BidangUkuranSemester, "badan" | "hari"> = {
  berat: "badan",
  tinggi: "badan",
  kepala: "badan",
  sakit: "hari",
  izin: "hari",
  tanpa_keterangan: "hari",
};

export const SEMUA_BIDANG = Object.keys(JENIS_BIDANG) as BidangUkuranSemester[];
export const BIDANG_BADAN = SEMUA_BIDANG.filter((b) => JENIS_BIDANG[b] === "badan");
export const BIDANG_HARI = SEMUA_BIDANG.filter((b) => JENIS_BIDANG[b] === "hari");

export function adalahHari(bidang: BidangUkuranSemester): boolean {
  return JENIS_BIDANG[bidang] === "hari";
}

/** Kunci isian di dalam satu anak; sama dengan `kunciBidang` di antrean-isian.ts (dijaga tes). */
export function kunciUkuran(bidang: BidangUkuranSemester): string {
  return "u:" + bidang;
}

export function kunciTumbuh(nodeId: string): string {
  return "t:" + nodeId;
}

/** Nilai satu anak di layar: ukuran per bidang dan penilaian per butir tumbuh kembang (kunci: id butir). */
export interface NilaiIsian {
  ukuran: Record<BidangUkuranSemester, number | null>;
  rating: Record<string, RatingTumbuh | null>;
}

/** Nilai layar saat dibuka, dari jawaban `bacaIsianSemesterAnak`. */
export function nilaiAwal(anak: Pick<IsianSemesterAnak, "ukuran" | "butir">): NilaiIsian {
  return {
    ukuran: { ...anak.ukuran },
    rating: Object.fromEntries(anak.butir.map((b) => [b.id, b.rating])),
  };
}

/** Bagian nilai yang perlu diganti di layar; yang tidak disebut dibiarkan. */
export interface PembaruanLayar {
  ukuran: Partial<Record<BidangUkuranSemester, number | null>>;
  rating: Record<string, RatingTumbuh | null>;
}

export function terapkanPembaruan(nilai: NilaiIsian, pembaruan: PembaruanLayar): NilaiIsian {
  return {
    ukuran: { ...nilai.ukuran, ...pembaruan.ukuran },
    rating: { ...nilai.rating, ...pembaruan.rating },
  };
}

/**
 * Teks untuk kolom input. Sengaja BUKAN `formatAngka`: bentuk id-ID memberi titik ribuan
 * ("1.080"), padahal `uraiAngka` menolak titik ribuan, jadi guru yang mengetuk kolom itu lalu
 * mengubah satu angka malah mendapat galat. Bentuk ini selalu terurai kembali ke angka yang sama.
 */
export function teksInput(nilai: number | null): string {
  if (nilai === null) return "";
  return Number.isInteger(nilai) ? String(nilai) : nilai.toFixed(1).replace(".", ",");
}

/** Yang tampil di kolom: ketikan guru bila belum dirapikan, selain itu dari angkanya. */
export function teksTampil(kotor: string | undefined, nilai: number | null): string {
  return kotor ?? teksInput(nilai);
}

/** Membaca teks satu bidang: hari bilangan bulat (kosong = 0), selain itu angka satu desimal. */
export function uraiTeks(bidang: BidangUkuranSemester, teks: string): HasilUrai {
  return adalahHari(bidang) ? uraiHari(teks) : uraiAngka(teks);
}

export type PutusanKetikan =
  | { jenis: "galat"; pesan: string }
  | { jenis: "sama" }
  | { jenis: "kirim"; nilai: number | null };

/**
 * Apa yang dilakukan dengan teks yang sudah selesai diketik (jeda 600 ms atau fokus lepas).
 *
 * Masuk antrean HANYA bila teksnya terurai DAN nilainya berbeda dari yang terakhir diketahui
 * layar (`terakhir`). Tanpa syarat kedua, mengetuk kolom lalu keluar tanpa mengubah apa pun akan
 * mengirim ulang nilai lama dengan cap waktu baru, dan menimpa isian guru lain yang lebih baru.
 */
export function putuskanKetikan(bidang: BidangUkuranSemester, teks: string, terakhir: number | null): PutusanKetikan {
  const hasil = uraiTeks(bidang, teks);
  if (!hasil.ok) return { jenis: "galat", pesan: hasil.pesan };
  return hasil.nilai === terakhir ? { jenis: "sama" } : { jenis: "kirim", nilai: hasil.nilai };
}

/** Ada kolom yang teksnya tidak bisa dibaca ("abc"); layar menahan pindah anak selama itu. */
export function adaTeksTakTerurai(kotor: Partial<Record<BidangUkuranSemester, string>>): boolean {
  return (Object.entries(kotor) as [BidangUkuranSemester, string | undefined][]).some(
    ([bidang, teks]) => teks !== undefined && !uraiTeks(bidang, teks).ok,
  );
}

/** Kunci isian anak ini yang masih menunggu di antrean (anak lain tidak dihitung). */
export function kunciMenunggu(antre: readonly PerubahanIsian[], enrollmentId: string): Set<string> {
  const hasil = new Set<string>();
  for (const p of antre) {
    if (p.enrollmentId !== enrollmentId) continue;
    hasil.add(p.jenis === "ukuran" ? kunciUkuran(p.bidang) : kunciTumbuh(p.nodeId));
  }
  return hasil;
}

/**
 * Nilai layar saat dibuka: nilai server DITIMPA isian anak INI yang masih menunggu di antrean
 * perangkat (padanan `timpaDenganAntrean` ceklis). `lewati` memuat kunci yang sudah diubah guru di
 * layar ini: antrean yang terbaca sebelum ubahannya mendarat tidak boleh mengembalikan nilai lama.
 */
export function timpaIsianDenganAntrean(
  awal: NilaiIsian,
  antre: readonly PerubahanIsian[],
  saring: { classId: string; semesterId: string; enrollmentId: string; lewati?: ReadonlySet<string> },
): NilaiIsian {
  const hasil: NilaiIsian = { ukuran: { ...awal.ukuran }, rating: { ...awal.rating } };
  for (const p of antre) {
    if (p.classId !== saring.classId || p.semesterId !== saring.semesterId) continue;
    if (p.enrollmentId !== saring.enrollmentId) continue;
    if (p.jenis === "ukuran") {
      if (saring.lewati?.has(kunciUkuran(p.bidang))) continue;
      hasil.ukuran[p.bidang] = p.nilai;
    } else {
      if (saring.lewati?.has(kunciTumbuh(p.nodeId))) continue;
      hasil.rating[p.nodeId] = p.rating;
    }
  }
  return hasil;
}

/** Satu isian yang ditolak server, untuk Catatan bahaya di layar. */
export interface IsianDitolak {
  enrollmentId: string;
  kunci: string;
  alasan: AlasanTolakIsian;
}

/** Keadaan saat jawaban server tiba. */
export interface KeadaanKirim {
  /** kunci isian anak ini yang masih menunggu di antrean (lebih baru dari yang dijawab) */
  antre: ReadonlySet<string>;
  /** kunci bidang yang sedang difokus guru, null bila tidak ada */
  fokus: string | null;
  /** nilai terakhir yang dipastikan server sebelum jawaban ini */
  tersimpan: NilaiIsian;
}

export interface SesudahKirimIsian {
  layar: PembaruanLayar;
  tersimpan: NilaiIsian;
  ditolak: IsianDitolak[];
  /** kunci bidang yang dilewati karena sedang difokus; dipasang saat fokus lepas */
  ditunda: string[];
}

/** Menulis `nilai` ke tempat yang sesuai jenis jawabannya. */
function tulis(sasaran: PembaruanLayar, h: IsianHasil, nilai: number | RatingTumbuh | null): void {
  if (h.jenis === "ukuran") sasaran.ukuran[h.bidang] = nilai as number | null;
  else sasaran.rating[h.nodeId] = nilai as RatingTumbuh | null;
}

function baca(sumber: NilaiIsian, h: IsianHasil): number | RatingTumbuh | null {
  return h.jenis === "ukuran" ? sumber.ukuran[h.bidang] : (sumber.rating[h.nodeId] ?? null);
}

/**
 * Menerjemahkan jawaban server menjadi nilai layar (padanan `nilaiLayarDariHasil` ceklis).
 *
 * - `tersimpan`: nilainya memang yang sekarang berlaku; layar TIDAK ditulis ulang. Ketikan "18.4"
 *   tidak boleh berubah sendiri jadi "18,4" selagi guru mengetik.
 * - `usang`: kalah dari nilai yang lebih baru di server, jadi layar memakai nilai server.
 * - `ditolak`: tidak boleh diubah (anak keluar, nilai tidak sah), jadi layar kembali ke nilai
 *   terakhir yang tersimpan dan alasannya disebut.
 *
 * Bidang yang masih punya perubahan lebih baru di antrean DILEWATI. Bidang yang sedang difokus
 * juga dilewati, tetapi DITUNDA, bukan dibuang: pemanggil memasangnya saat fokus lepas bila guru
 * tidak mengubahnya lagi. Jawaban untuk anak lain diabaikan (satu kiriman memuat banyak anak).
 */
export function isianSesudahHasil(
  hasil: readonly IsianHasil[],
  enrollmentId: string,
  keadaan: KeadaanKirim,
): SesudahKirimIsian {
  const tersimpan: NilaiIsian = { ukuran: { ...keadaan.tersimpan.ukuran }, rating: { ...keadaan.tersimpan.rating } };
  const layar: PembaruanLayar = { ukuran: {}, rating: {} };
  const ditolak: IsianDitolak[] = [];
  const ditunda: string[] = [];

  for (const h of hasil) {
    if (h.enrollmentId !== enrollmentId) continue;
    const kunci = h.jenis === "ukuran" ? kunciUkuran(h.bidang) : kunciTumbuh(h.nodeId);
    const nilaiServer = h.jenis === "ukuran" ? h.nilai : h.rating;

    if (h.status === "tersimpan") {
      tulis(tersimpan, h, nilaiServer);
      continue;
    }

    let sasaran: number | RatingTumbuh | null;
    if (h.status === "usang") {
      tulis(tersimpan, h, nilaiServer);
      sasaran = nilaiServer;
    } else {
      ditolak.push({ enrollmentId, kunci, alasan: h.alasan ?? "anak_bukan_kelas_ini" });
      sasaran = baca(tersimpan, h);
    }

    if (keadaan.antre.has(kunci)) continue;
    if (h.jenis === "ukuran" && keadaan.fokus === kunci) {
      ditunda.push(kunci);
      continue;
    }
    tulis(layar, h, sasaran);
  }

  return { layar, tersimpan, ditolak, ditunda };
}

/**
 * Hitungan tab "Data semester": berat, tinggi, dan lingkar kepala yang terisi ditambah butir tumbuh
 * kembang yang sudah dinilai, dari seluruh butir yang ada (Rancangan L06-1 keputusan 12).
 * Ketidakhadiran tidak dihitung: kosong dibaca 0, jadi "belum diisi" tidak berarti apa-apa di sana.
 */
export function hitungDataSemester(nilai: NilaiIsian, butirId: readonly string[]): { terisi: number; total: number } {
  const ukuranTerisi = BIDANG_BADAN.filter((b) => nilai.ukuran[b] !== null).length;
  const butirTerisi = butirId.filter((id) => (nilai.rating[id] ?? null) !== null).length;
  return { terisi: ukuranTerisi + butirTerisi, total: BIDANG_BADAN.length + butirId.length };
}

/** Keadaan simpan untuk kiriman yang gagal: "luring" hanya jujur bila isian selamat di perangkat. */
export function keadaanSaatGagal(jenis: "perangkat" | "memori", sebab: "luring" | "gagal"): KeadaanSimpan {
  return sebab === "luring" && jenis === "perangkat" ? "luring" : "gagal";
}

const BOBOT_KEADAAN: Record<KeadaanSimpan, number> = { tersimpan: 0, menyimpan: 1, luring: 2, gagal: 3 };

/** Satu StatusSimpan untuk banyak pengirim: gagal > luring > menyimpan > tersimpan (syarat UI 5). */
export function keadaanTerberat(...daftar: KeadaanSimpan[]): KeadaanSimpan {
  return daftar.reduce<KeadaanSimpan>((a, b) => (BOBOT_KEADAAN[b] > BOBOT_KEADAAN[a] ? b : a), "tersimpan");
}
