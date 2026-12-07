import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Kartu isi di dalam halaman (bukan panel halaman): tepi garis, latar kertas, sudut sedang.
 *
 * Kapan dipakai: satu blok isi yang berdiri sendiri di tengah halaman dan perlu dibedakan dari
 * latar, mis. kartu wali kelas di A2. BUKAN untuk membungkus daftar anak (itu TabelData atau
 * GrupAnak) dan bukan untuk membungkus seluruh isi halaman (halaman memakai Kerangka).
 *
 * `kanan` = slot aksi di sisi kanan; di HP turun ke baris sendiri supaya teks tidak terjepit.
 */
export function KartuLembut({
  ikon,
  judul,
  keterangan,
  kanan,
  children,
}: {
  /** ikon lucide di kiri judul; disembunyikan di HP */
  ikon?: ReactNode;
  judul: ReactNode;
  keterangan?: ReactNode;
  kanan?: ReactNode;
  /** isi tambahan di bawah judul, mis. daftar kecil */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-sedang border border-garis bg-kertas p-4",
        Boolean(kanan) && "sm:flex-row sm:items-center sm:gap-4",
      )}
    >
      {ikon && <span className="hidden shrink-0 text-tinta-redup sm:block">{ikon}</span>}
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{judul}</p>
        {keterangan && <p className="text-kecil text-tinta-redup">{keterangan}</p>}
        {children}
      </div>
      {kanan && <div className="shrink-0">{kanan}</div>}
    </div>
  );
}
