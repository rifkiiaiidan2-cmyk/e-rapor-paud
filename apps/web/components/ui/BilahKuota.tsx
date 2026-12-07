import { cn } from "@/lib/cn";

/**
 * Bilah pemakaian kuota anak (A1, A4, keadaan X5): batang abu sepanjang 8px dengan bagian
 * terpakai berwarna pita. Angka terpakai, total, dan sisa ditulis di bawahnya sebagai teks,
 * jadi keadaannya tetap terbaca tanpa warna (DESIGN.md 10).
 *
 * Lebar bagian terpakai memakai flexGrow: nol bagian sisa, bukan width persen, supaya tidak
 * perlu atribut style di halaman.
 */
export function BilahKuota({
  terpakai,
  total,
  keterangan,
  habis = false,
}: {
  terpakai: number;
  total: number;
  /** kalimat di bawah batang, mis. "33 dari 40 anak terpakai · sisa 7" */
  keterangan: string;
  /** kuota habis: kalimatnya diberi warna perhatian DAN kata "habis" di teksnya */
  habis?: boolean;
}) {
  const sisa = Math.max(0, total - terpakai);
  return (
    <div className="flex min-w-64 flex-1 flex-col gap-1">
      <div aria-hidden="true" className="flex h-2 overflow-hidden rounded-kecil bg-garis-muda">
        {terpakai > 0 && <span className="bg-pita" style={{ flexGrow: terpakai }} />}
        {sisa > 0 && <span className="bg-garis-muda" style={{ flexGrow: sisa }} />}
      </div>
      <p className={cn("angka text-kecil", habis ? "font-semibold text-perhatian" : "text-tinta-redup")}>{keterangan}</p>
    </div>
  );
}
