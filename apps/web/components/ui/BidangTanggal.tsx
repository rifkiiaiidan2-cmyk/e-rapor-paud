"use client";

import { useId, useState } from "react";
import { BingkaiBidang, KOTAK_KONTROL } from "./Formulir";
import { cn } from "@/lib/cn";

/**
 * Bidang tanggal berformat Indonesia (dd/mm/yyyy).
 *
 * Masalah yang diselesaikan: <input type="date"> menampilkan placeholder peramban (mm/dd/yyyy
 * berbahasa Inggris) dan, di HP, pemilih bawaannya bisa melebar. Di sini:
 * - satu kotak teks bertulis dd/mm/yyyy yang diketik langsung, dengan angka saja (inputMode numeric);
 * - tombol kalender di kanan membuka pemilih bawaan untuk yang lebih suka menunjuk;
 * - nilai yang dikirim ke pemanggil SELALU tanggal ISO (YYYY-MM-DD) atau "" bila belum lengkap.
 *
 * Ditulis ulang dari ketikan: "12/7/2027" menjadi "12/07/2027" saat ditinggalkan.
 * Dipakai layar isian tanggal (A6 tahun ajaran, nanti data semester dan impor).
 */
export function BidangTanggal({
  label,
  nilai,
  onUbah,
  required,
  bantuan,
  galat,
  id: idLuar,
}: {
  label: string;
  /** tanggal ISO (YYYY-MM-DD) atau "" */
  nilai: string;
  onUbah: (iso: string) => void;
  required?: boolean;
  bantuan?: string;
  galat?: string;
  id?: string;
}) {
  const idBawaan = useId();
  const id = idLuar ?? idBawaan;
  const [ketikan, setKetikan] = useState(() => keTampilan(nilai));

  function ganti(teks: string) {
    const bersih = teks.replace(/[^0-9/]/g, "").slice(0, 10);
    setKetikan(bersih);
    const iso = keIso(bersih);
    /* Hanya kirim ke induk saat tanggalnya sudah utuh; ketikan setengah jadi tidak menghapus nilai. */
    if (iso) onUbah(iso);
    else if (bersih === "") onUbah("");
  }

  return (
    <BingkaiBidang id={id} label={label} wajib={required} bantuan={bantuan} galat={galat}>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="hh/bb/tttt"
          /* dd/mm/yyyy = 10 karakter; ganti() juga memotong di 10, ini lapisan keduanya. */
          maxLength={10}
          required={required}
          aria-invalid={galat ? true : undefined}
          aria-describedby={[bantuan && `${id}-bantuan`, galat && `${id}-galat`].filter(Boolean).join(" ") || undefined}
          value={ketikan}
          onChange={(p) => ganti(p.target.value)}
          onBlur={() => setKetikan(keTampilan(keIso(ketikan)))}
          className={cn(KOTAK_KONTROL, "angka")}
        />
        <label
          htmlFor={`${id}-pilih`}
          className="grid size-sentuh shrink-0 cursor-pointer place-items-center rounded-sedang border border-garis-kontrol bg-kertas text-tinta hover:border-tinta"
        >
          <span className="sr-only">Pilih dari kalender</span>
          <KalenderIkon />
        </label>
        {/* Pemilih bawaan: transparan, menutupi ikon, supaya memakai pemilih sistem yang biasa dikenal. */}
        <input
          id={`${id}-pilih`}
          type="date"
          lang="id-ID"
          tabIndex={-1}
          aria-hidden="true"
          value={nilai}
          onChange={(p) => {
            onUbah(p.target.value);
            setKetikan(keTampilan(p.target.value));
          }}
          className="sr-only"
        />
      </div>
    </BingkaiBidang>
  );
}

/** Ikon kalender sederhana dari SVG, sejajar ikon lucide di kit; tidak ada emoji. */
function KalenderIkon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="size-5">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </svg>
  );
}

/** ISO "2027-07-12" menjadi "12/07/2027"; "" bila bukan tanggal utuh. */
export function keTampilan(iso: string): string {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!cocok) return "";
  return `${cocok[3]}/${cocok[2]}/${cocok[1]}`;
}

/** "12/07/2027" atau "12/7/2027" menjadi ISO "2027-07-12"; "" bila belum utuh. */
export function keIso(teks: string): string {
  const cocok = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(teks.trim());
  if (!cocok) return "";
  const hari = Number(cocok[1]);
  const bulan = Number(cocok[2]);
  const tahun = Number(cocok[3]);
  if (hari < 1 || hari > 31 || bulan < 1 || bulan > 12) return "";
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  /* Tanggal yang tidak ada di kalender (31 Februari) ditolak, bukan digeser. */
  if (d.getUTCDate() !== hari || d.getUTCMonth() !== bulan - 1) return "";
  return `${cocok[3]}-${String(bulan).padStart(2, "0")}-${String(hari).padStart(2, "0")}`;
}
