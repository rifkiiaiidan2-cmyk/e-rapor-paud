"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export interface Bagian {
  id: string;
  /** laptop: nama lengkap ("Agama dan Budi Pekerti"); HP: boleh nama pendek ("Agama") lewat labelPendek */
  label: string;
  labelPendek?: string;
  terisi: number;
  total: number;
}

/**
 * Tab bagian rapor satu anak: Agama, Jati Diri, Literasi, Kokurikuler, Data semester.
 * Hitungan "terisi/total" selalu tampil; bagian lengkap diberi ikon centang (bukan warna saja).
 * ragam "laptop" = garis bawah di atas latar terang; "hp" = chip bulat di dalam KepalaHP.
 * Panel isinya diberi id `panel-${id}` dan role="tabpanel" oleh pemanggil.
 */
export function TabBagian({
  bagian,
  aktif,
  onPilih,
  ragam = "laptop",
}: {
  bagian: Bagian[];
  aktif: string;
  onPilih: (id: string) => void;
  ragam?: "laptop" | "hp";
}) {
  const hp = ragam === "hp";
  return (
    <div
      role="tablist"
      aria-label="Bagian rapor"
      className={cn("flex", hp ? "relative gap-1.5 overflow-x-auto px-1" : "flex-wrap border-b border-garis")}
    >
      {bagian.map((b) => {
        const pilih = b.id === aktif;
        const lengkap = b.terisi >= b.total;
        return (
          <button
            key={b.id}
            type="button"
            role="tab"
            id={hp ? `tab-hp-${b.id}` : `tab-${b.id}`}
            aria-selected={pilih}
            aria-controls={`panel-${b.id}`}
            onClick={() => onPilih(b.id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap",
              hp
                ? cn("min-h-sentuh rounded-bulat px-3.5 text-kecil", pilih ? "bg-kertas font-bold text-map" : "border border-map-kontrol text-map-teks")
                : cn("-mb-px min-h-sentuh border-b-[3px] px-4", pilih ? "border-pita font-bold text-map" : "border-transparan text-tinta-redup hover:text-tinta"),
            )}
          >
            {hp ? b.labelPendek ?? b.label : b.label}
            <span
              className={cn(
                "angka inline-flex items-center gap-0.5 font-medium",
                lengkap ? (hp && !pilih ? "text-map-teks" : "text-berhasil") : hp && !pilih ? "text-map-teks-redup" : "text-perhatian",
              )}
            >
              {lengkap && <Check aria-hidden="true" className="size-3.5" />}
              {b.terisi}/{b.total}
              <span className="sr-only">{lengkap ? " lengkap" : " terisi"}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
