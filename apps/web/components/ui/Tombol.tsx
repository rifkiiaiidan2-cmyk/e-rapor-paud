import { forwardRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Tombol. Satu layar hanya boleh punya SATU ragam "utama".
 * Label menyebut hasilnya: "Ajukan 14 rapor", bukan "Kirim" atau "Submit".
 */
type Ragam = "utama" | "kedua" | "diAtasMap" | "bahaya" | "teks";
type Ukuran = "normal" | "hp";

/**
 * Jangan menimpa warna tombol lewat className: di Tailwind yang menang adalah urutan CSS,
 * bukan urutan kelas, jadi hasilnya tidak pasti. Butuh tampilan lain? Tambah ragam di sini.
 */
const RAGAM: Record<Ragam, string> = {
  utama: "bg-pita text-putih hover:bg-pita-tekan",
  kedua: "bg-kertas text-tinta border border-garis-kontrol hover:border-tinta",
  /** tombol kedua di atas latar map (KepalaHP) */
  diAtasMap: "bg-transparan text-putih border border-map-kontrol hover:bg-map-aktif",
  bahaya: "bg-kertas text-bahaya border border-bahaya hover:bg-bahaya-muda",
  teks: "bg-transparan text-pita underline underline-offset-4 hover:text-map",
};

export interface TombolProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  ragam?: Ragam;
  /** "hp" = tinggi 48px untuk tombol di bilah bawah HP */
  ukuran?: Ukuran;
  /** Tampilkan putaran dan nonaktifkan tombol selama aksi berjalan */
  memuat?: boolean;
}

export const Tombol = forwardRef<HTMLButtonElement, TombolProps>(function Tombol(
  { ragam = "kedua", ukuran = "normal", memuat = false, disabled, type = "button", className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || memuat}
      aria-busy={memuat || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-sedang font-semibold transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-45",
        ragam === "teks" ? "min-h-sentuh px-1" : "px-4",
        ragam !== "teks" && (ukuran === "hp" ? "min-h-sentuh-hp" : "min-h-sentuh"),
        RAGAM[ragam],
        className,
      )}
      {...rest}
    >
      {memuat && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
      {children}
    </button>
  );
});
/**
 * Tautan yang tampil sebagai tombol (mis. "Aktifkan PAUD dengan token" di layar M0/M1).
 * Dipakai bila aksinya berpindah halaman, bukan menjalankan aksi; gayanya sama dengan Tombol
 * supaya target sentuh dan ragamnya tetap dari kit.
 */
export interface TautanTombolProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  ragam?: Exclude<Ragam, "teks">;
  ukuran?: Ukuran;
}

export function TautanTombol({ href, ragam = "kedua", ukuran = "normal", className, children, ...rest }: TautanTombolProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-sedang px-4 font-semibold transition-colors",
        ukuran === "hp" ? "min-h-sentuh-hp" : "min-h-sentuh",
        RAGAM[ragam],
        className,
      )}
      {...rest}
    >
      {children}
    </Link>
  );
}
