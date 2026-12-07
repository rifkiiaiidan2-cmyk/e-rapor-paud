import { z } from "zod";
import { TEKS } from "@/messages/id";

/**
 * Bentuk berkas template kurikulum (F04, PRD bagian "Data template kurikulum").
 * Satu berkas JSON = satu versi template. Bentuknya mengikuti contoh di Spesifikasi teknis
 * supaya berkas transkripsi buku bisa dipakai apa adanya.
 *
 * Skema ini hanya memeriksa BENTUK (tipe, panjang, wajib isi). Aturan isi yang lebih dalam
 * (kode ganda, sub-elemen tanpa TP, jumlah TP per elemen) ada di lib/kurikulum/validasi.ts,
 * karena pesannya perlu menyebut letak masalahnya dalam bahasa Indonesia.
 */

const G = TEKS.kurikulum.galat;

/** Kode simpul: '1', 'A', 'I', atau nomor TP. */
const SkemaKode = z
  .string({ error: G.kodeKosong })
  .trim()
  .min(1, { message: G.kodeKosong })
  .max(20, { message: G.kodeKepanjangan });

/** Judul elemen, capaian, sub-elemen, dimensi, dan butir tumbuh kembang. */
const SkemaJudul = z
  .string({ error: G.judulKosong })
  .trim()
  .min(1, { message: G.judulKosong })
  .max(500, { message: G.judulKepanjangan });

/** Satu TP. Teksnya disalin apa adanya dari buku. */
const SkemaTp = z
  .string({ error: G.tpKosong })
  .trim()
  .min(1, { message: G.tpKosong })
  .max(500, { message: G.judulKepanjangan });

export const SkemaSubElemen = z.object({
  code: SkemaKode,
  title: SkemaJudul,
  objectives: z.array(SkemaTp).min(1, { message: G.subElemenTanpaTp }).max(80),
});

export const SkemaCapaian = z.object({
  code: SkemaKode,
  title: SkemaJudul,
  subelements: z.array(SkemaSubElemen).min(1, { message: G.elemenKosong }).max(40),
});

export const SkemaElemen = z.object({
  code: SkemaKode,
  title: SkemaJudul,
  outcomes: z.array(SkemaCapaian).min(1, { message: G.elemenKosong }).max(40),
});

export const SkemaKurikulum = z.object({
  /** kode berkas, mis. 'buku-lacp-paud-2025'; satu kode hanya boleh diimpor sekali */
  code: z
    .string({ error: G.kodeKosong })
    .trim()
    .min(1, { message: G.kodeKosong })
    .max(80, { message: G.kodeKepanjangan }),
  name: SkemaJudul,
  source_note: z.string().trim().max(500, { message: G.judulKepanjangan }).optional(),
  elements: z.array(SkemaElemen).min(1, { message: G.elemenKosong }).max(30),
  /** 8 dimensi profil lulusan */
  dimensions: z.array(SkemaJudul).min(1, { message: G.dimensiKosong }).max(40),
  /** 7 butir tumbuh kembang */
  growthItems: z.array(SkemaJudul).min(1, { message: G.butirKosong }).max(40),
});

export type Kurikulum = z.infer<typeof SkemaKurikulum>;
export type ElemenKurikulum = z.infer<typeof SkemaElemen>;
export type CapaianKurikulum = z.infer<typeof SkemaCapaian>;
export type SubElemenKurikulum = z.infer<typeof SkemaSubElemen>;

/** Batas ukuran berkas yang diterima layar impor (1 MB). */
export const BATAS_BERKAS = 1_048_576;
