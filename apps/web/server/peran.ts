/**
 * Peran di e-Rapor PAUD (PRD bagian Multi-lembaga dan hak akses).
 *
 * Peran lembaga disimpan di kolom `member.role`, boleh lebih dari satu dipisah koma
 * (mis. "admin,kepala_satuan" untuk akun pertama hasil aktivasi token).
 * Super admin BUKAN peran lembaga: ia daftar email di variabel lingkungan SUPER_ADMIN_EMAILS.
 */
export const PERAN_LEMBAGA = ["admin", "kepala_satuan", "guru"] as const;

export type PeranLembaga = (typeof PERAN_LEMBAGA)[number];

/** Semua peran yang dikenal matriks hak akses, termasuk pengelola platform. */
export type Peran = PeranLembaga | "super_admin";

export const NAMA_PERAN: Record<Peran, string> = {
  super_admin: "Pengelola platform",
  admin: "Admin lembaga",
  kepala_satuan: "Kepala satuan",
  guru: "Guru kelas",
};

/** Memecah "admin, kepala_satuan" menjadi ["admin","kepala_satuan"], membuang yang tidak dikenal. */
export function bacaPeran(role: string | null | undefined): PeranLembaga[] {
  if (!role) return [];
  const dikenal = new Set<string>(PERAN_LEMBAGA);
  return role
    .split(",")
    .map((r) => r.trim())
    .filter((r): r is PeranLembaga => dikenal.has(r));
}

/** Menyusun nilai kolom member.role dari daftar peran, urut dan tanpa kembar. */
export function tulisPeran(peran: readonly PeranLembaga[]): string {
  const unik = PERAN_LEMBAGA.filter((p) => peran.includes(p));
  return unik.join(",");
}

/** Email super admin dari variabel lingkungan (dipisah koma), huruf kecil semua. */
export function daftarSuperAdmin(mentah = process.env.SUPER_ADMIN_EMAILS): string[] {
  return (mentah ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function apakahSuperAdmin(email: string | null | undefined, mentah?: string): boolean {
  if (!email) return false;
  return daftarSuperAdmin(mentah).includes(email.trim().toLowerCase());
}
