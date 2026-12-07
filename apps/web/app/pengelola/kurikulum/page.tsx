import Link from "next/link";
import { redirect } from "next/navigation";
import { Archive, CheckCircle2, Upload } from "lucide-react";
import { BarisDaftar } from "@/components/ui/BarisDaftar";
import { KepalaLaptop, Kerangka } from "@/components/ui/Kerangka";
import { Kosong, TabelData } from "@/components/ui/Formulir";
import { KepalaHP } from "@/components/ui/Navigasi";
import { TautanTombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { cn } from "@/lib/cn";
import { menuPengelola } from "@/lib/menu";
import { TEKS } from "@/messages/id";
import { authorize } from "@/server/authorize";
import { daftarVersiKurikulum, pohonKurikulum, type VersiKurikulum } from "@/server/layanan/kurikulum";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { FormImporKurikulum } from "./impor";
import { Pohon } from "./pohon";

/**
 * P3 Template kurikulum (F04) untuk pengelola platform, resep 7.8 (daftar/tabel admin).
 * Daftar versi di atas, pohon versi yang dibuka di tengah, formulir impor di bawah.
 *
 * Versi yang dibuka dipilih lewat ?versi=<id> (tautan pada nama template), tanpa versionId
 * dipakai versi aktif terbaru. Hak akses dan pembacaan data tidak dilakukan di halaman ini:
 * authorize("kurikulum.kelola") untuk layar, daftarVersiKurikulum/pohonKurikulum untuk data,
 * keduanya memeriksa ulang di server (laporan 007).
 *
 * Daftar versi mengikuti DESIGN.md 7.8: TabelData hanya di laptop (hidden lg:block), di HP
 * satu BarisDaftar per versi (lg:hidden) supaya kolom Keadaan tidak terpotong (T-012).
 *
 * Kepala laptop memuat tautan "Impor versi baru (JSON)" menuju #impor di bagian bawah, seperti
 * gambar P3. Tautan itu ragam "kedua": satu-satunya Tombol utama layar tetap tombol formulir
 * impor (DESIGN.md bagian 2).
 */
const TANGGAL = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

export default async function HalamanTemplateKurikulum({
  searchParams,
}: {
  searchParams: Promise<{ versi?: string | string[] }>;
}) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Hanya pengelola platform. Admin lembaga dan guru kembali ke berandanya, bukan layar kosong. */
  if (authorize(ctx, "kurikulum.kelola")) redirect("/");

  const parameter = await searchParams;
  const diminta = typeof parameter.versi === "string" ? parameter.versi : undefined;

  const daftar = await daftarVersiKurikulum(ctx);
  const versi = daftar.ok ? daftar.data : [];
  const pohon = versi.length > 0 ? await pohonKurikulum(ctx, diminta ? { versionId: diminta } : {}) : null;

  const menu = menuPengelola("/pengelola/kurikulum");

  return (
    <Kerangka
      lembaga={NAMA_PERAN.super_admin}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.super_admin}
    >
      <KepalaHP judul={TEKS.kurikulum.judul} sub={TEKS.kurikulum.sub} />
      <KepalaLaptop
        judul={TEKS.kurikulum.judul}
        sub={TEKS.kurikulum.sub}
        kanan={
          <TautanTombol href="#impor" ragam="kedua">
            <Upload aria-hidden="true" className="size-4" />
            {TEKS.kurikulum.tombolImpor}
          </TautanTombol>
        }
      />

      <div className="flex flex-col gap-5 px-4 pb-8 lg:px-7">
        {!daftar.ok && <Catatan ragam="bahaya">{daftar.message}</Catatan>}

        {daftar.ok && versi.length === 0 && (
          <Kosong
            judul={TEKS.kurikulum.belumAda}
            keterangan={TEKS.kurikulum.catatanImpor}
            aksi={
              /* Di laptop tautan yang sama sudah ada di kepala layar; jangan dua ajakan sekaligus. */
              <span className="lg:hidden">
                <TautanTombol href="#impor">{TEKS.kurikulum.tombolImpor}</TautanTombol>
              </span>
            }
          />
        )}

        {versi.length > 0 && <Catatan ragam="info">{TEKS.kurikulum.catatanImpor}</Catatan>}

        {/* Laptop: tabel kolom. HP: daftar baris, karena kolom Keadaan tidak terbaca di 375px. */}
        {versi.length > 0 && (
          <div className="hidden lg:block">
            <TabelData
              judul={TEKS.kurikulum.judulDaftar}
              kolom={[
                TEKS.kurikulum.kolomTemplate,
                TEKS.kurikulum.kolomVersi,
                TEKS.kurikulum.kolomTp,
                TEKS.kurikulum.kolomDipakai,
                TEKS.kurikulum.kolomKeadaan,
              ]}
            >
              {versi.map((v) => (
                <BarisVersi key={v.id} versi={v} dibuka={pohon?.ok === true && pohon.data.versi.id === v.id} />
              ))}
            </TabelData>
          </div>
        )}

        {versi.length > 0 && (
          <section className="lg:hidden">
            <h2 className="sr-only">{TEKS.kurikulum.judulDaftar}</h2>
            <ul className="border-y border-garis bg-kertas">
              {versi.map((v) => (
                <BarisVersiHP key={v.id} versi={v} dibuka={pohon?.ok === true && pohon.data.versi.id === v.id} />
              ))}
            </ul>
          </section>
        )}

        {pohon && !pohon.ok && <Catatan ragam="bahaya">{pohon.message}</Catatan>}

        {pohon?.ok && (
          <section className="flex flex-col gap-2.5">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-judul-kecil font-bold text-map">{TEKS.kurikulum.pohonJudul}</h2>
              <p className="text-kecil text-tinta-redup">
                {pohon.data.versi.nama} · {TEKS.kurikulum.versiInfo(pohon.data.versi.versi, TANGGAL.format(new Date(pohon.data.versi.diimporPada)))}
              </p>
              <p className="text-kecil text-tinta-redup">{TEKS.kurikulum.pohonPetunjuk}</p>
            </div>
            <Pohon pohon={pohon.data} />
          </section>
        )}

        <section id="impor" className="scroll-mt-4">
          <FormImporKurikulum />
        </section>
      </div>
    </Kerangka>
  );
}

