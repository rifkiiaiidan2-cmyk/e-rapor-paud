"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang } from "@/components/ui/Formulir";
import { BidangSandi } from "@/components/ui/Sandi";
import { Panel } from "@/components/ui/Panel";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authClient } from "@/lib/auth-client";
import { daftarLewatUndanganAction, terimaUndanganAction } from "@/server/actions/undangan";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * M2: guru membuat kata sandi lalu bergabung ke lembaga pengundang.
 * Email terkunci pada alamat yang diundang: akun dibuat server dari email undangan, bukan dari
 * isian layar ini, dan pendaftaran lewat HTTP sudah dimatikan (T-016).
 *
 * Bila email undangan ternyata sudah punya akun (mis. guru yang juga mengajar di PAUD lain),
 * server menolak pembuatan akun; layar ini lalu mencoba masuk dengan kata sandi yang diketik,
 * dan menerima undangannya. Kata sandi yang salah tidak mengubah apa pun.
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

    /* Akun baru dibuat server (T-016): email diambil dari undangan, bukan dari layar ini. */
    const daftar = await daftarLewatUndanganAction({ undanganId, nama: nama.trim(), kataSandi: sandi });

    let lembagaId: string;
    if (daftar.ok) {
      /* Akun baru: langsung masuk dengan kata sandi yang baru dibuat. */
      const masuk = await authClient.signIn.email({ email: daftar.data.email, password: sandi });
      if (masuk.error) {
        setMemuat(false);
        setGalat(TEKS.galat.masukOtomatisGagal);
        return;
      }
      lembagaId = daftar.data.institutionId;
    } else if (daftar.code === "CONFLICT") {
      /* Email sudah punya akun: masuk dengan kata sandi yang diketik, lalu terima undangannya. */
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
      lembagaId = terima.data.institutionId;
    } else {
      setMemuat(false);
      setGalat(daftar.message);
      return;
    }

    try {
      await authClient.organization.setActive({ organizationId: lembagaId });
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
          maxLength={BATAS.namaOrangTua}
          value={nama}
          onChange={(peristiwa) => setNama(peristiwa.target.value)}
          galat={galatBidang.nama}
          autoComplete="name"
        />
        <Bidang
          label={TEKS.undanganLayar.labelEmail}
          type="email"
          inputMode="email"
          maxLength={BATAS.email}
          value={email}
          readOnly
          autoComplete="email"
        />
        <BidangSandi
          label={TEKS.undanganLayar.labelSandi}
          bantuan={TEKS.undanganLayar.bantuanSandi}
          required
          maxLength={BATAS.sandi}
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