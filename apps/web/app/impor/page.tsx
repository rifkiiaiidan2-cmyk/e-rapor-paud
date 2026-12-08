import { redirect } from "next/navigation";
import { Kerangka } from "@/components/ui/Kerangka";
import { Kosong } from "@/components/ui/Formulir";
import { TautanTombol } from "@/components/ui/Tombol";
import { authorize } from "@/server/authorize";
import { daftarKelas, daftarTahunAjaran, type TahunAjaranTampil } from "@/server/layanan/akademik";
import { bacaRingkasLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import type { Konteks } from "@/server/konteks";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { FormImpor, type KelasTujuan } from "./impor";

/**
 * A4 Impor anak dari Excel (layar acuan A4 unggah dan A4-P periksa).
 *
 * Tiga langkah di SATU rute, seperti gambar acuannya: unggah berkas (A4), periksa hasil
 * (A4-P), lalu selesai. Langkahnya diurus komponen klien ./impor karena berkas tidak pernah
 * ditulis ke server: isinya dibaca di memori, dikirim sebagai base64, lalu dibuang.
 *
 * Halaman ini hanya membaca DATA yang dibutuhkan langkah pertama: daftar kelas tujuan dan sisa
 * kuota. Pembacaan berkas dan penyimpanan dikerjakan server action di server/actions/impor.ts
 * (pratinjauImporAnakAction, simpanImporAnakAction) yang memeriksa hak akses sendiri.
 *
 * Kelas tujuan dikumpulkan dari SELURUH tahun ajaran lembaga, bukan hanya tahun yang sedang
 * berjalan: impor sering dipakai untuk menyusulkan data tahun lalu. Bila hanya ada satu tahun
 * ajaran, namanya tidak diulang di setiap pilihan.
 */
export default async function HalamanImpor() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Impor menambah anak, jadi haknya sama dengan tambah anak: admin lembaga dan kepala satuan. */
  if (authorize(ctx, "anak.kelola")) redirect("/");

  const ringkas = await bacaRingkasLembaga(ctx);
  if (!ringkas.ok) redirect("/");

  const tahun = await daftarTahunAjaran(ctx);
  if (!tahun.ok) redirect("/");

  const { nama: namaLembaga, kuota } = ringkas.data;
  const kelas = await kumpulkanKelas(ctx, tahun.data);

  const menu = menuPeran(ctx.peran, "/impor");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  /* Kaki menu samping menyebut semester berjalan dari tahun ajaran terbaru, sama seperti A1. */
  const terbaru = tahun.data.at(-1);
  const semester = terbaru ? semesterBerjalan([terbaru]) : null;

  return (
    <Kerangka
      lembaga={namaLembaga}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      {kelas.length === 0 ? (
        <div className="px-4 pb-8 pt-4 lg:px-7 lg:pt-6">
          <Kosong
            judul={TEKS.imporAnak.tanpaKelas}
            keterangan={TEKS.imporAnak.tanpaKelasKet}
            aksi={
              <TautanTombol href="/kelas-anak" ragam="utama">
                {TEKS.imporAnak.keKelasAnak}
              </TautanTombol>
            }
          />
        </div>
      ) : (
        <FormImpor kelas={kelas} kuota={kuota} />
      )}
    </Kerangka>
  );
}

/**
 * Kelas tujuan impor: seluruh kelas lembaga, urut tahun ajaran lalu nama kelas.
 * Nama tahun ajaran ikut di pilihan hanya bila lembaganya punya lebih dari satu tahun ajaran.
 */
async function kumpulkanKelas(ctx: Konteks, tahun: TahunAjaranTampil[]): Promise<KelasTujuan[]> {
  const perTahun = await Promise.all(
    tahun.map(async (t) => {
      const hasil = await daftarKelas(ctx, { academicYearId: t.id });
      if (!hasil.ok) return [];
      return hasil.data.map((k) => ({
        id: k.id,
        nama: k.nama,
        jumlahAnak: k.jumlahAnak,
        tahunAjaran: t.nama,
      }));
    }),
  );
  return perTahun.flat();
}
