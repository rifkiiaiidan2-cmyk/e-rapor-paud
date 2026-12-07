import Link from "next/link";
import { BarisDaftar } from "@/components/ui/BarisDaftar";
import { BilahKuota } from "@/components/ui/BilahKuota";
import { Kosong, TabelData } from "@/components/ui/Formulir";
import { Remah } from "@/components/ui/Navigasi";
import { TautanTombol } from "@/components/ui/Tombol";
import type { KelasTampil, TahunAjaranTampil } from "@/server/layanan/akademik";
import type { KuotaToken } from "@/server/layanan/token";
import { TEKS } from "@/messages/id";
import { DialogBuatKelas } from "./buat-kelas";

/**
 * Bagian tampilan layar A1 Kelas dan anak (DESIGN.md 7.8).
 *
 * KepalaA1 memuat tiga hal yang berdiri sendiri: baris remah + dua tombol kanan (Tahun ajaran
 * baru, Naik kelompok), pemilih tahun ajaran, dan bilah kuota. Judul halaman memakai KepalaLaptop
 * di page.tsx, jadi komponen ini hanya mengisi baris alat di bawahnya.
 *
 * DaftarKelas: di laptop TabelData (kolom Kelas, Kelompok usia, Guru, Anak, Kemajuan rapor);
 * di HP satu baris per kelas, karena kolom terakhir tabel selalu terpotong di 375px.
 */

/** Kelompok usia "4-5" menjadi "4 sampai 5 tahun". */
function usia(kelompok: string): string {
  const [mulai, selesai] = kelompok.split("-");
  return TEKS.kelasAnak.kelompokUsia(mulai ?? kelompok, selesai ?? kelompok);
}

/** Nama wali kelas, atau penanda "Belum ada guru" dengan kata (bukan warna saja). */
function namaGuru(kelas: KelasTampil): { teks: string; kosong: boolean } {
  if (kelas.wali) return { teks: kelas.wali.nama, kosong: false };
  return { teks: TEKS.kelasAnak.belumAdaGuru, kosong: true };
}

export function KepalaA1({
  tahun,
  terpilih,
  kelas,
  kuota,
  sub,
}: {
  tahun: TahunAjaranTampil[];
  terpilih: TahunAjaranTampil | null;
  kelas: KelasTampil[];
  kuota: KuotaToken | null;
  sub: string;
}) {
  const jumlahAnak = kelas.reduce((n, k) => n + k.jumlahAnak, 0);

  return (
    <div className="hidden lg:block">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-garis bg-kertas px-7 py-3.5">
        <Remah item={[{ label: TEKS.menu.kelasDanAnak }]} />
        <div className="ml-auto flex flex-wrap gap-2.5">
          {/* Tambah kelas: satu dialog dua bidang, tahun ajarannya yang sedang dibuka. */}
          <DialogBuatKelas academicYearId={terpilih?.id ?? null} namaTahun={terpilih?.nama ?? ""} />
          <TautanTombol href="/kelas-anak/tahun-ajaran/baru" ragam="kedua">
            {TEKS.kelasAnak.tombolTahunAjaranBaru}
          </TautanTombol>
          {/*
            Naik kelompok (A8) belum dibangun; tombolnya ditampilkan nonaktif dengan alasan
            di catatan bawah daftar (DESIGN.md 8: sebut apa yang bisa dilakukan).
          */}
          <span
            aria-disabled="true"
            className="inline-flex min-h-sentuh cursor-not-allowed items-center justify-center gap-2 rounded-sedang border border-garis-kontrol bg-kertas px-4 font-semibold text-tinta opacity-45"
          >
            {TEKS.kelasAnak.tombolNaikKelompok}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3 px-7 pb-4 pt-5">
        <div>
          <h1 className="text-judul font-bold text-map">{TEKS.kelasAnak.judul}</h1>
          <p className="mt-0.5 text-tinta-redup">{sub}</p>
        </div>
      </div>

      {/*
        Baris saring: BidangPilih untuk tahun ajaran (DESIGN.md 7.8) dan bilah kuota di kanannya.
        Pemilih tetap ada walau tahun ajarannya hanya satu supaya label, tinggi kotak, dan target
        sentuhnya sama dengan lembaga yang punya beberapa tahun ajaran; pilihannya nonaktif.
      */}
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4 px-7 pb-5">
        <PilihTahun tahun={tahun} terpilih={terpilih} />
        <KuotaKelas kuota={kuota} jumlahAnak={jumlahAnak} />
      </div>
    </div>
  );
}

/**
 * Pemilih tahun ajaran. Selalu ditampilkan (satu pilihan = nonaktif) supaya bentuknya sama
 * dengan bidang lain di baris saring. Tanpa JavaScript, pilihan berlaku setelah tombol di
 * bawahnya ditekan; tombol itu disembunyikan bila hanya ada satu tahun ajaran.
 */
function PilihTahun({ tahun, terpilih }: { tahun: TahunAjaranTampil[]; terpilih: TahunAjaranTampil | null }) {
  const tunggal = tahun.length <= 1;
  return (
    <form method="get" className="flex flex-col gap-1">
      <label htmlFor="pilih-tahun" className="font-semibold">
        {TEKS.kelasAnak.labelTahunAjaran}
      </label>
      <select
        id="pilih-tahun"
        name="tahun"
        defaultValue={terpilih?.id ?? ""}
        disabled={tunggal}
        className="min-h-sentuh rounded-sedang border border-garis-kontrol bg-kertas px-3 text-isi text-tinta disabled:bg-latar disabled:text-tinta-redup"
      >
        {tahun.map((t) => (
          <option key={t.id} value={t.id}>
            {TEKS.kelasAnak.tahunBerjalan(t.nama)}
          </option>
        ))}
      </select>
      {!tunggal && (
        <button type="submit" className="self-start text-kecil text-pita underline underline-offset-4">
          {TEKS.kelasAnak.tombolTampilkanTahun}
        </button>
      )}
    </form>
  );
}

