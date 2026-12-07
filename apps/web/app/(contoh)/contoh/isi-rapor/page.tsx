"use client";

/**
 * LAYAR ACUAN: guru mengisi rapor satu anak (resep G2 di docs/desain/DESIGN.md).
 * Data di sini contoh. Saat membangun layar asli, salin susunan komponennya, ganti datanya.
 * Hapus folder (contoh) sebelum rilis.
 */
import { useMemo, useState } from "react";
import { Eye, FileCheck2, ListChecks, Users } from "lucide-react";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, PindahAnak, Remah } from "@/components/ui/Navigasi";
import { TabBagian, type Bagian } from "@/components/ui/TabBagian";
import { BarisCeklis, ButirCeklisHP, PitaSubElemen, TabelCeklis, type Tingkat } from "@/components/ui/Ceklis";
import { KertasRapor, KotakNarasi } from "@/components/ui/KertasRapor";
import { Catatan, StatusSimpan } from "@/components/ui/Umpan";
import { TandaStatus } from "@/components/ui/TandaStatus";
import { Tombol } from "@/components/ui/Tombol";

const MENU = [
  { href: "/kelas", label: "Kelas saya", ikon: Users, aktif: true },
  { href: "/kelas/b/ceklis", label: "Ceklis per TP", ikon: ListChecks },
  { href: "/kelas/b/cek", label: "Cek dan ajukan", ikon: FileCheck2 },
];

const SUB = [
  {
    kode: "A.I",
    nama: "Mengenal Ajaran Agama/Kepercayaan yang Dianut",
    tp: [
      "Murid mulai senang mendengar cerita sederhana tentang Allah Sang Maha Pencipta",
      "Murid mengenal nama Tuhannya sesuai dengan agama yang dianutnya",
      "Murid dapat menyebutkan nama Tuhannya dan agama yang dipeluknya",
      "Murid dapat mengenal ciptaan Tuhan",
    ],
  },
  {
    kode: "A.II",
    nama: "Mempraktikkan Ajaran Pokok Sesuai Agama/Kepercayaan",
    tp: [
      "Murid mulai mengenal kegiatan ibadah menurut agama yang dianutnya",
      "Murid mulai dapat meniru mengucapkan doa sehari-hari",
    ],
  },
];

/** Contoh sederhana. Algoritma narasi asli ada di lib/narasi/compose.ts (lihat PRD). */
function susunContoh(nilai: Record<string, Tingkat | null>): string {
  const semua = Object.values(nilai).filter(Boolean) as Tingkat[];
  const k = semua.filter((t) => t === "K").length;
  const km = semua.filter((t) => t === "KM").length;
  const kalimat = [
    k >= semua.length / 2
      ? "Ananda Zahra dengan yakin menyebutkan nama Tuhan dan agamanya saat berdoa pagi bersama."
      : "Ananda Zahra sering menyebutkan nama Tuhan dan agamanya ketika diajak bercerita.",
  ];
  if (km > 0) kalimat.push("Zahra masih perlu dibimbing untuk meniru doa sehari-hari, seperti doa sebelum makan.");
  kalimat.push("Di rumah, Ayah/Bunda dapat mengajak Ananda berdoa bersama sebelum tidur.");
  return kalimat.join(" ");
}

