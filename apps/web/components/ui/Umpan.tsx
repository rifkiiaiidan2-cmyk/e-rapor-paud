"use client";

import type { ReactNode } from "react";
import { AlertTriangle, Check, CircleCheck, CloudOff, Info, Loader2, MessageSquare, XCircle } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Catatan sebaris di dalam halaman: komentar kepala sekolah, peringatan, galat.
 * Tidak dipakai untuk notifikasi sementara (itu Toast dari Radix, lihat DESIGN.md).
 */
const CATATAN = {
  komentar: { kelas: "bg-perhatian-muda border-perhatian-garis", ikon: "text-perhatian", Ikon: MessageSquare },
  perhatian: { kelas: "bg-perhatian-muda border-perhatian-garis", ikon: "text-perhatian", Ikon: AlertTriangle },
  bahaya: { kelas: "bg-bahaya-muda border-bahaya", ikon: "text-bahaya", Ikon: XCircle },
  info: { kelas: "bg-pita-muda border-pita-garis", ikon: "text-pita", Ikon: Info },
  /** hasil pemeriksaan yang baik dan perlu tetap terlihat, mis. "Token berlaku" di layar M0 */
  berhasil: { kelas: "bg-berhasil-muda border-berhasil", ikon: "text-berhasil", Ikon: CircleCheck },
} as const;

export function Catatan({
  ragam = "info",
  pengirim,
  children,
  aksi,
}: {
  ragam?: keyof typeof CATATAN;
  /** untuk komentar: "Bu Ratna" (ditebalkan di depan isi) */
  pengirim?: string;
  children: ReactNode;
  aksi?: ReactNode;
}) {
  const { kelas, ikon, Ikon } = CATATAN[ragam];
  return (
    <div role={ragam === "bahaya" ? "alert" : "note"} className={cn("flex items-start gap-2.5 rounded-sedang border px-3.5 py-2.5 text-kecil", kelas)}>
      <Ikon aria-hidden="true" className={cn("mt-0.5 size-[18px] shrink-0", ikon)} />
      <div className="flex-1">
        {pengirim && <strong>{pengirim}: </strong>}
        {children}
      </div>
      {aksi}
    </div>
  );
}

export type KeadaanSimpan = "tersimpan" | "menyimpan" | "luring" | "gagal";

/**
 * Status simpan otomatis. Wajib ada di setiap layar isian (ceklis, narasi, data semester).
 * "luring" = tersimpan di HP, dikirim saat sinyal kembali (antrean Dexie).
 */
export function StatusSimpan({ keadaan }: { keadaan: KeadaanSimpan }) {
  const isi = {
    tersimpan: { teks: "Tersimpan otomatis", kelas: "text-berhasil", Ikon: Check },
    menyimpan: { teks: "Menyimpan", kelas: "text-tinta-redup", Ikon: Loader2 },
    luring: { teks: "Tersimpan di HP, dikirim saat ada sinyal", kelas: "text-perhatian", Ikon: CloudOff },
    gagal: { teks: "Gagal menyimpan. Coba lagi", kelas: "text-bahaya", Ikon: XCircle },
  }[keadaan];
  return (
    <p role="status" aria-live="polite" className={cn("inline-flex items-center gap-1.5 text-kecil font-semibold", isi.kelas)}>
      <isi.Ikon aria-hidden="true" className={cn("size-4", keadaan === "menyimpan" && "animate-spin")} />
      {isi.teks}
    </p>
  );
}
