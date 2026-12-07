"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang, BidangPilih, KelompokBidang } from "@/components/ui/Formulir";
import { BidangTanggal } from "@/components/ui/BidangTanggal";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";
import type { VersiUntukLembaga } from "@/server/layanan/akademik";
import { buatTahunAjaranAction } from "@/server/actions/akademik";

/**
 * Formulir A6. Isian dikirim sekaligus (satu tombol utama), bukan disimpan otomatis:
 * tahun ajaran dan kedua semesternya harus lahir bersama, jadi tidak ada StatusSimpan di sini.
 *
 * Tanggal memakai BidangTanggal (ketikan dd/mm/yyyy + pemilih kalender), bukan masukan tanggal
 * bawaan, supaya bentuknya bahasa Indonesia dan tidak melebar di HP.
 *
 * "Batas guru mengajukan rapor" DITAMPILKAN NONAKTIF: skema academic_years belum punya kolomnya,
 * jadi bidang itu tidak seolah-olah tersimpan. Alasannya terbaca di bantuan bidang.
 *
 * Galat per bidang muncul di bawah bidangnya; galat dari server yang tidak menyebut bidang
 * ditampilkan sebagai Catatan ragam="bahaya" di atas formulir (DESIGN.md 9).
 */
export function FormTahunAjaran({ kurikulum }: { kurikulum: VersiUntukLembaga[] }) {
  const router = useRouter();
  const aktif = kurikulum.find((k) => k.status === "aktif") ?? kurikulum[0] ?? null;

  const [nama, setNama] = useState("");
  const [versiId, setVersiId] = useState(aktif?.id ?? "");
  const [mulai1, setMulai1] = useState("");
  const [selesai1, setSelesai1] = useState("");
  const [mulai2, setMulai2] = useState("");
  const [selesai2, setSelesai2] = useState("");

  const [galat, setGalat] = useState<Record<string, string>>({});
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);

  function periksa(): Record<string, string> {
    const temuan: Record<string, string> = {};
    if (nama.trim().length < 4) temuan.nama = TEKS.tahunAjaranBaru.galat.namaPendek;
    if (!mulai1) temuan.mulai1 = TEKS.tahunAjaranBaru.galat.mulaiKosong;
    if (!selesai1) temuan.selesai1 = TEKS.tahunAjaranBaru.galat.selesaiKosong;
    if (!mulai2) temuan.mulai2 = TEKS.tahunAjaranBaru.galat.mulaiKosong;
    if (!selesai2) temuan.selesai2 = TEKS.tahunAjaranBaru.galat.selesaiKosong;
    if (mulai1 && selesai1 && mulai1 >= selesai1) temuan.selesai1 = TEKS.tahunAjaranBaru.galat.urutanSalah;
    if (mulai2 && selesai2 && mulai2 >= selesai2) temuan.selesai2 = TEKS.tahunAjaranBaru.galat.urutanSalah;
    if (selesai1 && mulai2 && selesai1 >= mulai2) temuan.mulai2 = TEKS.tahunAjaranBaru.galat.semesterTumpangTindih;
    return temuan;
  }

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    setGalatServer(null);
    const temuan = periksa();
    setGalat(temuan);
    if (Object.keys(temuan).length > 0) return;
    if (!versiId) {
      setGalatServer(TEKS.tahunAjaranBaru.tanpaTemplate);
      return;
    }

    setMemuat(true);
    const hasil = await buatTahunAjaranAction({
      nama: nama.trim(),
      mulai: mulai1,
      selesai: selesai2,
      curriculumVersionId: versiId,
      semester: [
        { mulai: mulai1, selesai: selesai1 },
        { mulai: mulai2, selesai: selesai2 },
      ],
    });
    setMemuat(false);

    if (!hasil.ok) {
      setGalatServer(hasil.message);
      if (hasil.fields) setGalat(hasil.fields);
      return;
    }
    /* Tahun ajaran baru langsung dibuka di A1: pengguna melihat kelas kosong dan membuat kelasnya. */
    router.push(`/kelas-anak?tahun=${hasil.data.id}`);
  }

  /** Pilihan batas pengajuan; dinonaktifkan karena belum disimpan server. */
  const pilihanBatas = TEKS.tahunAjaranBaru.batasAjukan.map((b) => ({ nilai: b.minggu, label: b.label }));

  return (
    <form onSubmit={kirim} className="flex max-w-3xl flex-col gap-4" noValidate>
      {galatServer && <Catatan ragam="bahaya">{galatServer}</Catatan>}

      <KelompokBidang judul={TEKS.tahunAjaranBaru.kelompokTahun}>
        <Bidang
          label={TEKS.tahunAjaranBaru.labelNama}
          required
          bantuan={TEKS.tahunAjaranBaru.bantuanNama}
          value={nama}
          onChange={(p) => setNama(p.target.value)}
          galat={galat.nama}
          inputMode="numeric"
          autoComplete="off"
        />
      </KelompokBidang>

      <KelompokBidang judul={TEKS.tahunAjaranBaru.kelompokSemesterI}>
        <div className="grid gap-4 lg:grid-cols-2">
          <BidangTanggal
            label={TEKS.tahunAjaranBaru.labelMulai}
            required
            nilai={mulai1}
            onUbah={setMulai1}
            galat={galat.mulai1}
          />
          <BidangTanggal
            label={TEKS.tahunAjaranBaru.labelSelesai}
            required
            nilai={selesai1}
            onUbah={setSelesai1}
            galat={galat.selesai1}
          />
        </div>
        <BidangPilih
          label={TEKS.tahunAjaranBaru.labelBatasAjukan}
          bantuan={TEKS.tahunAjaranBaru.batasBelumDipakai}
          defaultValue="2"
          disabled
          pilihan={pilihanBatas}
        />
      </KelompokBidang>

      <KelompokBidang judul={TEKS.tahunAjaranBaru.kelompokSemesterII}>
        <div className="grid gap-4 lg:grid-cols-2">
          <BidangTanggal
            label={TEKS.tahunAjaranBaru.labelMulai}
            required
            nilai={mulai2}
            onUbah={setMulai2}
            galat={galat.mulai2}
          />
          <BidangTanggal
            label={TEKS.tahunAjaranBaru.labelSelesai}
            required
            nilai={selesai2}
            onUbah={setSelesai2}
            galat={galat.selesai2}
          />
        </div>
        <BidangPilih
          label={TEKS.tahunAjaranBaru.labelBatasAjukan}
          bantuan={TEKS.tahunAjaranBaru.batasBelumDipakai}
          defaultValue="2"
          disabled
          pilihan={pilihanBatas}
        />
      </KelompokBidang>

      <KelompokBidang judul={TEKS.tahunAjaranBaru.kelompokKerangka}>
        {kurikulum.length > 0 ? (
          <BidangPilih
            label={TEKS.tahunAjaranBaru.labelTemplate}
            bantuan={TEKS.tahunAjaranBaru.bantuanTemplate}
            value={versiId}
            onChange={(p) => setVersiId(p.target.value)}
            pilihan={kurikulum.map((k) => ({
              nilai: k.id,
              label: `${k.nama} · versi ${k.versi}${k.status === "aktif" ? "" : " (arsip)"}`,
            }))}
          />
        ) : (
          <Catatan ragam="perhatian">{TEKS.tahunAjaranBaru.tanpaTemplate}</Catatan>
        )}
      </KelompokBidang>

      <Catatan ragam="info">{TEKS.tahunAjaranBaru.catatanSalin}</Catatan>

      <div className="flex flex-wrap justify-end gap-2.5">
        <Tombol onClick={() => router.push("/kelas-anak")}>{TEKS.tahunAjaranBaru.tombolBatal}</Tombol>
        <Tombol type="submit" ragam="utama" memuat={memuat} disabled={kurikulum.length === 0}>
          {TEKS.tahunAjaranBaru.tombolBuat(nama.trim())}
        </Tombol>
      </div>
    </form>
  );
}
