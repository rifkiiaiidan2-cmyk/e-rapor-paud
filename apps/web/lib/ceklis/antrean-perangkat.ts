import Dexie, { type Table } from "dexie";
import type { Tingkat } from "@/components/ui/Ceklis";

/**
 * Antrean isian ceklis DI PERANGKAT (Rancangan L05-4 misi 1).
 *
 * Guru di kelas dengan sinyal naik-turun tetap bisa mengisi ceklis: setiap klik disimpan lebih dulu
 * di HP (IndexedDB lewat Dexie), lalu dikirim sendiri oleh pengirim saat sinyal kembali — juga bila
 * halaman sempat dimuat ulang. Aturan intinya sama dengan `app/kelas/[kelasId]/ceklis/antrean.ts`
 * dan server (L05-1):
 *
 *   perubahan dengan `clientUpdatedAt` TERBESAR selalu menang, dan perubahan hanya dihapus dari
 *   antrean bila nilainya masih yang dikirim (waktu kirimnya sama persis).
 *
 * Antrean dipisah per PEMILIK (`userId|institutionId`), supaya guru lain yang memakai HP yang sama
 * tidak melihat atau mengirim isian orang lain.
 *
 * IndexedDB tidak selalu bisa dipakai (mode privat, penyimpanan diblokir, peramban tua). Dalam
 * keadaan itu modul ini memberi antrean di MEMORI dengan antarmuka yang sama dan `jenis: "memori"`.
 * Antrean memori hilang begitu halaman ditutup, jadi layar wajib memperingatkan guru (lihat
 * keputusan 5 rancangan).
 *
 * Berkas ini TIDAK memuat React dan tidak menyentuh tampilan.
 */

/** Nama basis data bawaan. Satu basis data untuk semua guru; pemisahan lewat kolom `pemilik`. */
const NAMA_DB_BAWAAN = "erapor-ceklis";

/** Versi skema Dexie. Naikkan bila bentuk tabel berubah (butuh migrasi `version(2)`). */
const VERSI_SKEMA = 1;

/** Nama tabel tunggal di basis data antrean. */
const TABEL = "perubahan";

/**
 * Batas waktu membuka IndexedDB. Penyimpanan yang "diblokir" bisa menggantung tanpa jawaban
 * (bukan menolak), dan halaman tidak boleh ikut menggantung karena itu.
 */
const BATAS_BUKA_MS = 4000;

/** Satu sel ceklis yang menunggu dikirim: satu anak di satu TP pada satu kelas dan semester. */
export interface PerubahanPerangkat {
  classId: string;
  semesterId: string;
  enrollmentId: string;
  nodeId: string;
  level: Tingkat | null;
  clientUpdatedAt: string;
}

/** Penyaring `ambil`: kelas dan/atau semester. Yang tidak diisi berarti semua. */
export interface SaringPerubahan {
  classId?: string;
  semesterId?: string;
}

/**
 * Antrean yang dipakai pengirim ceklis. Dua jenisnya berperilaku sama; `jenis` hanya memberi tahu
 * layar apakah isian selamat saat halaman ditutup.
 */
export interface AntreanPerangkat {
  readonly jenis: "perangkat" | "memori";
  /** Menyimpan satu perubahan. Yang lebih tua dari isi antrean diabaikan. */
  simpan(p: PerubahanPerangkat): Promise<void>;
  /** Perubahan milik pemilik ini, urut `clientUpdatedAt` naik, dipotong `batas` bila diisi. */
  ambil(saring?: SaringPerubahan, batas?: number): Promise<PerubahanPerangkat[]>;
  /** Menghapus perubahan yang sudah terkirim — hanya bila nilainya belum berubah lagi. */
  hapusTerkirim(daftar: readonly PerubahanPerangkat[]): Promise<void>;
  /** Jumlah seluruh perubahan milik pemilik ini (semua kelas dan semester). */
  hitung(): Promise<number>;
}

/** Kunci baris di IndexedDB: pemilik + kelas + semester + anak + TP. */
type Kunci = [string, string, string, string, string];

