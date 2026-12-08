import { redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { authorize } from "@/server/authorize";
import { daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaPengaturanLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { FormPengaturan } from "./pengaturan";

/**
 * A7 Pengaturan lembaga (resep DESIGN.md 7.9 + panel baca-saja).
 *
 * Satu layar untuk: identitas lembaga (nama, NPSN, program, kepala satuan, alamat, telepon),
 * setelan cetak (ukuran kertas, cara cetak, batas refleksi), bacaan token dan kuota, dan
 * perjanjian pemrosesan data.
 *
 * Hak: authorize("lembaga.kelola") — admin lembaga dan kepala satuan. Guru dan pengelola platform
 * dikembalikan ke berandanya, sama seperti /kelas-anak dan /impor.
 *
 * Halaman TIDAK membaca tabel sendiri (aturan laporan 006): nama, NPSN, alamat, setelan cetak,
 * token, dan kuota semuanya datang dari bacaPengaturanLembaga di server/layanan/lembaga.ts, yang
 * memanggil authorize + scoped dan menyamarkan kode token sebelum sampai ke peramban.
 */
export default async function HalamanPengaturan() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Mengubah identitas lembaga = lembaga.kelola; guru hanya membaca, jadi dialihkan. */
  if (authorize(ctx, "lembaga.kelola")) redirect("/");

  const data = await bacaPengaturanLembaga(ctx);
  if (!data.ok) redirect("/");

  /* Kaki menu samping menyebut semester berjalan, sama seperti A1, A2, dan A4. */
  const tahun = await daftarTahunAjaran(ctx);
  const semester = tahun.ok ? semesterBerjalan(tahun.data) : null;

  const menu = menuPeran(ctx.peran, "/pengaturan");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;

  return (
    <Kerangka
      lembaga={data.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={TEKS.pengaturan.judul} sub={TEKS.pengaturan.sub} />
      <KepalaLaptop judul={TEKS.pengaturan.judul} sub={TEKS.pengaturan.sub} />

      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        <FormPengaturan pengaturan={data.data} />
      </div>
    </Kerangka>
  );
}
