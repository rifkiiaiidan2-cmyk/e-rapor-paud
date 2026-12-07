"use server";

import {
  pratinjauImporAnak,
  simpanImporAnak,
  unduhTemplatImporAnak,
  type HasilImpor,
  type InputPratinjauImporAnak,
  type InputSimpanImporAnak,
  type PratinjauImpor,
} from "@/server/layanan/impor";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";
import { TEKS } from "@/messages/id";

/**
 * Server action impor anak dari Excel (PRD importStudents, F02, F03, layar A4 dan A4-P).
 *
 * Berkas dikirim sebagai base64 dari klien dan dibaca DI MEMORI saja; tidak ada berkas yang
 * ditulis ke disk atau objek penyimpanan (MinIO belum ada, keputusan STATUS.md 2026-12-07).
 * Ukuran diperiksa di server sebelum diubah jadi Buffer, jadi berkas kebesaran tidak pernah
 * mengisi memori dua kali.
 *
 * Alur: unggah berkas + pilih kelas (A4) -> pratinjauImporAnakAction (membaca + validasi tiap
 * baris, TIDAK menulis) -> layar A4-P -> simpanImporAnakAction (satu transaksi).
 */

/** Panjang base64 dari 5 MB berkas biner, dengan sedikit kelonggaran. */
const BATAS_BASE64 = Math.ceil((5 * 1024 * 1024 * 4) / 3) + 1024;

export interface BerkasUnggahan {
  nama: string;
  /** isi berkas dalam base64; Server Action tidak menerima Buffer langsung */
  base64: string;
}

/** Galat berkas yang bisa dijawab VALIDATION; dilempar di dalam `uraiBerkas`. */
class GalatBerkasUnggahan extends Error {}

/** Mengubah unggahan base64 jadi byte, atau galat VALIDATION bila kosong/kebesaran. */
function uraiBerkas(berkas: BerkasUnggahan): Uint8Array {
  if (berkas.base64.length > BATAS_BASE64) {
    throw new GalatBerkasUnggahan(TEKS.imporAnak.galat.berkasKebesaran);
  }
  const isi = Buffer.from(berkas.base64, "base64");
  if (isi.length === 0) throw new GalatBerkasUnggahan(TEKS.imporAnak.galat.berkasKosong);
  return new Uint8Array(isi);
}

/** Langkah 1-2: membaca berkas di memori dan mengembalikan pratinjau. Tidak menulis apa pun. */
export async function pratinjauImporAnakAction(
  input: InputPratinjauImporAnak & { berkas: BerkasUnggahan },
): Promise<Hasil<PratinjauImpor>> {
  const { berkas, ...isi } = input;
  let byte: Uint8Array;
  try {
    byte = uraiBerkas(berkas);
  } catch (e) {
    if (e instanceof GalatBerkasUnggahan) {
      return { ok: false, code: "VALIDATION", message: e.message, fields: { berkas: e.message } };
    }
    throw e;
  }
  return pratinjauImporAnak(await konteksSesi(), { ...isi, namaBerkas: berkas.nama }, byte);
}

/** Langkah 3: menyimpan baris yang siap dalam satu transaksi. */
export async function simpanImporAnakAction(input: InputSimpanImporAnak): Promise<Hasil<HasilImpor>> {
  return simpanImporAnak(await konteksSesi(), input);
}

/**
 * Templat .xlsx. Dikembalikan sebagai base64 karena Server Action tidak bisa mengembalikan
 * berkas; layar A4 mengubahnya jadi blob dan memicu unduhan.
 */
export async function unduhTemplatImporAnakAction(): Promise<Hasil<{ namaBerkas: string; base64: string }>> {
  const hasil = await unduhTemplatImporAnak(await konteksSesi());
  if (!hasil.ok) return hasil;
  return {
    ok: true,
    data: {
      namaBerkas: hasil.data.namaBerkas,
      base64: Buffer.from(hasil.data.berkas).toString("base64"),
    },
  };
}
