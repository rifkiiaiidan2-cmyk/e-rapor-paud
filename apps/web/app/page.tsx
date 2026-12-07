import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { KepalaLaptop, Kerangka } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Catatan } from "@/components/ui/Umpan";
import { organization } from "@/db/schema";
import { db } from "@/server/db";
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

  const [lembaga] = ctx.institutionId
    ? await db.select({ nama: organization.name }).from(organization).where(eq(organization.id, ctx.institutionId))
    : [];

  const pengelola = ctx.superAdmin && ctx.peran.length === 0;
  const menu = pengelola ? menuPengelola("/") : menuPeran(ctx.peran, "/");
  const jabatan = pengelola ? NAMA_PERAN.super_admin : NAMA_PERAN[ctx.peran[0] ?? "guru"];
  const judul = pengelola ? TEKS.beranda.judulPengelola : TEKS.beranda.judulGuru;
  const keterangan = pengelola ? TEKS.beranda.ketPengelola : TEKS.beranda.ketGuru;

  return (
    <Kerangka
      lembaga={lembaga?.nama ?? ""}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={judul} />
      <KepalaLaptop judul={judul} sub={lembaga?.nama} />

      <div className="px-4 pb-8 lg:px-7">
        <Catatan ragam="info">{keterangan}</Catatan>
      </div>
    </Kerangka>
  );
}
