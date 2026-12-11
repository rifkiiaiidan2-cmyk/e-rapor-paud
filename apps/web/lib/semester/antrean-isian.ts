import Dexie, { type Table } from "dexie";
import type { BidangUkuranSemester, RatingTumbuh } from "@/server/layanan/isian-semester";

/**
 * Antrean isian DATA SEMESTER di perangkat (Rancangan L06-1 misi 5): ukuran badan, ketidakhadiran,
 * dan tumbuh kembang. Bentuknya salinan antrean ceklis (lib/ceklis/antrean-perangkat.ts) dengan
 * satuan yang berbeda, dan sengaja BASIS DATA TERPISAH (`erapor-semester`): antrean ceklis yang
 * sudah teruji tidak disentuh sama sekali.
 *
 * Satuannya SATU ISIAN: satu bidang ukuran/hari, atau satu butir tumbuh kembang, milik satu anak di
 * satu kelas dan semester. Bukan satu baris anak, karena wali yang menimbang dan pendamping yang
 * mengisi kehadiran tidak boleh saling menimpa (keputusan 7). Aturan intinya sama dengan server
 * (server/layanan/isian-semester.ts) dan ceklis:
 *
 *   perubahan dengan `clientUpdatedAt` TERBESAR selalu menang, dan perubahan hanya dihapus dari
 *   antrean bila nilainya masih yang dikirim (waktu kirimnya DAN nilainya sama persis).
 *
 * Antrean dipisah per PEMILIK (`userId|institutionId`), supaya guru lain yang memakai HP yang sama
 * tidak melihat atau mengirim isian orang lain.
 *
 * IndexedDB tidak selalu bisa dipakai (mode privat, penyimpanan diblokir, peramban tua). Dalam
 * keadaan itu modul ini memberi antrean di MEMORI dengan antarmuka yang sama dan `jenis: "memori"`.
 * Antrean memori hilang begitu halaman ditutup, jadi layar wajib memperingatkan guru.
 *
 * Berkas ini TIDAK memuat React dan tidak menyentuh tampilan.
 */

/** Nama basis data bawaan, terpisah dari `erapor-ceklis`. */
const NAMA_DB_BAWAAN = "erapor-semester";

/** Versi skema Dexie. Naikkan bila bentuk tabel berubah (butuh migrasi `version(2)`). */
const VERSI_SKEMA = 1;

/** Nama tabel tunggal di basis data antrean. */
const TABEL = "isian";

/** Batas waktu membuka IndexedDB; penyimpanan yang "diblokir" bisa menggantung tanpa jawaban. */
const BATAS_BUKA_MS = 4000;

interface Dasar {
  classId: string;
  semesterId: string;
  enrollmentId: string;
  clientUpdatedAt: string;
}

/**
 * Satu isian yang menunggu dikirim. `ukuran`: `nilai` null = dikosongkan (hari tidak pernah null,
 * dikosongkan di layar = 0). `tumbuh`: `rating` null = dikosongkan.
 */
export type PerubahanIsian =
  | (Dasar & { jenis: "ukuran"; bidang: BidangUkuranSemester; nilai: number | null })
  | (Dasar & { jenis: "tumbuh"; nodeId: string; rating: RatingTumbuh | null });

/** Penyaring `ambil`: kelas dan/atau semester. Yang tidak diisi berarti semua. */
export interface SaringIsian {
  classId?: string;
  semesterId?: string;
}

/**
 * Antrean yang dipakai pengirim isian semester. Dua jenisnya berperilaku sama; `jenis` hanya
 * memberi tahu layar apakah isian selamat saat halaman ditutup.
 */
export interface AntreanIsian {
  readonly jenis: "perangkat" | "memori";
  /** Menyimpan satu perubahan. Yang lebih tua dari isi antrean diabaikan. */
  simpan(p: PerubahanIsian): Promise<void>;
  /** Perubahan milik pemilik ini, urut `clientUpdatedAt` naik, dipotong `batas` bila diisi. */
  ambil(saring?: SaringIsian, batas?: number): Promise<PerubahanIsian[]>;
  /** Menghapus perubahan yang sudah terkirim, hanya bila nilainya belum berubah lagi. */
  hapusTerkirim(daftar: readonly PerubahanIsian[]): Promise<void>;
  /** Jumlah seluruh perubahan milik pemilik ini (semua kelas dan semester). */
  hitung(): Promise<number>;
}

/**
 * Kunci bidang di dalam satu anak: "u:berat" untuk ukuran/hari, "t:<id butir>" untuk tumbuh
 * kembang. Awalan jenis mencegah id butir bertabrakan dengan nama bidang.
 */
