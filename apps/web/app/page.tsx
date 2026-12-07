import { redirect } from "next/navigation";
import { KepalaLaptop, Kerangka } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Catatan } from "@/components/ui/Umpan";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPengelola, menuPeran } from "@/lib/menu";
import { TEKS } from "@/messages/id";

/**
 * Beranda guru sementara. Beranda guru sesungguhnya (G1) dibangun pada langkah 5 dan dasbor
 * pengelola pada langkah 11; sampai itu halaman ini menyebut keadaan yang sebenarnya, bukan
 * menampilkan menu kosong. Layar acuan kit desain ada di /contoh/kelas dan /contoh/isi-rapor.
 */
export default async function Beranda() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /*
   * Nama lembaga untuk kepala layar, lewat server/layanan/lembaga.ts: penyaring institution_id
   * dari sesi ada di satu tempat (butir tinjauan T-006), bukan kueri lepas di halaman.
   */
  const lembaga = ctx.institutionId ? await bacaNamaLembaga(ctx) : null;
  const namaLembaga = lembaga?.ok ? lembaga.data.nama : "";

  const pengelola = ctx.superAdmin && ctx.peran.length === 0;
  const menu = pengelola ? menuPengelola("/") : menuPeran(ctx.peran, "/");
  const jabatan = pengelola ? NAMA_PERAN.super_admin : NAMA_PERAN[ctx.peran[0] ?? "guru"];
  const judul = pengelola ? TEKS.beranda.judulPengelola : TEKS.beranda.judulGuru;
  const keterangan = pengelola ? TEKS.beranda.ketPengelola : TEKS.beranda.ketGuru;

  return (
    <Kerangka
      lembaga={namaLembaga}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={judul} />
      <KepalaLaptop judul={judul} sub={namaLembaga} />

      <div className="px-4 pb-8 lg:px-7">
        <Catatan ragam="info">{keterangan}</Catatan>
      </div>
    </Kerangka>
  );
}
