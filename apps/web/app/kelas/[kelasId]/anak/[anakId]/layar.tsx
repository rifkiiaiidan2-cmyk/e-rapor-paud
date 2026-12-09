"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BarisCeklis, ButirCeklisHP, PitaSubElemen, TabelCeklis, type Tingkat } from "@/components/ui/Ceklis";
import { Dialog } from "@/components/ui/Dialog";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, PindahAnak, Remah } from "@/components/ui/Navigasi";
import { TabBagian, type Bagian } from "@/components/ui/TabBagian";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan, StatusSimpan } from "@/components/ui/Umpan";
import type { CeklisAnakDiKelas } from "@/server/layanan/ceklis";
import { TEKS } from "@/messages/id";
import { kunciSel } from "../../ceklis/antrean";
import { usePengirimCeklis } from "../../ceklis/pengirim";
import { RaporKemajuan, type KemajuanElemen } from "./rapor-kemajuan";

/**
 * Layar G2 Ceklis satu anak (resep DESIGN.md 7.2, Rancangan L05-5 misi 2).
 *
 * Kebalikan G3: G3 membuka SATU TP untuk seluruh kelas, layar ini membuka SATU ANAK dengan SEMUA
 * TP-nya, dikelompokkan per elemen kurikulum dalam tab. Kolom kanan berisi kertas rapor anak itu,
 * yang ikut berubah saat ceklis diklik — di langkah 7 isinya narasi, sekarang kemajuan ceklis.
 *
 * Layar ini KLIEN karena nilai sel dan hitungan "x dari y TP terisi" berubah tanpa memuat ulang.
 * Semua data awal datang dari halaman server (layanan bacaCeklisAnakDiKelas); layar tidak membaca
 * basis data. Simpan memakai usePengirimCeklis yang SAMA dengan G3 (antrean perangkat, tahan
 * sinyal): tidak ada jalur simpan kedua.
 *
 * Yang BELUM ada di sini dan jangan ditambahkan sebelum langkahnya: narasi dan tombol Ganti
 * kalimat/Ajukan (langkah 7-8), komentar kepala sekolah dan TandaStatus (langkah 8), tab
 * Kokurikuler dan Data semester (langkah 6), tautan dari G1 (L05-6).
 */

/** Tautan pindah anak. null = tidak ada tetangga (ujung urutan, atau anak sudah tidak aktif). */
export interface TautanAnak {
  sebelumnya: string | null;
  berikutnya: string | null;
  /** kembali ke ceklis per TP kelas ini, untuk tombol kembali di kepala HP */
  kembaliCeklis: string;
}

export interface PropsLayarAnak {
  classId: string;
  semesterId: string;
  /** nama kelas ("Kelompok B"), untuk sub kepala layar dan remah */
  namaKelas: string;
  namaLembaga: string;
  /** "Semester II 2026/2027", tercetak di kertas rapor */
  semesterLabel: string;
  /** pemilik antrean di perangkat: id pengguna dan id lembaga dari sesi, dipisah tanda pipa */
  pemilik: string;
  anak: CeklisAnakDiKelas;
  tautan: TautanAnak;
}

