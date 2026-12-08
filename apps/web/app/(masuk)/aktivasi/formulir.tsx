"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bidang } from "@/components/ui/Formulir";
import { Panel } from "@/components/ui/Panel";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { simpanKodeAktivasi } from "@/lib/aktivasi";
import { cekTokenAction } from "@/server/actions/token";
import type { HasilCekToken } from "@/server/layanan/token";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/** Alasan token ditolak menjadi kalimat yang menyebut cara memperbaikinya (DESIGN.md 9). */
function pesanAlasan(alasan: HasilCekToken["alasan"]): string {
  if (alasan === "sudah_dipakai") return TEKS.galat.tokenSudahDipakai;
  if (alasan === "dibatalkan") return TEKS.galat.tokenDibatalkan;
  return TEKS.galat.tokenKodeSalah;
}

/**
 * M0: token diperiksa saat bidang ditinggalkan dan saat tombol ditekan. Hasilnya menyebut
 * kuota supaya PAUD yakin tokennya benar sebelum mengisi data lembaga.
 */
export function FormAktivasi() {
  const router = useRouter();
  const [kode, setKode] = useState("");
  const [hasil, setHasil] = useState<HasilCekToken | null>(null);
  const [galat, setGalat] = useState<string | undefined>(undefined);
  const [memeriksa, setMemeriksa] = useState(false);

  async function periksa(): Promise<HasilCekToken | null> {
    const bersih = kode.trim();
    if (!bersih) {
      setHasil(null);
      setGalat(TEKS.galat.tokenKosong);
      return null;
    }
    setMemeriksa(true);
    const jawab = await cekTokenAction({ kode: bersih });
    setMemeriksa(false);
    if (!jawab.ok) {
      setHasil(null);
      setGalat(jawab.message);
      return null;
    }
    if (!jawab.data.berlaku) {
      setHasil(null);
      setGalat(pesanAlasan(jawab.data.alasan));
      return null;
    }
    setGalat(undefined);
    setHasil(jawab.data);
    return jawab.data;
  }

  async function lanjut(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    const token = await periksa();
    if (!token) return;
    /*
     * Kode disimpan di perangkat, bukan dibawa di URL: alamat halaman tersimpan di riwayat
     * peramban, log server, dan ikut terkirim sebagai Referer. Halaman berikutnya membaca kode
     * dari sini lalu memeriksanya ulang ke server.
     */
    simpanKodeAktivasi(kode.trim());
    router.push("/aktivasi/data");
  }

  return (
    <Panel>
      <div className="flex flex-col gap-1">
        <h1 className="text-judul-hp font-bold text-map">{TEKS.aktivasi.judul}</h1>
        <p className="text-tinta-redup">{TEKS.aktivasi.sub}</p>
      </div>

      <form onSubmit={lanjut} className="flex flex-col gap-4" noValidate>
        <Bidang
          label={TEKS.aktivasi.labelToken}
          bantuan={TEKS.aktivasi.bantuanToken}
          galat={galat}
          value={kode}
          onChange={(peristiwa) => {
            setKode(peristiwa.target.value);
            setHasil(null);
            setGalat(undefined);
          }}
          onBlur={() => {
            if (kode.trim() && !hasil) void periksa();
          }}
          maxLength={BATAS.kodeToken}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
        />

        {hasil?.berlaku && (
          <Catatan ragam="berhasil">
            <p className="font-semibold">{TEKS.aktivasi.tokenBerlaku}</p>
            <p>{TEKS.aktivasi.kuotaToken(hasil.kuota ?? 0)}</p>
          </Catatan>
        )}

        <Tombol type="submit" ragam="utama" memuat={memeriksa} disabled={kode.trim().length === 0}>
          {TEKS.aktivasi.tombolLanjut}
        </Tombol>
      </form>

      <Link href="/masuk" className="text-pita underline underline-offset-4 hover:text-map">
        {TEKS.aktivasi.sudahPunyaAkun}
      </Link>
    </Panel>
  );
}
