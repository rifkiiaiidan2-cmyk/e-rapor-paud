import { redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { Kosong } from "@/components/ui/Formulir";
import { KepalaHP } from "@/components/ui/Navigasi";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";

/**
 * Pengalih menu "Ceklis per TP" untuk guru (Rancangan L05-3 keputusan 1).
 *
 * Guru tidak memilih kelas dulu di layar ini: menu langsung membuka kelas tugas pertamanya (urut
 * nama kelas), lalu rute kelas itu yang memilih TP pertama yang masih kosong. Admin dan kepala
 * satuan tidak mengisi ceklis (authorize "ceklis.isi" menolak admin), jadi mereka dikembalikan ke
 * layar kelas dan anak.
 *
 * Guru yang belum ditugaskan ke kelas mana pun melihat keadaan kosong yang menyebut siapa yang
 * bisa memperbaikinya, bukan halaman putih atau galat.
 */
export default async function HalamanCeklis() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  if (ctx.peran.includes("admin") || ctx.peran.includes("kepala_satuan")) redirect("/kelas-anak");
  if (!ctx.peran.includes("guru")) redirect("/");

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  /* Kelas tugas guru, urut nama kelas. Guru hanya bisa membaca kelasnya sendiri (wajibKelasTerlihat). */
  const kelas = (
    await Promise.all(ctx.kelasGuru.map((id) => bacaKelasUntukLayar(ctx, { classId: id })))
  )
    .flatMap((hasil) => (hasil.ok ? [hasil.data] : []))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  const pertama = kelas[0];
  if (pertama) redirect(`/kelas/${pertama.id}/ceklis`);

  const tahun = await daftarTahunAjaran(ctx);
  const semester = tahun.ok ? semesterBerjalan(tahun.data) : null;
  const menu = menuPeran(ctx.peran, "/kelas/ceklis");

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      {/* Tanpa tombol kembali: beranda guru (G1) baru dibangun di L05-6. */}
      <KepalaHP judul={TEKS.ceklisPerTp.judulTanpaKelas} />
      <div className="hidden lg:block">
        <KepalaLaptop judul={TEKS.ceklisPerTp.judulTanpaKelas} />
      </div>
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        <Kosong judul={TEKS.ceklisPerTp.tanpaKelas} keterangan={TEKS.ceklisPerTp.tanpaKelasKet} />
      </div>
    </Kerangka>
  );
}
