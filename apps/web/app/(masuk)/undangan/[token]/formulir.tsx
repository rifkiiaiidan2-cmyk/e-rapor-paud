"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang } from "@/components/ui/Formulir";
import { BidangSandi } from "@/components/ui/Sandi";
import { Panel } from "@/components/ui/Panel";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authClient } from "@/lib/auth-client";
import { terimaUndanganAction } from "@/server/actions/undangan";
import { TEKS } from "@/messages/id";

/**
 * M2: guru membuat kata sandi lalu bergabung ke lembaga pengundang.
 * Email terkunci pada alamat yang diundang (server menolak undangan untuk email lain).
 */
export function FormUndangan({
  undanganId,
  email,
  pengundang,
  lembaga,
}: {
  undanganId: string;
  email: string;
  pengundang: string;
  lembaga: string;
}) {
  const router = useRouter();
  const [nama, setNama] = useState("");
  const [sandi, setSandi] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | undefined>(undefined);
  const [galatBidang, setGalatBidang] = useState<{ nama?: string; sandi?: string }>({});

  async function buat(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();

    const temuan: { nama?: string; sandi?: string } = {};
    if (nama.trim().length < 2) temuan.nama = TEKS.galat.namaBelumBenar;
    if (sandi.length < 8) temuan.sandi = TEKS.galat.kataSandiPendek;
    setGalatBidang(temuan);
    if (temuan.nama || temuan.sandi) return;

    setMemuat(true);
    setGalat(undefined);

    /* Akun baru; bila emailnya sudah punya akun, better-auth menolak dan kita coba masuk. */
    await authClient.signUp.email({ name: nama.trim(), email, password: sandi });

    const masuk = await authClient.signIn.email({ email, password: sandi });
    if (masuk.error) {
      setMemuat(false);
      setGalat(TEKS.galat.akunSudahAda);
      return;
    }

    const terima = await terimaUndanganAction({ invitationId: undanganId });
    if (!terima.ok) {
      setMemuat(false);
      setGalat(terima.message);
      return;
    }

    try {
      await authClient.organization.setActive({ organizationId: terima.data.institutionId });
    } catch {
      /* server tetap memakai keanggotaan pertama bila lembaga aktif gagal disetel */
    }

    setMemuat(false);
    router.replace("/pilih-peran");
  }

  return (
    <Panel>
      <div className="flex flex-col gap-1">
        <h1 className="text-judul-hp font-bold text-map">{TEKS.undanganLayar.judul}</h1>
        <p className="text-tinta-redup">{TEKS.undanganLayar.sub(pengundang, lembaga)}</p>
      </div>

      {galat && <Catatan ragam="bahaya">{galat}</Catatan>}

      <form onSubmit={buat} className="flex flex-col gap-4" noValidate>
        <Bidang
          label={TEKS.undanganLayar.labelNama}
          required
          value={nama}
          onChange={(peristiwa) => setNama(peristiwa.target.value)}
          galat={galatBidang.nama}
          autoComplete="name"
        />
        <Bidang
          label={TEKS.undanganLayar.labelEmail}
          type="email"
          inputMode="email"
          value={email}
          readOnly
          autoComplete="email"
        />
        <BidangSandi
          label={TEKS.undanganLayar.labelSandi}
          bantuan={TEKS.undanganLayar.bantuanSandi}
          required
          value={sandi}
          onChange={(peristiwa) => setSandi(peristiwa.target.value)}
          galat={galatBidang.sandi}
          autoComplete="new-password"
        />
        <Tombol type="submit" ragam="utama" memuat={memuat}>
          {TEKS.undanganLayar.tombolBuat}
        </Tombol>
      </form>
    </Panel>
  );
}