import { redirect } from "next/navigation";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Catatan } from "@/components/ui/Umpan";
import { authorize } from "@/server/authorize";
import { daftarTahunAjaran, daftarKelas, type KelasTampil, type TahunAjaranTampil } from "@/server/layanan/akademik";
import { bacaRingkasLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { hariIni } from "@/lib/tanggal";
import { TEKS } from "@/messages/id";
import { LangkahAwal } from "./awal";
import { PindahSemester } from "./pindah-semester";
import { DaftarKelas, KepalaA1 } from "./tampilan";

/**
 * A1 Kelas dan anak (resep DESIGN.md 7.8): daftar kelas satu tahun ajaran, sisa kuota, dan
 * tombol Tahun ajaran baru. Tombol "Tambah kelas" membuka A6 bila belum ada tahun ajaran.
 *
 * Pemilihan tahun ajaran lewat ?tahun=<id>. Tanpa parameter, dipakai tahun ajaran yang sedang
 * berjalan (hari ini di antara mulai dan selesai), atau yang terbaru bila tidak ada yang berjalan.
 * Pilihan itu dihitung di server supaya tautan dari luar (mis. sesudah A6 dibuat) tetap benar.
 *
 * "Kemajuan rapor" per kelas SENGAJA belum berisi angka: tabel reports baru dibuat pada langkah 5
 * dan 8, jadi angka disetujui/diajukan belum ada sumbernya. Yang ditampilkan keadaan kosong yang
 * jujur ("Belum ada rapor"), bukan angka karangan (dicatat di laporan).
 *
 * Hak lihat dan pembacaan data tidak dilakukan di halaman ini (T-006): authorize("token.lihat")
 * untuk layar, layanan akademik untuk data, keduanya menyaring institution_id dari sesi.
 */
export default async function HalamanKelasDanAnak({
  searchParams,
}: {
  searchParams: Promise<{ tahun?: string | string[] }>;
}) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Admin lembaga dan kepala satuan saja; guru dan pengelola kembali ke berandanya. */
  if (authorize(ctx, "token.lihat")) redirect("/");

  const ringkas = await bacaRingkasLembaga(ctx);
  if (!ringkas.ok) redirect("/");

  const tahun = await daftarTahunAjaran(ctx);
  if (!tahun.ok) redirect("/");
  const daftarTahun = tahun.data;

  const parameter = await searchParams;
  const diminta = typeof parameter.tahun === "string" ? parameter.tahun : undefined;
  const terpilih = pilihTahun(daftarTahun, diminta);

  /* Kelas hanya dibaca bila tahun ajarannya ada; tanpa tahun ajaran layar menampilkan ajakan. */
  let kelas: KelasTampil[] = [];
  if (terpilih) {
    const hasil = await daftarKelas(ctx, { academicYearId: terpilih.id });
    if (!hasil.ok) redirect("/");
    kelas = hasil.data;
  }

  const { nama: namaLembaga, kuota } = ringkas.data;
  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  /* Kaki menu samping memakai semester berjalan dari tahun ajaran yang sedang ditampilkan. */
  const semester = terpilih ? semesterBerjalan([terpilih]) : null;
  /*
   * Kepala M6-3 (belum ada tahun ajaran) memakai kalimat kuota beranda. Angkanya SISA kuota dan
   * totalnya sekaligus (butir tinjauan T-009), bukan total saja.
   */
  const subBeranda =
    kuota === null ? TEKS.beranda.subTanpaKuota(namaLembaga) : TEKS.beranda.sub(namaLembaga, kuota.sisa, kuota.total);
  /*
   * Tombol Pindah semester hanya untuk peran yang berhak mengelola tahun ajaran (admin dan kepala
   * satuan). Guru tidak melihatnya; ia membuka semester aktif secara bawaan di layar ceklis.
   */
  const bolehKelolaTahun = authorize(ctx, "tahunAjaran.kelola") === null;

  return (
    <Kerangka
      lembaga={namaLembaga}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      {/*
        Tanpa tahun ajaran, layar menampilkan M6-3 (daftar langkah menyiapkan kelas). Begitu
        tahun ajaran pertama dibuat, daftar itu digantikan A1 (keputusan STATUS.md 2026-12-08).
      */}
      {!terpilih ? (
        <>
          {/*
            M6-3: ucapan selamat dan sisa kuota di kepala layar, seperti gambar M6-3
            ("Selamat datang, Bu Ratna" + "KB Tunas Melati sudah aktif. Kuota 40 anak...").
            Daftar langkahnya menyusul di bawah.
          */}
          <KepalaHP judul={TEKS.beranda.judul(pengguna.nama)} sub={namaLembaga} />
          <KepalaLaptop judul={TEKS.beranda.judul(pengguna.nama)} sub={subBeranda} />
          <div className="px-4 pb-8 lg:px-7">
            <LangkahAwal />
          </div>
        </>
      ) : (
        <>
          <KepalaHP
            judul={TEKS.kelasAnak.judul}
            sub={TEKS.kelasAnak.hpAnakRingkas(terpilih.nama, kelas.reduce((n, k) => n + k.jumlahAnak, 0))}
          />
          <KepalaA1
            tahun={daftarTahun}
            terpilih={terpilih}
            kelas={kelas}
            kuota={kuota}
            sub={subHalaman(terpilih)}
            bolehKelolaTahun={bolehKelolaTahun}
          />
          {/*
            HP tidak punya baris judul A1 (KepalaA1 hanya tampil di laptop), jadi semester yang
            dibuka dan tombol Pindah semester mendapat bilahnya sendiri tepat di bawah KepalaHP.
          */}
          {bolehKelolaTahun && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-garis bg-kertas px-4 py-2 lg:hidden">
              <p className="text-kecil text-tinta-redup">
                {TEKS.kelasAnak.pindahSemester.keteranganSingkat(TEKS.kelasAnak.pindahSemester.nama(terpilih.semesterAktif))}
              </p>
              <PindahSemester academicYearId={terpilih.id} namaTahun={terpilih.nama} nomorAktif={terpilih.semesterAktif} />
            </div>
          )}
          <DaftarKelas tahun={terpilih} kelas={kelas} kuota={kuota} />
          {kelas.length > 0 && (
            <div className="px-4 pb-8 lg:px-7">
              <Catatan ragam="info">{TEKS.kelasAnak.hpCatatan}</Catatan>
            </div>
          )}
        </>
      )}
    </Kerangka>
  );
}

/**
 * Kalimat di bawah judul A1: tahun ajaran dan semester yang sedang dibuka.
 *
 * Sejak Rancangan L05-2 semester DIPILIH admin (academic_years.active_semester), bukan dihitung
 * dari tanggal semester, jadi tanggal selesai semester tidak lagi disebut di sini.
 */
function subHalaman(tahun: TahunAjaranTampil): string {
  return TEKS.kelasAnak.sub(tahun.nama, TEKS.kelasAnak.pindahSemester.nama(tahun.semesterAktif));
}

/**
 * Tahun ajaran yang ditampilkan: yang diminta (?tahun=), lalu yang sedang berjalan, lalu yang
 * terbaru. Daftar dari layanan sudah urut tanggal mulai naik, jadi "terbaru" = elemen terakhir.
 */
function pilihTahun(daftar: TahunAjaranTampil[], diminta?: string): TahunAjaranTampil | null {
  if (diminta) {
    const ada = daftar.find((t) => t.id === diminta);
    if (ada) return ada;
  }
  const hari = hariIni();
  const berjalan = daftar.find((t) => t.mulai <= hari && hari <= t.selesai);
  return berjalan ?? daftar.at(-1) ?? null;
}

