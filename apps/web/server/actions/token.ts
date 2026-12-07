"use server";

import {
  aktifkanToken,
  batalkanToken,
  buatToken,
  cekToken,
  tambahKuota,
  type HasilAktivasi,
  type HasilCekToken,
  type InputAktifkanToken,
  type InputBuatToken,
  type TokenBaru,
} from "@/server/layanan/token";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action token dan kuota (PRD bagian "API dan server actions").
 * Pembungkus tipis: konteks diambil dari sesi, lalu layanan memeriksa authorize, memvalidasi
 * Zod, menulis log audit, dan mengembalikan hasil berformat standar.
 *
 * Layar M0/M6 memakai `cekTokenAction` dan `aktifkanTokenAction` (tanpa sesi).
 * Dasbor pengelola (langkah 11) memakai `buatTokenAction`, `batalkanTokenAction`, `tambahKuotaAction`.
 */

export async function cekTokenAction(input: { kode: string }): Promise<Hasil<HasilCekToken>> {
  return cekToken(input);
}

export async function aktifkanTokenAction(input: InputAktifkanToken): Promise<Hasil<HasilAktivasi>> {
  return aktifkanToken(input);
}

export async function buatTokenAction(input: InputBuatToken): Promise<Hasil<TokenBaru>> {
  return buatToken(await konteksSesi(), input);
}

export async function batalkanTokenAction(input: { tokenId: string }): Promise<Hasil<{ id: string }>> {
  return batalkanToken(await konteksSesi(), input);
}

export async function tambahKuotaAction(input: {
  institutionId: string;
  jumlah: number;
  catatan?: string;
}): Promise<Hasil<{ total: number; sisa: number }>> {
  return tambahKuota(await konteksSesi(), input);
}
