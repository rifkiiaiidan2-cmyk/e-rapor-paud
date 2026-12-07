/**
 * LAYAR ACUAN: beranda guru "Kelas saya" (resep G1 di docs/desain/DESIGN.md).
 * Data di sini contoh. Hapus folder (contoh) sebelum rilis.
 */
import Link from "next/link";
import { ChevronRight, FileCheck2, ListChecks, Users } from "lucide-react";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { BarisAnak, GrupAnak, RingkasKelas } from "@/components/ui/Kelas";
import { TandaStatus } from "@/components/ui/TandaStatus";

const MENU = [
  { href: "/kelas", label: "Kelas saya", ikon: Users, aktif: true },
  { href: "/kelas/b/ceklis", label: "Ceklis per TP", ikon: ListChecks },
  { href: "/kelas/b/cek", label: "Cek dan ajukan", ikon: FileCheck2 },
];

const RINGKAS = { diajukan: 4, siap: 4, perbaiki: 3, belum: 3 };

export default function ContohKelas() {
  return (
    <Kerangka lembaga="KB Tunas Melati" menu={MENU} semester="Semester II 2026/2027" pengguna="Sri Wahyuni, S.Pd." jabatan="Guru Kelompok B">
      {/* HP: kepala navy dengan ringkasan */}
      <header className="bg-map px-4 pb-4 pt-5 text-putih lg:hidden">
        <p className="text-keterangan text-map-teks-redup">KB Tunas Melati</p>
        <h1 className="text-judul-hp font-bold">Kelompok B</h1>
        <p className="text-kecil text-map-teks">Semester II 2026/2027. Batas pengajuan Jumat, 18 Juni.</p>
        <div className="mt-3.5">
          <RingkasKelas data={RINGKAS} diAtasMap />
        </div>
      </header>

      <KepalaLaptop judul="Kelompok B" sub="Rapor Semester II 2026/2027. Batas pengajuan Jumat, 18 Juni 2027." />

      <div className="flex flex-col gap-4 pb-6 lg:px-7">
        <div className="hidden max-w-md lg:block">
          <RingkasKelas data={RINGKAS} />
        </div>

        <Link
          href="/kelas/b/ceklis"
          className="mx-4 flex items-center gap-3 rounded-sedang border border-garis bg-kertas px-3.5 py-3 lg:mx-0"
        >
          <ListChecks aria-hidden="true" className="size-5 text-pita" />
          <span className="flex-1">
            <span className="block font-semibold">Lanjut isi ceklis per TP</span>
            <span className="block text-kecil text-tinta-redup">TP 15 dari 39, 87% kelas terisi</span>
          </span>
          <ChevronRight aria-hidden="true" className="size-4 text-garis-kontrol" />
        </Link>

        <GrupAnak judul="Perlu diperbaiki" jumlah={3}>
          <BarisAnak href="/kelas/b/anak/zahra" nama="Zahra Aulia" keterangan="Dikembalikan: paragraf Literasi masih umum" nada="bahaya" tambahan={<TandaStatus status="dikembalikan" />} />
          <BarisAnak href="/kelas/b/anak/bima" nama="Bima Saputra" keterangan="Paragraf Agama sama dengan Dimas" nada="bahaya" tambahan={<TandaStatus status="belum" label="Paragraf kembar" />} />
          <BarisAnak href="/kelas/b/anak/dimas" nama="Muhammad Dimas Pratama" keterangan="Paragraf Agama sama dengan Bima" nada="bahaya" tambahan={<TandaStatus status="belum" label="Paragraf kembar" />} />
        </GrupAnak>

        <GrupAnak judul="Belum selesai" jumlah={3}>
          <BarisAnak href="/kelas/b/anak/gilang" nama="Gilang Ramadhan" keterangan="Ceklis 41%, data semester belum diisi" tambahan={<TandaStatus status="belum" />} />
          <BarisAnak href="/kelas/b/anak/keisha" nama="Keisha Ayudia" keterangan="Ceklis 36%" tambahan={<TandaStatus status="belum" />} />
          <BarisAnak href="/kelas/b/anak/rara" nama="Kirana Putri" keterangan="Ceklis 44%" tambahan={<TandaStatus status="belum" />} />
        </GrupAnak>

        <GrupAnak judul="Siap diajukan" jumlah={4}>
          <BarisAnak href="/kelas/b/anak/arka" nama="Arka Wijaya" keterangan="Semua isian lengkap" nada="berhasil" tambahan={<TandaStatus status="siap" />} />
          <BarisAnak href="/kelas/b/anak/fathan" nama="Fathan Al Ghifari" keterangan="Semua isian lengkap" nada="berhasil" tambahan={<TandaStatus status="siap" />} />
        </GrupAnak>
      </div>
    </Kerangka>
  );
}
