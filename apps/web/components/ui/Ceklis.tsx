"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Komponen ceklis TP. Skala dari buku rapor: KM, SM, K.
 * Laptop: <TabelCeklis> + <PitaSubElemen> + <BarisCeklis> (kolom KM | SM | K seperti buku).
 * HP:     <PitaSubElemen> + <ButirCeklisHP> (tombol segmen Kadang | Sering | Konsisten).
 * Semuanya radio asli, jadi keyboard dan pembaca layar langsung jalan.
 */
export type Tingkat = "KM" | "SM" | "K";
export const TINGKAT: readonly Tingkat[] = ["KM", "SM", "K"];
export const NAMA_TINGKAT: Record<Tingkat, string> = { KM: "Kadang Muncul", SM: "Sering Muncul", K: "Konsisten" };
const PENDEK: Record<Tingkat, string> = { KM: "Kadang", SM: "Sering", K: "Konsisten" };

const KOLOM = "grid grid-cols-[36px_minmax(0,1fr)_52px_52px_52px] items-center px-3";

/**
 * Bingkai tabel ceklis di laptop, dengan kepala kolom navy. `kolomNama` = judul kolom kedua;
 * bawaannya "Tujuan pembelajaran", tab Kokurikuler memberi "Dimensi" (G2-K).
 */
export function TabelCeklis({
  label,
  kolomNama = "Tujuan pembelajaran",
  children,
}: {
  label: string;
  kolomNama?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-sedang border border-garis bg-kertas">
      <div className={cn(KOLOM, "bg-map py-2 text-keterangan font-semibold text-putih")} aria-hidden="true">
        <span>No</span>
        <span>{kolomNama}</span>
        <span className="text-center" title="Kadang Muncul">KM</span>
        <span className="text-center" title="Sering Muncul">SM</span>
        <span className="text-center" title="Konsisten">K</span>
      </div>
      {children}
    </section>
  );
}

/**
 * Pita biru sub-elemen, seperti di buku. kode = "A.I", nama = nama sub-elemen. `kode` boleh
 * dihilangkan untuk pita tanpa kode, mis. "8 dimensi profil lulusan" di tab Kokurikuler.
 */
export function PitaSubElemen({ kode, nama }: { kode?: string; nama: string }) {
  return (
    <h3 className="border-b border-pita-garis bg-pita-muda px-3 py-2 text-kecil font-semibold text-map md:px-3">
      {kode && <span className="mr-2">{kode}</span>}
      {nama}
    </h3>
  );
}

interface PilihProps {
  /** nomor TP di dalam sub-elemen, dimulai dari 1 (di tab Kokurikuler: nomor dimensi) */
  no: number;
  /** nama butir untuk pembaca layar, "TP 3: ..." atau "Dimensi 3: ..."; bawaannya "TP" */
  jenis?: string;
  teks: string;
  /** nama grup radio, unik per TP per anak, mis. `${anakId}-${tpId}` */
  name: string;
  nilai: Tingkat | null;
  onPilih: (t: Tingkat) => void;
  disabled?: boolean;
}

/** Satu baris TP di tabel laptop. Lingkaran kosong bertepi garis-kontrol, terpilih = lingkaran map penuh. */
export function BarisCeklis({ no, jenis = "TP", teks, name, nilai, onPilih, disabled }: PilihProps) {
  return (
    <div role="radiogroup" aria-label={`${jenis} ${no}: ${teks}`} className={cn(KOLOM, "min-h-sentuh border-b border-garis-muda py-1")}>
      <span className="angka text-tinta-redup">{no}</span>
      <span className="pr-2">{teks}</span>
      {TINGKAT.map((t) => (
        <label key={t} className="mx-auto grid h-10 w-11 place-items-center">
          <input
            type="radio"
            name={name}
            value={t}
            checked={nilai === t}
            onChange={() => onPilih(t)}
            disabled={disabled}
            aria-label={NAMA_TINGKAT[t]}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "size-[18px] rounded-bulat border-2 border-garis-kontrol",
              "peer-checked:size-[22px] peer-checked:border-map peer-checked:bg-map peer-checked:shadow-[inset_0_0_0_3px_var(--color-putih)]",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pita",
              "peer-disabled:opacity-45",
            )}
          />
        </label>
      ))}
    </div>
  );
}

/**
 * Kolom tabel ceklis per TP di laptop (G3): nama anak + tiga kolom tingkat, tanpa kolom No.
 * Diekspor supaya kepala tabel yang ditulis halaman G3 memakai kolom yang sama persis.
 */
export const KOLOM_ANAK = "grid grid-cols-[minmax(0,1fr)_52px_52px_52px] items-center px-3";

