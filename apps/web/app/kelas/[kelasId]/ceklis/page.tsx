import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { Kosong } from "@/components/ui/Formulir";
import { KepalaHP } from "@/components/ui/Navigasi";
import { TautanTombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaPetaCeklis } from "@/server/layanan/ceklis";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { datarPeta, pilihSemester } from "./bantu";

/**
 * Pengalih /kelas/[kelasId]/ceklis (Rancangan L05-3 keputusan 1): membuka TP PERTAMA yang masih
 * kosong di semester terpilih. Semua TP sudah terisi = keadaan kosong yang menawarkan membuka TP
 * pertama untuk memperbaiki isian, bukan halaman putih.
 *
 * Hak diperiksa layanan (ceklis.isi + wajibKelasTerlihat). Guru kelas lain, kelas lembaga lain, dan
 * sesi tanpa hak mendapat Catatan bahaya berisi sebabnya, bukan halaman galat Next.js.
 */
export default async function HalamanCeklisKelas({
  params,
  searchParams,
}: {
  params: Promise<{ kelasId: string }>;
  searchParams: Promise<{ semester?: string }>;
}) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  const { kelasId } = await params;
  const { semester: diminta } = await searchParams;

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  const tahun = await daftarTahunAjaran(ctx);
  const semesterBerjalanLayar = tahun.ok ? semesterBerjalan(tahun.data) : null;
  const menu = menuPeran(ctx.peran, "/kelas/ceklis");

  /** Bingkai layar untuk keadaan kosong dan galat; layarnya sendiri tidak punya isi lain. */
  const bingkai = (isi: ReactNode) => (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semesterBerjalanLayar?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      <KepalaHP judul={TEKS.ceklisPerTp.judulTanpaKelas} />
      <div className="hidden lg:block">
        <KepalaLaptop judul={TEKS.ceklisPerTp.judulTanpaKelas} />
      </div>
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">{isi}</div>
    </Kerangka>
  );

  const kelas = await bacaKelasUntukLayar(ctx, { classId: kelasId });
  if (!kelas.ok) return bingkai(<Catatan ragam="bahaya">{kelas.message}</Catatan>);

  const semester = tahun.ok ? pilihSemester(tahun.data, kelas.data.academicYearId, diminta) : null;
  if (!semester) return bingkai(<Catatan ragam="bahaya">{TEKS.ceklisPerTp.galatBaca}</Catatan>);

  const peta = await bacaPetaCeklis(ctx, { classId: kelasId, semesterId: semester.id });
  if (!peta.ok) return bingkai(<Catatan ragam="bahaya">{peta.message}</Catatan>);

  const datar = datarPeta(peta.data);
  /*
   * Kurikulum tahun ajaran ini tanpa TP (butir tinjauan T-052): keadaan kosong yang menyebut siapa
   * yang bisa memperbaikinya. Tanpa cabang ini layar jatuh ke "Semua TP sudah terisi", yang
   * menyesatkan justru karena belum ada TP-nya.
   */
  if (datar.length === 0) {
    return bingkai(<Kosong judul={TEKS.ceklisPerTp.kurikulumKosong} keterangan={TEKS.ceklisPerTp.kurikulumKosongKet} />);
  }

  const kosong = datar.find((tp) => tp.kosong > 0);
  if (kosong) redirect(`/kelas/${kelasId}/ceklis/${kosong.id}?semester=${semester.id}`);

  const pertama = datar[0];
  return bingkai(
    <Kosong
      judul={TEKS.ceklisPerTp.semuaTerisi}
      keterangan={TEKS.ceklisPerTp.semuaTerisiKet}
      aksi={
        pertama ? (
          <TautanTombol href={`/kelas/${kelasId}/ceklis/${pertama.id}?semester=${semester.id}`}>
            {TEKS.ceklisPerTp.bukaTpPertama}
          </TautanTombol>
        ) : undefined
      }
    />,
  );
}
