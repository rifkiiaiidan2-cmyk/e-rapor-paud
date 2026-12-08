"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, MessageCircle, ShieldCheck } from "lucide-react";
import { BilahKuota } from "@/components/ui/BilahKuota";
import { Bidang, BidangPanjang, BidangPilih, KelompokBidang } from "@/components/ui/Formulir";
import { KartuLembut } from "@/components/ui/KartuLembut";
import { PilihSegmen } from "@/components/ui/PilihSegmen";
import { TautanTombol, Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { BATAS, POLA_NPSN } from "@/lib/batas";
import { PROGRAM_PAUD, type ProgramPaud, type UkuranKertas } from "@/lib/lembaga";
import { TEKS } from "@/messages/id";
import { ubahPengaturanAction } from "@/server/actions/lembaga";
import type { PengaturanLembaga } from "@/server/layanan/lembaga";

/**
 * Formulir A7 Pengaturan lembaga (resep DESIGN.md 7.9 + panel baca-saja).
 *
 * Dua kolom di laptop seperti gambar acuannya: identitas lembaga di kiri, setelan cetak dan
 * panel baca-saja (token dan kuota, perjanjian pemrosesan data) di kanan. Di HP semuanya satu
 * kolom. Satu tombol utama di akhir yang menyebut hasilnya ("Simpan pengaturan"), galat di bawah
 * bidangnya, dan daftar tautan ke tiap bidang bila galatnya lebih dari satu.
 *
 * Simpan sekali kirim, bukan StatusSimpan: pengaturan dibaca bersama-sama oleh cetak, jadi
 * setengah tersimpan (mis. nama berubah, ukuran kertas belum) membingungkan. Pola ini sama
 * dengan A3 dan A6.
 *
 * Panel token dan perjanjian TIDAK bisa diubah di sini: kuota hanya bertambah lewat penjual map,
 * dan perjanjian disetujui saat aktivasi. Karena itu keduanya dirender sebagai bacaan, bukan
 * bidang isian yang dinonaktifkan.
 */
type Isian = {
  nama: string;
  npsn: string;
  program: string;
  kepala: string;
  alamatJalan: string;
  kelurahan: string;
  kecamatan: string;
  telepon: string;
  ukuranKertas: string;
  bolakBalik: boolean;
  batasRefleksi: string;
};

/** Nama bidang (kunci Zod) untuk daftar galat di atas formulir. */
const LABEL_BIDANG: Record<string, string> = {
  nama: TEKS.pengaturan.labelNama,
  npsn: TEKS.pengaturan.labelNpsn,
  program: TEKS.pengaturan.labelProgram,
  kepala: TEKS.pengaturan.labelKepala,
  alamatJalan: TEKS.pengaturan.labelAlamatJalan,
  kelurahan: TEKS.pengaturan.labelKelurahan,
  kecamatan: TEKS.pengaturan.labelKecamatan,
  telepon: TEKS.pengaturan.labelTelepon,
  ukuranKertas: TEKS.pengaturan.labelUkuranKertas,
  bolakBalik: TEKS.pengaturan.labelCaraCetak,
  batasRefleksi: TEKS.pengaturan.labelBatasRefleksi,
};

function dariPengaturan(p: PengaturanLembaga): Isian {
  return {
    nama: p.nama,
    npsn: p.npsn ?? "",
    program: p.program,
    kepala: p.kepala ?? "",
    alamatJalan: p.alamatJalan ?? "",
    kelurahan: p.kelurahan ?? "",
    kecamatan: p.kecamatan ?? "",
    telepon: p.telepon ?? "",
    ukuranKertas: p.ukuranKertas,
    bolakBalik: p.bolakBalik,
    batasRefleksi: String(p.batasRefleksi),
  };
}

export function FormPengaturan({ pengaturan }: { pengaturan: PengaturanLembaga }) {
  const router = useRouter();
  const [isi, setIsi] = useState<Isian>(() => dariPengaturan(pengaturan));
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]) {
    setIsi((lama) => ({ ...lama, [kunci]: nilai }));
    setGalat((lama) => {
      if (!lama[kunci]) return lama;
      const sisa = { ...lama };
      delete sisa[kunci];
      return sisa;
    });
    setTersimpan(false);
  }

  /** Pemeriksaan yang bisa dilakukan tanpa server; sisanya ditolak Zod di layanan. */
  function periksa(): Record<string, string> {
    const temuan: Record<string, string> = {};
    if (isi.nama.trim().length < 2) temuan.nama = TEKS.pengaturan.galat.namaPendek;
    /* NPSN opsional, tetapi bila diisi tepat 8 angka (aturan yang sama di M6 dan di server). */
    if (isi.npsn.trim() !== "" && !POLA_NPSN.test(isi.npsn.trim())) temuan.npsn = TEKS.galat.npsnTidakSah;
    if (isi.telepon.trim() !== "" && !/^[0-9 +()-]*$/.test(isi.telepon)) temuan.telepon = TEKS.galat.teleponTidakSah;
    const batas = Number(isi.batasRefleksi);
    if (!Number.isInteger(batas) || batas < 1 || batas > BATAS.batasRefleksi) {
      temuan.batasRefleksi = TEKS.pengaturan.galat.batasRefleksiTidakSah;
    }
    return temuan;
  }

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    setGalatServer(null);
    const temuan = periksa();
    setGalat(temuan);
    if (Object.keys(temuan).length > 0) return;

    setMemuat(true);
    const hasil = await ubahPengaturanAction({
      nama: isi.nama.trim(),
      npsn: isi.npsn.trim(),
      program: isi.program as ProgramPaud,
      kepala: isi.kepala.trim(),
      alamatJalan: isi.alamatJalan.trim(),
      kelurahan: isi.kelurahan.trim(),
      kecamatan: isi.kecamatan.trim(),
      telepon: isi.telepon.trim(),
      ukuranKertas: (isi.ukuranKertas === "F4" ? "F4" : "A4") as UkuranKertas,
      bolakBalik: isi.bolakBalik,
      batasRefleksi: Number(isi.batasRefleksi),
    });
    setMemuat(false);

    if (!hasil.ok) {
      setGalatServer(hasil.message);
      if (hasil.fields) setGalat(hasil.fields);
      return;
    }

    setIsi(dariPengaturan(hasil.data));
    setGalat({});
    setTersimpan(true);
    /* Nama lembaga di menu samping dan kepala layar ikut berubah setelah disimpan. */
    router.refresh();
  }

  const kunciGalat = Object.keys(galat);
  const { token, kuota } = pengaturan;

  return (
    <form onSubmit={kirim} className="flex flex-col gap-4" noValidate>
      {kunciGalat.length > 0 && (
        <Catatan ragam="bahaya">
          <span className="block">{TEKS.pengaturan.galat.ringkas(kunciGalat.length)}</span>
          <ul className="mt-1 flex flex-col gap-0.5">
            {kunciGalat.map((kunci) => (
              <li key={kunci}>
                <a href={`#bidang-${kunci}`} className="underline underline-offset-4">
                  {LABEL_BIDANG[kunci] ?? kunci}
                </a>
              </li>
            ))}
          </ul>
        </Catatan>
      )}
      {galatServer && <Catatan ragam="bahaya">{galatServer}</Catatan>}
      {tersimpan && <Catatan ragam="berhasil">{TEKS.pengaturan.berhasil}</Catatan>}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <KelompokBidang judul={TEKS.pengaturan.kelompokIdentitas}>
          {/* Di laptop dua kolom bidang seperti gambar A7; di HP satu kolom berurutan. */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Bidang
              id="bidang-nama"
              label={TEKS.pengaturan.labelNama}
              bantuan={TEKS.pengaturan.bantuanNama}
              required
              maxLength={BATAS.namaLembaga}
              value={isi.nama}
              onChange={(p) => ubah("nama", p.target.value)}
              galat={galat.nama}
              autoComplete="organization"
            />
            <Bidang
              id="bidang-npsn"
              label={TEKS.pengaturan.labelNpsn}
              bantuan={TEKS.pengaturan.bantuanNpsn}
              inputMode="numeric"
              maxLength={BATAS.npsn}
              value={isi.npsn}
              onChange={(p) => ubah("npsn", p.target.value.replace(/\D/g, ""))}
              galat={galat.npsn}
              autoComplete="off"
            />
            <BidangPilih
              id="bidang-program"
              label={TEKS.pengaturan.labelProgram}
              value={isi.program}
              onChange={(p) => ubah("program", p.target.value)}
              galat={galat.program}
              pilihan={PROGRAM_PAUD.map((nilai) => ({ nilai, label: TEKS.program[nilai] }))}
            />
            <Bidang
              id="bidang-kepala"
              label={TEKS.pengaturan.labelKepala}
              bantuan={TEKS.pengaturan.bantuanKepala}
              maxLength={BATAS.namaKepala}
              value={isi.kepala}
              onChange={(p) => ubah("kepala", p.target.value)}
              galat={galat.kepala}
              autoComplete="off"
            />
            <div className="lg:col-span-2">
              <BidangPanjang
                id="bidang-alamatJalan"
                label={TEKS.pengaturan.labelAlamatJalan}
                bantuan={TEKS.pengaturan.bantuanAlamatJalan}
                rows={3}
                maxLength={BATAS.alamatJalan}
                value={isi.alamatJalan}
                onChange={(p) => ubah("alamatJalan", p.target.value)}
                galat={galat.alamatJalan}
              />
            </div>
            <Bidang
              id="bidang-kelurahan"
              label={TEKS.pengaturan.labelKelurahan}
              maxLength={BATAS.kelurahan}
              value={isi.kelurahan}
              onChange={(p) => ubah("kelurahan", p.target.value)}
              galat={galat.kelurahan}
              autoComplete="off"
            />
            <Bidang
              id="bidang-kecamatan"
              label={TEKS.pengaturan.labelKecamatan}
              maxLength={BATAS.kecamatan}
              value={isi.kecamatan}
              onChange={(p) => ubah("kecamatan", p.target.value)}
              galat={galat.kecamatan}
              autoComplete="off"
            />
            {/* Kota dan provinsi hanya ditampilkan: nilainya dari aktivasi (keputusan A7). */}
            <div className="flex flex-col gap-1 lg:col-span-2">
              <p className="font-semibold">{TEKS.pengaturan.labelKotaProvinsi}</p>
              <p>
                {pengaturan.kota} · {pengaturan.provinsi}
              </p>
              <p className="text-kecil text-tinta-redup">{TEKS.pengaturan.bantuanKotaProvinsi}</p>
            </div>
            <Bidang
              id="bidang-telepon"
              label={TEKS.pengaturan.labelTelepon}
              bantuan={TEKS.pengaturan.bantuanTelepon}
              inputMode="tel"
              maxLength={BATAS.telepon}
              value={isi.telepon}
              onChange={(p) => ubah("telepon", p.target.value)}
              galat={galat.telepon}
              autoComplete="tel"
            />
          </div>
        </KelompokBidang>

        <div className="flex flex-col gap-4">
          <KelompokBidang judul={TEKS.pengaturan.kelompokCetak}>
            <PilihSegmen
              name="ukuran-kertas"
              label={TEKS.pengaturan.labelUkuranKertas}
              nilai={isi.ukuranKertas}
              onPilih={(nilai) => ubah("ukuranKertas", nilai)}
              galat={galat.ukuranKertas}
              opsi={[
                { nilai: "A4", label: "A4" },
                { nilai: "F4", label: "F4" },
              ]}
            />
            <PilihSegmen
              name="cara-cetak"
              label={TEKS.pengaturan.labelCaraCetak}
              bantuan={TEKS.pengaturan.bantuanCaraCetak}
              nilai={isi.bolakBalik ? "bolak-balik" : "satu-sisi"}
              onPilih={(nilai) => ubah("bolakBalik", nilai === "bolak-balik")}
              galat={galat.bolakBalik}
              opsi={[
                { nilai: "satu-sisi", label: TEKS.pengaturan.caraSatuSisi },
                { nilai: "bolak-balik", label: TEKS.pengaturan.caraBolakBalik },
              ]}
            />
            <Bidang
              id="bidang-batasRefleksi"
              label={TEKS.pengaturan.labelBatasRefleksi}
              bantuan={TEKS.pengaturan.bantuanBatasRefleksi}
              type="number"
              min={1}
              max={BATAS.batasRefleksi}
              maxLength={BATAS.batasRefleksiDigit}
              satuan={TEKS.pengaturan.satuanBatasRefleksi}
              value={isi.batasRefleksi}
              onChange={(p) => ubah("batasRefleksi", p.target.value)}
              galat={galat.batasRefleksi}
            />
            <Catatan ragam="info">{TEKS.pengaturan.catatanCetak}</Catatan>
          </KelompokBidang>

          <KartuLembut
            ikon={<KeyRound aria-hidden="true" className="size-5" />}
            judul={TEKS.pengaturan.tokenJudul}
            keterangan={
              token
                ? TEKS.pengaturan.tokenBaris(token.kodeSamar, tanggalPanjang(token.aktifSejak))
                : TEKS.pengaturan.tokenBelumAktif
            }
          >
            <div className="mt-2 flex flex-col gap-2">
              {kuota && (
                <BilahKuota
                  terpakai={kuota.terpakai}
                  total={kuota.total}
                  habis={kuota.sisa <= 0}
                  keterangan={
                    kuota.sisa <= 0
                      ? TEKS.kelasAnak.kuotaPenuh(kuota.total)
                      : TEKS.kelasAnak.kuota(kuota.terpakai, kuota.total, kuota.sisa)
                  }
                />
              )}
              <p className="text-kecil text-tinta-redup">{TEKS.pengaturan.bantuanKuota}</p>
              {/* Tombol penjual hanya tampil bila KONTAK_PENJUAL_WA diisi (keputusan A7). */}
              {pengaturan.waPenjual && (
                <div>
                  <TautanTombol href={pengaturan.waPenjual} target="_blank" rel="noreferrer">
                    <MessageCircle aria-hidden="true" className="size-4" />
                    {TEKS.pengaturan.tombolHubungiPenjual}
                  </TautanTombol>
                </div>
              )}
            </div>
          </KartuLembut>

          <KartuLembut
            ikon={<ShieldCheck aria-hidden="true" className="size-5" />}
            judul={TEKS.pengaturan.kelompokPerjanjian}
            keterangan={
              pengaturan.perjanjianDisetujuiPada
                ? TEKS.pengaturan.disetujuiPada(tanggalPanjang(pengaturan.perjanjianDisetujuiPada))
                : TEKS.pengaturan.perjanjianBelum
            }
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Tombol type="submit" ragam="utama" memuat={memuat}>
          {TEKS.pengaturan.tombolSimpan}
        </Tombol>
      </div>
    </form>
  );
}

/** Tanggal ISO menjadi tanggal panjang bahasa Indonesia, mis. "15 Juli 2025"; kosong bila null. */
function tanggalPanjang(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}
