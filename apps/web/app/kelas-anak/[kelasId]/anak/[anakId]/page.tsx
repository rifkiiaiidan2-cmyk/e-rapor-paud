import { notFound, redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, Remah } from "@/components/ui/Navigasi";
import { authorize } from "@/server/authorize";
import { daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaAnakUntukLayar } from "@/server/layanan/anak";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { FormIdentitas } from "./formulir";

/**
 * A3 Identitas murid (resep DESIGN.md 7.9): kepala layar menyebut anak dan kelasnya, lalu satu
 * formulir berkelompok (identitas, kependudukan, masuk PAUD, orang tua dan wali, alamat) dengan
 * satu tombol utama di akhir yang menyebut hasilnya.
 *
 * Rutenya bersarang di kelasnya (/kelas-anak/<kelasId>/anak/<anakId>) supaya remah roti dan
 * tombol kembali menuju kelas yang benar. Kelasnya diperiksa di layanan (bacaAnakUntukLayar):
 * kelas lembaga lain, kelas yang bukan tugas guru, dan anak yang tidak terdaftar di kelas itu
 * semuanya menjadi halaman tidak ditemukan, bukan layar kosong.
 *
 * Pasfoto BELUM bisa diunggah: penyimpanan berkas (MinIO) ditunda menurut keputusan di STATUS.md.
 * Kelompok Pasfoto tetap tampil dengan keterangan, bukan kotak unggah yang tidak berfungsi.
 */
export default async function HalamanIdentitasAnak({ params }: { params: Promise<{ kelasId: string; anakId: string }> }) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Mengubah identitas anak = anak.kelola (admin lembaga dan kepala satuan). Guru hanya membaca. */
  if (authorize(ctx, "anak.kelola")) redirect("/");

  const { kelasId, anakId } = await params;
  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  const data = await bacaAnakUntukLayar(ctx, { classId: kelasId, studentId: anakId });
  if (!data.ok) notFound();

  /* Kaki menu samping menyebut semester berjalan, sama seperti A1 dan A2. */
  const tahun = await daftarTahunAjaran(ctx);
  const semester = tahun.ok ? semesterBerjalan(tahun.data) : null;

  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  const { anak, kelas } = data.data;
  const sub = TEKS.identitasAnak.sub(kelas.nama, kelas.tahunAjaran);
  const kembaliKe = `/kelas-anak/${kelasId}`;

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={anak.fullName} sub={sub} kembaliKe={kembaliKe} labelKembali={kelas.nama} />

      <div className="hidden lg:block">
        <div className="border-b border-garis bg-kertas px-7 py-3.5">
          <Remah
            item={[
              { href: "/kelas-anak", label: TEKS.identitasAnak.remahKelasAnak },
              { href: kembaliKe, label: kelas.nama },
              { label: anak.fullName },
            ]}
          />
        </div>
        <KepalaLaptop judul={anak.fullName} sub={sub} />
      </div>

      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        <FormIdentitas anak={anak} kembaliKe={kembaliKe} />
      </div>
    </Kerangka>
  );
}
