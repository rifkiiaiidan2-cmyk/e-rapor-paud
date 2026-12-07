/**
 * Bentuk galat standar seluruh server action (PRD bagian "API dan server actions"):
 *   { ok: false, code, message, fields? }
 * `message` berbahasa Indonesia dan boleh langsung ditampilkan. Teksnya ada di messages/id.ts.
 */
import { ZodError } from "zod";

export const KODE_GALAT = [
  "FORBIDDEN",
  "VALIDATION",
  "NOT_FOUND",
  "LOCKED",
  "DUPLICATE_PARAGRAPH",
  "QUOTA_EXCEEDED",
  "TOKEN_INVALID",
  "TOKEN_USED",
  "CONFLICT",
] as const;

export type KodeGalat = (typeof KODE_GALAT)[number];

export interface Galat {
  ok: false;
  code: KodeGalat;
  message: string;
  /** galat per bidang formulir: { namaBidang: pesan } */
  fields?: Record<string, string>;
}

export interface Sukses<T> {
  ok: true;
  data: T;
}

export type Hasil<T> = Sukses<T> | Galat;

export function galat(code: KodeGalat, message: string, fields?: Record<string, string>): Galat {
  return fields ? { ok: false, code, message, fields } : { ok: false, code, message };
}

export function sukses<T>(data: T): Sukses<T> {
  return { ok: true, data };
}

/** Melempar galat berformat standar; ditangkap `bungkus` agar jadi Hasil, bukan 500. */
export class GalatAksi extends Error {
  readonly galat: Galat;

  constructor(g: Galat) {
    super(g.message);
    this.name = "GalatAksi";
    this.galat = g;
  }
}

export function lempar(g: Galat): never {
  throw new GalatAksi(g);
}

/** Menjalankan isi aksi dan mengubah galat yang dikenal menjadi Hasil. */
export async function bungkus<T>(isi: () => Promise<T>): Promise<Hasil<T>> {
  try {
    return sukses(await isi());
  } catch (e) {
    if (e instanceof GalatAksi) return e.galat;
    /* Zod: jadikan VALIDATION dengan pesan per bidang, bukan galat 500. */
    if (e instanceof ZodError) {
      const fields: Record<string, string> = {};
      for (const i of e.issues) {
        const kunci = i.path.join(".") || "umum";
        if (!fields[kunci]) fields[kunci] = i.message;
      }
      const pertama = e.issues[0]?.message ?? "Isian belum lengkap.";
      return galat("VALIDATION", pertama, fields);
    }
    throw e;
  }
}
