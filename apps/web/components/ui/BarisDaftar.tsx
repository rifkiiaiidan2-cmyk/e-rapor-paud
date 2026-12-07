import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Baris daftar admin di HP (DESIGN.md 7.8): judul tebal, kode kecil, satu baris ringkas
 * berisi angka penting, lalu slot tanda di kanan (mis. keadaan dengan ikon + kata).
 *
 * Pengganti TabelData di layar sempit supaya kolom terakhir tidak terpotong; TabelData
 * tetap dipakai di laptop. Dipakai P3 (daftar versi template kurikulum) dan layar daftar
 * admin lain yang butuh bentuk sama (token, lembaga, log).
 *
 * Baris ini berpindah halaman (href), jadi tanda panah kanan selalu ada. Bila aksinya bukan
 * berpindah halaman, pakai BarisPilihan atau tombol di dalam <li>.
 */
export function BarisDaftar({
  href,
  judul,
  kode,
  ringkas,
  tanda,
  terpilih,
}: {
  href: string;
  judul: string;
  /** keterangan pendek di bawah judul, mis. kode template */
  kode?: string;
  /** satu baris ringkas berisi angka, mis. "Versi 1 · 266 TP · 0 lembaga" */
  ringkas: string;
  /** slot kanan sebelum tanda panah, mis. keadaan aktif/arsip (ikon + kata) */
  tanda?: ReactNode;
  /** baris ini yang sedang dibuka (aria-current + latar pita muda) */
  terpilih?: boolean;
}) {
  return (
    <li className="border-b border-garis-muda last:border-b-0">
      <Link
        href={href}
        aria-current={terpilih ? "true" : undefined}
        className={cn("flex min-h-sentuh items-center gap-3 px-4 py-3", terpilih ? "bg-pita-muda" : "hover:bg-latar")}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="font-semibold">{judul}</span>
          {kode && <span className="text-keterangan text-tinta-redup">{kode}</span>}
          <span className="angka text-kecil text-tinta-redup">{ringkas}</span>
        </span>
        {tanda}
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-garis-kontrol" />
      </Link>
    </li>
  );
}
