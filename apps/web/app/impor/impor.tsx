"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Download, Upload } from "lucide-react";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { BilahKuota } from "@/components/ui/BilahKuota";
import { BidangPilih, TabelData } from "@/components/ui/Formulir";
import { KepalaHP, Remah } from "@/components/ui/Navigasi";
import { TautanTombol, Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { UnggahBerkas } from "@/components/ui/UnggahBerkas";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";
import type { KuotaToken } from "@/server/layanan/token";
import type { HasilImpor, PratinjauImpor } from "@/server/layanan/impor";
import { pratinjauImporAnakAction, simpanImporAnakAction, unduhTemplatImporAnakAction } from "@/server/actions/impor";

/**
 * A4 Impor anak dari Excel: unggah (A4), periksa (A4-P), selesai (A4 langkah 3).
 *
 * Berkas dibaca DI PERAMBAN lalu dikirim sebagai base64; server membacanya di memori dan tidak
 * menyimpan berkasnya (belum ada MinIO, keputusan STATUS.md 2026-12-07). Karena itu layar ini
 * tidak punya StatusSimpan: setiap langkah berakhir dengan tombol yang menyebut hasilnya
 * ("Periksa berkas", "Impor 28 anak"), bukan simpan otomatis.
 *
 * Langkah 2 memakai angka dari server apa adanya: jumlah siap, jumlah bermasalah, dan
 * bisaDisimpan (baris siap yang masih tertampung sisa kuota). Baris yang tidak tertampung kuota
 * TIDAK dikirim, dan kalimatnya menyebut berapa yang tertahan supaya tidak ada data yang hilang
 * diam-diam.
 */
export interface KelasTujuan {
  id: string;
  nama: string;
  jumlahAnak: number;
  tahunAjaran: string;
}

type Langkah = "unggah" | "periksa" | "selesai";

export function FormImpor({ kelas, kuota }: { kelas: KelasTujuan[]; kuota: KuotaToken | null }) {
  const router = useRouter();
  const banyakTahun = new Set(kelas.map((k) => k.tahunAjaran)).size > 1;

  const [langkah, setLangkah] = useState<Langkah>("unggah");
  const [classId, setClassId] = useState(kelas[0]?.id ?? "");
  const [berkas, setBerkas] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<PratinjauImpor | null>(null);
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [mengunduh, setMengunduh] = useState(false);

  const kelasTerpilih = kelas.find((k) => k.id === classId) ?? null;

  function pilihBerkas(dipilih: File | null) {
    setBerkas(dipilih);
    setGalat(null);
  }

  /** Langkah 1 -> 2: berkas diperiksa di server; tidak ada yang ditulis ke basis data. */
  async function periksa() {
    setGalat(null);
    if (!classId) {
      setGalat(TEKS.imporAnak.galat.kelasTidakDipilih);
      return;
    }
    if (!berkas) {
      setGalat(TEKS.imporAnak.berkasBelumDipilih);
      return;
    }
    setMemuat(true);
    try {
      const base64 = await keBase64(berkas);
      const jawab = await pratinjauImporAnakAction({ classId, berkas: { nama: berkas.name, base64 } });
      if (!jawab.ok) {
        /* Galat berkas (bukan .xlsx, kosong, kebesaran, kolom wajib hilang) sampai ke sini. */
        setGalat(jawab.fields?.["berkas"] ?? jawab.message);
        return;
      }
      setPratinjau(jawab.data);
      setLangkah("periksa");
    } catch {
      setGalat(TEKS.galat.serverTidakMenjawab);
    } finally {
      setMemuat(false);
    }
  }

  /** Langkah 2 -> 3: baris siap disimpan dalam satu transaksi di server. */
  async function simpan() {
    if (!pratinjau) return;
    setGalat(null);
    setMemuat(true);
    /* Hanya baris yang masih tertampung kuota; server tetap menghitung ulang sisa kuota sendiri. */
    const baris = pratinjau.siap.slice(0, pratinjau.bisaDisimpan);
    const jawab = await simpanImporAnakAction({ classId, namaBerkas: pratinjau.namaBerkas ?? undefined, baris });
    setMemuat(false);
    if (!jawab.ok) {
      setGalat(jawab.message);
      return;
    }
    setHasil(jawab.data);
    setLangkah("selesai");
    /* Sisa kuota di A1 dan A4 dibaca server, jadi halaman disegarkan. */
    router.refresh();
  }

  /** Templat .xlsx dari server (base64) diubah jadi unduhan di peramban. */
  async function unduhTemplat() {
    setGalat(null);
    setMengunduh(true);
    try {
      const jawab = await unduhTemplatImporAnakAction();
      if (!jawab.ok) {
        setGalat(jawab.message);
        return;
      }
      const biner = Uint8Array.from(atob(jawab.data.base64), (huruf) => huruf.charCodeAt(0));
      const tautan = document.createElement("a");
      tautan.href = URL.createObjectURL(
        new Blob([biner], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
      );
      tautan.download = jawab.data.namaBerkas;
      tautan.click();
      URL.revokeObjectURL(tautan.href);
    } catch {
      setGalat(TEKS.galat.serverTidakMenjawab);
    } finally {
      setMengunduh(false);
    }
  }

  function kembali() {
    setPratinjau(null);
    setGalat(null);
    setLangkah("unggah");
  }

  const sub = {
    unggah: TEKS.imporAnak.langkahUnggah,
    periksa: TEKS.imporAnak.langkahPeriksaBerkas(pratinjau?.namaBerkas ?? ""),
    selesai: TEKS.imporAnak.langkahSelesai,
  }[langkah];

  return (
    <>
      <KepalaHP judul={TEKS.imporAnak.judul} sub={sub} />

      <div className="hidden lg:block">
        <div className="border-b border-garis bg-kertas px-7 py-3.5">
          {/*
            Butir tinjauan T-035b: remah mulai dari "Kelas dan anak", karena /impor dibuka dari
            sana (kepala A2) dan menu kepala satuan tidak memuat Impor. Sebelumnya remah dimulai
            dari "Impor", sehingga tidak ada jalan kembali yang terlihat.
          */}
          <Remah
            item={
              langkah === "unggah"
                ? [{ href: "/kelas-anak", label: TEKS.menu.kelasDanAnak }, { label: TEKS.menu.impor }]
                : [
                    { href: "/kelas-anak", label: TEKS.menu.kelasDanAnak },
                    { href: "/impor", label: TEKS.menu.impor },
                    { label: TEKS.imporAnak.remahPeriksa },
                  ]
            }
          />
        </div>
        <KepalaLaptop judul={TEKS.imporAnak.judul} sub={sub} />
      </div>

      <div className="flex max-w-3xl flex-col gap-4 px-4 pb-8 pt-4 lg:px-7 lg:pt-4">
        {galat && <Catatan ragam="bahaya">{galat}</Catatan>}

        {langkah === "unggah" && (
          <>
            <BidangPilih
              label={TEKS.imporAnak.labelKelas}
              bantuan={TEKS.imporAnak.kelasBantuan}
              value={classId}
              onChange={(p) => setClassId(p.target.value)}
              pilihan={kelas.map((k) => ({ nilai: k.id, label: labelKelas(k, banyakTahun) }))}
            />

            <UnggahBerkas
              id="berkas-impor-anak"
              judul={TEKS.imporAnak.tarikBerkas}
              keterangan={TEKS.imporAnak.bantuanBerkas(BATAS.barisImpor)}
              terima=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              namaBerkas={berkas?.name}
              labelPilih={TEKS.imporAnak.pilihBerkas}
              labelHapus={TEKS.imporAnak.hapusBerkas}
              onPilih={pilihBerkas}
              onHapus={() => pilihBerkas(null)}
            />

            <Catatan
              ragam="info"
              aksi={
                <Tombol type="button" ragam="teks" onClick={unduhTemplat} memuat={mengunduh}>
                  <Download aria-hidden="true" className="size-4" />
                  {TEKS.imporAnak.unduhTemplat}
                </Tombol>
              }
            >
              {TEKS.imporAnak.catatanTemplat}
            </Catatan>

            <Kuota kuota={kuota} />

            <div className="flex justify-end">
              <Tombol type="button" ragam="utama" onClick={periksa} memuat={memuat} disabled={!berkas}>
                <Upload aria-hidden="true" className="size-4" />
                {TEKS.imporAnak.periksaBerkas}
              </Tombol>
            </div>
          </>
        )}

        {langkah === "periksa" && pratinjau && (
          <Periksa pratinjau={pratinjau} memuat={memuat} onKembali={kembali} onSimpan={simpan} />
        )}

        {langkah === "selesai" && hasil && (
          <Selesai hasil={hasil} kelas={kelasTerpilih} />
        )}
      </div>
    </>
  );
}

/** Langkah 2 (A4-P): ringkasan hasil pemeriksaan, daftar baris, lalu tombol simpan. */
function Periksa({
  pratinjau,
  memuat,
  onKembali,
  onSimpan,
}: {
  pratinjau: PratinjauImpor;
  memuat: boolean;
  onKembali: () => void;
  onSimpan: () => void;
}) {
  const adaMasalah = pratinjau.jumlahBermasalah > 0;
  const tertahan = pratinjau.jumlahSiap - pratinjau.bisaDisimpan;

  return (
    <>
      {adaMasalah && (
        <Catatan ragam="perhatian">
          <span className="block font-semibold">{TEKS.imporAnak.barisBermasalah(pratinjau.jumlahBermasalah)}</span>
          {TEKS.imporAnak.siapDiimpor(pratinjau.jumlahSiap, pratinjau.jumlahBermasalah)}
        </Catatan>
      )}
      {!adaMasalah && pratinjau.jumlahSiap > 0 && (
        <Catatan ragam="berhasil">{TEKS.imporAnak.siapDiimpor(pratinjau.jumlahSiap, 0)}</Catatan>
      )}
      {pratinjau.kuota === null && <Catatan ragam="perhatian">{TEKS.galat.kuotaBelumAktif}</Catatan>}
      {pratinjau.jumlahSiap === 0 && <Catatan ragam="bahaya">{TEKS.imporAnak.galat.tidakAdaYangSiap}</Catatan>}
      {tertahan > 0 && (
        <Catatan ragam="perhatian">{TEKS.imporAnak.sisaTertahan(pratinjau.bisaDisimpan, pratinjau.jumlahSiap)}</Catatan>
      )}
      {pratinjau.kolomDiabaikan.length > 0 && (
        <Catatan ragam="info">{TEKS.imporAnak.kolomDiabaikan(pratinjau.kolomDiabaikan)}</Catatan>
      )}

      {/* Laptop: tabel. HP: daftar satu baris per baris berkas (kolom terakhir tabel terpotong di 375px). */}
      <div className="hidden lg:block">
        <TabelData judul={TEKS.imporAnak.judulDaftar} kolom={Object.values(TEKS.imporAnak.kolom)}>
          {pratinjau.baris.map((b) => (
            <tr key={b.baris}>
              <td className="angka text-tinta-redup">{b.baris}</td>
              <td className="font-semibold">{b.nama ?? "-"}</td>
              <td>{b.panggilan ?? "-"}</td>
              <td className="angka">{tanggalPendek(b.tanggalLahir)}</td>
              <td>
                <KeadaanBaris alasan={b.alasan} />
              </td>
            </tr>
          ))}
        </TabelData>
      </div>

      <ul className="border-t border-garis bg-kertas lg:hidden">
        {pratinjau.baris.map((b) => (
          <li key={b.baris} className="border-b border-garis-muda px-4 py-3 last:border-b-0">
            <p className="font-semibold">
              {TEKS.imporAnak.barisKe(b.baris)} {b.nama ?? "-"}
            </p>
            <p className="text-kecil text-tinta-redup">
              {[b.panggilan ?? "-", tanggalPendek(b.tanggalLahir)].join(" · ")}
            </p>
            <KeadaanBaris alasan={b.alasan} />
          </li>
        ))}
      </ul>

      <p className="text-kecil text-tinta-redup">
        {TEKS.imporAnak.menampilkanSebagian(pratinjau.baris.length, pratinjau.jumlahBaris)}
      </p>

      <div className="flex flex-wrap justify-end gap-2.5">
        <Tombol type="button" onClick={onKembali}>
          {TEKS.imporAnak.kembali}
        </Tombol>
        <Tombol
          type="button"
          ragam="utama"
          onClick={onSimpan}
          memuat={memuat}
          disabled={pratinjau.terhambat || pratinjau.bisaDisimpan === 0}
        >
          {TEKS.imporAnak.imporAnak(pratinjau.bisaDisimpan)}
        </Tombol>
      </div>
    </>
  );
}

/** Langkah 3: jumlah yang tersimpan, sisa kuota, dan jalan ke kelas tujuannya. */
function Selesai({ hasil, kelas }: { hasil: HasilImpor; kelas: KelasTujuan | null }) {
  return (
    <>
      <Catatan ragam="berhasil">
        {TEKS.imporAnak.imporSelesai(hasil.jumlahDiimpor, kelas?.nama ?? TEKS.imporAnak.kelasTujuan)}
      </Catatan>
      <Kuota kuota={hasil.kuota} />
      {kelas && (
        <div className="flex flex-wrap justify-end">
          <TautanTombol href={`/kelas-anak/${kelas.id}`} ragam="utama">
            {TEKS.imporAnak.bukaKelas(kelas.nama)}
          </TautanTombol>
        </div>
      )}
    </>
  );
}

/**
 * Sisa kuota anak, sama bentuknya dengan A1: judul, batang pemakaian, lalu kalimat angka.
 * Kuota yang belum aktif ditulis dengan kata, bukan batang kosong yang membingungkan.
 */
function Kuota({ kuota }: { kuota: KuotaToken | null }) {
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
          habis ? TEKS.kelasAnak.kuotaPenuh(kuota.total) : TEKS.kelasAnak.kuota(kuota.terpakai, kuota.total, kuota.sisa)
        }
      />
    </div>
  );
}

