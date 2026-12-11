"use client";

import { BarisCeklis, ButirCeklisHP, PitaSubElemen, TabelCeklis, type Tingkat } from "@/components/ui/Ceklis";
import { KertasRapor, KotakKemajuan } from "@/components/ui/KertasRapor";
import { TEKS } from "@/messages/id";
import type { CeklisAnakDiKelas } from "@/server/layanan/ceklis";

/**
 * Tab "Kokurikuler" di G2 (resep DESIGN.md 7.2, gambar G2-K, Rancangan L06-2 misi 3): delapan
 * dimensi profil lulusan, masing-masing KM/SM/K, dan kertas halaman 7 di kanan.
 *
 * Komponen ini hanya menampilkan. Nilai dan simpan otomatis milik usePengirimCeklis di layar.tsx
 * (pengirim SAMA dengan TP: dimensi hanyalah simpul lain di tabel ceklis), papan ketik dan sorot
 * baris milik layar yang sama; yang dikirim ke sini hanya fungsi pencatat baris dan indeks sorotnya.
 *
 * Yang sengaja TIDAK ada, menyimpang dari gambar G2-K (jawaban pemilik produk 11 Des, "nama
 * kegiatan biar kosong dulu"): kotak "Kegiatan: ... Ubah untuk kelas", kalimat HP "Diisi sekali per
 * kelas", dan narasi kokurikuler 239/700 (langkah 7). Kertasnya berisi kemajuan dimensi.
 */

const T = TEKS.kokurikuler;

type Dimensi = CeklisAnakDiKelas["kokurikuler"][number];

/** Tabel laptop: satu pita, delapan baris. Baris dicatat ke layar lewat `catatBaris` untuk papan ketik. */
export function DimensiLaptop({
  dimensi,
  nilai,
  ubah,
  bisaDiubah,
  catatBaris,
  barisFokus,
}: {
  dimensi: readonly Dimensi[];
  nilai: (nodeId: string) => Tingkat | null;
  ubah: (nodeId: string, tingkat: Tingkat | null) => void;
  bisaDiubah: boolean;
  catatBaris: (indeks: number, el: HTMLDivElement | null) => void;
  /** indeks baris yang difokus papan ketik (disorot); null bila tidak ada */
  barisFokus: number | null;
}) {
  return (
    <TabelCeklis label={T.judulTabel} kolomNama={T.kolom}>
      <PitaSubElemen nama={T.pita(dimensi.length)} />
      {dimensi.map((d, i) => (
        <div key={d.id} ref={(el) => catatBaris(i, el)} className={i === barisFokus ? "bg-pita-muda" : undefined}>
          <BarisCeklis
            no={i + 1}
            jenis={T.kolom}
            teks={d.judul}
            name={d.id + "-laptop"}
            nilai={nilai(d.id)}
            onPilih={(tingkat) => ubah(d.id, tingkat)}
            disabled={!bisaDiubah}
          />
        </div>
      ))}
    </TabelCeklis>
  );
}

/** HP: pita, lalu satu butir segmen per dimensi. */
export function DimensiHP({
  dimensi,
  nilai,
  ubah,
  bisaDiubah,
}: {
  dimensi: readonly Dimensi[];
  nilai: (nodeId: string) => Tingkat | null;
  ubah: (nodeId: string, tingkat: Tingkat | null) => void;
  bisaDiubah: boolean;
}) {
  return (
    <div>
      <PitaSubElemen nama={T.pita(dimensi.length)} />
      {dimensi.map((d, i) => (
        <ButirCeklisHP
          key={d.id}
          no={i + 1}
          jenis={T.kolom}
          teks={d.judul}
          name={d.id + "-hp"}
          nilai={nilai(d.id)}
          onPilih={(tingkat) => ubah(d.id, tingkat)}
          disabled={!bisaDiubah}
        />
      ))}
    </div>
  );
}

/**
 * Kertas halaman 7: satu kotak "Kokurikuler" berisi kemajuan dimensi, hidup dari nilai di layar.
 * `nomor` = nomor kotak di buku (jumlah elemen + 1). Narasi menggantikan kotak ini di langkah 7.
 */
export function KertasKokurikuler({
  lembaga,
  nama,
  semester,
  nomor,
  terisi,
  total,
}: {
  lembaga: string;
  nama: string;
  semester: string;
  nomor: number;
  terisi: number;
  total: number;
}) {
  return (
    <KertasRapor lembaga={lembaga} judul={T.judulKertas} nama={nama} semester={semester}>
      <KotakKemajuan nomor={nomor} elemen={T.judulKotak} kemajuan={T.kemajuan(terisi, total)} keterangan={T.kemajuanKet} />
    </KertasRapor>
  );
}
