import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Pratinjau halaman rapor, tampil persis seperti yang dicetak.
 * Isi rapor (narasi) selalu memakai font-rapor (Source Serif 4); antarmuka memakai font-ui.
 * Dipakai di: layar isi rapor (kanan), cek dan ajukan, persetujuan kepala sekolah, baca rapor orang tua.
 */
export function KertasRapor({
  lembaga,
  judul,
  nama,
  semester,
  children,
}: {
  lembaga: string;
  judul: string;
  nama: string;
  semester: string;
  children: ReactNode;
}) {
  return (
    <article className="bg-kertas px-7 py-7 font-rapor shadow-kertas ring-1 ring-garis">
      <header className="border-b-2 border-map pb-2.5 text-center">
        <p className="font-ui text-keterangan text-tinta-redup">{lembaga}</p>
        <h2 className="mt-0.5 text-judul-kecil font-semibold text-map">{judul}</h2>
      </header>
      <dl className="my-3.5 grid grid-cols-[90px_1fr] gap-x-2 gap-y-0.5 font-ui text-keterangan">
        <dt className="text-tinta-redup">Nama</dt>
        <dd>{nama}</dd>
        <dt className="text-tinta-redup">Semester</dt>
        <dd>{semester}</dd>
      </dl>
      <div className="flex flex-col [&>*+*]:border-t-0">{children}</div>
    </article>
  );
}

/**
 * Satu kotak KEMAJUAN elemen di dalam KertasRapor: bingkai dan kepalanya sama dengan
 * KotakNarasi, tetapi isinya kalimat kemajuan, bukan paragraf, jadi tidak ada penghitung
 * karakter.
 *
 * Kapan dipakai: kolom kanan layar G2 selama narasi belum disusun (Rancangan L05-5 keputusan 2),
 * yaitu sampai bank kalimat disetujui di langkah 7. Sesudah itu kotak ini diganti KotakNarasi.
 * Teksnya datang dari pemanggil (messages/id.ts), sama seperti KotakNarasi.
 */
export function KotakKemajuan({
  nomor,
  elemen,
  kemajuan,
  keterangan,
}: {
  nomor: number;
  elemen: string;
  /** mis. "4 dari 8 TP terisi" */
  kemajuan: string;
  /** mis. "Narasi tersusun otomatis setelah bank kalimat disetujui." */
  keterangan: string;
}) {
  return (
    <section className="border border-map">
      <div className="flex justify-between gap-3 border-b border-map bg-pita-muda px-2.5 py-1.5 font-ui text-keterangan font-semibold">
        <h3>
          {nomor}. {elemen}
        </h3>
      </div>
      <div className="flex flex-col gap-1 px-3 py-2.5">
        <p className="text-narasi">{kemajuan}</p>
        <p className="font-ui text-keterangan text-tinta-redup">{keterangan}</p>
      </div>
    </section>
  );
}

type Tanda = "kembar" | "mirip" | null;

/**
 * Satu kotak narasi elemen di dalam KertasRapor.
 * tanda "kembar" = paragraf sama persis dengan anak lain (garis gelombang merah, wajib diganti).
 * tanda "mirip"  = paragraf mirip (garis bawah stabilo, cukup dicek).
 */
export function KotakNarasi({
  nomor,
  elemen,
  teks,
  maks = 700,
  tanda = null,
  keteranganTanda,
}: {
  nomor: number;
  elemen: string;
  teks: string;
  maks?: number;
  tanda?: Tanda;
  /** mis. "Sama persis dengan paragraf Dimas" */
  keteranganTanda?: string;
}) {
  const lewat = teks.length > maks;
  return (
    <section className="border border-map">
      <div className="flex justify-between gap-3 border-b border-map bg-pita-muda px-2.5 py-1.5 font-ui text-keterangan font-semibold">
        <h3>
          {nomor}. {elemen}
        </h3>
        <span className={cn("angka font-normal", lewat ? "text-bahaya" : "text-tinta-redup")}>
          {teks.length}/{maks}
          {lewat && <span className="sr-only">, terlalu panjang</span>}
        </span>
      </div>
      <p
        className={cn(
          "px-3 py-2.5 text-narasi",
          tanda === "kembar" && "underline decoration-bahaya decoration-wavy decoration-1 underline-offset-4",
          tanda === "mirip" && "underline decoration-stabilo decoration-4 underline-offset-2",
        )}
      >
        {teks}
      </p>
      {tanda && keteranganTanda && (
        <p className={cn("border-t border-garis-muda px-3 py-1.5 font-ui text-keterangan", tanda === "kembar" ? "text-bahaya" : "text-perhatian")}>
          {keteranganTanda}
        </p>
      )}
    </section>
  );
}
