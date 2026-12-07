import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Panel putih untuk layar masuk dan aktivasi (M0 sampai M5): tepi garis, latar kertas,
 * lebar mengikuti induk. Layar setelah masuk memakai Kerangka + KepalaLaptop/KepalaHP,
 * bukan panel ini.
 */
export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-4 rounded-sedang border border-garis bg-kertas p-5", className)}>{children}</div>;
}
