import type { PeranLembaga } from "./peran";

/**
 * Konteks pemanggil setiap server action. Dibangun dari sesi Better Auth (server/sesi.ts),
 * tidak pernah dari input klien. institutionId adalah lembaga aktif di sesi; semua kueri
 * disaring dengan nilai ini lewat scoped.ts.
 */
export interface Konteks {
  pengguna: {
    id: string;
    email: string;
    nama: string;
  } | null;
  /** peran di lembaga aktif, boleh lebih dari satu */
  peran: PeranLembaga[];
  /** email ada di SUPER_ADMIN_EMAILS; bukan peran lembaga */
  superAdmin: boolean;
  /** lembaga aktif; null bila sesi belum memilih lembaga */
  institutionId: string | null;
  /** id kelas yang ditugaskan kepada guru ini (langkah 4 mengisi dari class_teachers) */
  kelasGuru: string[];
}

export const KONTEKS_TAMU: Konteks = {
  pengguna: null,
  peran: [],
  superAdmin: false,
  institutionId: null,
  kelasGuru: [],
};

export function punyaSesi(ctx: Konteks): boolean {
  return ctx.pengguna !== null;
}
