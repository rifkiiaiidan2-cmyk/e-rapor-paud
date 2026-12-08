"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang, KelompokBidang } from "@/components/ui/Formulir";
import { BidangSandi } from "@/components/ui/Sandi";
import { Panel } from "@/components/ui/Panel";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authClient } from "@/lib/auth-client";
import { hapusDataAktivasi, type DataAktivasi } from "@/lib/aktivasi";
import { aktifkanTokenAction } from "@/server/actions/token";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * M6-2: akun pengelola. Aktifkan token mengirim data lembaga (langkah 1) dan akun sekaligus,
 * lalu pengguna langsung masuk dan mendarat di beranda lembaga (M6-3).
 * Kode token tidak diterima lewat URL: dibaca dari perangkat (lib/aktivasi.ts), tempat M6-1
 * menyimpannya bersama data lembaga.
 *
 * Data lembaga datang sebagai prop dari PenjagaToken, yang membacanya dari perangkat sebelum
 * layar ini dibuka. Formulir tidak membaca perangkat sendiri supaya tidak perlu menyetel state
 * di badan effect (aturan react-hooks/set-state-in-effect).
 */
export function FormAkun({ data }: { data: DataAktivasi | null }) {
  const router = useRouter();
  const [nama, setNama] = useState(data?.lembaga.namaKepala ?? "");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | undefined>(undefined);
  const [galatBidang, setGalatBidang] = useState<{ nama?: string; email?: string; sandi?: string }>({});

  /*
   * Isian langkah 1 tidak ada di perangkat (mis. halaman ini dibuka langsung tanpa mengisi data
   * PAUD): kembali ke awal aktivasi. Effect ini hanya berpindah halaman, tidak menyetel state.
   */
  useEffect(() => {
    if (!data) router.replace("/aktivasi");
  }, [data, router]);

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    if (!data) return;

    const temuan: { nama?: string; email?: string; sandi?: string } = {};
    if (nama.trim().length < 2) temuan.nama = TEKS.galat.namaBelumBenar;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) temuan.email = TEKS.galat.emailBelumBenar;
    if (sandi.length < 8) temuan.sandi = TEKS.galat.kataSandiPendek;
    setGalatBidang(temuan);
    if (temuan.nama || temuan.email || temuan.sandi) return;

    setMemuat(true);
    setGalat(undefined);
    const surel = email.trim().toLowerCase();

    const jawab = await aktifkanTokenAction({
      kode: data.kode,
      lembaga: data.lembaga,
      akun: { nama: nama.trim(), email: surel, kataSandi: sandi },
      setujuPemrosesanData: true,
    });

    if (!jawab.ok) {
      setMemuat(false);
      setGalat(jawab.message);
      setGalatBidang({
        nama: jawab.fields?.["akun.nama"],
        email: jawab.fields?.["akun.email"],
        sandi: jawab.fields?.["akun.kataSandi"],
      });
      return;
    }

    const masuk = await authClient.signIn.email({ email: surel, password: sandi });
    setMemuat(false);
    if (masuk.error) {
      hapusDataAktivasi();
      setGalat(TEKS.galat.masukOtomatisGagal);
      return;
    }

    hapusDataAktivasi();
    router.replace("/kelas-anak");
  }

  return (
    <Panel>
      <div className="flex flex-col gap-1">
        <p className="text-kecil text-tinta-redup">{TEKS.aktivasi.langkah2}</p>
        <h1 className="text-judul-hp font-bold text-map">{TEKS.aktivasi.judulAkun}</h1>
        <p className="text-tinta-redup">{TEKS.aktivasi.subAkun}</p>
      </div>

      {galat && <Catatan ragam="bahaya">{galat}</Catatan>}

      <form onSubmit={kirim} className="flex flex-col gap-4" noValidate>
        <KelompokBidang judul={TEKS.aktivasi.kelompokAkun}>
          <Bidang
            label={TEKS.aktivasi.labelNama}
            bantuan={TEKS.aktivasi.bantuanNama}
            required
            maxLength={BATAS.namaOrangTua}
            value={nama}
            onChange={(peristiwa) => setNama(peristiwa.target.value)}
            galat={galatBidang.nama}
            autoComplete="name"
          />
          <Bidang
            label={TEKS.aktivasi.labelEmail}
            bantuan={TEKS.aktivasi.bantuanEmail}
            required
            type="email"
            inputMode="email"
            maxLength={BATAS.email}
            value={email}
            onChange={(peristiwa) => setEmail(peristiwa.target.value)}
            galat={galatBidang.email}
            autoComplete="email"
          />
          <BidangSandi
            label={TEKS.aktivasi.labelSandi}
            bantuan={TEKS.aktivasi.bantuanSandi}
            required
            maxLength={BATAS.sandi}
            value={sandi}
            onChange={(peristiwa) => setSandi(peristiwa.target.value)}
            galat={galatBidang.sandi}
            autoComplete="new-password"
          />
        </KelompokBidang>

        <Tombol type="submit" ragam="utama" memuat={memuat}>
          {TEKS.aktivasi.tombolBuatAkun}
        </Tombol>
      </form>
    </Panel>
  );
}
