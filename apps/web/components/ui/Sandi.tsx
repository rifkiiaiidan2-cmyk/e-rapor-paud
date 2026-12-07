"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Bidang, type BidangProps } from "./Formulir";
import { TEKS } from "@/messages/id";

/**
 * Bidang kata sandi dengan tombol tampilkan/sembunyikan di dalam bidang (DESIGN.md 7.7).
 * Tempel (paste) tidak diblokir; nilainya tetap input biasa yang dikirim apa adanya.
 */
export function BidangSandi({ label, ...props }: Omit<BidangProps, "type" | "aksi">) {
  const [tampil, setTampil] = useState(false);
  return (
    <Bidang
      label={label}
      {...props}
      type={tampil ? "text" : "password"}
      aksi={
        <button
          type="button"
          onClick={() => setTampil((sebelum) => !sebelum)}
          aria-label={tampil ? TEKS.masuk.sembunyikanSandi : TEKS.masuk.tampilkanSandi}
          aria-pressed={tampil}
          className="grid size-sentuh shrink-0 place-items-center rounded-sedang text-tinta-redup"
        >
          {tampil ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
        </button>
      }
    />
  );
}
