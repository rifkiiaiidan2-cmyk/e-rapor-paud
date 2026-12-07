import Link from "next/link";
import { ChevronRight } from "lucide-react";

/**
 * Baris pilihan lebar penuh: judul, keterangan, dan tanda panah ke kanan.
 * Dipakai untuk memilih peran/lembaga (M4) dan pilihan lain yang berpindah halaman.
 * Bila aksinya bukan berpindah halaman, pakai tombol di dalam <li> dan beri gaya yang sama.
 */
export function BarisPilihan({
  judul,
  keterangan,
  href,
  onClick,
  memuat,
}: {
  judul: string;
  keterangan: string;
  /** tujuan bila baris ini berpindah halaman */
  href?: string;
  /** aksi di tempat, dipakai bila tidak berpindah halaman */
  onClick?: () => void;
  memuat?: boolean;
}) {
  const kelas =
    "flex min-h-sentuh w-full items-center gap-3 rounded-sedang border border-garis-kontrol bg-kertas px-3.5 py-2.5 text-left hover:border-tinta";
  const isi = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{judul}</span>
        <span className="block text-kecil text-tinta-redup">{keterangan}</span>
      </span>
      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-garis-kontrol" />
    </>
  );

  if (href) {
    return (
      <Link href={href} className={kelas}>
        {isi}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-busy={memuat || undefined} className={kelas}>
      {isi}
    </button>
  );
}
