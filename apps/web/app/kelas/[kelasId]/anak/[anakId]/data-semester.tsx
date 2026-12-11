"use client";

import { AlertTriangle } from "lucide-react";
import { Bidang, KelompokBidang } from "@/components/ui/Formulir";
import { KertasRapor } from "@/components/ui/KertasRapor";
import { PilihSegmen, type OpsiSegmen } from "@/components/ui/PilihSegmen";
import { BATAS } from "@/lib/batas";
import { cn } from "@/lib/cn";
import { formatAngka } from "@/lib/semester/angka";
import { periksaRentang, RENTANG_WAJAR } from "@/lib/semester/rentang";
import { TEKS } from "@/messages/id";
import type { BidangUkuranSemester, IsianSemesterAnak, RatingTumbuh } from "@/server/layanan/isian-semester";
import { adalahHari } from "./aturan-isian";
import type { PengirimIsian } from "./pengirim-isian";

/**
 * Tab "Data semester" di G2 (resep DESIGN.md 7.9, gambar G2-D, Rancangan L06-1 misi 8): ukuran
 * badan, ketidakhadiran, dan evaluasi tumbuh kembang satu anak, plus kertas halaman 7 di kanan.
 *
 * Komponen ini hanya menampilkan. Nilai, teks kolom, galat, dan simpan otomatis semuanya milik
 * `usePengirimIsian` (pengirim-isian.ts); aturannya di aturan-isian.ts.
 *
 * Angka di luar kewajaran (tinggi 1080 cm) memakai tampilan galat kolom (tepi dan teks merah)
 * seperti gambar, tetapi TIDAK memblokir: angkanya tetap tersimpan, dan kalimatnya selalu
 * berakhiran "Boleh tetap disimpan." Galat yang sebenarnya (teks tak terbaca) menang atas peringatan.
 */

const T = TEKS.dataSemester;

const OPSI_TUMBUH: OpsiSegmen[] = [
  { nilai: "K", label: T.opsiTumbuh.K },
  { nilai: "C", label: T.opsiTumbuh.C },
  { nilai: "B", label: T.opsiTumbuh.B },
];

/** Kolom ukuran badan dan ketidakhadiran, urut seperti gambar. */
const KOLOM_UKURAN: { bidang: BidangUkuranSemester; label: string; bantuan?: string }[] = [
  { bidang: "berat", label: T.berat, bantuan: T.beratBantuan },
  { bidang: "tinggi", label: T.tinggi },
  { bidang: "kepala", label: T.kepala },
];

const KOLOM_HARI: { bidang: BidangUkuranSemester; label: string }[] = [
  { bidang: "sakit", label: T.sakit },
  { bidang: "izin", label: T.izin },
  { bidang: "tanpa_keterangan", label: T.tanpaKeterangan },
];

/** Satuan ukuran dari rentang wajar, supaya "kg" dan "cm" hanya ditulis di satu tempat. */
function satuanUkuran(bidang: BidangUkuranSemester): string | undefined {
  return bidang === "berat" || bidang === "tinggi" || bidang === "kepala" ? RENTANG_WAJAR[bidang].satuan : undefined;
}

function KolomAngka({
  bidang,
  label,
  bantuan,
  pengirim,
  disabled,
}: {
  bidang: BidangUkuranSemester;
  label: string;
  bantuan?: string;
  pengirim: PengirimIsian;
  disabled: boolean;
}) {
  const hari = adalahHari(bidang);
  /* Galat sungguhan (teks tak terbaca) lebih dulu; peringatan rentang dihitung dari angka yang tersimpan. */
  const pesan = pengirim.galat(bidang) ?? periksaRentang(bidang, pengirim.ukuran(bidang))?.pesan;
  return (
    <Bidang
      id={"isian-" + bidang}
      label={label}
      bantuan={bantuan}
      satuan={satuanUkuran(bidang)}
      inputMode={hari ? "numeric" : "decimal"}
      autoComplete="off"
      maxLength={hari ? BATAS.hari : BATAS.angkaUkuran}
      value={pengirim.teks(bidang)}
      disabled={disabled}
      galat={pesan}
      onChange={(e) => pengirim.ketik(bidang, e.target.value)}
      onFocus={() => pengirim.fokus(bidang)}
      onBlur={() => pengirim.lepasFokus(bidang)}
    />
  );
}

