"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Bidang, type BidangProps } from "./Formulir";
import { TEKS } from "@/messages/id";

/**
 * Bidang kata sandi dengan tombol tampilkan/sembunyikan DI DALAM kotak isian (DESIGN.md 7.7).
 * Tombolnya menumpang di sisi kanan kotak (Bidang prop `aksi`), jadi lebar bidang sandi sama
 * dengan bidang lain di kelompok yang sama, mis. Email di M1 dan M6-2.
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