interface AnakProps {
  /** nama yang ditampilkan: nama lengkap di laptop, nama panggilan di HP */
  nama: string;
  /** nama grup radio, unik per anak per TP, mis. `${enrollmentId}-${tpId}` */
  name: string;
  nilai: Tingkat | null;
  onPilih: (t: Tingkat) => void;
  disabled?: boolean;
}

/** BarisCeklisAnak saja: penanda baris yang sedang difokus papan ketik laptop. */
interface BarisAnakProps extends AnakProps {
  /** true = baris ini yang sedang difokus, disorot bg-pita-muda seperti gambar G3 */
  sorot?: boolean;
}

/**
 * Satu baris ANAK di tabel ceklis per TP (laptop, G3): nama di kolom teks, tiga radio KM/SM/K.
 * Varian dari BarisCeklis dengan nama anak sebagai isi barisnya (DESIGN.md bagian 5). Baris yang
 * sedang difokus papan ketik disorot bg-pita-muda (papan ketik 1/2/3, panah, Backspace di layar).
 */
export function BarisCeklisAnak({ nama, name, nilai, onPilih, disabled, sorot }: BarisAnakProps) {
  return (
    <div
      role="radiogroup"
      aria-label={nama}
      className={cn(KOLOM_ANAK, "min-h-sentuh border-b border-garis-muda py-1", sorot && "bg-pita-muda")}
    >
      <span className="pr-2 font-semibold">{nama}</span>
      {TINGKAT.map((t) => (
        <label key={t} className="mx-auto grid h-10 w-11 place-items-center">
          <input
            type="radio"
            name={name}
            value={t}
            checked={nilai === t}
            onChange={() => onPilih(t)}
            disabled={disabled}
            aria-label={NAMA_TINGKAT[t]}
            className="peer sr-only"
          />
          <span
            aria-hidden="true"
            className={cn(
              "size-[18px] rounded-bulat border-2 border-garis-kontrol",
              "peer-checked:size-[22px] peer-checked:border-map peer-checked:bg-map peer-checked:shadow-[inset_0_0_0_3px_var(--color-putih)]",
              "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pita",
              "peer-disabled:opacity-45",
            )}
          />
        </label>
      ))}
    </div>
  );
}

/**
 * Satu ANAK di layar ceklis per TP versi HP (G3): nama panggilan di atas, segmen
 * Kadang/Sering/Konsisten di bawahnya. Varian ButirCeklisHP tanpa nomor (DESIGN.md bagian 5).
 */
export function ButirCeklisAnakHP({ nama, name, nilai, onPilih, disabled }: AnakProps) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-garis bg-kertas px-4 pb-3.5 pt-3">
      <p className="text-isi-hp font-semibold">{nama}</p>
      <div role="radiogroup" aria-label={nama} className="grid grid-cols-3 overflow-hidden rounded-sedang border-[1.5px] border-garis-kontrol">
        {TINGKAT.map((t, i) => (
          <label key={t} className={cn("relative", i > 0 && "border-l-[1.5px] border-garis-kontrol")}>
            <input
              type="radio"
              name={name}
              value={t}
              checked={nilai === t}
              onChange={() => onPilih(t)}
              disabled={disabled}
              className="peer sr-only"
            />
            <span
              className={cn(
                "grid min-h-sentuh place-items-center bg-kertas text-isi font-medium text-tinta",
                "peer-checked:bg-map peer-checked:font-bold peer-checked:text-putih",
                "peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-4 peer-focus-visible:outline-pita",
              )}
            >
              {PENDEK[t]}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

/** Satu TP di HP: teks di atas, tombol segmen tiga bagian di bawahnya. */
export function ButirCeklisHP({ no, jenis = "TP", teks, name, nilai, onPilih, disabled }: PilihProps) {
  return (
    <div className="flex flex-col gap-2.5 border-b border-garis bg-kertas px-4 pb-3.5 pt-3">
      <p className="flex gap-2.5 text-isi-hp">
        <span className="angka min-w-4 text-tinta-redup">{no}</span>
        <span>{teks}</span>
      </p>
      <div role="radiogroup" aria-label={`Tingkat ${jenis} ${no}`} className="grid grid-cols-3 overflow-hidden rounded-sedang border-[1.5px] border-garis-kontrol">
        {TINGKAT.map((t, i) => (
          <label key={t} className={cn("relative", i > 0 && "border-l-[1.5px] border-garis-kontrol")}>
            <input
              type="radio"
              name={name}
              value={t}
              checked={nilai === t}
              onChange={() => onPilih(t)}
              disabled={disabled}
              className="peer sr-only"
            />
            <span
              className={cn(
                "grid min-h-sentuh place-items-center bg-kertas text-isi font-medium text-tinta",
                "peer-checked:bg-map peer-checked:font-bold peer-checked:text-putih",
                "peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-4 peer-focus-visible:outline-pita",
              )}
            >
              {PENDEK[t]}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