/** Kolom kiri: tiga kelompok isian. */
export function FormDataSemester({
  butir,
  pengirim,
  bisaDiubah,
}: {
  butir: IsianSemesterAnak["butir"];
  pengirim: PengirimIsian;
  bisaDiubah: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      <KelompokBidang judul={T.ukuranJudul}>
        <div className="grid gap-4 lg:grid-cols-3">
          {KOLOM_UKURAN.map((k) => (
            <KolomAngka key={k.bidang} {...k} pengirim={pengirim} disabled={!bisaDiubah} />
          ))}
        </div>
      </KelompokBidang>

      <KelompokBidang judul={T.hadirJudul}>
        {/* Tiga kolom sebaris di semua lebar; satuan "hari" satu kali di bawahnya (375 px tidak muat satuan per kolom). */}
        <div className="grid grid-cols-3 gap-3 lg:gap-4">
          {KOLOM_HARI.map((k) => (
            <KolomAngka key={k.bidang} {...k} pengirim={pengirim} disabled={!bisaDiubah} />
          ))}
        </div>
        <p className="text-kecil text-tinta-redup">{T.hadirKet}</p>
      </KelompokBidang>

      {butir.length > 0 && (
        <KelompokBidang judul={T.tumbuhJudul}>
          <p className="text-kecil text-tinta-redup">{T.tumbuhKet}</p>
          {butir.map((b) => (
            <PilihSegmen
              key={b.id}
              label={b.judul}
              opsi={OPSI_TUMBUH}
              nilai={pengirim.rating(b.id)}
              onPilih={(nilai) => pengirim.ubahRating(b.id, nilai as RatingTumbuh)}
              name={"tumbuh-" + b.id}
              disabled={!bisaDiubah}
            />
          ))}
        </KelompokBidang>
      )}
    </div>
  );
}

/** Satu baris ringkasan di kertas; `peringatan` memberi ikon dan teks tersembunyi, bukan warna saja. */
function BarisRingkas({ label, nilai, peringatan }: { label: string; nilai: string; peringatan?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-garis-muda px-2.5 py-1.5 first:border-t-0">
      <dt className="text-tinta-redup">{label}</dt>
      <dd className={cn("angka inline-flex items-center gap-1 font-semibold", peringatan && "text-bahaya")}>
        {peringatan && <AlertTriangle aria-hidden="true" className="size-3.5" />}
        {nilai}
        {peringatan && <span className="sr-only">, di luar kewajaran</span>}
      </dd>
    </div>
  );
}

/**
 * Kolom kanan (laptop) dan lembar "Lihat rapor" (HP) untuk tab ini: ringkasan data semester seperti
 * yang tercetak di halaman 7. Angkanya dari nilai di layar, jadi berubah begitu guru mengetik.
 * Tumbuh kembang belum tampil di sini: gambar G2-D hanya menunjukkan ukuran dan ketidakhadiran.
 */
export function KertasDataSemester({
  lembaga,
  nama,
  semester,
  pengirim,
}: {
  lembaga: string;
  nama: string;
  semester: string;
  pengirim: PengirimIsian;
}) {
  const baris = (bidang: "berat" | "tinggi" | "kepala", label: string) => {
    const nilai = pengirim.ukuran(bidang);
    return (
      <BarisRingkas
        key={bidang}
        label={label}
        nilai={nilai === null ? T.kosongRingkas : `${formatAngka(nilai)} ${RENTANG_WAJAR[bidang].satuan}`}
        peringatan={periksaRentang(bidang, nilai) !== null}
      />
    );
  };
  const hari = (bidang: BidangUkuranSemester) => pengirim.ukuran(bidang) ?? 0;
  const adaPeringatanHari = KOLOM_HARI.some((k) => periksaRentang(k.bidang, hari(k.bidang)) !== null);

  return (
    <KertasRapor lembaga={lembaga} judul={T.judulKertas} nama={nama} semester={semester}>
      <dl className="border border-map font-ui text-keterangan">
        {baris("berat", T.berat)}
        {baris("tinggi", T.tinggi)}
        {baris("kepala", T.kepala)}
        <BarisRingkas
          label={T.ringkasHari}
          nilai={T.ringkasHariNilai(
            formatAngka(hari("sakit")),
            formatAngka(hari("izin")),
            formatAngka(hari("tanpa_keterangan")),
          )}
          peringatan={adaPeringatanHari}
        />
      </dl>
    </KertasRapor>
  );
}
