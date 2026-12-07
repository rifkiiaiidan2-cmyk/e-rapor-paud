"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KelompokBidang } from "@/components/ui/Formulir";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { UnggahBerkas } from "@/components/ui/UnggahBerkas";
import { BATAS_BERKAS } from "@/lib/kurikulum/skema";
import { imporKurikulumAction } from "@/server/actions/kurikulum";
import { TEKS } from "@/messages/id";

/**
 * Impor versi template kurikulum (P3). Berkas dibaca di peramban, isinya dikirim ke server
 * action imporKurikulumAction; server memeriksa seluruh berkas lebih dulu, jadi berkas yang
 * punya satu masalah tidak menulis satu baris pun (laporan 007).
 *
 * Ukuran berkas diperiksa di sini lebih dulu supaya pengguna tidak menunggu unggahan yang
 * pasti ditolak; batas 1 MB itu sama dengan BATAS_BERKAS yang dipakai validator.
 */
export function FormImporKurikulum() {
  const router = useRouter();
  const [berkas, setBerkas] = useState<File | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [galat, setGalat] = useState<string | undefined>(undefined);
  const [berhasil, setBerhasil] = useState<string | undefined>(undefined);

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    setBerhasil(undefined);
    if (!berkas) {
      setGalat(TEKS.kurikulum.galat.berkasKosong);
      return;
    }
    if (berkas.size > BATAS_BERKAS) {
      setGalat(TEKS.kurikulum.galat.berkasTerlaluBesar);
      return;
    }

    setMemuat(true);
    setGalat(undefined);
    try {
      const isi = await berkas.text();
      const jawab = await imporKurikulumAction({ berkas: isi });

      if (!jawab.ok) {
        /*
         * Masalah isi berkas dikirim per bidang ("berkas") sebagai daftar kalimat lengkap, dan
         * kalimat pertamanya sama dengan message. Dipakai daftar itu saja supaya pesannya tidak
         * tercetak dua kali.
         */
        setGalat(jawab.fields?.["berkas"] ?? jawab.message);
        return;
      }

      setBerkas(null);
      setBerhasil(
        `${TEKS.kurikulum.berhasilDiimpor(jawab.data.versi.nama, jawab.data.versi.versi, jawab.data.ringkas.totalTp)} ` +
          TEKS.kurikulum.ringkasImpor(
            jawab.data.ringkas.totalTp,
            jawab.data.ringkas.totalSubElemen,
            jawab.data.ringkas.totalElemen,
          ),
      );
      /* Tabel versi dan pohon dibaca di server; segarkan supaya versi baru langsung tampil. */
      router.refresh();
    } catch {
      /* Berkas gagal dibaca atau server tidak menjawab: sebutkan apa yang bisa dilakukan. */
      setGalat(TEKS.galat.serverTidakMenjawab);
    } finally {
      setMemuat(false);
    }
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-3">
      <KelompokBidang judul={TEKS.kurikulum.imporJudul}>
        <UnggahBerkas
          id="berkas-kurikulum"
          judul={TEKS.kurikulum.labelBerkas}
          keterangan={TEKS.kurikulum.bantuanBerkas}
          terima=".json,application/json"
          namaBerkas={berkas?.name}
          labelPilih={TEKS.kurikulum.pilihBerkas}
          labelHapus={TEKS.kurikulum.hapusBerkas}
          onPilih={(dipilih) => {
            setBerkas(dipilih);
            setGalat(undefined);
            setBerhasil(undefined);
          }}
          onHapus={() => setBerkas(null)}
        />
        <div className="flex justify-end">
          <Tombol type="submit" ragam="utama" memuat={memuat}>
            {TEKS.kurikulum.tombolJalankanImpor}
          </Tombol>
        </div>
      </KelompokBidang>

      {galat && <Catatan ragam="bahaya">{galat}</Catatan>}
      {berhasil && <Catatan ragam="berhasil">{berhasil}</Catatan>}
    </form>
  );
}
