import type { ReactNode } from "react";
import { Check } from "lucide-react";

/**
 * Daftar langkah penyiapan (beranda sesudah aktivasi, M6-3): nomor urut atau tanda selesai,
 * judul, keterangan, dan satu aksi di kanan (di HP aksinya turun ke bawah teks).
 * Nomor selalu disertai teks keadaan, bukan warna saja.
 */
export interface ButirLangkah {
  nomor: number;
  judul: string;
  keterangan: string;
  /** aksi butir; kosongkan bila butir ini sudah selesai */
  aksi?: ReactNode;
}

export function DaftarLangkah({
  judul,
  selesai,
  butir,
}: {
  judul: string;
  /** butir yang sudah selesai, ditampilkan paling atas dengan tanda centang */
  selesai?: { judul: string; keterangan: string };
  butir: ButirLangkah[];
}) {
  return (
    <div className="rounded-sedang border border-garis bg-kertas">
      <h2 className="border-b border-garis px-4 py-3 text-judul-kecil font-semibold text-map">{judul}</h2>
      <ol className="flex flex-col">
        {selesai && (
          <li className="flex items-start gap-3 border-b border-garis-muda px-4 py-3.5">
            <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-berhasil" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{selesai.judul}</p>
              <p className="text-kecil text-berhasil">{selesai.keterangan}</p>
            </div>
          </li>
        )}
        {butir.map((satu) => (
          <li key={satu.nomor} className="flex flex-wrap items-start gap-3 border-b border-garis-muda px-4 py-3.5 last:border-b-0">
            <span className="angka grid size-6 shrink-0 place-items-center rounded-bulat border border-garis-kontrol text-keterangan font-semibold text-tinta">
              {satu.nomor}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{satu.judul}</p>
              <p className="text-kecil text-tinta-redup">{satu.keterangan}</p>
            </div>
            {satu.aksi && <div className="w-full pl-9 lg:w-auto lg:pl-0">{satu.aksi}</div>}
          </li>
        ))}
      </ol>
    </div>
  );
}
