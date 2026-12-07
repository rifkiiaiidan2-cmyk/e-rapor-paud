"use client";

import type { ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Tombol } from "./Tombol";

/**
 * Dialog Radix dengan token kit (DESIGN.md bagian 5, tabel komponen).
 *
 * Kapan dipakai: konfirmasi yang tidak bisa dibatalkan, kembalikan rapor dengan catatan,
 * undang guru ke kelas (A5), dan lembar "Lihat rapor" di HP. JANGAN dipakai untuk pesan
 * singkat yang hilang sendiri; itu Toast. Jangan dipakai untuk formulir panjang; itu halaman.
 *
 * Bentuk:
 * - "tengah"  = panel di tengah layar, sudut semua sisi. Bawaan untuk laptop dan HP.
 * - "bawah"   = lembar bawah (sudut atas saja), untuk pilihan cepat di HP (mis. Ganti kalimat).
 * - "penuh"   = lembar penuh, untuk Lihat rapor di HP.
 *
 * Latar gelap di belakang panel memakai map dengan kepekatan 60% (bg-map/60).
 * Tombol tutup selalu ada di pojok kanan atas, berukuran 44px, dengan teks baca layar.
 * Judul wajib: Radix memakainya sebagai aria-labelledby, jadi dialog selalu punya nama.
 */
export type RagamDialog = "tengah" | "bawah" | "penuh";

export function Dialog({
  buka,
  onBukaBerubah,
  judul,
  keterangan,
  ragam = "tengah",
  pemicu,
  kaki,
  children,
}: {
  /** kendali terbuka dari luar; kosongkan bila cukup memakai pemicu */
  buka?: boolean;
  onBukaBerubah?: (buka: boolean) => void;
  /** judul panel; juga nama dialog untuk pembaca layar */
  judul: string;
  /** satu baris di bawah judul, mis. "Tautan undangan berlaku 7 hari." */
  keterangan?: string;
  ragam?: RagamDialog;
  /** tombol yang membuka dialog; Radix memberi atribut aria otomatis */
  pemicu?: ReactNode;
  /** baris tombol di kaki panel, rata kanan */
  kaki?: ReactNode;
  children: ReactNode;
}) {
  const posisi =
    ragam === "bawah"
      ? "inset-x-0 bottom-0 rounded-t-sedang"
      : ragam === "penuh"
        ? "inset-0"
        : "inset-x-4 top-1/2 max-h-[85dvh] -translate-y-1/2 rounded-sedang lg:inset-x-auto lg:left-1/2 lg:w-full lg:max-w-lg lg:-translate-x-1/2";

  return (
    <RadixDialog.Root open={buka} onOpenChange={onBukaBerubah}>
      {pemicu && <RadixDialog.Trigger asChild>{pemicu}</RadixDialog.Trigger>}
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-map/60" />
        <RadixDialog.Content
          className={cn(
            "fixed z-50 flex flex-col gap-4 overflow-y-auto border border-garis bg-kertas p-5 shadow-kertas",
            posisi,
          )}
        >
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <RadixDialog.Title className="text-judul-kecil font-bold text-map">{judul}</RadixDialog.Title>
              {keterangan && (
                <RadixDialog.Description className="mt-0.5 text-kecil text-tinta-redup">
                  {keterangan}
                </RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close
              aria-label="Tutup dialog"
              className="grid size-sentuh shrink-0 place-items-center rounded-sedang text-tinta-redup hover:bg-latar"
            >
              <X aria-hidden="true" className="size-5" />
            </RadixDialog.Close>
          </div>
          {children}
          {kaki && <div className="flex flex-wrap justify-end gap-2.5">{kaki}</div>}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/**
 * Tombol yang menutup dialog tanpa menyimpan (ragam "kedua").
 * Selalu dipasangkan dengan satu tombol utama di kaki dialog yang menyebut hasilnya.
 */
export function DialogTutup({ label }: { label: string }) {
  return (
    <RadixDialog.Close asChild>
      <Tombol ragam="kedua">{label}</Tombol>
    </RadixDialog.Close>
  );
}