export default function ContohIsiRapor() {
  const [aktif, setAktif] = useState("agama");
  const [nilai, setNilai] = useState<Record<string, Tingkat | null>>({
    "A.I-1": "K", "A.I-2": "K", "A.I-3": "SM", "A.I-4": "K", "A.II-1": "SM", "A.II-2": "KM",
  });
  const pilih = (kunci: string) => (t: Tingkat) => setNilai((n) => ({ ...n, [kunci]: t }));
  const narasi = useMemo(() => susunContoh(nilai), [nilai]);
  const terisi = Object.values(nilai).filter(Boolean).length;

  const bagian: Bagian[] = [
    { id: "agama", label: "Agama dan Budi Pekerti", labelPendek: "Agama", terisi, total: 6 },
    { id: "jati-diri", label: "Jati Diri", terisi: 17, total: 17 },
    { id: "literasi", label: "Literasi dan STEAM", labelPendek: "Literasi", terisi: 11, total: 11 },
    { id: "kokurikuler", label: "Kokurikuler", terisi: 8, total: 8 },
    { id: "data", label: "Data semester", labelPendek: "Data", terisi: 9, total: 10 },
  ];

  return (
    <Kerangka lembaga="KB Tunas Melati" menu={MENU} semester="Semester II 2026/2027" pengguna="Sri Wahyuni, S.Pd." jabatan="Guru Kelompok B">
      <KepalaHP
        judul="Zahra Aulia"
        sub="Kelompok B, anak 14 dari 14"
        kembaliKe="/kelas"
        labelKembali="Kembali ke kelas"
        aksi={<Tombol ragam="diAtasMap">Lihat rapor</Tombol>}
      >
        <TabBagian ragam="hp" bagian={bagian} aktif={aktif} onPilih={setAktif} />
      </KepalaHP>

      <KepalaLaptop
        remah={<Remah item={[{ href: "/kelas", label: "Kelompok B" }, { label: "Zahra Aulia" }]} />}
        kanan={<PindahAnak posisi={14} total={14} sebelumnya="/kelas/b/anak/13" />}
        judul="Zahra Aulia"
        sub="Kelompok B, usia 5 sampai 6 tahun"
        tanda={<TandaStatus status="dikembalikan" label="Dikembalikan kepala sekolah" />}
      />

      <div className="flex flex-col gap-4 lg:px-7 lg:pb-7">
        <div className="px-4 pt-3 lg:px-0 lg:pt-0">
          <Catatan ragam="komentar" pengirim="Bu Ratna">Paragraf Literasi masih umum. Tambahkan contoh kegiatan Zahra di sentra baca.</Catatan>
        </div>

        <div className="hidden lg:block">
          <TabBagian bagian={bagian} aktif={aktif} onPilih={setAktif} />
        </div>

        <div id={`panel-${aktif}`} role="tabpanel" aria-labelledby={`tab-${aktif}`} className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5">
          {/* Laptop: tabel seperti buku */}
          <div className="hidden lg:col-span-7 lg:block">
            <TabelCeklis label="Ceklis Agama dan Budi Pekerti">
              {SUB.map((s) => (
                <div key={s.kode}>
                  <PitaSubElemen kode={s.kode} nama={s.nama} />
                  {s.tp.map((teks, i) => {
                    const kunci = `${s.kode}-${i + 1}`;
                    return <BarisCeklis key={kunci} no={i + 1} teks={teks} name={`laptop-${kunci}`} nilai={nilai[kunci] ?? null} onPilih={pilih(kunci)} />;
                  })}
                </div>
              ))}
            </TabelCeklis>
          </div>

          {/* HP: segmen per TP */}
          <div className="lg:hidden">
            {SUB.map((s) => (
              <div key={s.kode}>
                <PitaSubElemen kode={s.kode} nama={s.nama} />
                {s.tp.map((teks, i) => {
                  const kunci = `${s.kode}-${i + 1}`;
                  return <ButirCeklisHP key={kunci} no={i + 1} teks={teks} name={`hp-${kunci}`} nilai={nilai[kunci] ?? null} onPilih={pilih(kunci)} />;
                })}
              </div>
            ))}
            <div className="flex items-center gap-3 px-4 py-4">
              <StatusSimpan keadaan="tersimpan" />
              <Tombol ragam="utama" ukuran="hp" className="ml-auto">Anak berikutnya</Tombol>
            </div>
          </div>

          {/* Laptop: pratinjau halaman rapor, ikut berubah saat ceklis diisi */}
          <section aria-label="Pratinjau halaman rapor" className="hidden flex-col gap-2.5 lg:col-span-5 lg:flex">
            <div className="flex items-center justify-between text-kecil text-tinta-redup">
              <span className="inline-flex items-center gap-1.5"><Eye aria-hidden="true" className="size-4" />Halaman 6, seperti yang dicetak</span>
              <StatusSimpan keadaan="tersimpan" />
            </div>
            <KertasRapor lembaga="KB Tunas Melati, Kota Cimahi" judul="Narasi Capaian Pembelajaran" nama="Zahra Aulia" semester="II, 2026/2027">
              <KotakNarasi nomor={1} elemen="Nilai Agama dan Budi Pekerti" teks={narasi} />
              <KotakNarasi
                nomor={2}
                elemen="Jati Diri"
                teks="Ananda Zahra terbiasa mengikuti aturan bersama, seperti antre dan merapikan mainan. Zahra percaya diri memanjat dan meniti papan titian."
              />
            </KertasRapor>
            <div className="flex flex-wrap justify-end gap-2.5">
              <Tombol ragam="kedua">Ganti kalimat</Tombol>
              <Tombol ragam="utama">Ajukan ke kepala sekolah</Tombol>
            </div>
          </section>
        </div>
      </div>
    </Kerangka>
  );
}
