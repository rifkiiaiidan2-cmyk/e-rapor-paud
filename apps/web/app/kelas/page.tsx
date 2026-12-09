import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, ListChecks } from "lucide-react";
import { Kosong } from "@/components/ui/Formulir";
import { BarisAnak, GrupAnak } from "@/components/ui/Kelas";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { TandaStatus } from "@/components/ui/TandaStatus";
import { Catatan } from "@/components/ui/Umpan";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaRingkasCeklisKelas } from "@/server/layanan/ceklis";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { namaSemester, semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { pilihSemester } from "./[kelasId]/ceklis/bantu";

/**
 * Layar G1 Kelas saya (DESIGN.md 7.1, Rancangan L05-6 misi 2): beranda guru.
 *
 * Sebelum status rapor ada (langkah 8) SEMUA anak aktif masuk satu grup "Belum selesai" dengan
 * keterangan "Ceklis n%", urut dari persen terkecil (keputusan 1). RingkasKelas empat status dan
 * "Batas pengajuan" (dibuang 8 Des, T-030) tidak tampil.
 *
 * Guru dengan beberapa kelas: kelas pertama urut nama (sama dengan /kelas/ceklis), kelas lain lewat
 * tautan `?kelas=<id>` (keputusan 2). Admin dan kepala satuan dialihkan ke /kelas-anak.
 */
export default async function HalamanKelasSaya({ searchParams }: { searchParams: Promise<{ kelas?: string }> }) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  if (ctx.peran.includes("admin") || ctx.peran.includes("kepala_satuan")) redirect("/kelas-anak");
  if (!ctx.peran.includes("guru")) redirect("/");

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  const { kelas: diminta } = await searchParams;
  const tahun = await daftarTahunAjaran(ctx);
  const semesterBerjalanLayar = tahun.ok ? semesterBerjalan(tahun.data) : null;
  const menu = menuPeran(ctx.peran, "/kelas");

  /* Kelas tugas guru, urut nama kelas. Guru hanya bisa membaca kelasnya sendiri (wajibKelasTerlihat). */
  const kelas = (await Promise.all(ctx.kelasGuru.map((id) => bacaKelasUntukLayar(ctx, { classId: id }))))
    .flatMap((hasil) => (hasil.ok ? [hasil.data] : []))
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  const bingkai = (judul: string, isi: ReactNode) => (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semesterBerjalanLayar?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      <KepalaHP judul={judul} />
      <div className="hidden lg:block">
        <KepalaLaptop judul={judul} />
      </div>
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">{isi}</div>
    </Kerangka>
  );

  const ini = kelas.find((k) => k.id === diminta) ?? kelas[0];
  if (!ini) {
    return bingkai(
      TEKS.kelasSaya.judulTanpaKelas,
      <Kosong judul={TEKS.ceklisPerTp.tanpaKelas} keterangan={TEKS.ceklisPerTp.tanpaKelasKet} />,
    );
  }

  const semester = tahun.ok ? pilihSemester(tahun.data, ini.academicYearId) : null;
  if (!semester) return bingkai(ini.nama, <Catatan ragam="bahaya">{TEKS.kelasSaya.galatBaca}</Catatan>);

  const ringkas = await bacaRingkasCeklisKelas(ctx, { classId: ini.id, semesterId: semester.id });
  if (!ringkas.ok) return bingkai(ini.nama, <Catatan ragam="bahaya">{ringkas.message}</Catatan>);

  const { jumlahTp } = ringkas.data;
  const persen = (terisi: number) => (jumlahTp === 0 ? 0 : Math.floor((terisi * 100) / jumlahTp));
  /* Urut dari persen terkecil (yang paling perlu diisi di atas), lalu nama seperti daftar kelas. */
  const anak = [...ringkas.data.anak].sort(
    (a, b) => a.terisi - b.terisi || a.nama.localeCompare(b.nama, "id"),
  );
  const totalTerisi = anak.reduce((n, a) => n + a.terisi, 0);
  const persenKelas = anak.length === 0 || jumlahTp === 0 ? 0 : Math.floor((totalTerisi * 100) / (anak.length * jumlahTp));

  const sub = TEKS.kelasSaya.sub(`${namaSemester(semester.nomor)} ${semester.tahun.nama}`);
  const kelasLain = kelas.filter((k) => k.id !== ini.id);

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semesterBerjalanLayar?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={NAMA_PERAN.guru}
    >
      {/* HP: kepala navy seperti contoh/kelas, tanpa RingkasKelas sampai status rapor ada (langkah 8). */}
      <header className="bg-map px-4 pb-4 pt-5 text-putih lg:hidden">
        <p className="text-keterangan text-map-teks-redup">{lembaga.data.nama}</p>
        <h1 className="text-judul-hp font-bold">{ini.nama}</h1>
        <p className="text-kecil text-map-teks">{sub}</p>
      </header>

      <div className="hidden lg:block">
        <KepalaLaptop judul={ini.nama} sub={sub} />
      </div>

      <div className="flex flex-col gap-4 pb-6 pt-3 lg:px-7 lg:pt-0">
        {kelasLain.length > 0 && (
          <nav aria-label={TEKS.kelasSaya.kelasLain} className="flex flex-wrap gap-x-3 gap-y-1 px-4 text-kecil lg:px-0">
            <span className="text-tinta-redup">{TEKS.kelasSaya.kelasLain}:</span>
            {kelasLain.map((k) => (
              <Link key={k.id} href={`/kelas?kelas=${k.id}`} className="text-pita underline underline-offset-4 hover:text-map">
                {k.nama}
              </Link>
            ))}
          </nav>
        )}

        {anak.length === 0 ? (
          <div className="px-4 lg:px-0">
            <Kosong judul={TEKS.kelasSaya.kelasKosong} keterangan={TEKS.kelasSaya.kelasKosongKet} />
          </div>
        ) : (
          <>
            <Link
              href={`/kelas/${ini.id}/ceklis?semester=${semester.id}`}
              className="mx-4 flex items-center gap-3 rounded-sedang border border-garis bg-kertas px-3.5 py-3 lg:mx-0 lg:max-w-md"
            >
              <ListChecks aria-hidden="true" className="size-5 text-pita" />
              <span className="flex-1">
                <span className="block font-semibold">{TEKS.kelasSaya.lanjutCeklis}</span>
                <span className="block text-kecil text-tinta-redup">{TEKS.kelasSaya.persenKelas(persenKelas)}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4 text-garis-kontrol" />
            </Link>

            <GrupAnak judul={TEKS.kelasSaya.grupBelum} jumlah={anak.length}>
              {anak.map((a) => (
                <BarisAnak
                  key={a.enrollmentId}
                  href={`/kelas/${ini.id}/anak/${a.studentId}?semester=${semester.id}`}
                  nama={a.nama}
                  keterangan={TEKS.kelasSaya.ketAnak(persen(a.terisi))}
                  tambahan={<TandaStatus status="belum" />}
                />
              ))}
            </GrupAnak>
          </>
        )}
      </div>
    </Kerangka>
  );
}