/** Keadaan satu baris: ikon + kata, tidak pernah warna saja (DESIGN.md 10). */
function KeadaanBaris({ alasan }: { alasan: string | null }) {
  if (alasan === null) {
    return (
      <span className="inline-flex items-start gap-1.5 text-kecil font-semibold text-berhasil">
        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {TEKS.imporAnak.keadaanSiap}
      </span>
    );
  }
  return (
    <span className="inline-flex items-start gap-1.5 text-kecil font-semibold text-perhatian">
      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {alasan}
    </span>
  );
}

/** "Kelompok B (14 anak)", ditambah tahun ajarannya bila lembaga punya lebih dari satu. */
function labelKelas(k: KelasTujuan, banyakTahun: boolean): string {
  const jumlah = TEKS.imporAnak.jumlahAnakPilihan(k.jumlahAnak);
  return banyakTahun ? `${k.nama} · ${k.tahunAjaran} (${jumlah})` : `${k.nama} (${jumlah})`;
}

/** ISO "2021-03-12" menjadi "12/03/2021", bentuk tanggal di gambar A4-P. */
function tanggalPendek(iso: string | null): string {
  if (!iso) return "-";
  const [tahun, bulan, hari] = iso.split("-");
  if (!tahun || !bulan || !hari) return iso;
  return `${hari}/${bulan}/${tahun}`;
}

/** Isi berkas sebagai base64 tanpa awalan data URL; Server Action tidak menerima File. */
function keBase64(berkas: File): Promise<string> {
  return new Promise((selesai, gagal) => {
    const pembaca = new FileReader();
    pembaca.onerror = () => gagal(new Error(TEKS.imporAnak.galat.berkasKosong));
    pembaca.onload = () => {
      const hasil = String(pembaca.result ?? "");
      const koma = hasil.indexOf(",");
      selesai(koma >= 0 ? hasil.slice(koma + 1) : "");
    };
    pembaca.readAsDataURL(berkas);
  });
}
