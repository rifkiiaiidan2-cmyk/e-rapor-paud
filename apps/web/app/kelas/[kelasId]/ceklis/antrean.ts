import type { Tingkat } from "@/components/ui/Ceklis";
import type { PerubahanPerangkat } from "@/lib/ceklis/antrean-perangkat";

/**
 * Aturan antrean simpanan ceklis (Rancangan L05-3 keputusan 5, butir tinjauan T-045).
 *
 * Isinya fungsi MURNI, dipisah dari pengirim.ts supaya bisa dites tanpa React dan tanpa jam.
 * Sejak L05-4 misi 2 pengirim menyimpan ke antrean perangkat (lib/ceklis/antrean-perangkat.ts);
 * aturan di berkas ini tetap dipakai apa adanya, ditambah `timpaDenganAntrean` (nilai layar saat
 * dibuka) dan `kelompokkanKiriman` (satu permintaan = satu kelas + satu semester).
 *
 * Satu aturan yang dijaga semuanya: PERUBAHAN YANG LEBIH BARU SELALU MENANG. Layar menampilkan
 * klik terakhir guru, jadi hasil kiriman sebelumnya tidak boleh menimpa klik itu — baik saat
 * kiriman gagal (nilainya dikembalikan ke antrean) maupun saat server menjawab "usang"/"ditolak".
 */

/** Satu sel yang menunggu dikirim. `clientUpdatedAt` diisi saat guru mengeklik. */
export interface Perubahan {
  enrollmentId: string;
  nodeId: string;
  level: Tingkat | null;
  clientUpdatedAt: string;
}

/** Antrean perubahan yang belum terkirim; kuncinya `kunciSel`. */
export type Antrean = Map<string, Perubahan>;

/** Satu sel yang ditolak server, untuk Catatan bahaya di layar. */
export interface SelDitolak {
  enrollmentId: string;
  alasan: string;
}

/** Jawaban server untuk satu sel. Bentuknya sama dengan `SelCeklisHasil` di layanan ceklis. */
export interface HasilSel {
  enrollmentId: string;
  nodeId: string;
  status: "tersimpan" | "usang" | "ditolak";
  level: Tingkat | null;
  alasan: string | null;
}

/** Kunci satu sel: satu anak di satu TP. */
export function kunciSel(enrollmentId: string, nodeId: string): string {
  return `${enrollmentId}|${nodeId}`;
}

/**
 * Nilai layar saat dibuka: nilai server DITIMPA perubahan yang masih menunggu di antrean
 * perangkat (Rancangan L05-4 misi 2).
 *
 * Antrean perangkat bisa berisi klik yang belum sempat terkirim (sinyal putus, halaman ditutup).
 * Tanpa penimpaan ini, membuka layar menampilkan nilai server yang lebih lama dan guru melihat
 * isiannya "hilang" padahal masih ada di HP. Perubahan kelas atau semester LAIN diabaikan: antrean
 * satu pemilik bisa memuat beberapa kelas sekaligus, sedangkan layar hanya menampilkan satu.
 * Level null berarti sel dikosongkan, jadi layar juga harus kosong — bukan kembali ke nilai server.
 */
export function timpaDenganAntrean(
  awal: Record<string, Tingkat | null>,
  antre: readonly PerubahanPerangkat[],
  saring: { classId: string; semesterId: string },
): Record<string, Tingkat | null> {
  const hasil: Record<string, Tingkat | null> = { ...awal };
  for (const p of antre) {
    if (p.classId !== saring.classId || p.semesterId !== saring.semesterId) continue;
    hasil[kunciSel(p.enrollmentId, p.nodeId)] = p.level;
  }
  return hasil;
}

/** Sekumpulan sel yang dikirim dalam SATU permintaan: satu kelas dan satu semester. */
export interface KelompokKiriman {
  classId: string;
  semesterId: string;
  sel: PerubahanPerangkat[];
}

/**
 * Membagi isi antrean menjadi kiriman yang bisa diterima `simpanSelCeklisAction`: satu kelas, satu
 * semester, dan paling banyak `batas` sel per permintaan (Rancangan L05-4 keputusan 7).
 *
 * Urutan di dalam tiap kelompok dipertahankan (clientUpdatedAt naik), dan urutan kelompok mengikuti
 * kemunculan pertamanya, supaya kiriman yang lebih lama tidak didahulukan tanpa alasan.
 */
