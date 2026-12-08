import { redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, Remah } from "@/components/ui/Navigasi";
import { authorize } from "@/server/authorize";
import { daftarKurikulumUntukLembaga, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { FormTahunAjaran } from "./formulir";

/**
 * A6 Tahun ajaran baru (resep DESIGN.md 7.9): satu formulir, tiga kelompok bidang --
 * Tahun ajaran, Semester I (Ganjil), Semester II (Genap), Kerangka rapor -- lalu satu tombol
 * utama yang menyebut hasilnya ("Buat tahun ajaran 2027/2028").
 *
 * Kedua semester dikirim eksplisit ke buatTahunAjaran (layanan menerima rentang semester
 * pilihan layar); bila dikosongkan, layanan membagi dua tahun ajaran sama panjang.
 *
 * Layar ini SENGAJA berbeda dari gambar A6: bidang "Batas guru mengajukan rapor" dibuang pemilik
 * produk (keputusan 2026-12-08, butir tinjauan T-030). Tidak ada tenggat pengajuan rapor di
 * aplikasi, jadi gambar acuan yang masih memuatnya kalah oleh keputusan itu.
 */
export default async function HalamanTahunAjaranBaru() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Hanya peran yang boleh mengelola tahun ajaran; guru dan pengelola kembali ke berandanya. */
  if (authorize(ctx, "tahunAjaran.kelola")) redirect("/");

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  const kurikulum = await daftarKurikulumUntukLembaga(ctx);
  if (!kurikulum.ok) redirect("/");

  /* Kaki menu samping menyebut semester berjalan, bukan "belum diatur", bila tahun ajaran ada. */
  const tahun = await daftarTahunAjaran(ctx);
  const semester = tahun.ok ? semesterBerjalan(tahun.data) : null;

  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={TEKS.tahunAjaranBaru.judul} sub={TEKS.tahunAjaranBaru.sub} kembaliKe="/kelas-anak" />
      <div className="hidden lg:block">
        <div className="border-b border-garis bg-kertas px-7 py-3.5">
          <Remah
            item={[
              { href: "/kelas-anak", label: TEKS.kelasAnak.judul },
              { label: TEKS.tahunAjaranBaru.judul },
            ]}
          />
        </div>
        <KepalaLaptop judul={TEKS.tahunAjaranBaru.judul} sub={TEKS.tahunAjaranBaru.sub} />
      </div>
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        <FormTahunAjaran kurikulum={kurikulum.data} />
      </div>
    </Kerangka>
  );
}
