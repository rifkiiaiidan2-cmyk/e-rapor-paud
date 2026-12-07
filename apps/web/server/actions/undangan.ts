"use server";

import { terimaUndangan, undangGuru, type HasilUndangan } from "@/server/layanan/undangan";
import { type Hasil } from "@/server/galat";
import { konteksSesi } from "@/server/sesi";

/**
 * Server action undangan (PRD F01). Tautan undangan berlaku 7 hari.
 * `undangGuruAction` dipakai layar M2 (admin/kepala); `terimaUndanganAction` dipakai halaman
 * undangan setelah pengguna punya akun dengan email yang diundang.
 */

export async function undangGuruAction(input: { email: string; nama?: string }): Promise<Hasil<HasilUndangan>> {
  return undangGuru(await konteksSesi(), input);
}

export async function terimaUndanganAction(input: {
  invitationId: string;
}): Promise<Hasil<{ institutionId: string; peran: string }>> {
  return terimaUndangan(await konteksSesi(), input);
}
