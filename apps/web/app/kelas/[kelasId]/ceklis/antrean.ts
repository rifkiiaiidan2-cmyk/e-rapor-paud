import type { Tingkat } from "@/components/ui/Ceklis";

/**
 * Aturan antrean simpanan ceklis (Rancangan L05-3 keputusan 5, butir tinjauan T-045).
 *
 * Isinya fungsi MURNI, dipisah dari pengirim.ts supaya bisa dites tanpa React dan tanpa jam:
 * isi pengirim akan diganti antrean Dexie di L05-4, sedangkan aturan di berkas ini tetap dipakai.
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
