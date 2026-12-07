import type { ReactNode } from "react";
import { NotebookText } from "lucide-react";

/**
 * Kerangka layar masuk dan aktivasi (M0 sampai M5): latar halaman, lambang di tengah atas,
 * lalu panel yang lebarnya diatur tiap halaman (max-w-sm, atau max-w-xl untuk isian data PAUD).
 * Layar setelah masuk memakai Kerangka per peran, bukan tata letak ini.
 */
export default function LayoutMasuk({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-latar px-4 py-8">
      <div className="flex items-center gap-2.5">
        <NotebookText aria-hidden="true" className="size-7 text-map" />
        <p className="text-judul-kecil font-bold text-map">e-Rapor PAUD</p>
      </div>
      {children}
    </div>
  );
}