/** Bentuk baris yang benar-benar disimpan; `pemilik` tidak pernah keluar lewat `ambil`. */
interface BarisPerubahan extends PerubahanPerangkat {
  pemilik: string;
}

class BasisAntrean extends Dexie {
  perubahan!: Table<BarisPerubahan, Kunci>;

  constructor(nama: string) {
    super(nama);
    this.version(VERSI_SKEMA).stores({
      [TABEL]: "[pemilik+classId+semesterId+enrollmentId+nodeId], pemilik",
    });
  }
}

/** Menyalin perubahan tanpa kolom tambahan, supaya pemanggil tidak bisa mengubah isi antrean. */
function salin(p: PerubahanPerangkat): PerubahanPerangkat {
  return {
    classId: p.classId,
    semesterId: p.semesterId,
    enrollmentId: p.enrollmentId,
    nodeId: p.nodeId,
    level: p.level,
    clientUpdatedAt: p.clientUpdatedAt,
  };
}

/**
 * Apakah isi antrean masih PERSIS yang tadi dikirim (butir tinjauan T-046).
 *
 * Membandingkan `clientUpdatedAt` saja tidak cukup: `simpan` menganggap waktu yang SAMA sebagai
 * lebih baru (klik kedua pada milidetik yang sama harus menang), jadi dua perubahan berbeda dengan
 * waktu yang sama bisa membuat yang TERBARU ikut terhapus ketika kiriman lamanya berhasil. Karena
 * itu nilainya ikut dibandingkan: hanya perubahan yang waktunya DAN nilainya sama yang dihapus.
 */
function masihYangDikirim(lama: PerubahanPerangkat, kirim: PerubahanPerangkat): boolean {
  return lama.clientUpdatedAt === kirim.clientUpdatedAt && lama.level === kirim.level;
}

/** Kunci teks satu sel di dalam satu kelas dan semester (dipakai antrean memori). */
function kunciTeks(p: PerubahanPerangkat): string {
  return `${p.classId}|${p.semesterId}|${p.enrollmentId}|${p.nodeId}`;
}

function kunciBaris(pemilik: string, p: PerubahanPerangkat): Kunci {
  return [pemilik, p.classId, p.semesterId, p.enrollmentId, p.nodeId];
}

function cocok(p: PerubahanPerangkat, saring: SaringPerubahan): boolean {
  if (saring.classId !== undefined && p.classId !== saring.classId) return false;
  if (saring.semesterId !== undefined && p.semesterId !== saring.semesterId) return false;
  return true;
}

/** Urut `clientUpdatedAt` naik; waktu yang sama diurutkan menurut kunci sel supaya tetap. */
function banding(a: PerubahanPerangkat, b: PerubahanPerangkat): number {
  if (a.clientUpdatedAt !== b.clientUpdatedAt) return a.clientUpdatedAt < b.clientUpdatedAt ? -1 : 1;
  const ka = kunciTeks(a);
  const kb = kunciTeks(b);
  if (ka === kb) return 0;
  return ka < kb ? -1 : 1;
}

function urutkan(daftar: PerubahanPerangkat[], saring: SaringPerubahan, batas?: number): PerubahanPerangkat[] {
  const hasil = daftar.filter((p) => cocok(p, saring)).sort(banding).map(salin);
  return batas === undefined ? hasil : hasil.slice(0, Math.max(0, batas));
}

class AntreanDexie implements AntreanPerangkat {
  readonly jenis = "perangkat" as const;

  constructor(
    private readonly basis: BasisAntrean,
    private readonly pemilik: string,
  ) {}

  async simpan(p: PerubahanPerangkat): Promise<void> {
    const kunci = kunciBaris(this.pemilik, p);
    const baris = { ...salin(p), pemilik: this.pemilik };
    /* Baca-lalu-tulis dalam SATU transaksi: dua tab yang menyimpan sel yang sama tidak saling
       menimpa dengan nilai yang sudah basi. */
    await this.basis.transaction("rw", this.basis.perubahan, async () => {
      const lama = await this.basis.perubahan.get(kunci);
      if (lama !== undefined && lama.clientUpdatedAt > p.clientUpdatedAt) return;
      await this.basis.perubahan.put(baris, kunci);
    });
  }

