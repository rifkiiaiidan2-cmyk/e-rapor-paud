"use client";

import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BarisCeklis, ButirCeklisHP, PitaSubElemen, TabelCeklis, TINGKAT, type Tingkat } from "@/components/ui/Ceklis";
import { Dialog } from "@/components/ui/Dialog";
import { Kosong } from "@/components/ui/Formulir";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, PindahAnak, Remah } from "@/components/ui/Navigasi";
import { TabBagian, type Bagian } from "@/components/ui/TabBagian";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan, StatusSimpan } from "@/components/ui/Umpan";
import type { CeklisAnakDiKelas } from "@/server/layanan/ceklis";
import type { IsianSemesterAnak } from "@/server/layanan/isian-semester";
import { TEKS } from "@/messages/id";
import { usePengirimCeklis } from "../../ceklis/pengirim";
import { bukaDiTempatLain } from "../../ceklis/[tpId]/layar";
import { hitungDataSemester, keadaanTerberat, nilaiAwal } from "./aturan-isian";
import { awalCeklis, hitungKokurikuler } from "./aturan-kokurikuler";
import { FormDataSemester, KertasDataSemester } from "./data-semester";
import { DimensiHP, DimensiLaptop, KertasKokurikuler } from "./kokurikuler";
import { usePengirimIsian } from "./pengirim-isian";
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
 * Tab terakhir, "Data semester" (ukuran badan, ketidakhadiran, tumbuh kembang; Rancangan L06-1
 * misi 8), bukan elemen kurikulum: id-nya TAB_DATA, ia punya pengirim sendiri (usePengirimIsian,
 * antrean perangkat sendiri) dan kertas kanannya halaman 7. `tabAktif` adalah satu-satunya sumber
 * kebenaran tab yang terbuka; elemen yang aktif hanya dicari bila tabnya memang elemen.
 *
 * Tab "Kokurikuler" (delapan dimensi KM/SM/K, Rancangan L06-2 misi 3) duduk di antara tab elemen dan
 * Data semester. Dimensi memakai pengirim ceklis yang SAMA dengan TP (id tab TAB_KOKURIKULER, tampilannya
 * di kokurikuler.tsx), jadi tidak ada antrean atau jalur simpan baru; tab hanya tampil bila
 * kurikulumnya memuat dimensi.
 *
 * Yang BELUM ada di sini dan jangan ditambahkan sebelum langkahnya: narasi dan tombol Ganti
 * kalimat/Ajukan (langkah 7-8), komentar kepala sekolah dan TandaStatus (langkah 8), nama kegiatan
 * kokurikuler (ditunda pemilik produk), tautan dari G1 (L05-6).
 */

/** Id tab "Data semester" di `tabAktif`; bukan id elemen kurikulum mana pun (id elemen berupa UUID). */
const TAB_DATA = "data-semester";
/** Id tab "Kokurikuler" di `tabAktif`, juga bukan id elemen kurikulum mana pun. */
const TAB_KOKURIKULER = "kokurikuler";

/**
 * Tombol angka papan ketik laptop: 1 = KM, 2 = SM, 3 = K (Rancangan L05-3 keputusan 7, dipakai
 * ulang di G2). Nilainya urutan tingkat di TINGKAT, bukan nilai ceklisnya, supaya urutan kolom
 * dan tombol tidak bisa berbeda diam-diam.
 */
const TOMBOL_TINGKAT: Record<string, number> = { "1": 0, "2": 1, "3": 2 };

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
  /** data semester anak ini, dibaca server bersama halaman (bacaIsianSemesterAnak) */
  isian: IsianSemesterAnak;
  tautan: TautanAnak;
}

/**
 * Kode sub-elemen seperti buku rapor dan G3: kode capaian + kode sub-elemen ("A.I"), bukan "I"
 * saja (T-051). Kolom kode sub-elemen hanya berisi angka romawi.
 */
function kodeSub(s: { kode: string; kodeCapaian: string }): string {
  return `${s.kodeCapaian}.${s.kode}`;
}