/**
 * Satu baris tabel versi (laptop). Keadaan aktif/arsip ditulis dengan ikon + kata, bukan warna
 * saja (DESIGN.md bagian 2). TandaStatus tidak dipakai karena komponen itu khusus status rapor.
 */
function BarisVersi({ versi, dibuka }: { versi: VersiKurikulum; dibuka: boolean }) {
  return (
    <tr className={dibuka ? "bg-pita-muda" : undefined}>
      <td>
        {/* Target sentuh 44px: tautan nama template adalah satu-satunya cara membuka pohon versi. */}
        <Link
          href={`/pengelola/kurikulum?versi=${versi.id}`}
          aria-current={dibuka ? "true" : undefined}
          className="flex min-h-sentuh items-center font-semibold text-pita hover:text-map"
        >
          {versi.nama}
        </Link>
        <span className="block text-keterangan text-tinta-redup">{versi.kode}</span>
      </td>
      <td className="angka">{versi.versi}</td>
      <td className="angka">{versi.jumlahTp}</td>
      <td>{TEKS.kurikulum.dipakaiLembaga(versi.jumlahLembaga)}</td>
      <td>
        <TandaKeadaan status={versi.status} />
      </td>
    </tr>
  );
}

/**
 * Satu baris daftar versi di HP (DESIGN.md 7.8): judul + kode, satu baris angka ringkas
 * ("Versi 1 · 266 TP · 0 lembaga"), lalu keadaan dengan ikon + kata di kanan.
 */
function BarisVersiHP({ versi, dibuka }: { versi: VersiKurikulum; dibuka: boolean }) {
  return (
    <BarisDaftar
      href={`/pengelola/kurikulum?versi=${versi.id}`}
      judul={versi.nama}
      kode={versi.kode}
      ringkas={TEKS.kurikulum.ringkasVersi(
        versi.versi,
        versi.jumlahTp,
        TEKS.kurikulum.dipakaiLembaga(versi.jumlahLembaga),
      )}
      tanda={<TandaKeadaan status={versi.status} kecil />}
      terpilih={dibuka}
    />
  );
}

/** Keadaan versi: ikon + kata, tidak pernah warna saja. Dipakai tabel laptop dan daftar HP. */
function TandaKeadaan({ status, kecil = false }: { status: VersiKurikulum["status"]; kecil?: boolean }) {
  if (status === "aktif") {
    return (
      <span className={cn("inline-flex shrink-0 items-center gap-1.5 font-semibold text-berhasil", kecil && "text-kecil")}>
        <CheckCircle2 aria-hidden="true" className="size-4" />
        {TEKS.kurikulum.keadaanAktif}
      </span>
    );
  }
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-tinta-redup", kecil && "text-kecil")}>
      <Archive aria-hidden="true" className="size-4" />
      {TEKS.kurikulum.keadaanArsip}
    </span>
  );
}
