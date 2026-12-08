"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bidang } from "@/components/ui/Formulir";
import { BidangSandi } from "@/components/ui/Sandi";
import { Panel } from "@/components/ui/Panel";
import { TautanTombol, Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authClient } from "@/lib/auth-client";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * M1: masuk dengan email dan kata sandi (Better Auth). Sesudah berhasil, akun dengan lebih dari
 * satu peran mampir ke /pilih-peran; halaman itu sendiri yang meneruskan bila pilihannya cuma satu.
 */
export function FormMasuk() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | undefined>(undefined);

  async function masuk(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    setMemuat(true);
    setGalat(undefined);

    const jawab = await authClient.signIn.email({ email: email.trim().toLowerCase(), password: sandi });
    if (jawab.error) {
      setMemuat(false);
      setGalat(jawab.error.status === 429 ? TEKS.galat.terlaluSering : TEKS.galat.kataSandiSalah);
      return;
    }

    router.replace("/pilih-peran");
  }

  return (
    <>
      <Panel>
        <h1 className="text-judul-hp font-bold text-map">{TEKS.masuk.judul}</h1>

        {galat && <Catatan ragam="bahaya">{galat}</Catatan>}

        <form onSubmit={masuk} className="flex flex-col gap-4" noValidate>
          <Bidang
            label={TEKS.masuk.labelEmail}
            type="email"
            inputMode="email"
            autoComplete="email"
            maxLength={BATAS.email}
            value={email}
            onChange={(peristiwa) => setEmail(peristiwa.target.value)}
            required
          />
          <BidangSandi
            label={TEKS.masuk.labelSandi}
            autoComplete="current-password"
            maxLength={BATAS.sandi}
            value={sandi}
            onChange={(peristiwa) => setSandi(peristiwa.target.value)}
            required
          />
          <Tombol type="submit" ragam="utama" memuat={memuat}>
            {TEKS.masuk.tombolMasuk}
          </Tombol>
        </form>

        <Link href="/lupa-sandi" className="text-pita underline underline-offset-4 hover:text-map">
          {TEKS.masuk.lupaSandi}
        </Link>
      </Panel>

      <div className="flex flex-col items-center gap-2">
        <p className="text-kecil text-tinta-redup">{TEKS.masuk.baruPunyaToken}</p>
        <TautanTombol href="/aktivasi" className="w-full">
          {TEKS.masuk.tombolAktivasi}
        </TautanTombol>
      </div>
    </>
  );
}