export function LayarAnak({
  classId,
  semesterId,
  namaKelas,
  namaLembaga,
  semesterLabel,
  pemilik,
  anak,
  isian,
  tautan,
}: PropsLayarAnak) {
  /**
   * Nilai tersimpan untuk SEMUA TP anak ini, kunci "enrollmentId|nodeId" (sama dengan pengirim).
   * Dikirim seluruhnya sekaligus karena pindah tab TIDAK memuat server: seluruh TP sudah ada di
   * layar sejak halaman dibuka, jadi guru bisa berpindah elemen walau sinyalnya sedang putus.
   */
  const awal = useMemo(() => awalCeklis(anak), [anak]);

  const router = useRouter();
  const { nilai, ubah, keadaan, ditolak, selesaikan, jenis } = usePengirimCeklis({ classId, semesterId, awal, pemilik });

  /** Data semester: nilai awal dari server, simpan otomatis lewat antrean perangkat sendiri. */
  const awalIsian = useMemo(() => nilaiAwal(isian), [isian]);
  const pengirimIsian = usePengirimIsian({
    classId,
    semesterId,
    enrollmentId: anak.enrollmentId,
    awal: awalIsian,
    pemilik,
  });
  const selesaikanIsian = pengirimIsian.selesaikan;
  /** Satu StatusSimpan untuk dua pengirim: keadaan terberat, tampil di semua tab (syarat UI 5). */
  const keadaanGabung = keadaanTerberat(keadaan, pengirimIsian.keadaan);
  const adaMemori = jenis === "memori" || pengirimIsian.jenis === "memori";

  /**
   * Penanda "layar sudah hidup" untuk tes ujung ke ujung, SAMA dengan G3 (ceklis/[tpId]/layar.tsx).
   * Halaman ini dirender server lebih dulu, lalu dihidupkan React; ketukan yang mendarat sebelum itu
   * tidak sampai ke penangan React-nya dan hilang tanpa jejak — termasuk ketukan guru, bukan hanya
   * tes. Tes dulu menutupinya dengan mengulang klik sampai radio tercentang (butir tinjauan T-055),
   * dan pengulangan itu menyembunyikan masalah yang sama. Atribut ini baru muncul setelah komponen
   * berjalan di peramban, jadi tes punya titik tunggu yang jelas dan cukup sekali klik.
   *
   * Isinya ref, bukan state: menyalakan state di dalam effect memicu render ulang yang tidak
   * dibutuhkan layar, dan aturan react-hooks/set-state-in-effect melarangnya. Tidak tampil di layar
   * dan tidak dibaca pembaca layar.
   */
  const penanda = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (penanda.current) penanda.current.dataset.ceklisHidup = "ya";
  }, []);

  /** Tab yang terbuka: id elemen atau TAB_DATA. Satu-satunya sumber kebenaran (chip HP dan tab laptop memakainya). */
  const [tabAktif, setTabAktif] = useState(anak.elemen[0]?.id ?? "");
  const diTabData = tabAktif === TAB_DATA;
  const diTabKoku = tabAktif === TAB_KOKURIKULER;

  /** Pindah anak ditahan karena ada kolom Data semester yang tak terbaca; Catatan tampil sampai diperbaiki. */
  const [perbaikiIsian, setPerbaikiIsian] = useState(false);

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
  /* Hanya untuk tab elemen: di tab Kokurikuler dan Data semester tidak ada elemen aktif (tanpa ini jatuh ke elemen pertama). */
  const elemenAktif =
    diTabData || diTabKoku ? undefined : (anak.elemen.find((e) => e.id === tabAktif) ?? anak.elemen[0]);

  /**
   * Kurikulum tahun ajaran ini tanpa TP sama sekali (butir tinjauan T-052): tab, tabel, dan kertas
   * rapor tidak punya isi, jadi layar menampilkan keadaan kosong yang menyebut siapa yang bisa
   * memperbaikinya — bukan kepala layar dengan badan kosong.
   */
  const adaTp = anak.elemen.some((e) => e.subelemen.some((s) => s.tp.length > 0));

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
  const bagianElemen: Bagian[] = anak.elemen.map((e, i) => {
    const { terisi, total } = hitung(e);
    return { id: e.id, label: e.judul, labelPendek: TEKS.ceklisAnak.elemenPendek(i + 1), terisi, total };
  });
  /** Tab terakhir: hitungannya ukuran badan + butir tumbuh kembang yang terisi (keputusan 12). */
  const hitungData = hitungDataSemester(
    pengirimIsian.nilai,
    isian.butir.map((b) => b.id),
  );
  /** Tab Kokurikuler: dimensi yang berisi dari nilai di layar; hanya tampil bila kurikulumnya memuat dimensi. */
  const hitungKoku = hitungKokurikuler(anak.kokurikuler, (id) => nilai(anak.enrollmentId, id));
  const bagian: Bagian[] = [
    ...bagianElemen,
    ...(anak.kokurikuler.length > 0
      ? [{ id: TAB_KOKURIKULER, label: TEKS.kokurikuler.tab, labelPendek: TEKS.kokurikuler.tab, ...hitungKoku }]
      : []),
    { id: TAB_DATA, label: TEKS.dataSemester.tab, labelPendek: TEKS.dataSemester.tab, ...hitungData },
  ];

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
   * Satu aturan untuk semua jenis antrean, dipakai tombol laptop (pembungkus PindahAnak di bawah),
   * tombol HP (misi 3b), dan tautan kembali ke ceklis kelas (T-053), supaya semuanya tidak bisa
   * berbeda diam-diam. Tujuannya hanya berbeda di kalimat Catatan "Butuh sinyal untuk pindah ke …".
   */
  const pindahAnak = async (href: string, tujuan: string = TEKS.ceklisAnak.tujuanAnakLain) => {
    if (navigator.onLine === false) {
      setButuhSinyal(tujuan);
      return;
    }
    setButuhSinyal(null);
    setPerbaikiIsian(false);
    const [beresCeklis, beresIsian] = await Promise.all([selesaikan(), selesaikanIsian()]);
    /*
     * Kolom Data semester yang tak terbaca ("abc") menahan pindah. Tab Data semester dibuka supaya
     * kolom merahnya terlihat; takTerurai() dibaca dari ref karena nilai state di sini sudah basi.
     */
    if (pengirimIsian.takTerurai()) {
      setPerbaikiIsian(true);
      setTabAktif(TAB_DATA);
      return;
    }
    if (!beresCeklis || !beresIsian) return;
    router.push(href);
  };

  /**
   * Tautan kembali ke ceklis kelas (remah laptop dan panah kembali KepalaHP) juga lewat pindahAnak
   * (T-053): kalau dimuat biasa, guru yang luring jatuh ke halaman galat dan isian yang masih di
   * antrean perangkat tidak terlihat lagi, sedangkan isian yang masih menunggu tidak dikirim.
   * Kit tidak diubah — tautannya tetap <a href> asli — jadi klik dengan Ctrl/Meta/Shift/tombol
   * tengah (buka tab baru) dibiarkan lewat apa adanya.
   */
  const pembungkusKembali = (isi: ReactNode) => (
    <div
      /*
       * className="contents": div ini tidak boleh membuat kotak. KepalaHP memakai sticky top-0 dan
       * elemen sticky hanya menempel di dalam kotak induknya; div biasa setinggi kepala itu sendiri
       * membuat kepala ikut tergulir hilang di HP (T-054). Dengan display: contents div tidak punya
       * kotak, kepala menempel pada kolom halaman, dan onClickCapture tetap jalan karena event
       * merambat lewat DOM, bukan lewat kotak.
       */
      className="contents"
      onClickCapture={(e) => {
        if (bukaDiTempatLain(e)) return;
        const href = (e.target as Element).closest("a")?.getAttribute("href");
        if (!href) return;
        e.preventDefault();
        void pindahAnak(href, TEKS.ceklisAnak.tujuanCeklis);
      }}
    >
      {isi}
    </div>
  );

  const { urutan } = anak;
  const subHp = urutan.posisi !== null ? TEKS.ceklisAnak.subHp(namaKelas, urutan.posisi, urutan.jumlah) : namaKelas;

  /**
   * Baris TP tabel laptop, berurutan sesuai tampilan (satu baris satu TP, nomor diulang per
   * sub-elemen). Dipakai papan ketik untuk tahu TP mana yang sedang difokus dan TP mana tujuan
   * panah atas/bawah. `barisRef` diisi callback ref per baris; nomor barisnya sudah pasti dari
   * `nomorAwal` + urutan TP di sub-elemen, jadi tidak perlu membersihkan daftarnya tiap render.
   */
  const barisRef = useRef<(HTMLDivElement | null)[]>([]);
  /* Baris tab yang terbuka: dimensi di tab Kokurikuler, TP di tab elemen; papan ketik memakai keduanya sama. */
  const tpTabel: { id: string }[] = diTabKoku
    ? anak.kokurikuler
    : elemenAktif
      ? elemenAktif.subelemen.flatMap((s) => s.tp)
      : [];
  const catatBaris = (indeks: number, el: HTMLDivElement | null) => {
    barisRef.current[indeks] = el;
  };
  /** Nomor baris TP PERTAMA tiap sub-elemen di tabel: indeks awal sub-elemen itu di `tpTabel`. */
  const nomorAwal: number[] = [];
  let jumlahBaris = 0;
  for (const s of elemenAktif?.subelemen ?? []) {
    nomorAwal.push(jumlahBaris);
    jumlahBaris += s.tp.length;
  }

  /** Indeks baris TP yang memuat sasaran fokus; -1 bila fokus bukan di baris TP. */
  const indeksBaris = (sasaran: EventTarget | null): number => {
    if (!(sasaran instanceof Node)) return -1;
    return barisRef.current.findIndex((el) => el?.contains(sasaran) ?? false);
  };

  /**
   * Radio tingkat ke-`tingkat` di satu baris; null bila barisnya tidak ada (ujung tabel).
   * BarisCeklis menyembunyikan radio aslinya (sr-only), jadi yang difokus tetap radio itu sendiri.
   */
  const radioBaris = (baris: number, tingkat: number): HTMLInputElement | null => {
    const el = barisRef.current[baris];
    if (!el) return null;
    const semua = el.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    return semua[tingkat] ?? semua[0] ?? null;
  };

  /**
   * Papan ketik laptop, aturannya SAMA dengan G3 (Rancangan L05-5 misi 4): 1/2/3 mengisi KM/SM/K
   * lalu pindah ke TP berikutnya di tab ini, 0 atau Backspace mengosongkan, panah atas/bawah pindah
   * TP. Di G2 "berikutnya" tetap DI DALAM TAB yang sedang dibuka; TP terakhir tab tidak melompat ke
   * tab lain, supaya guru tidak berpindah elemen tanpa sengaja. Panah atas/bawah di-preventDefault
   * karena radio asli memakainya untuk berpindah NILAI, sedangkan di sini yang berpindah TP-nya.
   */
  const papanKetik = (e: KeyboardEvent<HTMLDivElement>) => {
    const baris = indeksBaris(e.target);
    const ini = tpTabel[baris];
    if (!ini) return;

    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const tujuan = e.key === "ArrowUp" ? baris - 1 : baris + 1;
      const tingkat = e.target instanceof HTMLInputElement ? Math.max(0, TINGKAT.indexOf(e.target.value as Tingkat)) : 0;
      if (tujuan < 0 || tujuan >= tpTabel.length) return;
      radioBaris(tujuan, tingkat)?.focus();
      return;
    }

    if (e.key === "0" || e.key === "Backspace") {
      e.preventDefault();
      ubah(anak.enrollmentId, ini.id, null);
      return;
    }

    const urutanTingkat = TOMBOL_TINGKAT[e.key];
    const tingkat = urutanTingkat === undefined ? undefined : TINGKAT[urutanTingkat];
    if (tingkat === undefined || urutanTingkat === undefined) return;
    e.preventDefault();
    ubah(anak.enrollmentId, ini.id, tingkat);
    /* Fokus pindah ke TP berikutnya di tab ini supaya guru bisa mengetik terus tanpa mouse. */
    radioBaris(baris + 1, urutanTingkat)?.focus();
  };

  /** Sorot baris yang sedang difokus papan ketik, pola G3. */
  const [barisFokus, setBarisFokus] = useState<number | null>(null);
  const sorotBaris = (e: FocusEvent<HTMLDivElement>) => setBarisFokus(indeksBaris(e.target));
  const lepasSorot = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setBarisFokus(null);
  };

  /*
   * Isi satu sub-elemen di tabel laptop. Nomor TP DIULANG dari 1 di setiap sub-elemen, seperti
   * buku dan gambar layar (keputusan 4).
   *
   * Nama grup radio diberi akhiran "laptop"/"hp": kedua tata letak hidup bersamaan di DOM (yang
   * satu disembunyikan CSS), dan radio bergrup nama sama hanya boleh punya SATU yang terpilih
   * (bug yang sama pernah menggagalkan G3).
   */
  const isiLaptop = (
    subId: string,
    kode: string,
    judul: string,
    tp: CeklisAnakDiKelas["elemen"][number]["subelemen"][number]["tp"],
    nomorAwalSub: number,
  ) => (
    <div key={subId}>
      <PitaSubElemen kode={kode} nama={judul} />
      {tp.map((t, i) => {
        /* Nomor urut baris di SELURUH tabel (bukan di sub-elemen), untuk ref dan sorot fokus. */
        const baris = nomorAwalSub + i;
        return (
          <div
            key={t.id}
            ref={(el) => {
              barisRef.current[baris] = el;
            }}
            className={baris === barisFokus ? "bg-pita-muda" : undefined}
          >
            <BarisCeklis
              no={i + 1}
              teks={t.judul}
              name={t.id + "-laptop"}
              nilai={nilai(anak.enrollmentId, t.id)}
              onPilih={(tingkat) => ubah(anak.enrollmentId, t.id, tingkat)}
              disabled={!anak.bisaDiubah}
            />
          </div>
        );
      })}
    </div>
  );

  return (
    <>
      {/*
       * Kepala HP: kembali, nama anak, sub "Kelompok B, anak 2 dari 14", lalu chip tab elemen.
       * Chip memang dirancang untuk latar navy kepala (TabBagian ragam="hp"), bukan latar kertas,
       * dan ia menggulir sendiri di dalam barisnya sehingga halaman tidak melebar di 375 px.
       */}
      {pembungkusKembali(
        <KepalaHP
          judul={anak.nama}
          sub={subHp}
          kembaliKe={tautan.kembaliCeklis}
          labelKembali={TEKS.ceklisAnak.kembaliCeklis}
          aksi={
            /*
             * "Lihat rapor" membuka lembar penuh berisi kolom kanan yang SAMA dengan laptop
             * (keputusan 8). Ia tombol kedua di atas latar navy kepala, bukan tombol utama layar:
             * tombol utama HP tetap "Anak berikutnya" di bilah bawah. Tanpa TP tidak ada rapor yang
             * bisa dilihat, jadi tombolnya tidak ditampilkan (T-052).
             */
            adaTp ? (
              <Tombol ragam="diAtasMap" onClick={() => setLihatRapor(true)}>
                {TEKS.ceklisAnak.lihatRapor}
              </Tombol>
            ) : undefined
          }
        >
          {adaTp && <TabBagian bagian={bagian} aktif={tabAktif} onPilih={setTabAktif} ragam="hp" />}
        </KepalaHP>,
      )}

      {/*
       * Lembar "Lihat rapor" (HP). Ragam "penuh" karena isinya kertas rapor sepanjang satu
       * halaman, bukan pilihan singkat. Komponen RaporKemajuan dipakai ulang apa adanya, jadi
       * angka di lembar ini tidak bisa berbeda dengan yang di laptop.
       */}
      <Dialog
        buka={lihatRapor}
        onBukaBerubah={setLihatRapor}
        judul={diTabData ? TEKS.dataSemester.kertas : diTabKoku ? TEKS.kokurikuler.kertas : TEKS.ceklisAnak.kertas}
        ragam="penuh"
      >
        {diTabData ? (
          <KertasDataSemester lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} pengirim={pengirimIsian} />
        ) : diTabKoku ? (
          <KertasKokurikuler
            lembaga={namaLembaga}
            nama={anak.nama}
            semester={semesterLabel}
            nomor={anak.elemen.length + 1}
            {...hitungKoku}
          />
        ) : (
          <RaporKemajuan lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} elemen={kemajuan} />
        )}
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
        remah={pembungkusKembali(
          <Remah
            item={[
              { href: tautan.kembaliCeklis, label: namaKelas },
              { label: anak.nama },
            ]}
          />,
        )}
        kanan={
          urutan.posisi !== null ? (
            <div
              onClickCapture={(e) => {
                if (bukaDiTempatLain(e)) return;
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

      <div
        ref={penanda}
        data-ceklis-hidup="belum"
        className="flex flex-col gap-4 px-4 pb-8 pt-3 lg:px-7 lg:pt-4"
      >
        {/* Antrean memori: isian hanya selamat selama halaman terbuka (pola G3). */}
        {adaMemori && <Catatan ragam="perhatian">{TEKS.ceklisPerTp.penyimpananMemori}</Catatan>}

        {/* Pindah anak tanpa sinyal: layar tetap di anak ini (pindahAnak, T-050). */}
        {butuhSinyal !== null && (
          <Catatan ragam="perhatian">{TEKS.ceklisPerTp.butuhSinyal(butuhSinyal, !adaMemori)}</Catatan>
        )}

        {/* Anak keluar atau lulus: isian lamanya terbaca, tetapi tidak bisa diubah (keputusan 6). */}
        {!anak.bisaDiubah && (
          <Catatan ragam="info">{diTabData ? TEKS.dataSemester.tidakAktif : TEKS.ceklisAnak.tidakAktif}</Catatan>
        )}

        {/* Ada kolom Data semester yang tak terbaca: pindah anak ditahan (syarat UI 4). Hilang sendiri saat diperbaiki. */}
        {perbaikiIsian && pengirimIsian.adaGalat && <Catatan ragam="bahaya">{TEKS.dataSemester.perbaikiIsian}</Catatan>}

        {/* Sel yang ditolak server (anaknya berhenti aktif di tengah pengisian): sebut sebabnya. */}
        {ditolak.map((d) => (
          <Catatan key={d.enrollmentId + d.alasan} ragam="bahaya">
            {TEKS.ceklisPerTp.ditolak(anak.nama, TEKS.ceklisPerTp.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {pengirimIsian.ditolak.map((d) => (
          <Catatan key={d.kunci + d.alasan} ragam="bahaya">
            {TEKS.dataSemester.ditolak(anak.nama, TEKS.dataSemester.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {/* Kurikulum tahun ajaran ini tanpa TP: sebut apa yang belum ada dan siapa yang bisa memperbaiki (T-052). */}
        {!adaTp && <Kosong judul={TEKS.ceklisPerTp.kurikulumKosong} keterangan={TEKS.ceklisPerTp.kurikulumKosongKet} />}

        {/*
         * Tab laptop = elemen kurikulum, garis bawah di atas latar kertas (Rancangan L05-5 misi 3b).
         * Di HP tabnya chip di dalam KepalaHP, jadi yang ini disembunyikan — bukan dibuang — supaya
         * id "tab-<elemen>" yang dirujuk aria-labelledby panel tetap ada di satu tempat saja.
         * Tidak perlu wadah bergulir lagi: chip HP sudah menggulir di dalam barisnya sendiri.
         */}
        {adaTp && (
          <div className="hidden lg:block">
            <TabBagian bagian={bagian} aktif={tabAktif} onPilih={setTabAktif} />
          </div>
        )}

        {adaTp && elemenAktif && (
          <div
            id={"panel-" + elemenAktif.id}
            role="tabpanel"
            aria-labelledby={"tab-" + elemenAktif.id}
            className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5"
          >
            {/*
             * Laptop: tabel seperti buku, satu pita per sub-elemen, dengan papan ketik 1/2/3 dan
             * panah atas/bawah (Rancangan L05-5 misi 4) dan sorot baris yang sedang difokus (G3).
             */}
            <div
              className="hidden lg:col-span-7 lg:block"
              onKeyDown={papanKetik}
              onFocusCapture={sorotBaris}
              onBlurCapture={lepasSorot}
            >
              <TabelCeklis label={elemenAktif.judul}>
                {elemenAktif.subelemen.map((s, i) => isiLaptop(s.id, kodeSub(s), s.judul, s.tp, nomorAwal[i] ?? 0))}
              </TabelCeklis>
              <p className="mt-2 text-keterangan text-tinta-redup">{TEKS.ceklisAnak.bantuanPapanKetik}</p>
            </div>

            {/* HP: satu sub-elemen satu pita, TP di bawahnya memakai segmen (dirapikan di misi 3). */}
            <div className="border-t border-garis bg-kertas lg:hidden">
              {elemenAktif.subelemen.map((s) => (
                <div key={s.id}>
                  <PitaSubElemen kode={kodeSub(s)} nama={s.judul} />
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
                <StatusSimpan keadaan={keadaanGabung} />
              </div>
              <RaporKemajuan lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} elemen={kemajuan} />
            </section>
          </div>
        )}

        {/*
         * Tab Kokurikuler (G2-K): delapan dimensi di kiri, kertas halaman 7 di kanan (laptop); kertasnya
         * di HP lewat "Lihat rapor". Papan ketik, sorot baris, dan pengirimnya sama dengan tab elemen.
         */}
        {adaTp && diTabKoku && (
          <div
            id={"panel-" + TAB_KOKURIKULER}
            role="tabpanel"
            aria-labelledby={"tab-" + TAB_KOKURIKULER}
            className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5"
          >
            <div
              className="hidden lg:col-span-7 lg:block"
              onKeyDown={papanKetik}
              onFocusCapture={sorotBaris}
              onBlurCapture={lepasSorot}
            >
              <DimensiLaptop
                dimensi={anak.kokurikuler}
                nilai={(id) => nilai(anak.enrollmentId, id)}
                ubah={(id, tingkat) => ubah(anak.enrollmentId, id, tingkat)}
                bisaDiubah={anak.bisaDiubah}
                catatBaris={catatBaris}
                barisFokus={barisFokus}
              />
              <p className="mt-2 text-keterangan text-tinta-redup">{TEKS.kokurikuler.bantuanPapanKetik}</p>
            </div>

            <div className="border-t border-garis bg-kertas lg:hidden">
              <DimensiHP
                dimensi={anak.kokurikuler}
                nilai={(id) => nilai(anak.enrollmentId, id)}
                ubah={(id, tingkat) => ubah(anak.enrollmentId, id, tingkat)}
                bisaDiubah={anak.bisaDiubah}
              />
            </div>

            <section
              aria-label={TEKS.kokurikuler.kertas}
              className="mt-4 hidden flex-col gap-2.5 lg:col-span-5 lg:mt-0 lg:flex"
            >
              <div className="flex items-center justify-between gap-3 text-kecil text-tinta-redup">
                <span>{TEKS.kokurikuler.kertas}</span>
                <StatusSimpan keadaan={keadaanGabung} />
              </div>
              <KertasKokurikuler
                lembaga={namaLembaga}
                nama={anak.nama}
                semester={semesterLabel}
                nomor={anak.elemen.length + 1}
                {...hitungKoku}
              />
            </section>
          </div>
        )}

        {/*
         * Tab Data semester (G2-D): isian di kiri, kertas halaman 7 di kanan (laptop). Di HP kertasnya
         * lewat "Lihat rapor", seperti tab elemen. Panelnya hanya dirender saat tabnya terbuka; teks
         * dan nilainya hidup di usePengirimIsian (di layar ini), jadi pindah tab tidak menghilangkannya.
         */}
        {adaTp && diTabData && (
          <div
            id={"panel-" + TAB_DATA}
            role="tabpanel"
            aria-labelledby={"tab-" + TAB_DATA}
            className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-5"
          >
            <div className="lg:col-span-7">
              <FormDataSemester butir={isian.butir} pengirim={pengirimIsian} bisaDiubah={isian.bisaDiubah} />
            </div>
            <section
              aria-label={TEKS.dataSemester.kertas}
              className="mt-4 hidden flex-col gap-2.5 lg:col-span-5 lg:mt-0 lg:flex"
            >
              <div className="flex items-center justify-between gap-3 text-kecil text-tinta-redup">
                <span>{TEKS.dataSemester.kertas}</span>
                <StatusSimpan keadaan={keadaanGabung} />
              </div>
              <KertasDataSemester lembaga={namaLembaga} nama={anak.nama} semester={semesterLabel} pengirim={pengirimIsian} />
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
          <StatusSimpan keadaan={keadaanGabung} />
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
