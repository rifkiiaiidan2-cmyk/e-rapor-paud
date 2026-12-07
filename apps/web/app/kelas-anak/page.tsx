import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { KepalaLaptop, Kerangka } from "@/components/ui/Kerangka";
import { DaftarLangkah, type ButirLangkah } from "@/components/ui/Langkah";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { accessTokens, organization } from "@/db/schema";
import { db } from "@/server/db";
import { bacaKuota } from "@/server/layanan/token";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { TEKS } from "@/messages/id";

/**
 * M6-3 Isian awal: selesai (langkah 3 dari 3). Beranda pertama kepala satuan dan admin lembaga
 * sesudah aktivasi token: ucapan selamat, sisa kuota, dan daftar langkah menyiapkan kelas.
 * Daftar langkah ini digantikan A1 (Kelas dan anak) di langkah 4 begitu kelas, anak, dan guru ada.
 *
 * Tombol butir 2 sampai 4 sengaja nonaktif: layarnya baru dibangun pada langkah 4 dan 6, dan
 * alasan itu ditulis di catatan bawah daftar (DESIGN.md 8: sebut apa yang bisa dilakukan).
 */
export default async function HalamanKelasDanAnak() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  const institutionId = ctx.institutionId;
  if (!pengguna || !institutionId) redirect("/masuk");

  const kepalaAtauAdmin = ctx.peran.includes("kepala_satuan") || ctx.peran.includes("admin");
  if (!kepalaAtauAdmin) redirect("/");

  const [lembaga] = await db.select({ nama: organization.name }).from(organization).where(eq(organization.id, institutionId));
  const [token] = await db.select({ id: accessTokens.id }).from(accessTokens).where(eq(accessTokens.institutionId, institutionId));
  const kuota = token ? (await bacaKuota(db, token.id)).total : null;

  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  const namaLembaga = lembaga?.nama ?? "";
  const sub = kuota === null ? TEKS.beranda.subTanpaKuota(namaLembaga) : TEKS.beranda.sub(namaLembaga, kuota);

  const butir: ButirLangkah[] = [
    { nomor: 2, judul: TEKS.beranda.buatKelas, keterangan: TEKS.beranda.ketBuatKelas, aksi: <Tombol ragam="utama" disabled>{TEKS.beranda.buatKelas}</Tombol> },
    { nomor: 3, judul: TEKS.beranda.masukkanAnak, keterangan: TEKS.beranda.ketMasukkanAnak, aksi: <Tombol disabled>{TEKS.beranda.masukkanAnak}</Tombol> },
    { nomor: 4, judul: TEKS.beranda.undangGuru, keterangan: TEKS.beranda.ketUndangGuru, aksi: <Tombol disabled>{TEKS.beranda.undangGuru}</Tombol> },
  ];

  return (
    <Kerangka
      lembaga={namaLembaga}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={TEKS.beranda.judul(pengguna.nama)} sub={namaLembaga} />
      <KepalaLaptop judul={TEKS.beranda.judul(pengguna.nama)} sub={sub} />

      <div className="flex flex-col gap-4 px-4 pb-8 lg:px-7">
        <DaftarLangkah
          judul={TEKS.beranda.judulLangkah}
          selesai={{ judul: TEKS.beranda.dataPaudAkun, keterangan: TEKS.beranda.selesai }}
          butir={butir}
        />
        <Catatan ragam="info">{TEKS.beranda.belumTersedia}</Catatan>
      </div>
    </Kerangka>
  );
}