/** Bilah kuota: angka terpakai, total, sisa. Habis ditulis dengan kata, bukan warna saja. */
function KuotaKelas({ kuota, jumlahAnak }: { kuota: KuotaToken | null; jumlahAnak: number }) {
  if (!kuota) {
    return (
      <div className="flex flex-col gap-1">
        <p className="font-semibold">{TEKS.kelasAnak.kuotaJudul}</p>
        <p className="text-kecil text-tinta-redup">{TEKS.kelasAnak.kuotaBelumAktif}</p>
      </div>
    );
  }
  const habis = kuota.sisa <= 0;
  return (
    <div className="flex flex-col gap-1">
      <p className="font-semibold">{TEKS.kelasAnak.kuotaJudul}</p>
      <BilahKuota
        terpakai={kuota.terpakai}
        total={kuota.total}
        habis={habis}
        keterangan={
          habis
            ? TEKS.kelasAnak.kuotaPenuh(kuota.total)
            : TEKS.kelasAnak.kuota(kuota.terpakai, kuota.total, kuota.sisa)
        }
      />
      <p className="text-kecil text-tinta-redup">{TEKS.kelasAnak.jumlahAnakTersebar(jumlahAnak)}</p>
    </div>
  );
}

export function DaftarKelas({
  tahun,
  kelas,
  kuota,
}: {
  tahun: TahunAjaranTampil | null;
  kelas: KelasTampil[];
  kuota: KuotaToken | null;
}) {
  if (!tahun) {
    return (
      <div className="px-4 pb-8 lg:px-7">
        <Kosong
          judul={TEKS.kelasAnak.subTanpaTahun}
          keterangan={TEKS.tahunAjaranBaru.sub}
          aksi={<TautanTombol href="/kelas-anak/tahun-ajaran/baru" ragam="utama">{TEKS.kelasAnak.tombolTahunAjaranBaru}</TautanTombol>}
        />
      </div>
    );
  }

  if (kelas.length === 0) {
    return (
      <div className="px-4 pb-8 lg:px-7">
        {/* Keadaan kosong wajib punya satu aksi (DESIGN.md 8): buat kelas pertama di tahun ini. */}
        <Kosong
          judul={TEKS.kelasAnak.kelasKosong}
          keterangan={TEKS.kelasAnak.kelasKosongKet}
          aksi={<DialogBuatKelas academicYearId={tahun.id} namaTahun={tahun.nama} ragam="utama" />}
        />
      </div>
    );
  }

  return (
    <>
      {/* Laptop: tabel. Kemajuan rapor belum punya angka sampai tabel reports ada (langkah 5). */}
      <div className="hidden px-7 pb-6 lg:block">
        {/*
          Nama kelas sendiri yang menjadi tautan ke A2, jadi tidak ada kolom panah terpisah:
          kolom tabel persis lima seperti gambar A1 (Kelas, Kelompok usia, Guru, Anak, Kemajuan).
        */}
        <TabelData judul={TEKS.kelasAnak.judul} kolom={Object.values(TEKS.kelasAnak.kolom)}>
          {kelas.map((k) => {
            const guru = namaGuru(k);
            return (
              <tr key={k.id} className="hover:bg-latar">
                <td>
                  <Link href={`/kelas-anak/${k.id}`} className="font-semibold text-pita hover:text-map">
                    {k.nama}
                  </Link>
                </td>
                <td>{usia(k.ageGroup)}</td>
                <td className={guru.kosong ? "text-perhatian" : undefined}>{guru.teks}</td>
                <td className="angka">{k.jumlahAnak}</td>
                <td className="text-kecil text-tinta-redup">{TEKS.kelasAnak.belumAdaRapor}</td>
              </tr>
            );
          })}
        </TabelData>
      </div>

      {/*
        HP: BarisDaftar per kelas (DESIGN.md 7.8: daftar admin di HP memakai BarisDaftar, bukan
        tabel), dengan kelompok usia sebagai "kode" dan satu baris ringkas berisi anak dan guru.
      */}
      <ul className="border-t border-garis bg-kertas lg:hidden">
        {kelas.map((k) => {
          const guru = namaGuru(k);
          return (
            <BarisDaftar
              key={k.id}
              href={`/kelas-anak/${k.id}`}
              judul={k.nama}
              kode={usia(k.ageGroup)}
              ringkas={
                guru.kosong
                  ? TEKS.kelasAnak.anakRingkasTanpaGuru(k.jumlahAnak)
                  : TEKS.kelasAnak.anakRingkas(k.jumlahAnak, guru.teks)
              }
            />
          );
        })}
      </ul>

      {kuota && kuota.sisa <= 0 && (
        <p className="px-4 pb-4 text-kecil text-perhatian lg:px-7">{TEKS.kelasAnak.kuotaPenuh(kuota.total)}</p>
      )}
      <p className="px-4 pb-6 text-kecil text-tinta-redup lg:px-7">{TEKS.kelasAnak.naikKelompokBelumSiap}</p>
    </>
  );
}
