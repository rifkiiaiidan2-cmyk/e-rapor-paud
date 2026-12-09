"use client";

import * as RadixToast from "@radix-ui/react-toast";
import { Check } from "lucide-react";

/**
 * Toast Radix dengan token kit (DESIGN.md bagian 5 dan 8).
 *
 * Kapan dipakai: pesan singkat sesudah aksi berhasil yang hilang sendiri ("8 rapor diajukan"),
 * dan aksi massal yang bisa diurungkan ("3 anak diisi SM" + Urungkan). JANGAN dipakai untuk galat
 * (itu Catatan atau StatusSimpan) atau untuk konfirmasi sebelum aksi (itu Dialog).
 *
 * Dikendalikan dari luar lewat `buka`/`onBukaBerubah`. Lama tampil: 4 detik tanpa aksi, 8 detik
 * dengan aksi (waktu menekan Urungkan). Radix mengumumkannya lewat aria-live polite, dan tombol
 * aksinya punya `altText` untuk pembaca layar. Posisi: di atas NavBawah di HP, pojok kanan bawah di
 * laptop.
 */
export function Toast({
  buka,
  onBukaBerubah,
  pesan,
  aksi,
}: {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  pesan: string;
  /** satu aksi opsional, mis. Urungkan; toast tertutup sesudah aksi ditekan */
  aksi?: { label: string; altText: string; onClick: () => void };
}) {
  return (
    <RadixToast.Provider swipeDirection="down" duration={aksi ? 8000 : 4000}>
      <RadixToast.Root
        open={buka}
        onOpenChange={onBukaBerubah}
        className="flex min-h-sentuh items-center gap-3 rounded-sedang bg-map px-4 py-2 text-putih shadow-kertas"
      >
        <Check aria-hidden="true" className="size-4 shrink-0" />
        <RadixToast.Title className="flex-1 text-kecil">{pesan}</RadixToast.Title>
        {aksi && (
          <RadixToast.Action
            altText={aksi.altText}
            onClick={aksi.onClick}
            className="min-h-sentuh px-1 font-semibold text-putih underline underline-offset-4"
          >
            {aksi.label}
          </RadixToast.Action>
        )}
      </RadixToast.Root>
      <RadixToast.Viewport className="fixed inset-x-4 bottom-20 z-50 flex flex-col gap-2 outline-none lg:inset-x-auto lg:bottom-6 lg:right-6 lg:w-96" />
    </RadixToast.Provider>
  );
}
