"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Dialog, DialogTutup } from "@/components/ui/Dialog";
import { Bidang, BidangCentang } from "@/components/ui/Formulir";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";
import { buatKelasAction } from "@/server/actions/akademik";

/**
 * Dialog "Buat kelas" untuk A1. Dua isian saja (nama kelas dan kelompok usia), jadi cukup dialog
 * Radix di atas A1, bukan halaman baru (DESIGN.md: formulir panjang jadi halaman, formulir 2 bidang
 * boleh dialog). Hasilnya: kelas baru dibuka di A2 supaya anaknya bisa langsung diisi.
 *
 * Selama belum ada tahun ajaran, dialog ini tidak bisa dipakai: tahun ajaran dibuat dulu di A6,
 * karena setiap kelas wajib menempel pada satu tahun ajaran (skema classes.academic_year_id).
 */
export function DialogBuatKelas({
  academicYearId,
  namaTahun,
  ragam = "kedua",
  label,
}: {
  /** tahun ajaran tempat kelas baru dibuat; null = belum ada, dialog dinonaktifkan */
  academicYearId: string | null;
  namaTahun: string;
  ragam?: "utama" | "kedua";
  label?: string;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [nama, setNama] = useState("");
  const [usia, setUsia] = useState<"2-3" | "3-4" | "4-5" | "5-6">("4-5");
  const [galat, setGalat] = useState<{ nama?: string; umum?: string }>({});
  const [memuat, setMemuat] = useState(false);

  const daftarUsia = ["2-3", "3-4", "4-5", "5-6"] as const;

  function tutup() {
    setBuka(false);
    setNama("");
    setUsia("4-5");
    setGalat({});
  }

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    if (nama.trim().length < 1) {
      setGalat({ nama: TEKS.buatKelas.galat.namaKosong });
      return;
    }
    if (!academicYearId) return;
    setGalat({});
    setMemuat(true);
    const hasil = await buatKelasAction({ academicYearId, nama: nama.trim(), ageGroup: usia });
    setMemuat(false);
    if (!hasil.ok) {
      setGalat({ nama: hasil.fields?.nama, umum: hasil.fields?.nama ? undefined : hasil.message });
      return;
    }
    tutup();
    router.push(`/kelas-anak/${hasil.data.id}`);
  }

  const idForm = `form-buat-kelas-${academicYearId ?? "tanpa-tahun"}`;

  return (
    <Dialog
      buka={buka}
      onBukaBerubah={(nilai) => (nilai ? setBuka(true) : tutup())}
      judul={TEKS.buatKelas.judul(namaTahun)}
      keterangan={TEKS.buatKelas.keterangan}
      pemicu={
        <Tombol ragam={ragam} disabled={!academicYearId}>
          <Plus aria-hidden="true" className="size-4" />
          {label ?? TEKS.kelasAnak.tombolTambahKelas}
        </Tombol>
      }
      kaki={
        <>
          <DialogTutup label={TEKS.buatKelas.tombolBatal} />
          <Tombol type="submit" form={idForm} ragam="utama" memuat={memuat}>
          {TEKS.buatKelas.tombolBuat(nama.trim())}
          </Tombol>
        </>
      }
    >
      <form id={idForm} onSubmit={kirim} className="flex flex-col gap-4" noValidate>
        {galat.umum && <Catatan ragam="bahaya">{galat.umum}</Catatan>}
        <Bidang
          label={TEKS.buatKelas.labelNama}
          required
          bantuan={TEKS.buatKelas.bantuanNama}
          maxLength={BATAS.namaKelas}
          value={nama}
          onChange={(p) => setNama(p.target.value)}
          galat={galat.nama}
          autoComplete="off"
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="font-semibold">{TEKS.buatKelas.labelUsia}</legend>
          <div className="grid grid-cols-2 gap-2">
            {daftarUsia.map((u) => (
              <BidangCentang
                key={u}
                type="radio"
                name="usia"
                label={TEKS.kelasAnak.kelompokUsia(u.split("-")[0] ?? u, u.split("-")[1] ?? u)}
                checked={usia === u}
                onChange={() => setUsia(u)}
              />
            ))}
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
