import { FileText, Upload } from "lucide-react";
import { Tombol } from "./Tombol";

/**
 * Kotak unggah satu berkas: kotak putus-putus berisi judul, keterangan format, dan tombol
 * pilih, lalu baris berkas terpilih dengan tombol hapus.
 * Dipakai layar yang menerima berkas dari perangkat: impor template kurikulum (P3), impor
 * Excel (A4), pasfoto, dan bukti transfer.
 *
 * Seluruh kotak adalah <label> untuk <input type="file"> asli yang hanya dibaca pembaca layar,
 * jadi memilih berkas tetap bisa dengan papan ketik dan tidak ada tombol tiruan.
 */
export function UnggahBerkas({
  id,
  judul,
  keterangan,
  terima,
  namaBerkas,
  labelPilih,
  labelHapus,
  onPilih,
  onHapus,
}: {
  id: string;
  judul: string;
  keterangan: string;
  /** atribut accept, mis. ".json,application/json" */
  terima?: string;
  /** nama berkas yang sudah dipilih; kosong = belum ada */
  namaBerkas?: string;
  labelPilih: string;
  labelHapus: string;
  onPilih: (berkas: File | null) => void;
  onHapus: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="flex cursor-pointer flex-col items-start gap-1.5 rounded-sedang border border-dashed border-garis-kontrol bg-kertas px-4 py-4"
      >
        <Upload aria-hidden="true" className="size-5 text-pita" />
        <span className="mt-0.5 font-semibold">{judul}</span>
        <span className="text-kecil text-tinta-redup">{keterangan}</span>
        <span className="mt-2 inline-flex min-h-sentuh items-center rounded-sedang border border-garis-kontrol bg-kertas px-4 font-semibold">
          {labelPilih}
        </span>
        <input
          id={id}
          type="file"
          accept={terima}
          className="sr-only"
          onChange={(peristiwa) => onPilih(peristiwa.target.files?.[0] ?? null)}
        />
      </label>

      {namaBerkas && (
        <div className="flex items-center gap-2.5 rounded-sedang bg-latar px-3 py-1.5">
          <FileText aria-hidden="true" className="size-4 shrink-0 text-tinta-redup" />
          <span className="min-w-0 flex-1 truncate text-kecil">{namaBerkas}</span>
          <Tombol ragam="teks" onClick={onHapus}>
            {labelHapus}
          </Tombol>
        </div>
      )}
    </div>
  );
}