export function kunciBidang(p: PerubahanIsian): string {
  return p.jenis === "ukuran" ? "u:" + p.bidang : "t:" + p.nodeId;
}

/** Kunci baris di IndexedDB: pemilik + kelas + semester + anak + kunci bidang. */
type Kunci = [string, string, string, string, string];

/** Bentuk baris yang benar-benar disimpan; `pemilik` dan `kunci` tidak pernah keluar lewat `ambil`. */
type BarisIsian = PerubahanIsian & { pemilik: string; kunci: string };

class BasisAntrean extends Dexie {
  isian!: Table<BarisIsian, Kunci>;

  constructor(nama: string) {
    super(nama);
    this.version(VERSI_SKEMA).stores({
      [TABEL]: "[pemilik+classId+semesterId+enrollmentId+kunci], pemilik",
    });
  }
}

/** Menyalin perubahan tanpa kolom tambahan, supaya pemanggil tidak bisa mengubah isi antrean. */
function salin(p: PerubahanIsian): PerubahanIsian {
  const dasar = {
    classId: p.classId,
    semesterId: p.semesterId,
    enrollmentId: p.enrollmentId,
    clientUpdatedAt: p.clientUpdatedAt,
  };
  return p.jenis === "ukuran"
    ? { ...dasar, jenis: "ukuran", bidang: p.bidang, nilai: p.nilai }
    : { ...dasar, jenis: "tumbuh", nodeId: p.nodeId, rating: p.rating };
}

/**
 * Apakah isi antrean masih PERSIS yang tadi dikirim (padanan T-046 ceklis): waktu SAMA belum
 * cukup, karena `simpan` menganggap waktu yang sama sebagai lebih baru (klik kedua pada milidetik
 * yang sama harus menang). Nilainya ikut dibandingkan.
 */
function masihYangDikirim(lama: PerubahanIsian, kirim: PerubahanIsian): boolean {
  if (lama.clientUpdatedAt !== kirim.clientUpdatedAt) return false;
  if (lama.jenis === "ukuran" && kirim.jenis === "ukuran") return lama.nilai === kirim.nilai;
  if (lama.jenis === "tumbuh" && kirim.jenis === "tumbuh") return lama.rating === kirim.rating;
  return false;
}

/** Kunci teks satu isian di dalam satu kelas dan semester (dipakai antrean memori dan urutan). */
function kunciTeks(p: PerubahanIsian): string {
  return `${p.classId}|${p.semesterId}|${p.enrollmentId}|${kunciBidang(p)}`;
}

function kunciBaris(pemilik: string, p: PerubahanIsian): Kunci {
  return [pemilik, p.classId, p.semesterId, p.enrollmentId, kunciBidang(p)];
}

function cocok(p: PerubahanIsian, saring: SaringIsian): boolean {
  if (saring.classId !== undefined && p.classId !== saring.classId) return false;
  if (saring.semesterId !== undefined && p.semesterId !== saring.semesterId) return false;
  return true;
}

/** Urut `clientUpdatedAt` naik; waktu yang sama diurutkan menurut kunci supaya tetap. */
function banding(a: PerubahanIsian, b: PerubahanIsian): number {
  if (a.clientUpdatedAt !== b.clientUpdatedAt) return a.clientUpdatedAt < b.clientUpdatedAt ? -1 : 1;
  const ka = kunciTeks(a);
  const kb = kunciTeks(b);
  if (ka === kb) return 0;
  return ka < kb ? -1 : 1;
}

function urutkan(daftar: readonly PerubahanIsian[], saring: SaringIsian, batas?: number): PerubahanIsian[] {
  const hasil = daftar
    .filter((p) => cocok(p, saring))
    .map(salin)
    .sort(banding);
  return batas === undefined ? hasil : hasil.slice(0, Math.max(0, batas));
}

class AntreanDexie implements AntreanIsian {
  readonly jenis = "perangkat" as const;

  constructor(
    private readonly basis: BasisAntrean,
    private readonly pemilik: string,
  ) {}

  async simpan(p: PerubahanIsian): Promise<void> {
    const kunci = kunciBaris(this.pemilik, p);
    const baris: BarisIsian = { ...salin(p), pemilik: this.pemilik, kunci: kunciBidang(p) };
    /* Baca-lalu-tulis dalam SATU transaksi: dua tab yang menyimpan isian yang sama tidak saling
       menimpa dengan nilai yang sudah basi. */
    await this.basis.transaction("rw", this.basis.isian, async () => {
      const lama = await this.basis.isian.get(kunci);
      if (lama !== undefined && lama.clientUpdatedAt > p.clientUpdatedAt) return;
      await this.basis.isian.put(baris);
    });
  }

