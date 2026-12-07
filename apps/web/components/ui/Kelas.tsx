import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Komponen beranda kelas (layar "Kelas saya").
 * Anak dikelompokkan menurut keadaan, urutannya tetap: Perlu diperbaiki, Belum selesai, Siap diajukan, Sudah diajukan.
 */

export interface RingkasanKelas {
  diajukan: number;
  siap: number;
  perbaiki: number;
  belum: number;
}

/** Bilah ringkas 4 keadaan + angka. Dipakai di KepalaHP (latar map) dan kepala layar laptop (latar terang). */
export function RingkasKelas({ data, diAtasMap = false }: { data: RingkasanKelas; diAtasMap?: boolean }) {
  const bagian = [
    { n: data.diajukan, label: "diajukan", warna: "bg-pita" },
    { n: data.siap, label: "siap", warna: "bg-berhasil" },
    { n: data.perbaiki, label: "perbaiki", warna: "bg-bahaya" },
    { n: data.belum, label: "belum", warna: diAtasMap ? "bg-map-garis" : "bg-garis" },
  ];
  return (
    <div>
      <div aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-kecil">
        {bagian.map((b) => b.n > 0 && <span key={b.label} className={b.warna} style={{ flexGrow: b.n }} />)}
      </div>
      <dl className={cn("mt-2 grid grid-cols-4 text-keterangan", diAtasMap ? "text-map-teks" : "text-tinta-redup")}>
        {bagian.map((b) => (
          <div key={b.label} className="flex flex-col">
            <dt className="order-2">{b.label}</dt>
            <dd className={cn("angka order-1 text-judul-kecil font-bold", diAtasMap ? "text-putih" : "text-tinta")}>{b.n}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Judul kelompok + daftar anak. */
export function GrupAnak({ judul, jumlah, children }: { judul: string; jumlah: number; children: ReactNode }) {
  return (
    <section>
      <h2 className="flex gap-1.5 px-4 pb-1.5 pt-2.5 text-kecil font-bold text-map lg:px-0">
        {judul} <span className="font-normal text-tinta-redup">{jumlah} anak</span>
      </h2>
      <ul className="border-y border-garis bg-kertas lg:rounded-sedang lg:border">{children}</ul>
    </section>
  );
}

/**
 * Satu baris anak. nada menentukan warna keterangan; isi keterangan WAJIB menjelaskan
 * keadaannya dengan kata-kata ("Paragraf Agama sama dengan Dimas"), bukan hanya warna.
 * tambahan = slot kanan di laptop, mis. <TandaStatus>.
 */
export function BarisAnak({
  href,
  nama,
  keterangan,
  nada = "netral",
  tambahan,
}: {
  href: string;
  nama: string;
  keterangan: string;
  nada?: "bahaya" | "netral" | "berhasil";
  tambahan?: ReactNode;
}) {
  return (
    <li className="border-b border-garis-muda last:border-b-0">
      <Link href={href} className="flex min-h-[52px] items-center gap-3 px-4 py-2.5 hover:bg-latar">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{nama}</span>
          <span className={cn("block text-kecil", { bahaya: "text-bahaya", netral: "text-tinta-redup", berhasil: "text-berhasil" }[nada])}>
            {keterangan}
          </span>
        </span>
        {tambahan && <span className="hidden lg:block">{tambahan}</span>}
        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-garis-kontrol" />
      </Link>
    </li>
  );
}
