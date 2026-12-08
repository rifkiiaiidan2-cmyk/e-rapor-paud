"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { Dialog, DialogTutup } from "@/components/ui/Dialog";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";
import { aturSemesterAktifAction } from "@/server/actions/akademik";

/**
 * Tombol "Pindah ke Semester II" / "Kembali ke Semester I" di A1 (Rancangan L05-2).
 *
 * PAUD tidak punya tanggal pasti semester (keputusan pemilik produk 2026-12-08), jadi admin atau
 * kepala satuan yang memindahkannya, dan semua guru langsung membuka semester itu saat mengisi
 * ceklis. Ini hanya BAWAAN tampilan: kedua semester tahun ajaran tetap boleh diisi.
 *
 * Konfirmasi lewat Dialog karena aksinya berlaku untuk SELURUH guru di lembaga, bukan hanya layar
 * ini. Umpan balik berhasil = dialog tertutup, data dimuat ulang (router.refresh), dan label
 * semester di judul serta kaki menu ikut berubah. Sengaja TIDAK memakai Toast: kit belum punya
 * komponen itu, dan komponen bersama baru butuh rancangan sendiri.
 */
export function PindahSemester({
  academicYearId,
  namaTahun,
  nomorAktif,
}: {
  academicYearId: string;
  namaTahun: string;
  nomorAktif: 1 | 2;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  const dari = nomorAktif;
  const tujuan: 1 | 2 = dari === 1 ? 2 : 1;
  const label = TEKS.kelasAnak.pindahSemester.label(tujuan);

  function tutup() {
    setBuka(false);
    setGalat(null);
  }

  async function kirim() {
    setGalat(null);
    setMemuat(true);
    const hasil = await aturSemesterAktifAction({ academicYearId, nomor: tujuan });
    setMemuat(false);
    if (!hasil.ok) {
      setGalat(hasil.message);
      return;
    }
    tutup();
    router.refresh();
  }

  return (
    <Dialog
      buka={buka}
      onBukaBerubah={(nilai) => (nilai ? setBuka(true) : tutup())}
      judul={TEKS.kelasAnak.pindahSemester.judul(namaTahun)}
      pemicu={
        <Tombol ragam="kedua">
          <ArrowLeftRight aria-hidden="true" className="size-4" />
          {label}
        </Tombol>
      }
      kaki={
        <>
          <DialogTutup label={TEKS.kelasAnak.pindahSemester.batal} />
          <Tombol ragam="utama" onClick={kirim} memuat={memuat}>
            {label}
          </Tombol>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {galat && <Catatan ragam="bahaya">{galat}</Catatan>}
        <p>
          {TEKS.kelasAnak.pindahSemester.keterangan(
            TEKS.kelasAnak.pindahSemester.nama(dari),
            TEKS.kelasAnak.pindahSemester.nama(tujuan),
            namaTahun,
          )}
        </p>
      </div>
    </Dialog>
  );
}
