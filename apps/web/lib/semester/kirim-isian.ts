import { BATAS } from "@/lib/batas";
import type { Hasil } from "@/server/galat";
import type { InputSimpanIsianSemester, IsianHasil } from "@/server/layanan/isian-semester";
import type { AntreanIsian, PerubahanIsian, SaringIsian } from "./antrean-isian";

/**
 * Pengiriman isi antrean isian semester ke server (Rancangan L06-1 misi 6).
 *
 * Padanan lib/ceklis/kirim-antrean.ts dengan satu beda: penghubung ke server DISUNTIKKAN
 * (`kirim`), tidak diimpor. Pemakaian nyata memberi `simpanIsianSemesterAction`; tes memberi
 * fungsi palsu, jadi berkas ini bisa diuji tanpa menarik rantai server action ke tes unit.
 *
 * Aturan yang dijaga:
 *
 *   1. SATU KIRIMAN SERENTAK PER TAB (kunci di tingkat modul, terpisah dari kunci antrean ceklis
 *      karena antreannya pun terpisah). Dua pemicu yang berdekatan (event `online`, pewaktu layar,
 *      Sinkron di tata letak) tidak boleh mengirim isian yang sama dua kali.
 *   2. Isian hanya dihapus dari antrean bila server MENERIMA kirimannya (`ok`), dan hanya bila
 *      nilainya belum berubah lagi selama kiriman berjalan (aturan ada di `hapusTerkirim`). Isian
 *      yang DITOLAK server per isian (anak keluar, nilai tidak sah) adalah jawaban final dan ikut
 *      terhapus; kiriman yang gagal karena jaringan atau ditolak seluruhnya tetap tinggal.
 *
 * Berkas ini tidak memuat React dan tidak menyentuh tampilan.
 */

/** Sebab satu kelompok gagal terkirim: jaringan putus, atau server menjawab `ok: false`. */
export type SebabGagalKirim = "luring" | "gagal";

/** Satu kiriman: satu kelas, satu semester, paling banyak `batas` isian. */
export interface KelompokIsian {
  classId: string;
  semesterId: string;
  isian: PerubahanIsian[];
}

/** Satu kelompok yang DITERIMA server, beserta jawabannya per isian (urutan sama dengan kiriman). */
export interface HasilKelompokIsian {
  kelompok: KelompokIsian;
  jawaban: readonly IsianHasil[];
}

/** Ringkasan satu kali kirim. */
export interface RingkasKirimIsian {
  /** kelompok yang diterima server, urut kirim */
  terkirim: HasilKelompokIsian[];
  /** sebab kegagalan PERTAMA; null bila semua kelompok terkirim */
  gagal: SebabGagalKirim | null;
  /** sisa perubahan yang cocok dengan penyaring sesudah kiriman (0 = antrean bersih) */
  sisa: number;
}

/** Penghubung ke server; pada pemakaian nyata `simpanIsianSemesterAction`. */
export type PengirimServer = (input: InputSimpanIsianSemester) => Promise<Hasil<{ isian: IsianHasil[] }>>;

/** Pilihan tambahan satu kali kirim. */
export interface OpsiKirimIsian {
  /** isian per permintaan; bawaan `BATAS.selCeklisPerKirim` (sama dengan batas server) */
  batas?: number;
  /** dipanggil sebelum tiap kelompok; false = berhenti (dipakai layar yang sudah ditutup) */
  bolehLanjut?: () => boolean;
  /** dipanggil sesudah satu kelompok diterima, untuk memperbarui nilai di layar */
  sesudahKelompok?: (hasil: HasilKelompokIsian) => Promise<void> | void;
}

/**
 * Kunci kiriman satu tab: rantai promise di tingkat modul; tiap pekerjaan menunggu pekerjaan
 * sebelumnya selesai (berhasil atau gagal). Rantainya tidak pernah menolak, supaya satu kiriman
 * yang gagal tidak menghentikan kiriman berikutnya.
 */
let rantaiKirim: Promise<void> = Promise.resolve();

export function denganKunciKirimIsian<T>(kerja: () => Promise<T>): Promise<T> {
  const jalan = rantaiKirim.then(kerja);
  rantaiKirim = jalan.then(
    () => undefined,
    () => undefined,
  );
  return jalan;
}

