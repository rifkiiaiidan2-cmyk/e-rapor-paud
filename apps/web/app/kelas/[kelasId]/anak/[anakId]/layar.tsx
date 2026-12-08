"use client";

import { useMemo, useState } from "react";
import { BarisCeklis, ButirCeklisHP, PitaSubElemen, TabelCeklis, type Tingkat } from "@/components/ui/Ceklis";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, PindahAnak, Remah } from "@/components/ui/Navigasi";
import { TabBagian, type Bagian } from "@/components/ui/TabBagian";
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

  const { nilai, ubah, keadaan, ditolak, selesaikan, jenis } = usePengirimCeklis({ classId, semesterId, awal, pemilik });

  const [tabAktif, setTabAktif] = useState(anak.elemen[0]?.id ?? "");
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

  const bagian: Bagian[] = anak.elemen.map((e) => {
    const { terisi, total } = hitung(e);
    return { id: e.id, label: e.judul, terisi, total };
  });

  const kemajuan: KemajuanElemen[] = anak.elemen.map((e) => ({ id: e.id, judul: e.judul, ...hitung(e) }));

  /** Tautan ke anak lain; alamatnya membawa semester yang sedang dibuka (keputusan 1). */
  const keAnak = (studentId: string) =>
    "/kelas/" + classId + "/anak/" + studentId + "?semester=" + semesterId;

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
      <KepalaHP judul={anak.nama} sub={subHp} kembaliKe={tautan.kembaliCeklis} labelKembali={TEKS.ceklisAnak.kembaliCeklis} />

      {/*
       * Kepala laptop: remah + pindah anak sebaris, lalu nama anak. PindahAnak disembunyikan bila
       * anaknya sudah keluar atau lulus (posisi null, keputusan 6): ia tidak punya tetangga.
       *
       * Klik panah memanggil selesaikan() lebih dulu supaya isian yang masih menunggu terkirim
       * sebelum halaman berganti. PindahAnak memakai tautan biasa, jadi kirimannya tidak ditunggu
       * layar; isian tetap aman di antrean perangkat dan dikirim dari halaman mana pun.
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
            <div onClickCapture={() => void selesaikan()}>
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

        {/* Anak keluar atau lulus: isian lamanya terbaca, tetapi tidak bisa diubah (keputusan 6). */}
        {!anak.bisaDiubah && <Catatan ragam="info">{TEKS.ceklisAnak.tidakAktif}</Catatan>}

        {/* Sel yang ditolak server (anaknya berhenti aktif di tengah pengisian): sebut sebabnya. */}
        {ditolak.map((d) => (
          <Catatan key={d.enrollmentId + d.alasan} ragam="bahaya">
            {TEKS.ceklisPerTp.ditolak(anak.nama, TEKS.ceklisPerTp.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {/* StatusSimpan wajib di setiap layar isian; di laptop ia duduk di atas kertas rapor. */}
        <div className="lg:hidden">
          <StatusSimpan keadaan={keadaan} />
        </div>

        {/*
         * Tab = elemen kurikulum. Hitungan terisi/total hidup dari nilai di layar (keputusan 3).
         *
         * Wadah bergulir di HP: judul elemen ("Dasar-dasar Literasi, Matematika, Sains, Teknologi,
         * Rekayasa, dan Seni") lebih lebar dari 375px dan TabBagian menulis labelnya tanpa boleh
         * patah, jadi tanpa wadah ini SELURUH halaman melebar dan bisa digulir menyamping. Gulirnya
         * dibatasi di dalam wadah; di laptop tidak berpengaruh karena barisnya sudah membungkus.
         */}
        {elemenAktif && (
          <div className="relative overflow-x-auto">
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
      </div>
    </>
  );
}
