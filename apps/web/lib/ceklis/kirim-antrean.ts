import { BATAS } from "@/lib/batas";
import { simpanSelCeklisAction } from "@/server/actions/ceklis";
import { kelompokkanKiriman, type HasilSel, type KelompokKiriman } from "@/app/kelas/[kelasId]/ceklis/antrean";
import type { AntreanPerangkat, SaringPerubahan } from "./antrean-perangkat";

/**
 * Pengiriman isi antrean ceklis ke server (Rancangan L05-4 misi 4).
 *
 * Sebelum misi 4 satu-satunya pengirim ada di layar G3 (app/kelas/[kelasId]/ceklis/pengirim.ts).
 * Sejak SinkronCeklis dipasang di tata letak /kelas, isi antrean juga dikirim dari halaman guru mana
 * pun, jadi bagian yang benar-benar menghubungi server DIPINDAH ke sini supaya keduanya memakai
 * fungsi yang sama. Perilakunya tidak berubah: pengelompokan per (kelas, semester), batas
 * `BATAS.selCeklisPerKirim` per permintaan, dan hanya sel yang dijawab `ok` yang dihapus dari
 * antrean (sel yang ditolak server = jawaban final, sel yang gagal karena jaringan tetap tinggal).
 *
 * Dua hal yang dijaga berkas ini:
 *
 *   1. SATU KIRIMAN SERENTAK PER TAB (kunci di tingkat modul). Pengirim G3 dan SinkronCeklis bisa
 *      menyala bersamaan (mis. event `online`), dan dua kiriman yang berjalan bersamaan bisa
 *      membaca isi antrean yang sama lalu mengirimkannya dua kali. Rantai promise di bawah membuat
 *      kiriman berikutnya menunggu kiriman sebelumnya selesai — termasuk pembacaan antrean oleh
 *      layar G3 saat dibuka (lihat `denganKunciKirim`).
 *
 *   2. Aturan "perubahan yang lebih baru selalu menang" tetap di antrean-perangkat.ts
 *      (`simpan`, `hapusTerkirim`): di sini tidak ada yang boleh menghapus sel yang sudah diklik
 *      ulang guru.
 *
 * Berkas ini tidak memuat React dan tidak menyentuh tampilan.
 */

/** Sebab satu kelompok gagal terkirim: jaringan putus, atau server menjawab `ok: false`. */
export type SebabGagalKirim = "luring" | "gagal";

/** Satu kelompok yang DITERIMA server, beserta jawabannya per sel. */
export interface HasilKelompok {
  kelompok: KelompokKiriman;
  jawaban: readonly HasilSel[];
}

/** Ringkasan satu kali kirim. */
export interface RingkasKirim {
  /** kelompok yang diterima server, urut kirim */
  terkirim: HasilKelompok[];
  /** sebab kegagalan PERTAMA; null bila semua kelompok terkirim */
  gagal: SebabGagalKirim | null;
  /** sisa perubahan yang cocok dengan penyaring sesudah kiriman (0 = antrean bersih) */
  sisa: number;
}

/** Pilihan tambahan satu kali kirim. */
export interface OpsiKirim {
  /** sel per permintaan; bawaan `BATAS.selCeklisPerKirim` */
  batas?: number;
  /** dipanggil sebelum tiap kelompok; false = berhenti (dipakai layar yang sudah ditutup) */
  bolehLanjut?: () => boolean;
  /** dipanggil sesudah satu kelompok diterima, untuk memperbarui nilai di layar */
  sesudahKelompok?: (hasil: HasilKelompok) => Promise<void> | void;
}

/**
 * Kunci kiriman satu tab.
 *
 * Satu rantai promise di tingkat modul: setiap pekerjaan menunggu pekerjaan sebelumnya selesai
 * (berhasil atau gagal), lalu berjalan sendiri. Rantainya tidak pernah menolak, supaya satu kiriman
 * yang gagal tidak menghentikan kiriman berikutnya.
 */
let rantaiKirim: Promise<void> = Promise.resolve();

export function denganKunciKirim<T>(kerja: () => Promise<T>): Promise<T> {
  const jalan = rantaiKirim.then(kerja);
  rantaiKirim = jalan.then(
    () => undefined,
    () => undefined,
  );
  return jalan;
}

/**
 * Mengirim SATU kelompok (satu kelas, satu semester). Tidak mengunci sendiri: pemanggilnya
 * `kirimSemuaTertunda` yang sudah memegang kunci.
 */
async function kirimKelompok(
  antrean: AntreanPerangkat,
  kelompok: KelompokKiriman,
): Promise<HasilKelompok | SebabGagalKirim> {
  let hasil;
  try {
    hasil = await simpanSelCeklisAction({
      classId: kelompok.classId,
      semesterId: kelompok.semesterId,
      sel: kelompok.sel.map((p) => ({
        enrollmentId: p.enrollmentId,
        nodeId: p.nodeId,
        level: p.level,
        clientUpdatedAt: p.clientUpdatedAt,
      })),
    });
  } catch {
    /* Jaringan putus: isian tetap di antrean dan dikirim saat sinyal kembali. */
    return "luring";
  }

  /* Ditolak seluruhnya (mis. FORBIDDEN): jangan dihapus, coba lagi nanti. */
  if (!hasil.ok) return "gagal";

  /* Dihapus hanya bila nilainya belum berubah lagi selama kiriman berjalan (T-046). */
  await antrean.hapusTerkirim(kelompok.sel);
  return { kelompok, jawaban: hasil.data.sel };
}

/**
 * Mengirim semua yang tertunda untuk `saring` (bawaan: SELURUH kelas dan semester milik pemilik
 * antrean), satu kelompok per permintaan.
 *
 * Dipakai layar G3 (`sesudahKelompok` memperbarui nilai di layar, `bolehLanjut` menghentikan
 * kiriman bila layarnya sudah ditutup) dan SinkronCeklis di tata letak /kelas (tanpa keduanya).
 */
export function kirimSemuaTertunda(
  antrean: AntreanPerangkat,
  saring: SaringPerubahan = {},
  opsi: OpsiKirim = {},
): Promise<RingkasKirim> {
  return denganKunciKirim(async () => {
    const batas = opsi.batas ?? BATAS.selCeklisPerKirim;
    const isi = await antrean.ambil(saring, batas);
    const terkirim: HasilKelompok[] = [];
    let gagal: SebabGagalKirim | null = null;

    for (const kelompok of kelompokkanKiriman(isi, batas)) {
      if (opsi.bolehLanjut !== undefined && !opsi.bolehLanjut()) break;

      const hasil = await kirimKelompok(antrean, kelompok);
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
