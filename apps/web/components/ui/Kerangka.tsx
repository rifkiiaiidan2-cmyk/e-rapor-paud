import type { ReactNode } from "react";
import { NavBawah, NavSamping, type ItemMenu } from "./Navigasi";

/**
 * Kerangka semua layar setelah masuk (kecuali orang tua dan halaman cetak).
 * Laptop (>= 1024px): menu samping navy + isi. HP (< 1024px): isi + menu bawah.
 * Setiap layout.tsx peran memakai ini; halaman tidak membuat menunya sendiri.
 *
 * Di HP, halaman menaruh <KepalaHP> sendiri di paling atas isi.
 * Di laptop, halaman membuka isinya dengan <KepalaLaptop>.
 */
export function Kerangka({
  lembaga,
  menu,
  menuHP,
  semester,
  pengguna,
  jabatan,
  children,
}: {
  lembaga: string;
  /** menu laptop, maksimal 7 */
  menu: ItemMenu[];
  /** menu HP, maksimal 4; bila kosong dipakai 4 item pertama dari menu */
  menuHP?: ItemMenu[];
  semester: string;
  pengguna: string;
  jabatan: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <NavSamping lembaga={lembaga} item={menu} semester={semester} pengguna={pengguna} jabatan={jabatan} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="isi" className="flex-1">{children}</main>
        <NavBawah item={menuHP ?? menu.slice(0, 4)} />
      </div>
    </div>
  );
}

/** Kepala layar di laptop: bilah putih tipis (remah roti + aksi kanan), lalu judul besar. Tersembunyi di HP. */
export function KepalaLaptop({
  remah,
  kanan,
  judul,
  sub,
  tanda,
}: {
  remah?: ReactNode;
  kanan?: ReactNode;
  judul: string;
  sub?: string;
  /** mis. <TandaStatus status="dikembalikan" /> di samping judul */
  tanda?: ReactNode;
}) {
  return (
    <div className="hidden lg:block">
      {(remah || kanan) && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-garis bg-kertas px-7 py-3.5">
          {remah}
          {kanan && <div className="ml-auto">{kanan}</div>}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-7 pb-4 pt-5">
        <div>
          <h1 className="text-judul font-bold text-map">{judul}</h1>
          {sub && <p className="mt-0.5 text-tinta-redup">{sub}</p>}
        </div>
        {tanda}
      </div>
    </div>
  );
}