  async ambil(saring: SaringPerubahan = {}, batas?: number): Promise<PerubahanPerangkat[]> {
    const baris = await this.basis.perubahan.where("pemilik").equals(this.pemilik).toArray();
    return urutkan(baris, saring, batas);
  }

  async hapusTerkirim(daftar: readonly PerubahanPerangkat[]): Promise<void> {
    if (daftar.length === 0) return;
    await this.basis.transaction("rw", this.basis.perubahan, async () => {
      for (const p of daftar) {
        const kunci = kunciBaris(this.pemilik, p);
        const lama = await this.basis.perubahan.get(kunci);
        if (lama === undefined) continue;
        if (!masihYangDikirim(lama, p)) continue;
        await this.basis.perubahan.delete(kunci);
      }
    });
  }

  hitung(): Promise<number> {
    return this.basis.perubahan.where("pemilik").equals(this.pemilik).count();
  }
}

/**
 * Gudang antrean memori, dipisah per nama basis data + pemilik. Modul ini dipakai satu halaman,
 * dan beberapa pemanggil (layar + pengirim) harus melihat antrean yang SAMA — sama seperti Dexie
 * mengembalikan basis data yang sama untuk nama yang sama.
 */
const gudangMemori = new Map<string, Map<string, PerubahanPerangkat>>();

function isiMemori(namaDb: string, pemilik: string): Map<string, PerubahanPerangkat> {
  const kunci = `${namaDb}|${pemilik}`;
  let isi = gudangMemori.get(kunci);
  if (isi === undefined) {
    isi = new Map<string, PerubahanPerangkat>();
    gudangMemori.set(kunci, isi);
  }
  return isi;
}

class AntreanMemori implements AntreanPerangkat {
  readonly jenis = "memori" as const;

  constructor(private readonly isi: Map<string, PerubahanPerangkat>) {}

  simpan(p: PerubahanPerangkat): Promise<void> {
    const kunci = kunciTeks(p);
    const lama = this.isi.get(kunci);
    /* Perubahan yang lebih tua tidak boleh menimpa yang lebih baru (aturan inti L05-1/T-045). */
    if (lama === undefined || lama.clientUpdatedAt <= p.clientUpdatedAt) this.isi.set(kunci, salin(p));
    return Promise.resolve();
  }

  ambil(saring: SaringPerubahan = {}, batas?: number): Promise<PerubahanPerangkat[]> {
    return Promise.resolve(urutkan([...this.isi.values()], saring, batas));
  }

  hapusTerkirim(daftar: readonly PerubahanPerangkat[]): Promise<void> {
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
    waktu = setTimeout(() => tolak(new Error("antrean perangkat tidak terbuka tepat waktu")), ms);
  });
  try {
    return await Promise.race([kerja, batas]);
  } finally {
    if (waktu !== undefined) clearTimeout(waktu);
  }
}

async function cobaAntreanPerangkat(namaDb: string, pemilik: string): Promise<AntreanPerangkat | null> {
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
 * Membuka antrean ceklis milik `pemilik` (`${userId}|${institutionId}`).
 *
 * `namaDb` hanya dipakai tes (dan bila kelak perlu dua antrean terpisah); `paksaMemori` memaksa
 * cadangan di memori tanpa mencoba IndexedDB sama sekali.
 */
export async function bukaAntrean(
  pemilik: string,
  opsi: { namaDb?: string; paksaMemori?: boolean } = {},
): Promise<AntreanPerangkat> {
  const namaDb = opsi.namaDb ?? NAMA_DB_BAWAAN;
  if (opsi.paksaMemori !== true) {
    const perangkat = await cobaAntreanPerangkat(namaDb, pemilik);
    if (perangkat !== null) return perangkat;
  }
  return new AntreanMemori(isiMemori(namaDb, pemilik));
}
