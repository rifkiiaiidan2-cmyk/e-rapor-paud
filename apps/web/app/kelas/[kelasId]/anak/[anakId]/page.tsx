import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { Kerangka } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Catatan } from "@/components/ui/Umpan";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaCeklisAnakDiKelas } from "@/server/layanan/ceklis";
import { bacaIsianSemesterAnak } from "@/server/layanan/isian-semester";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { namaSemester, semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { pilihSemester } from "../../ceklis/bantu";
import { LayarAnak } from "./layar";

/**
 * Layar G2 Ceklis satu anak (DESIGN.md 7.2, Rancangan L05-5 misi 2).
 *
 * Alamat memakai students.id, sama dengan rute A3, BUKAN enrollment id (keputusan 1): yang dibuka
 * adalah ANAKNYA, sedangkan baris pendaftarannya dicari layanan dari kelas + tahun ajaran kelas
 * itu. Semester datang dari ?semester= dan bawaannya semester aktif tahun ajaran kelas (pola G3).
 *
 * Halaman ini hanya menyiapkan data lewat layanan (tidak membaca tabel sendiri) lalu menyerahkannya
 * ke LayarAnak, yang mengurus klik, simpan otomatis, dan pindah tab elemen. Data semester anak ini
 * (ukuran badan, ketidakhadiran, tumbuh kembang) dibaca sekali di sini juga, jadi pindah ke tab Data
 * semester tidak butuh sinyal (Rancangan L06-1 keputusan 13).
 *
 * Hak diperiksa layanan (ceklis.isi untuk kelas ini). Guru kelas lain, kelas lembaga lain, anak
 * kelas lain, dan id acak mendapat Catatan bahaya berisi sebabnya, bukan halaman galat Next.js.
 */
export default async function HalamanAnak({
  params,
  searchParams,
}: {
  params: Promise<{ kelasId: string; anakId: string }>;
  searchParams: Promise<{ semester?: string }>;
}) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  const { kelasId, anakId } = await params;
  const { semester: diminta } = await searchParams;

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");
  /* Lembaga aktif pasti ada bila nama lembaga terbaca; penjagaan ini hanya menyempitkan tipenya. */
  const institutionId = ctx.institutionId;
  if (!institutionId) redirect("/");
  /** Pemilik antrean ceklis di perangkat (Rancangan L05-4 keputusan 4). */
  const pemilik = pengguna.id + "|" + institutionId;

  const tahun = await daftarTahunAjaran(ctx);
  const semesterBerjalanLayar = tahun.ok ? semesterBerjalan(tahun.data) : null;
  const menu = menuPeran(ctx.peran, "/kelas/ceklis");

  /** Bingkai untuk keadaan gagal: Catatan bahaya berisi sebabnya, bukan halaman galat Next.js. */
  const bingkai = (isi: ReactNode) => (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semesterBerjalanLayar?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      <KepalaHP judul={TEKS.ceklisAnak.judulKertas} kembaliKe={"/kelas/" + kelasId + "/ceklis"} labelKembali={TEKS.ceklisAnak.kembaliCeklis} />
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">{isi}</div>
    </Kerangka>
  );

  const kelas = await bacaKelasUntukLayar(ctx, { classId: kelasId });
  if (!kelas.ok) return bingkai(<Catatan ragam="bahaya">{kelas.message}</Catatan>);

  const semester = tahun.ok ? pilihSemester(tahun.data, kelas.data.academicYearId, diminta) : null;
  if (!semester) return bingkai(<Catatan ragam="bahaya">{TEKS.ceklisPerTp.galatBaca}</Catatan>);

  const anak = await bacaCeklisAnakDiKelas(ctx, { classId: kelasId, studentId: anakId, semesterId: semester.id });
  if (!anak.ok) return bingkai(<Catatan ragam="bahaya">{anak.message}</Catatan>);

  const isian = await bacaIsianSemesterAnak(ctx, {
    classId: kelasId,
    enrollmentId: anak.data.enrollmentId,
    semesterId: semester.id,
  });
  if (!isian.ok) return bingkai(<Catatan ragam="bahaya">{isian.message}</Catatan>);

  const keCeklis = "/kelas/" + kelasId + "/ceklis?semester=" + semester.id;

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semesterBerjalanLayar?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      {/*
       * key mengganti identitas komponen setiap kali anak atau semester berganti dari SERVER.
       * Tanpa itu React MEMAKAI ULANG komponen yang sama, sehingga nilai optimis dan tab elemen
       * milik anak sebelumnya ikut terbawa (bug yang sama pernah terjadi di G3).
       */}
      <LayarAnak
        key={semester.id + "-" + anak.data.enrollmentId}
        classId={kelasId}
        semesterId={semester.id}
        namaKelas={kelas.data.nama}
        namaLembaga={lembaga.data.nama}
        semesterLabel={namaSemester(semester.nomor) + " " + semester.tahun.nama}
        pemilik={pemilik}
        anak={anak.data}
        isian={isian.data}
        tautan={{
          sebelumnya: anak.data.urutan.sebelumnya,
          berikutnya: anak.data.urutan.berikutnya,
          kembaliCeklis: keCeklis,
        }}
      />
    </Kerangka>
  );
}
