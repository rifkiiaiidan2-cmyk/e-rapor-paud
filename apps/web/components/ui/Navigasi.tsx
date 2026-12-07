import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, NotebookText, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export interface ItemMenu {
  href: string;
  label: string;
  ikon: LucideIcon;
  aktif?: boolean;
}

/**
 * Menu samping laptop (lebar >= 1024px). Navy, 232px. Dipakai semua peran kecuali orang tua.
 * Item menu per peran ada di docs/desain/DESIGN.md bagian Navigasi. Maksimal 7 item.
 */
export function NavSamping({
  lembaga,
  item,
  semester,
  pengguna,
  jabatan,
}: {
  lembaga: string;
  item: ItemMenu[];
  semester: string;
  pengguna: string;
  jabatan: string;
}) {
  return (
    <nav aria-label="Menu utama" className="hidden w-menu shrink-0 flex-col gap-1 bg-map px-3.5 py-5 text-map-teks lg:flex">
      <div className="mb-3 flex items-center gap-2.5 border-b border-map-garis px-2 pb-4">
        <NotebookText aria-hidden="true" className="size-7 text-putih" />
        <div className="min-w-0">
          <p className="text-judul-kecil font-bold text-putih">e-Rapor PAUD</p>
          <p className="truncate text-keterangan text-map-teks-redup">{lembaga}</p>
        </div>
      </div>
      {item.map(({ href, label, ikon: Ikon, aktif }) => (
        <Link
          key={href}
          href={href}
          aria-current={aktif ? "page" : undefined}
          className={cn(
            "flex min-h-sentuh items-center gap-2.5 rounded-sedang px-2.5",
            aktif ? "bg-map-aktif font-semibold text-putih" : "hover:bg-map-aktif hover:text-putih",
          )}
        >
          <Ikon aria-hidden="true" className="size-[18px]" />
          {label}
        </Link>
      ))}
      <div className="mt-auto border-t border-map-garis px-2.5 pt-3.5 text-keterangan">
        <p className="text-map-teks-redup">{semester}</p>
        <p className="mt-2 font-semibold text-putih">{pengguna}</p>
        <p className="text-map-teks-redup">{jabatan}</p>
      </div>
    </nav>
  );
}

/** Menu bawah HP (< 1024px). Maksimal 4 item, selalu ikon + teks. */
export function NavBawah({ item }: { item: ItemMenu[] }) {
  return (
    <nav
      aria-label="Menu utama"
      className="sticky bottom-0 grid border-t border-garis bg-kertas px-1 pb-[max(14px,env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
      style={{ gridTemplateColumns: `repeat(${item.length}, minmax(0, 1fr))` }}
    >
      {item.map(({ href, label, ikon: Ikon, aktif }) => (
        <Link
          key={href}
          href={href}
          aria-current={aktif ? "page" : undefined}
          className={cn(
            "flex min-h-sentuh-hp flex-col items-center justify-center gap-0.5 text-keterangan",
            aktif ? "font-bold text-map" : "text-tinta-redup",
          )}
        >
          <Ikon aria-hidden="true" className="size-[22px]" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Kepala layar di HP: navy, tombol kembali, judul, aksi opsional, dan slot di bawahnya (mis. TabBagian). */
export function KepalaHP({
  judul,
  sub,
  kembaliKe,
  labelKembali = "Kembali",
  aksi,
  children,
}: {
  judul: string;
  sub?: string;
  kembaliKe?: string;
  labelKembali?: string;
  aksi?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 flex flex-col gap-2.5 bg-map px-3 pb-3 pt-3.5 text-putih lg:hidden">
      <div className="flex items-center gap-1.5">
        {kembaliKe && (
          <Link href={kembaliKe} aria-label={labelKembali} className="grid size-sentuh place-items-center rounded-sedang">
            <ChevronLeft aria-hidden="true" className="size-[22px]" />
          </Link>
        )}
        <div className={cn("min-w-0 flex-1", !kembaliKe && "px-2")}>
          <h1 className="truncate text-judul-kecil font-bold">{judul}</h1>
          {sub && <p className="text-keterangan text-map-teks-redup">{sub}</p>}
        </div>
        {aksi}
      </div>
      {children}
    </header>
  );
}

/** Remah roti di laptop, untuk layar sedalam 2 tingkat atau lebih. Item terakhir = halaman ini. */
export function Remah({ item }: { item: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Lokasi" className="text-kecil text-tinta-redup">
      <ol className="flex flex-wrap items-center gap-1.5">
        {item.map((x, i) => (
          <li key={x.label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">/</span>}
            {x.href ? (
              <Link href={x.href} className="text-pita hover:text-map">{x.label}</Link>
            ) : (
              <span aria-current="page" className="text-tinta">{x.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Pindah ke anak sebelumnya/berikutnya di layar isi rapor. */
export function PindahAnak({ posisi, total, sebelumnya, berikutnya }: { posisi: number; total: number; sebelumnya?: string; berikutnya?: string }) {
  const kelas = "grid size-9 place-items-center rounded-sedang border border-garis-kontrol bg-kertas aria-disabled:opacity-45";
  return (
    <div className="flex items-center gap-2 text-kecil text-tinta-redup">
      {sebelumnya ? (
        <Link href={sebelumnya} aria-label="Anak sebelumnya" className={kelas}><ChevronLeft aria-hidden="true" className="size-4 text-tinta" /></Link>
      ) : (
        <span aria-disabled="true" className={kelas}><ChevronLeft aria-hidden="true" className="size-4" /></span>
      )}
      <span className="angka">Anak {posisi} dari {total}</span>
      {berikutnya ? (
        <Link href={berikutnya} aria-label="Anak berikutnya" className={kelas}><ChevronRight aria-hidden="true" className="size-4 text-tinta" /></Link>
      ) : (
        <span aria-disabled="true" className={kelas}><ChevronRight aria-hidden="true" className="size-4" /></span>
      )}
    </div>
  );
}
