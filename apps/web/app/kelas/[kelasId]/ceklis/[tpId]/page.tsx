import type { ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { Kosong } from "@/components/ui/Formulir";
import { Kerangka } from "@/components/ui/Kerangka";
import { KepalaHP } from "@/components/ui/Navigasi";
import { Catatan } from "@/components/ui/Umpan";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { bacaMatriksCeklis, bacaPetaCeklis, type Tingkat } from "@/server/layanan/ceklis";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { namaSemester, semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { datarPeta, pilihSemester } from "../bantu";
import { LayarCeklis } from "./layar";

/**
 * Layar G3 Ceklis per TP (DESIGN.md 7.3, Rancangan L05-3). Halaman ini hanya menyiapkan data
 * lewat layanan (tidak membaca tabel sendiri) lalu menyerahkannya ke LayarCeklis, yang mengurus
 * klik, simpan otomatis, dan pindah TP.
 *
 * Nomor "TP i dari n" dihitung DI DALAM ELEMEN (rancangan keputusan 4): n = jumlah TP elemen itu,
 * bukan jumlah TP seluruh kurikulum. Tombol sebelumnya/berikutnya tetap melintasi sub-elemen dan
 * elemen menurut urutan peta.
 *
 * Seluruh TP satu SUB-ELEMEN dikirim sekaligus (Rancangan L05-4 keputusan 8): pindah TP di dalam
 * sub-elemen itu dilakukan di klien, tanpa memuat server, supaya guru bisa mengisi walau sinyalnya
 * sedang putus. Pindah ke sub-elemen lain tetap navigasi biasa.
 */
export default async function HalamanCeklisTp({
  params,
  searchParams,
}: {
  params: Promise<{ kelasId: string; tpId: string }>;
  searchParams: Promise<{ semester?: string }>;
}) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  const { kelasId, tpId } = await params;
  const { semester: diminta } = await searchParams;

  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");
  /* Lembaga aktif pasti ada bila nama lembaga terbaca; penjagaan ini hanya menyempitkan tipenya. */
  const institutionId = ctx.institutionId;
  if (!institutionId) redirect("/");
  /** Pemilik antrean ceklis di perangkat (Rancangan L05-4 keputusan 4). */
  const pemilik = `${pengguna.id}|${institutionId}`;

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
      <KepalaHP judul={TEKS.ceklisPerTp.remah} kembaliKe={`/kelas/${kelasId}/ceklis`} labelKembali={TEKS.ceklisPerTp.remah} />
      <div className="px-4 pb-8 pt-3 lg:px-7 lg:pt-4">{isi}</div>
    </Kerangka>
  );

  const kelas = await bacaKelasUntukLayar(ctx, { classId: kelasId });
  if (!kelas.ok) return bingkai(<Catatan ragam="bahaya">{kelas.message}</Catatan>);

  const semester = tahun.ok ? pilihSemester(tahun.data, kelas.data.academicYearId, diminta) : null;
  if (!semester) return bingkai(<Catatan ragam="bahaya">{TEKS.ceklisPerTp.galatBaca}</Catatan>);

  const peta = await bacaPetaCeklis(ctx, { classId: kelasId, semesterId: semester.id });
  if (!peta.ok) return bingkai(<Catatan ragam="bahaya">{peta.message}</Catatan>);

  const datar = datarPeta(peta.data);
  /*
   * Kurikulum tahun ajaran ini tanpa TP (butir tinjauan T-052): halaman ini tidak mungkin dibuka
   * dengan TP yang sah, jadi yang tampil keadaan kosongnya, bukan 404 dan bukan layar tanpa isi
   * (mis. dari tautan lama yang masih tersimpan di peramban guru).
   */
  if (datar.length === 0) {
    return bingkai(<Kosong judul={TEKS.ceklisPerTp.kurikulumKosong} keterangan={TEKS.ceklisPerTp.kurikulumKosongKet} />);
  }

  const indeks = datar.findIndex((tp) => tp.id === tpId);
  /* TP yang bukan bagian kurikulum kelas ini (atau id karangan): halaman tidak ditemukan. */
  if (indeks < 0) notFound();
  const ini = datar[indeks];
  if (!ini) notFound();

  const dalamElemen = datar.filter((tp) => tp.elemen.id === ini.elemen.id);

  /* Matriks sub-elemen ini memuat anak aktif beserta nilai yang sudah tersimpan. */
  const matriks = await bacaMatriksCeklis(ctx, {
    classId: kelasId,
    semesterId: semester.id,
    subelementId: ini.subelemen.id,
  });
  if (!matriks.ok) return bingkai(<Catatan ragam="bahaya">{matriks.message}</Catatan>);

  /*
   * Nilai tersimpan untuk SEMUA TP di sub-elemen ini, bukan hanya TP yang dibuka: pindah TP di
   * dalam sub-elemen dilakukan di klien tanpa memuat server (Rancangan L05-4 keputusan 8), jadi
   * nilainya harus sudah ada di layar. Kuncinya "enrollmentId|nodeId", sama seperti pengirim.
   */
  const awal: Record<string, Tingkat | null> = {};
  for (const sel of matriks.data.sel) awal[`${sel.enrollmentId}|${sel.nodeId}`] = sel.level;

  const kosongPerTp = new Map(datar.map((tp) => [tp.id, tp.kosong]));
  const posisiDiElemen = (id: string) => dalamElemen.findIndex((tp) => tp.id === id) + 1;

  /**
   * TP satu sub-elemen yang bisa dibuka TANPA memuat server: judul, nomor di dalam elemen, dan
   * hitungan "n dari m anak terisi". Urutannya mengikuti urutan TP di kurikulum.
   */
  const tpSekitar = matriks.data.tp.map((tp) => ({
    id: tp.id,
    judul: tp.judul,
    posisi: posisiDiElemen(tp.id),
    terisi: Math.max(0, peta.data.jumlahAnak - (kosongPerTp.get(tp.id) ?? 0)),
  }));

  /** Tautan ke TP tetangga; layar yang memutuskan bisa dibuka di klien atau harus memuat server. */
  const tautan = (tp: { id: string } | undefined) =>
    tp ? { id: tp.id, href: `/kelas/${kelasId}/ceklis/${tp.id}?semester=${semester.id}` } : null;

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
       * key mengganti identitas komponen setiap kali TP atau semester berganti dari SERVER (pindah
       * sub-elemen atau semester). Tanpa itu React MEMAKAI ULANG komponen yang sama, sehingga nilai
       * optimis dari TP/semester sebelumnya ikut terbawa. Pindah TP di dalam sub-elemen tidak
       * mengganti key: justru state-nya yang dipakai untuk berganti TP tanpa memuat server.
       */}
      <LayarCeklis
        key={`${semester.id}-${ini.id}`}
        classId={kelasId}
        semesterId={semester.id}
        tpId={ini.id}
        namaKelas={kelas.data.nama}
        pemilik={pemilik}
        judulElemen={ini.elemen.judul}
        labelSubelemen={`${ini.subelemen.kode} ${ini.subelemen.judul}`}
        totalDalamElemen={dalamElemen.length}
        tpSekitar={tpSekitar}
        jumlahAnak={peta.data.jumlahAnak}
        anak={matriks.data.anak}
        awal={awal}
        semesterPilihan={semester.tahun.semester.map((s) => ({ nilai: s.id, label: namaSemester(s.number) }))}
        tpPilihan={datar.map((tp) => ({
          nilai: tp.id,
          label: TEKS.ceklisPerTp.pilihanTp(
            tp.subelemen.kode,
            tp.kode,
            TEKS.ceklisPerTp.potongJudul(tp.judul),
            tp.kosong,
          ),
        }))}
        tautan={{
          sebelumnya: tautan(datar[indeks - 1]),
          berikutnya: tautan(datar[indeks + 1]),
          selesai: `/kelas/${kelasId}/ceklis?semester=${semester.id}`,
        }}
      />
    </Kerangka>
  );
}
