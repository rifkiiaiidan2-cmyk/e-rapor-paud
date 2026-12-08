"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang, BidangCentang, BidangPanjang, BidangPilih, KelompokBidang } from "@/components/ui/Formulir";
import { Tombol } from "@/components/ui/Tombol";
import {
  KECAMATAN_CIMAHI,
  PROGRAM_PAUD,
  simpanDataAktivasi,
  type LembagaAktivasi,
  type ProgramPaud,
} from "@/lib/aktivasi";
import { BATAS, POLA_NPSN } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * M6-1: data lembaga. Isian disimpan di perangkat (lib/aktivasi.ts) dan baru dikirim ke server
 * bersama akun di langkah 2, karena aktifkanToken menerima keduanya sekaligus.
 */
export function FormDataPaud({ kode, kuota }: { kode: string; kuota: number }) {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [npsn, setNpsn] = useState("");
  const [program, setProgram] = useState<ProgramPaud>("KB");
  const [kecamatan, setKecamatan] = useState<string>(KECAMATAN_CIMAHI[0]);
  const [alamat, setAlamat] = useState("");
  const [kepala, setKepala] = useState("");
  const [setuju, setSetuju] = useState(false);
  const [galat, setGalat] = useState<{ nama?: string; npsn?: string; setuju?: string }>({});

  function lanjut(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    const temuan: { nama?: string; npsn?: string; setuju?: string } = {};
    if (nama.trim().length < 2) temuan.nama = TEKS.galat.namaBelumBenar;
    /* NPSN opsional, tetapi bila diisi tepat 8 angka (keputusan A7; server memeriksa hal yang sama). */
    if (npsn.trim() !== "" && !POLA_NPSN.test(npsn.trim())) temuan.npsn = TEKS.galat.npsnTidakSah;
    if (!setuju) temuan.setuju = TEKS.galat.setujuBelumDicentang;
    setGalat(temuan);
    if (temuan.nama || temuan.npsn || temuan.setuju) return;

    const lembaga: LembagaAktivasi = {
      nama: nama.trim(),
      program,
      npsn: npsn.trim() || undefined,
      alamatJalan: alamat.trim() || undefined,
      kecamatan,
      namaKepala: kepala.trim() || undefined,
    };
    /* Kode tetap disimpan bersama data lembaga; URL berikutnya tidak membawa kode. */
    simpanDataAktivasi({ kode, lembaga });
    router.push("/aktivasi/akun");
  }

  return (
    <form onSubmit={lanjut} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <p className="text-kecil text-tinta-redup">{TEKS.aktivasi.langkah1}</p>
        <h1 className="text-judul-hp font-bold text-map lg:text-judul">{TEKS.aktivasi.judulData}</h1>
        <p className="text-tinta-redup">{TEKS.aktivasi.subData(kode, kuota)}</p>
      </div>

      <KelompokBidang judul={TEKS.aktivasi.kelompokIdentitas}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Bidang
            label={TEKS.aktivasi.labelNamaLembaga}
            required
            maxLength={BATAS.namaLembaga}
            value={nama}
            onChange={(peristiwa) => setNama(peristiwa.target.value)}
            galat={galat.nama}
            autoComplete="organization"
          />
          <Bidang
            label={TEKS.aktivasi.labelNpsn}
            bantuan={TEKS.aktivasi.bantuanNpsn}
            inputMode="numeric"
            maxLength={BATAS.npsn}
            value={npsn}
            onChange={(peristiwa) => setNpsn(peristiwa.target.value.replace(/\D/g, ""))}
            galat={galat.npsn}
          />
          <BidangPilih
            label={TEKS.aktivasi.labelProgram}
            required
            pilihan={PROGRAM_PAUD.map((nilai) => ({ nilai, label: TEKS.program[nilai] }))}
            value={program}
            onChange={(peristiwa) => setProgram(peristiwa.target.value as ProgramPaud)}
          />
          <BidangPilih
            label={TEKS.aktivasi.labelKecamatan}
            required
            pilihan={KECAMATAN_CIMAHI.map((nilai) => ({ nilai, label: nilai }))}
            value={kecamatan}
            onChange={(peristiwa) => setKecamatan(peristiwa.target.value)}
          />
          <div className="lg:col-span-2">
            <BidangPanjang
              label={TEKS.aktivasi.labelAlamat}
              bantuan={TEKS.aktivasi.bantuanAlamat}
              rows={3}
              maxLength={BATAS.alamatJalan}
              value={alamat}
              onChange={(peristiwa) => setAlamat(peristiwa.target.value)}
              autoComplete="street-address"
            />
          </div>
          <Bidang
            label={TEKS.aktivasi.labelKepala}
            maxLength={BATAS.namaKepala}
            value={kepala}
            onChange={(peristiwa) => setKepala(peristiwa.target.value)}
            autoComplete="name"
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.aktivasi.kelompokPerjanjian}>
        <p className="text-kecil text-tinta-redup">{TEKS.aktivasi.isiPerjanjian}</p>
        <BidangCentang
          label={TEKS.aktivasi.labelSetuju}
          checked={setuju}
          onChange={(peristiwa) => setSetuju(peristiwa.target.checked)}
          galat={galat.setuju}
          required
        />
      </KelompokBidang>

      <div className="flex justify-end">
        <Tombol type="submit" ragam="utama">
          {TEKS.aktivasi.tombolLanjutAkun}
        </Tombol>
      </div>
    </form>
  );
}