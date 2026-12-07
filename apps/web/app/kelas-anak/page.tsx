import { redirect } from "next/navigation";
import { KepalaLaptop, Kerangka } from "@/components/ui/Kerangka";
import { DaftarLangkah, type ButirLangkah } from "@/components/ui/Langkah";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authorize } from "@/server/authorize";
import { bacaRingkasLembaga } from "@/server/layanan/lembaga";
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
 *
 * Hak lihat dan pembacaan data TIDAK lagi dilakukan di halaman ini (butir tinjauan T-006):
 * hak lihat lewat authorize("token.lihat"), data lewat server/layanan/lembaga.ts yang menyaring
 * institution_id dari sesi.
 */
export default async function HalamanKelasDanAnak() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /*
   * Aksi token.lihat = admin lembaga dan kepala satuan (PRD, tabel hak akses). Guru dan
   * pengelola platform tanpa lembaga dikembalikan ke berandanya masing-masing.
   */
  if (authorize(ctx, "token.lihat")) redirect("/");

  /* Nama lembaga dan kuota dari layanan; layanan memeriksa ulang hak akses di server. */
  const ringkas = await bacaRingkasLembaga(ctx);
  if (!ringkas.ok) redirect("/");

  const { nama: namaLembaga, kuota } = ringkas.data;

  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  /* Sisa kuota, bukan total: mulai langkah 4 angka ini berkurang setiap anak ditambahkan. */
  const sub = kuota === null ? TEKS.beranda.subTanpaKuota(namaLembaga) : TEKS.beranda.sub(namaLembaga, kuota.sisa);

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