export function LayarAnak({
  classId,
  semesterId,
  namaKelas,
  namaLembaga,
  semesterLabel,
  pemilik,
  anak,
  tautan,
}: PropsLayarAnak) {
  /**
   * Nilai tersimpan untuk SEMUA TP anak ini, kunci "enrollmentId|nodeId" (sama dengan pengirim).
   * Dikirim seluruhnya sekaligus karena pindah tab TIDAK memuat server: seluruh TP sudah ada di
   * layar sejak halaman dibuka, jadi guru bisa berpindah elemen walau sinyalnya sedang putus.
   */
  const awal = useMemo(() => {
    const peta: Record<string, Tingkat | null> = {};
    for (const elemen of anak.elemen) {
      for (const sub of elemen.subelemen) {
        for (const tp of sub.tp) peta[kunciSel(anak.enrollmentId, tp.id)] = tp.level;
      }
    }
    return peta;
  }, [anak]);

  const router = useRouter();
  const { nilai, ubah, keadaan, ditolak, selesaikan, jenis } = usePengirimCeklis({ classId, semesterId, awal, pemilik });

  const [tabAktif, setTabAktif] = useState(anak.elemen[0]?.id ?? "");

  /**
   * Guru menekan pindah anak tanpa sinyal: layar tetap di anak yang sama dan menjelaskan sebabnya
   * (pola G3, Rancangan L05-4 keputusan 8). Catatan hilang lagi saat pindah berikutnya dicoba.
   */
  const [butuhSinyal, setButuhSinyal] = useState<string | null>(null);

  /**
   * Lembar "Lihat rapor" di HP (keputusan 8): kolom kanan yang sama dengan laptop dibuka sebagai
   * Dialog ragam penuh. Isinya memakai `kemajuan`, jadi angkanya hidup tanpa memuat ulang halaman.
   */
  const [lihatRapor, setLihatRapor] = useState(false);
  const elemenAktif = anak.elemen.find((e) => e.id === tabAktif) ?? anak.elemen[0];

  /**
   * Kemajuan satu elemen, dihitung dari NILAI DI LAYAR (bukan dari peta saat halaman dimuat),
   * supaya angka di tab dan di kertas rapor naik begitu guru mengklik — termasuk isian yang masih
   * menunggu di antrean perangkat. Butir tinjauan T-048 memakai aturan yang sama di G3.
   */
  const hitung = (elemen: CeklisAnakDiKelas["elemen"][number]) => {
    let terisi = 0;
    let total = 0;
    for (const sub of elemen.subelemen) {
      for (const tp of sub.tp) {
        total += 1;
        if (nilai(anak.enrollmentId, tp.id) !== null) terisi += 1;
      }
    }
    return { terisi, total };
  };

  /**
   * Tab = elemen kurikulum. Hitungan terisi/total hidup dari nilai di layar (keputusan 3).
   *
   * `labelPendek` hanya dipakai chip HP: judul elemen ("Dasar-dasar Literasi, Matematika, Sains,
   * Teknologi, Rekayasa, dan Seni") jauh lebih lebar dari 375 px, sedangkan chip tidak boleh patah.
   * Isinya nomor elemen, BUKAN nama pendek karangan sendiri — judul elemen adalah data kurikulum.
   * Di laptop dan di pita sub-elemen, nama lengkapnya tetap terbaca.
   */
  const bagian: Bagian[] = anak.elemen.map((e, i) => {
    const { terisi, total } = hitung(e);
    return { id: e.id, label: e.judul, labelPendek: TEKS.ceklisAnak.elemenPendek(i + 1), terisi, total };
  });

  const kemajuan: KemajuanElemen[] = anak.elemen.map((e) => ({ id: e.id, judul: e.judul, ...hitung(e) }));

  /** Tautan ke anak lain; alamatnya membawa semester yang sedang dibuka (keputusan 1). */
  const keAnak = (studentId: string) =>
    "/kelas/" + classId + "/anak/" + studentId + "?semester=" + semesterId;

  /**
   * Pindah ke anak lain SELALU memuat halaman baru — seluruh TP anak tujuan belum ada di layar —
   * jadi ia diperlakukan seperti pindah jauh di G3 (pindahJauh, Rancangan L05-5 misi 3a / T-050):
   *
   * 1. tanpa sinyal layar tidak berpindah sama sekali. Peramban yang luring akan gagal memuat
   *    halaman tujuan dan meninggalkan guru di halaman galat, sedangkan isian yang masih di antrean
   *    tidak bisa dilihat lagi sampai sinyal kembali;
   * 2. isian yang masih menunggu dikirim lebih dulu lewat selesaikan(); bila antreannya TIDAK
   *    beres (antrean memori, server menolak), layar juga tidak berpindah — di antrean memori
   *    tidak ada isian yang selamat saat halamannya ditinggal.
   *
   * Satu aturan untuk semua jenis antrean, dipakai tombol laptop (pembungkus PindahAnak di bawah)
   * dan tombol HP (misi 3b), supaya keduanya tidak bisa berbeda diam-diam.
   */
  const pindahAnak = async (href: string) => {
    if (navigator.onLine === false) {
      setButuhSinyal(TEKS.ceklisAnak.tujuanAnakLain);
      return;
    }
    setButuhSinyal(null);
    const beres = await selesaikan();
    if (!beres) return;
    router.push(href);
  };

  const { urutan } = anak;
  const subHp = urutan.posisi !== null ? TEKS.ceklisAnak.subHp(namaKelas, urutan.posisi, urutan.jumlah) : namaKelas;

  /*
   * Isi satu sub-elemen di tabel laptop. Nomor TP DIULANG dari 1 di setiap sub-elemen, seperti
   * buku dan gambar layar (keputusan 4).
   *
   * Nama grup radio diberi akhiran "laptop"/"hp": kedua tata letak hidup bersamaan di DOM (yang
   * satu disembunyikan CSS), dan radio bergrup nama sama hanya boleh punya SATU yang terpilih
   * (bug yang sama pernah menggagalkan G3).
   */
  const isiLaptop = (subId: string, kode: string, judul: string, tp: CeklisAnakDiKelas["elemen"][number]["subelemen"][number]["tp"]) => (
    <div key={subId}>
      <PitaSubElemen kode={kode} nama={judul} />
      {tp.map((t, i) => (
        <BarisCeklis
          key={t.id}
          no={i + 1}
          teks={t.judul}
          name={t.id + "-laptop"}
          nilai={nilai(anak.enrollmentId, t.id)}
          onPilih={(tingkat) => ubah(anak.enrollmentId, t.id, tingkat)}
          disabled={!anak.bisaDiubah}
        />
      ))}
    </div>
  );

  return (
    <>
      {/*
       * Kepala HP: kembali, nama anak, sub "Kelompok B, anak 2 dari 14", lalu chip tab elemen.
       * Chip memang dirancang untuk latar navy kepala (TabBagian ragam="hp"), bukan latar kertas,
       * dan ia menggulir sendiri di dalam barisnya sehingga halaman tidak melebar di 375 px.
       */}
      <KepalaHP
        judul={anak.nama}
        sub={subHp}
        kembaliKe={tautan.kembaliCeklis}
        labelKembali={TEKS.ceklisAnak.kembaliCeklis}
        aksi={
          /*
           * "Lihat rapor" membuka lembar penuh berisi kolom kanan yang SAMA dengan laptop
           * (keputusan 8). Ia tombol kedua di atas latar navy kepala, bukan tombol utama layar:
           * tombol utama HP tetap "Anak berikutnya" di bilah bawah.
           */
          <Tombol ragam="diAtasMap" onClick={() => setLihatRapor(true)}>
            {TEKS.ceklisAnak.lihatRapor}
          </Tombol>
        }
      >
        {elemenAktif && <TabBagian bagian={bagian} aktif={elemenAktif.id} onPilih={setTabAktif} ragam="hp" />}
      </KepalaHP>

      {/*
       * Lembar "Lihat rapor" (HP). Ragam "penuh" karena isinya kertas rapor sepanjang satu
       * halaman, bukan pilihan singkat. Komponen RaporKemajuan dipakai ulang apa adanya, jadi
       * angka di lembar ini tidak bisa berbeda dengan yang di laptop.
       */}
      <Dialog
        buka={lihatRapor}
        onBukaBerubah={setLihatRapor}
        judul={TEKS.ceklisAnak.kertas}
        ragam="penuh"
      >
        <RaporKemajuan lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} elemen={kemajuan} />
      </Dialog>

      {/*
       * Kepala laptop: remah + pindah anak sebaris, lalu nama anak. PindahAnak disembunyikan bila
       * anaknya sudah keluar atau lulus (posisi null, keputusan 6): ia tidak punya tetangga.
       *
       * PindahAnak kit tidak menerima callback dan misi ini tidak boleh mengubahnya, jadi panahnya
       * ditahan di pembungkus: klik pada tautan diambil alih (preventDefault) lalu diteruskan ke
       * pindahAnak(), yang menunggu kiriman selesai dan menolak berpindah saat luring. Tautan
       * mati (anak di ujung urutan) dirender sebagai span, jadi tidak punya href dan tidak diapa-
       * apakan.
       */}
      <KepalaLaptop
        remah={
          <Remah
            item={[
              { href: tautan.kembaliCeklis, label: namaKelas },
              { label: anak.nama },
            ]}
          />
        }
        kanan={
          urutan.posisi !== null ? (
            <div
              onClickCapture={(e) => {
                const href = (e.target as Element).closest("a")?.getAttribute("href");
                if (!href) return;
                e.preventDefault();
                void pindahAnak(href);
              }}
            >
              <PindahAnak
                posisi={urutan.posisi}
                total={urutan.jumlah}
                sebelumnya={urutan.sebelumnya ? keAnak(urutan.sebelumnya) : undefined}
                berikutnya={urutan.berikutnya ? keAnak(urutan.berikutnya) : undefined}
              />
            </div>
          ) : undefined
        }
        judul={anak.nama}
        sub={TEKS.ceklisAnak.sub(namaKelas, semesterLabel)}
      />

      <div className="flex flex-col gap-4 px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        {/* Antrean memori: isian hanya selamat selama halaman terbuka (pola G3). */}
        {jenis === "memori" && <Catatan ragam="perhatian">{TEKS.ceklisPerTp.penyimpananMemori}</Catatan>}

        {/* Pindah anak tanpa sinyal: layar tetap di anak ini (pindahAnak, T-050). */}
        {butuhSinyal !== null && (
          <Catatan ragam="perhatian">{TEKS.ceklisPerTp.butuhSinyal(butuhSinyal, jenis !== "memori")}</Catatan>
        )}

        {/* Anak keluar atau lulus: isian lamanya terbaca, tetapi tidak bisa diubah (keputusan 6). */}
        {!anak.bisaDiubah && <Catatan ragam="info">{TEKS.ceklisAnak.tidakAktif}</Catatan>}

        {/* Sel yang ditolak server (anaknya berhenti aktif di tengah pengisian): sebut sebabnya. */}
        {ditolak.map((d) => (
          <Catatan key={d.enrollmentId + d.alasan} ragam="bahaya">
            {TEKS.ceklisPerTp.ditolak(anak.nama, TEKS.ceklisPerTp.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {/*
         * Tab laptop = elemen kurikulum, garis bawah di atas latar kertas (Rancangan L05-5 misi 3b).
         * Di HP tabnya chip di dalam KepalaHP, jadi yang ini disembunyikan — bukan dibuang — supaya
         * id "tab-<elemen>" yang dirujuk aria-labelledby panel tetap ada di satu tempat saja.
         * Tidak perlu wadah bergulir lagi: chip HP sudah menggulir di dalam barisnya sendiri.
         */}
        {elemenAktif && (
          <div className="hidden lg:block">
            <TabBagian bagian={bagian} aktif={elemenAktif.id} onPilih={setTabAktif} />
          </div>
        )}

        {elemenAktif && (
          <div
            id={"panel-" + elemenAktif.id}
            role="tabpanel"
            aria-labelledby={"tab-" + elemenAktif.id}
            className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5"
          >
            {/* Laptop: tabel seperti buku, satu pita per sub-elemen. */}
            <div className="hidden lg:col-span-7 lg:block">
              <TabelCeklis label={elemenAktif.judul}>
                {elemenAktif.subelemen.map((s) => isiLaptop(s.id, s.kode, s.judul, s.tp))}
              </TabelCeklis>
            </div>

            {/* HP: satu sub-elemen satu pita, TP di bawahnya memakai segmen (dirapikan di misi 3). */}
            <div className="border-t border-garis bg-kertas lg:hidden">
              {elemenAktif.subelemen.map((s) => (
                <div key={s.id}>
                  <PitaSubElemen kode={s.kode} nama={s.judul} />
                  {s.tp.map((t, i) => (
                    <ButirCeklisHP
                      key={t.id}
                      no={i + 1}
                      teks={t.judul}
                      name={t.id + "-hp"}
                      nilai={nilai(anak.enrollmentId, t.id)}
                      onPilih={(tingkat) => ubah(anak.enrollmentId, t.id, tingkat)}
                      disabled={!anak.bisaDiubah}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* Kolom kanan: kertas rapor anak ini, isinya kemajuan per elemen (keputusan 2). */}
            <section
              aria-label={TEKS.ceklisAnak.kertas}
              className="mt-4 hidden flex-col gap-2.5 lg:col-span-5 lg:mt-0 lg:flex"
            >
              <div className="flex items-center justify-between gap-3 text-kecil text-tinta-redup">
                <span>{TEKS.ceklisAnak.kertas}</span>
                <StatusSimpan keadaan={keadaan} />
              </div>
              <RaporKemajuan lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} elemen={kemajuan} />
            </section>
          </div>
        )}

        {/*
         * Bilah bawah HP (pola bilah bawah G3): StatusSimpan di kiri, satu tombol utama di kanan.
         * StatusSimpan PINDAH ke sini dari atas tab supaya menempel pada tombol yang menunggu
         * antrean terkirim; di HP ia tidak boleh muncul dua kali (yang laptop ada di atas kertas).
         *
         * Tombolnya memakai pindahAnak(), bukan tautan biasa: isian yang masih di antrean harus
         * terkirim lebih dulu, dan pindah ditahan saat luring (T-050). Anak terakhir di kelas tidak
         * punya tetangga, dan anak yang sudah keluar atau lulus juga tidak (posisinya null), jadi
         * keduanya kembali ke ceklis kelas.
         */}
        <div className="flex items-center gap-2.5 border-t border-garis pt-3 lg:hidden">
          <StatusSimpan keadaan={keadaan} />
          <Tombol
            ragam="utama"
            ukuran="hp"
            className="ml-auto"
            onClick={() => void pindahAnak(urutan.berikutnya ? keAnak(urutan.berikutnya) : tautan.kembaliCeklis)}
          >
            {urutan.berikutnya ? TEKS.ceklisAnak.anakBerikutnya : TEKS.ceklisAnak.kembaliKeCeklis}
          </Tombol>
        </div>
      </div>
    </>
  );
}
