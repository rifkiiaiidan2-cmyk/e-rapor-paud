/** Menggabungkan kelas Tailwind, membuang nilai kosong. */
export function cn(...kelas: Array<string | false | null | undefined>): string {
  return kelas.filter(Boolean).join(" ");
}
