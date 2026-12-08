"use client";

import { useId } from "react";
import { cn } from "@/lib/cn";

/**
 * Pilihan berbentuk segmen (dua sampai empat opsi) dengan RADIO ASLI di dalamnya.
 *
 * Kapan dipakai: pilihan bebas yang jumlahnya sedikit dan saling meniadakan, mis. ukuran kertas
 * A4/F4 dan cara cetak satu sisi/bolak-balik di A7, tumbuh kembang K/C/B, jenis kelamin. Bentuknya
 * sama dengan segmen ButirCeklisHP (Ceklis.tsx): tepi 1,5px garis-kontrol, opsi terpilih bg-map
 * dengan teks putih tebal, tinggi sentuh min-h-sentuh.
 *
 * BUKAN untuk KM/SM/K di tabel ceklis (itu BarisCeklis/ButirCeklisHP) dan bukan untuk pilihan
 * banyak (itu BidangCentang). Di HP label ada di atas segmen; di laptop label di kiri dengan lebar
 * tetap supaya beberapa segmen yang bertumpuk rata.
 */
export interface OpsiSegmen {
  nilai: string;
  label: string;
}

export function PilihSegmen({
  label,
  bantuan,
  galat,
  opsi,
  nilai,
  onPilih,
  name,
  disabled,
}: {
  label: string;
  bantuan?: string;
  /** pesan galat di bawah segmen; segmennya diberi tepi bahaya dan aria-invalid */
  galat?: string;
  opsi: OpsiSegmen[];
  /** nilai terpilih; null = belum ada yang dipilih */
  nilai: string | null;
  onPilih: (nilai: string) => void;
  /** nama grup radio, unik per segmen dalam satu halaman */
  name: string;
  disabled?: boolean;
}) {
  const id = useId();
  const idLabel = `${id}-label`;
  const idBantuan = `${id}-bantuan`;
  const idGalat = `${id}-galat`;
  const diterangkan = [bantuan && idBantuan, galat && idGalat].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1 lg:flex-row lg:items-start lg:gap-4">
      <div className="flex flex-col gap-0.5 lg:w-56 lg:shrink-0 lg:pt-2.5">
        <span id={idLabel} className="font-semibold">
          {label}
        </span>
        {bantuan && (
          <p id={idBantuan} className="text-kecil text-tinta-redup">
            {bantuan}
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          role="radiogroup"
          aria-labelledby={idLabel}
          aria-describedby={diterangkan}
          aria-invalid={galat ? true : undefined}
          className={cn(
            "flex overflow-hidden rounded-sedang border-[1.5px] bg-kertas",
            galat ? "border-bahaya" : "border-garis-kontrol",
          )}
        >
          {opsi.map((o, i) => (
            <label key={o.nilai} className={cn("relative flex-1", i > 0 && "border-l-[1.5px] border-garis-kontrol")}>
              <input
                type="radio"
                name={name}
                value={o.nilai}
                checked={nilai === o.nilai}
                onChange={() => onPilih(o.nilai)}
                disabled={disabled}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "grid min-h-sentuh place-items-center bg-kertas px-3 text-isi font-medium text-tinta",
                  "peer-checked:bg-map peer-checked:font-bold peer-checked:text-putih",
                  "peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-4 peer-focus-visible:outline-pita",
                  "peer-disabled:opacity-45",
                )}
              >
                {o.label}
              </span>
            </label>
          ))}
        </div>
        {galat && (
          <p id={idGalat} role="alert" className="text-kecil font-semibold text-bahaya">
            {galat}
          </p>
        )}
      </div>
    </div>
  );
}