  async ambil(saring: SaringIsian = {}, batas?: number): Promise<PerubahanIsian[]> {
    const baris = await this.basis.isian.where("pemilik").equals(this.pemilik).toArray();
    return urutkan(baris, saring, batas);
  }

  async hapusTerkirim(daftar: readonly PerubahanIsian[]): Promise<void> {
    if (daftar.length === 0) return;
    await this.basis.transaction("rw", this.basis.isian, async () => {
      for (const p of daftar) {
        const kunci = kunciBaris(this.pemilik, p);
        const lama = await this.basis.isian.get(kunci);
        if (lama === undefined) continue;
        if (!masihYangDikirim(lama, p)) continue;
        await this.basis.isian.delete(kunci);
      }
    });
  }

  hitung(): Promise<number> {
    return this.basis.isian.where("pemilik").equals(this.pemilik).count();
  }
}

/**
 * Gudang antrean memori, dipisah per nama basis data + pemilik. Beberapa pemanggil (layar +
 * pengirim) harus melihat antrean yang SAMA, sama seperti Dexie mengembalikan basis data yang sama
 * untuk nama yang sama.
 */
const gudangMemori = new Map<string, Map<string, PerubahanIsian>>();

function isiMemori(namaDb: string, pemilik: string): Map<string, PerubahanIsian> {
  const kunci = `${namaDb}|${pemilik}`;
  let isi = gudangMemori.get(kunci);
  if (isi === undefined) {
    isi = new Map<string, PerubahanIsian>();
    gudangMemori.set(kunci, isi);
  }
  return isi;
}

class AntreanMemori implements AntreanIsian {
  readonly jenis = "memori" as const;

  constructor(private readonly isi: Map<string, PerubahanIsian>) {}

  simpan(p: PerubahanIsian): Promise<void> {
    const kunci = kunciTeks(p);
    const lama = this.isi.get(kunci);
    /* Perubahan yang lebih tua tidak boleh menimpa yang lebih baru. */
    if (lama === undefined || lama.clientUpdatedAt <= p.clientUpdatedAt) this.isi.set(kunci, salin(p));
    return Promise.resolve();
  }

  ambil(saring: SaringIsian = {}, batas?: number): Promise<PerubahanIsian[]> {
    return Promise.resolve(urutkan([...this.isi.values()], saring, batas));
  }

  hapusTerkirim(daftar: readonly PerubahanIsian[]): Promise<void> {
    for (const p of daftar) {
      const kunci = kunciTeks(p);
      const lama = this.isi.get(kunci);
      if (lama === undefined || !masihYangDikirim(lama, p)) continue;
      this.isi.delete(kunci);
    }
    return Promise.resolve();
  }

  hitung(): Promise<number> {
    return Promise.resolve(this.isi.size);
  }
}

/** Menjalankan `kerja` dengan batas waktu; pekerjaannya sendiri tidak dibatalkan. */
async function denganBatasWaktu<T>(kerja: Promise<T>, ms: number): Promise<T> {
  let waktu: ReturnType<typeof setTimeout> | undefined;
  const batas = new Promise<never>((_, tolak) => {
    waktu = setTimeout(() => tolak(new Error("antrean isian tidak terbuka tepat waktu")), ms);
  });
  try {
    return await Promise.race([kerja, batas]);
  } finally {
    if (waktu !== undefined) clearTimeout(waktu);
  }
}

async function cobaAntreanPerangkat(namaDb: string, pemilik: string): Promise<AntreanIsian | null> {
  if (typeof indexedDB === "undefined") return null;
  const basis = new BasisAntrean(namaDb);
  const dibuka = basis.open();
  /* Bila batas waktu yang menang, penolakan yang datang belakangan tidak boleh jadi galat liar. */
  void dibuka.catch(() => {});
  try {
    await denganBatasWaktu(dibuka, BATAS_BUKA_MS);
    return new AntreanDexie(basis, pemilik);
  } catch {
    basis.close();
    return null;
  }
}

/**
 * Membuka antrean isian semester milik `pemilik` (`${userId}|${institutionId}`, sama dengan antrean
 * ceklis).
 *
 * `namaDb` hanya dipakai tes; `paksaMemori` memaksa cadangan di memori tanpa mencoba IndexedDB.
 */
export async function bukaAntreanIsian(
  pemilik: string,
  opsi: { namaDb?: string; paksaMemori?: boolean } = {},
): Promise<AntreanIsian> {
  const namaDb = opsi.namaDb ?? NAMA_DB_BAWAAN;
  if (opsi.paksaMemori !== true) {
    const perangkat = await cobaAntreanPerangkat(namaDb, pemilik);
    if (perangkat !== null) return perangkat;
  }
  return new AntreanMemori(isiMemori(namaDb, pemilik));
}