/**
 * Membagi isi antrean menjadi kiriman yang bisa diterima server: satu kelas, satu semester, paling
 * banyak `batas` isian. Urutan di dalam tiap kelompok dipertahankan (clientUpdatedAt naik), dan
 * urutan kelompok mengikuti kemunculan pertamanya.
 */
export function kelompokkanIsian(daftar: readonly PerubahanIsian[], batas: number): KelompokIsian[] {
  const perKelompok = Math.max(1, Math.floor(batas));
  const kelompok = new Map<string, KelompokIsian>();
  for (const p of daftar) {
    const kunci = `${p.classId}|${p.semesterId}`;
    const ada = kelompok.get(kunci);
    if (ada) ada.isian.push(p);
    else kelompok.set(kunci, { classId: p.classId, semesterId: p.semesterId, isian: [p] });
  }

  const hasil: KelompokIsian[] = [];
  for (const isi of kelompok.values()) {
    for (let i = 0; i < isi.isian.length; i += perKelompok) {
      hasil.push({ classId: isi.classId, semesterId: isi.semesterId, isian: isi.isian.slice(i, i + perKelompok) });
    }
  }
  return hasil;
}

/** Bentuk masukan server untuk satu kelompok. */
export function keInputServer(kelompok: KelompokIsian): InputSimpanIsianSemester {
  return {
    classId: kelompok.classId,
    semesterId: kelompok.semesterId,
    isian: kelompok.isian.map((p) =>
      p.jenis === "ukuran"
        ? { jenis: "ukuran", enrollmentId: p.enrollmentId, bidang: p.bidang, nilai: p.nilai, clientUpdatedAt: p.clientUpdatedAt }
        : { jenis: "tumbuh", enrollmentId: p.enrollmentId, nodeId: p.nodeId, rating: p.rating, clientUpdatedAt: p.clientUpdatedAt },
    ),
  };
}

/** Mengirim SATU kelompok. Tidak mengunci sendiri: pemanggilnya `kirimSemuaIsian` sudah memegang kunci. */
async function kirimKelompok(
  antrean: AntreanIsian,
  kirim: PengirimServer,
  kelompok: KelompokIsian,
): Promise<HasilKelompokIsian | SebabGagalKirim> {
  let hasil: Hasil<{ isian: IsianHasil[] }>;
  try {
    hasil = await kirim(keInputServer(kelompok));
  } catch {
    /* Jaringan putus: isian tetap di antrean dan dikirim saat sinyal kembali. */
    return "luring";
  }

  /* Ditolak seluruhnya (mis. FORBIDDEN): jangan dihapus, coba lagi nanti. */
  if (!hasil.ok) return "gagal";

  /* Dihapus hanya bila nilainya belum berubah lagi selama kiriman berjalan. */
  await antrean.hapusTerkirim(kelompok.isian);
  return { kelompok, jawaban: hasil.data.isian };
}

/**
 * Mengirim semua yang tertunda untuk `saring` (bawaan: SELURUH kelas dan semester milik pemilik
 * antrean), satu kelompok per permintaan. Kelompok yang gagal tidak menghentikan kelompok lain.
 */
export function kirimSemuaIsian(
  antrean: AntreanIsian,
  kirim: PengirimServer,
  saring: SaringIsian = {},
  opsi: OpsiKirimIsian = {},
): Promise<RingkasKirimIsian> {
  return denganKunciKirimIsian(async () => {
    const batas = opsi.batas ?? BATAS.selCeklisPerKirim;
    const isi = await antrean.ambil(saring, batas);
    const terkirim: HasilKelompokIsian[] = [];
    let gagal: SebabGagalKirim | null = null;

    for (const kelompok of kelompokkanIsian(isi, batas)) {
      if (opsi.bolehLanjut !== undefined && !opsi.bolehLanjut()) break;

      const hasil = await kirimKelompok(antrean, kirim, kelompok);
      if (typeof hasil === "string") {
        gagal ??= hasil;
        continue;
      }

      terkirim.push(hasil);
      if (opsi.sesudahKelompok !== undefined) await opsi.sesudahKelompok(hasil);
    }

    /* Sisa dihitung TANPA batas: yang menentukan "masih ada yang tertunda" adalah seluruh isi. */
    const sisa = (await antrean.ambil(saring)).length;
    return { terkirim, gagal, sisa };
  });
}
