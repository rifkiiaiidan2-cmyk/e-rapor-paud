import { BookCheck, CheckCircle2, Circle, CornerUpLeft, Send, Stamp } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Tanda status rapor. Selalu ikon + teks, tidak pernah warna saja.
 * Ini satu-satunya cara menampilkan status rapor di seluruh aplikasi.
 */
const STATUS = {
  belum: { label: "Belum selesai", kelas: "bg-latar text-tinta-redup", Ikon: Circle },
  siap: { label: "Siap diajukan", kelas: "bg-berhasil-muda text-berhasil", Ikon: CheckCircle2 },
  diajukan: { label: "Diajukan", kelas: "bg-pita-muda text-pita", Ikon: Send },
  dikembalikan: { label: "Dikembalikan", kelas: "bg-bahaya-muda text-bahaya", Ikon: CornerUpLeft },
  disetujui: { label: "Disetujui", kelas: "bg-stempel-muda text-stempel", Ikon: Stamp },
  terbit: { label: "Terbit", kelas: "bg-map text-putih", Ikon: BookCheck },
} as const;

export type StatusRapor = keyof typeof STATUS;

export function TandaStatus({ status, label }: { status: StatusRapor; /** ganti teks bawaan bila perlu lebih spesifik */ label?: string }) {
  const { kelas, Ikon, label: bawaan } = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-kecil px-2.5 py-1 text-keterangan font-semibold", kelas)}>
      <Ikon aria-hidden="true" className="size-3.5" />
      {label ?? bawaan}
    </span>
  );
}