export function kelompokkanKiriman(daftar: readonly PerubahanPerangkat[], batas: number): KelompokKiriman[] {
  const perKelompok = Math.max(1, Math.floor(batas));
  const kelompok = new Map<string, KelompokKiriman>();
  for (const p of daftar) {
    const kunci = `${p.classId}|${p.semesterId}`;
    const ada = kelompok.get(kunci);
    if (ada) ada.sel.push(p);
    else kelompok.set(kunci, { classId: p.classId, semesterId: p.semesterId, sel: [p] });
  }

  const hasil: KelompokKiriman[] = [];
  for (const isi of kelompok.values()) {
    for (let i = 0; i < isi.sel.length; i += perKelompok) {
      hasil.push({ classId: isi.classId, semesterId: isi.semesterId, sel: isi.sel.slice(i, i + perKelompok) });
    }
  }
  return hasil;
}

/**
 * Mengembalikan sel yang gagal terkirim ke antrean.
 *
 * Sel yang SUDAH ada di antrean tidak ditimpa: guru bisa mengeklik sel yang sama selama kiriman
 * berjalan, dan klik itu yang harus dikirim — bukan nilai lama yang barusan gagal. Tanpa syarat
 * ini, layar menampilkan nilai baru sementara server menerima nilai lama (T-045a).
 */
export function kembalikanKeAntrean(antre: Antrean, kiriman: readonly (readonly [string, Perubahan])[]): void {
  for (const [kunci, perubahan] of kiriman) {
    if (!antre.has(kunci)) antre.set(kunci, perubahan);
  }
}

/** Nilai yang harus dipasang di layar sesudah satu kiriman dijawab server. */
export interface NilaiSesudahKirim {
  /** hanya sel yang nilainya diganti; sel dengan perubahan lebih baru TIDAK ada di sini */
  layar: Record<string, Tingkat | null>;
  /** nilai terakhir yang dipastikan server sesudah kiriman ini */
  tersimpan: Map<string, Tingkat | null>;
  /** sel yang ditolak, untuk Catatan bahaya */
  ditolak: SelDitolak[];
}

/**
 * Menerjemahkan jawaban server menjadi nilai layar.
 *
 * - `tersimpan`: nilai itu memang yang sekarang berlaku di server.
 * - `usang`: kiriman kalah dari nilai yang lebih baru di server, jadi layar memakai nilai server.
 * - `ditolak`: sel tidak boleh diubah (anak keluar, TP bukan kurikulum kelas ini), jadi layar
 *   dikembalikan ke nilai terakhir yang tersimpan dan alasannya disebut.
 *
 * Sel yang masih punya perubahan lebih baru di antrean DILEWATI: nilainya akan ditentukan oleh
 * kiriman berikutnya, dan menimpanya di layar berarti klik terakhir guru hilang dari mata (T-045b).
 * Nilai `tersimpan` tetap diperbarui, karena itulah yang dipakai bila kiriman berikutnya ditolak.
 */
export function nilaiLayarDariHasil(
  hasil: readonly HasilSel[],
  antre: ReadonlyMap<string, Perubahan>,
  tersimpan: ReadonlyMap<string, Tingkat | null>,
): NilaiSesudahKirim {
  const layar: Record<string, Tingkat | null> = {};
  const baru = new Map(tersimpan);
  const ditolak: SelDitolak[] = [];

  for (const sel of hasil) {
    const kunci = kunciSel(sel.enrollmentId, sel.nodeId);
    const adaYangLebihBaru = antre.has(kunci);

    if (sel.status === "usang") {
      baru.set(kunci, sel.level);
      if (!adaYangLebihBaru) layar[kunci] = sel.level;
      continue;
    }

    if (sel.status === "ditolak") {
      ditolak.push({ enrollmentId: sel.enrollmentId, alasan: sel.alasan ?? "anak_bukan_kelas_ini" });
      if (!adaYangLebihBaru) layar[kunci] = baru.get(kunci) ?? null;
      continue;
    }

    baru.set(kunci, sel.level);
  }

  return { layar, tersimpan: baru, ditolak };
}
