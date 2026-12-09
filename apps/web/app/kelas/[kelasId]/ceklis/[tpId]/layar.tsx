"use client";

import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { BarisCeklisAnak, ButirCeklisAnakHP, KOLOM_ANAK, NAMA_TINGKAT, TINGKAT, type Tingkat } from "@/components/ui/Ceklis";
import { BidangPilih, Kosong } from "@/components/ui/Formulir";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { KepalaHP, Remah } from "@/components/ui/Navigasi";
import { Toast } from "@/components/ui/Toast";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan, StatusSimpan } from "@/components/ui/Umpan";
import { cn } from "@/lib/cn";
import { TEKS } from "@/messages/id";
import { catatIsiKosongSMAction } from "@/server/actions/ceklis";
import { usePengirimCeklis } from "../pengirim";

/**
 * Layar G3 Ceklis per TP (DESIGN.md 7.3, Rancangan L05-3): satu TP untuk SELURUH kelas, seperti
 * mengisi absen. Tidak ada tombol Simpan: setiap klik langsung tampil lalu dikirim sendiri
 * (pengirim.ts). Laptop = tabel nama anak x KM/SM/K dengan papan ketik; HP = satu anak satu segmen.
 *
 * Layar ini KLIEN karena nilai sel berubah tanpa memuat ulang halaman. Semua data awal datang
 * dari halaman server (layanan di server/layanan/ceklis.ts); layar tidak membaca basis data.
 *
 * Pindah TP (Rancangan L05-4 keputusan 8): di dalam SATU SUB-ELEMEN pindahnya dilakukan di klien —
 * state + window.history.pushState, tanpa memuat server — karena halaman sudah membawa seluruh TP
 * dan nilainya. Dengan begitu guru bisa mengisi walau sinyalnya putus, dan tombol Kembali peramban
 * tetap bekerja lewat popstate. Pindah ke sub-elemen lain (dan pindah semester) tetap navigasi
 * biasa: datanya belum ada di layar, jadi butuh sinyal. Tanpa sinyal layar TIDAK berpindah dan
 * menampilkan Catatan perhatian, supaya guru tidak mengira isiannya hilang.
 */

export interface OpsiPilih {
  nilai: string;
  label: string;
}

/** Tautan ke TP lain. `id` dipakai layar untuk tahu apakah tujuannya masih di sub-elemen ini. */
export interface TautanTp {
  id: string;
  href: string;
}

/** Satu TP di sub-elemen yang sedang dibuka; seluruhnya sudah ada di layar sejak halaman dimuat. */
export interface TpSekitar {
  id: string;
  judul: string;
  /** nomor TP di dalam ELEMEN, 1 sampai n (rancangan keputusan 4) */
  posisi: number;
}

/**
 * Satu TP di pilihan "Tujuan pembelajaran". Labelnya disusun LAYAR, bukan halaman (T-056): untuk
 * TP di sub-elemen yang sedang dibuka, jumlah kosongnya dihitung dari nilai di layar supaya ikut
 * berubah begitu guru mengisi; TP sub-elemen lain memakai `kosong` dari peta saat halaman dimuat.
 */
export interface PilihanTp {
  nilai: string;
  kodeSub: string;
  kodeTp: string;
  /** judul utuh; dipotong saat label disusun */
  judul: string;
  /** jumlah anak aktif yang belum terisi di TP ini MENURUT PETA saat halaman dimuat */
  kosong: number;
}

export interface PropsLayarCeklis {
  classId: string;
  semesterId: string;
  /** TP yang dimuat server; menjadi TP aktif sampai guru memilih TP lain di sub-elemen ini */
  tpId: string;
  namaKelas: string;
  /** pemilik antrean di perangkat: `${userId}|${institutionId}` dari sesi */
  pemilik: string;
  /** judul elemen, untuk sub kepala layar */
  judulElemen: string;
  /** "A.I Mengenal Ajaran Agama": kode + judul sub-elemen */
  labelSubelemen: string;
  /** jumlah TP satu ELEMEN, penyebut "TP i dari n" */
  totalDalamElemen: number;
  /** seluruh TP sub-elemen ini, urut kurikulum */
  tpSekitar: TpSekitar[];
  jumlahAnak: number;
  anak: { enrollmentId: string; nama: string; panggilan: string }[];
  /** nilai tersimpan saat halaman dibuka, SEMUA TP sub-elemen ini; kunci "enrollmentId|nodeId" */
  awal: Record<string, Tingkat | null>;
  semesterPilihan: OpsiPilih[];
  tpPilihan: PilihanTp[];
  tautan: { sebelumnya: TautanTp | null; berikutnya: TautanTp | null; selesai: string };
}

/**
 * Tombol angka papan ketik laptop: 1 = KM, 2 = SM, 3 = K (Rancangan L05-3 keputusan 7).
 * Nilainya urutan tingkat di TINGKAT, bukan nilai ceklisnya, supaya urutan kolom dan tombol
 * tidak bisa berbeda diam-diam.
 */
const TOMBOL_TINGKAT: Record<string, number> = { "1": 0, "2": 1, "3": 2 };

/**
 * Klik tautan yang memang minta dibuka di tempat lain (tab/jendela baru): Ctrl, Meta, Shift,
 * Alt, atau tombol tengah (T-053). Klik seperti itu TIDAK boleh diambil alih pembungkus tautan —
 * guru memang ingin tab baru, dan peramban yang mengurusnya.
 */
export function bukaDiTempatLain(e: MouseEvent): boolean {
  return e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1;
}

/** Id TP dari alamat halaman: segmen terakhir "/kelas/<kelasId>/ceklis/<tpId>". */
function idTpDariPath(pathname: string): string | null {
  const bagian = pathname.split("/").filter(Boolean);
  return bagian.length > 0 ? (bagian[bagian.length - 1] ?? null) : null;
}

export function LayarCeklis({
  classId,
  semesterId,
  tpId,
  namaKelas,
  pemilik,
  judulElemen,
  labelSubelemen,
  totalDalamElemen,
  tpSekitar,
  jumlahAnak,
  anak,
  awal,
  semesterPilihan,
  tpPilihan,
  tautan,
}: PropsLayarCeklis) {
  const router = useRouter();
  const { nilai, ubah, keadaan, ditolak, selesaikan, jenis } = usePengirimCeklis({ classId, semesterId, awal, pemilik });

  /**
   * Penanda "layar sudah hidup" untuk tes ujung ke ujung. Halaman ini dirender server lebih dulu,
   * lalu dihidupkan React; pilihan dan tombol yang diketuk SEBELUM itu tidak sampai ke penangan
   * React-nya, sehingga tes bisa gagal acak saat delapan pekerja berjalan bersamaan. Atribut ini
   * baru muncul setelah komponen berjalan di peramban, jadi tes punya titik tunggu yang jelas.
   *
   * Isinya ref, bukan state: menyalakan state di dalam effect memicu render ulang yang tidak
   * dibutuhkan layar, dan aturan react-hooks/set-state-in-effect melarangnya. Tidak tampil di
   * layar dan tidak dibaca pembaca layar.
   */
  const penanda = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (penanda.current) penanda.current.dataset.ceklisHidup = "ya";
  }, []);

  /**
   * TP yang sedang dibuka. `null` berarti "ikut TP dari server".
   *
   * Tanpa effect penyelaras: pindah TP dari SERVER (sub-elemen atau semester lain) mengganti `key`
   * komponen di halaman, jadi state ini ikut lahir ulang dan tidak bisa tertinggal.
   */
  const idSekitar = useMemo(() => new Set(tpSekitar.map((tp) => tp.id)), [tpSekitar]);
  const [tpDipilih, setTpDipilih] = useState<string | null>(null);
  const tpAktif = tpDipilih !== null && idSekitar.has(tpDipilih) ? tpDipilih : tpId;
  const aktif = tpSekitar.find((tp) => tp.id === tpAktif);

  const judulTp = aktif?.judul ?? "";
  const posisi = aktif?.posisi ?? 1;
  /*
   * "n dari m anak terisi" dihitung dari NILAI DI LAYAR, bukan dari peta yang dimuat server
   * (T-048). Peta hanya tahu isian saat halaman dibuka, jadi angkanya diam ketika guru mengisi
   * anak di TP yang sedang terbuka, padahal itu justru saat kemajuannya ingin dilihat.
   * nilai() membaca state pengirim (nilai optimis + isian yang masih di antrean), jadi angkanya
   * naik seketika sesudah klik dan turun lagi bila selnya dikosongkan, tanpa memuat ulang.
   *
   * Penyebutnya tetap jumlahAnak (anak aktif dari peta): daftar anak di layar memang anak aktif
   * kelas ini, jadi pembilang dan penyebut menghitung kumpulan yang sama.
   */
  const terisiDi = (id: string) => anak.filter((a) => nilai(a.enrollmentId, id) !== null).length;
  const terisi = terisiDi(tpAktif);

  /*
   * Label pilihan TP (T-056). TP di sub-elemen ini nilainya sudah ada di layar, jadi "(n kosong)"
   * dihitung dari sana dengan penyebut yang sama seperti "n dari m anak terisi"; TP sub-elemen
   * lain belum dimuat, jadi tetap memakai angka peta.
   */
  const opsiTp: OpsiPilih[] = tpPilihan.map((tp) => ({
    nilai: tp.nilai,
    label: TEKS.ceklisPerTp.pilihanTp(
      tp.kodeSub,
      tp.kodeTp,
      TEKS.ceklisPerTp.potongJudul(tp.judul),
      idSekitar.has(tp.nilai) ? Math.max(0, jumlahAnak - terisiDi(tp.nilai)) : tp.kosong,
    ),
  }));
  const sub = TEKS.ceklisPerTp.sub(judulElemen, labelSubelemen, posisi, totalDalamElemen);

  /**
   * Guru menekan pindah ke halaman yang datanya belum ada di layar (sub-elemen atau semester lain)
   * tanpa sinyal: layar tetap di tempat dan menjelaskan tujuannya.
   */
  const [butuhSinyal, setButuhSinyal] = useState<string | null>(null);

  /*
   * "Isi yang kosong dengan SM" (Rancangan L05-6 keputusan 3 dan 7). Yang kosong dibaca dari
   * nilai() layar, jadi klik yang masih di antrean dihitung terisi dan tidak tertimpa. Selnya diisi
   * lewat ubah() (jalur klik biasa); sesudah selesaikan() berhasil, audit dicatat di server.
   * Urungkan hanya mengosongkan sel yang MASIH SM, jadi isian guru sesudahnya tidak hilang.
   */
  const kosong = anak.filter((a) => nilai(a.enrollmentId, tpAktif) === null).map((a) => a.enrollmentId);
  const [isiMassal, setIsiMassal] = useState<{ tp: string; anak: string[] } | null>(null);
  const [toastBuka, setToastBuka] = useState(false);
  /* Pesan disimpan sendiri: sesudah Urungkan, isiMassal kosong tetapi toast masih beranimasi tutup. */
  const [pesanToast, setPesanToast] = useState("");
  const [isiMassalLuring, setIsiMassalLuring] = useState(false);

  const catatMassal = async (tp: string, jumlah: number, urungkan: boolean) => {
    if (jumlah === 0) return;
    if (await selesaikan()) {
      await catatIsiKosongSMAction({ classId, semesterId, nodeId: tp, jumlah, urungkan });
    }
  };

  const isiKosongDenganSM = () => {
    if (kosong.length === 0) return;
    if (!navigator.onLine) {
      setIsiMassalLuring(true);
      return;
    }
    setIsiMassalLuring(false);
    const tp = tpAktif;
    for (const id of kosong) ubah(id, tp, "SM");
    setIsiMassal({ tp, anak: kosong });
    setPesanToast(TEKS.ceklisPerTp.toastIsiKosong(kosong.length));
    setToastBuka(true);
    void catatMassal(tp, kosong.length, false);
  };

  const urungkanIsiMassal = () => {
    if (!isiMassal) return;
    const balik = isiMassal.anak.filter((id) => nilai(id, isiMassal.tp) === "SM");
    for (const id of balik) ubah(id, isiMassal.tp, null);
    setIsiMassal(null);
    void catatMassal(isiMassal.tp, balik.length, true);
  };

  /* Baris anak di tabel laptop, untuk memindahkan fokus papan ketik. */
  const barisRef = useRef<(HTMLDivElement | null)[]>([]);
  /** Baris yang sedang difokus, disorot bg-pita-muda seperti gambar G3. */
  const [barisFokus, setBarisFokus] = useState<number | null>(null);

  const indeksBaris = (sasaran: EventTarget | null): number => {
    if (!(sasaran instanceof Node)) return -1;
    return barisRef.current.findIndex((el) => el?.contains(sasaran) ?? false);
  };

  /** Radio tingkat ke-`tingkat` di satu baris; null bila barisnya tidak ada (ujung tabel). */
  const radioBaris = (baris: number, tingkat: number): HTMLInputElement | null => {
    const el = barisRef.current[baris];
    if (!el) return null;
    const semua = el.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    return semua[tingkat] ?? semua[0] ?? null;
  };

  /** Urutan tingkat dari radio yang sedang difokus; 0 (KM) bila fokus bukan di radio. */
  const indeksTingkat = (sasaran: EventTarget | null): number => {
    if (!(sasaran instanceof HTMLInputElement)) return 0;
    return Math.max(0, TINGKAT.indexOf(sasaran.value as Tingkat));
  };

  /**
   * Papan ketik laptop (rancangan keputusan 7), hanya berlaku selama fokus di dalam tabel:
   * 1/2/3 mengisi KM/SM/K lalu pindah ke anak berikutnya, 0 atau Backspace mengosongkan, panah
   * atas/bawah pindah anak. Panah atas/bawah di-preventDefault karena radio asli memakainya untuk
   * berpindah NILAI, sedangkan di layar ini yang berpindah adalah ANAKNYA. Panah kiri/kanan
   * dibiarkan seperti bawaan radio.
   *
   * Rancangan L05-5 misi 4 meminta panah atas/bawah pindah TP di G3 juga, tetapi e2e
   * e2e/ceklis-per-tp.spec.ts butir 3 (baris 279-281) menegaskan panah atas pindah ANAK dan
   * rancangan itu juga menuntut "e2e G3 lama harus tetap lulus". Keputusan peninjau ditunggu
   * (laporan 043, "Butuh keputusan"); sampai itu G3 tetap seperti di L05-3.
   */
  const papanKetik = (e: KeyboardEvent<HTMLDivElement>) => {
    const baris = indeksBaris(e.target);
    const ini = anak[baris];
    if (!ini) return;

    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const tujuan = e.key === "ArrowUp" ? baris - 1 : baris + 1;
      if (tujuan < 0 || tujuan >= anak.length) return;
      radioBaris(tujuan, indeksTingkat(e.target))?.focus();
      return;
    }

    if (e.key === "0" || e.key === "Backspace") {
      e.preventDefault();
      ubah(ini.enrollmentId, tpAktif, null);
      return;
    }

    const urutan = TOMBOL_TINGKAT[e.key];
    const tingkat = urutan === undefined ? undefined : TINGKAT[urutan];
    if (tingkat === undefined || urutan === undefined) return;
    e.preventDefault();
    ubah(ini.enrollmentId, tpAktif, tingkat);
    /* Fokus pindah ke anak berikutnya supaya guru bisa mengetik terus seperti mengisi absen. */
    radioBaris(baris + 1, urutan)?.focus();
  };

  const sorotBaris = (e: FocusEvent<HTMLDivElement>) => setBarisFokus(indeksBaris(e.target));
  const lepasSorot = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setBarisFokus(null);
  };

  /**
   * Navigasi yang MEMUAT SERVER: sub-elemen lain, semester lain, atau selesai.
   *
   * Tanpa sinyal layar tidak berpindah sama sekali (keputusan 8). Peramban yang luring akan gagal
   * memuat halaman tujuan dan meninggalkan guru di halaman galat, sedangkan isian yang masih di
   * antrean perangkat tidak bisa dilihat lagi sampai sinyal kembali.
   *
   * Bila masih ada yang tertunda sesudah selesaikan() (antrean memori, server menolak), layar juga
   * TIDAK berpindah (T-045c): di antrean memori tidak ada isian yang selamat saat halaman ditinggal.
   *
   * Pindah dari PILIHAN (select) memakai router.replace, bukan push: pilihan memang langsung
   * diterapkan, dan pada select di peramban sungguhan perubahan pilihan sesudah navigasi push
   * berjalan bersamaan dengan hidrasi halaman baru bisa memicu galat React
   * "Hydration failed ... tree hydrated but some attributes of the server rendered HTML didn't
   * match" sehingga halaman tidak ikut berganti. replace juga menjaga riwayat tetap bersih.
   */
  const pindahJauh = async (href: string, tujuan: string, cara: "push" | "replace" = "push", tujuanSinyal: string = tujuan) => {
    if (navigator.onLine === false) {
      setButuhSinyal(tujuanSinyal);
      return;
    }
    setButuhSinyal(null);
    /*
     * Penanda "sedang pindah" dicopot dulu. Pengiriman yang tertunda memicu render, dan render
     * ulang memanggil effect penanda di atas lagi; selama penanda masih terpasang, tes ujung ke
     * ujung akan menunggu pindahnya selesai padahal yang sebenarnya tinggal menunggu kiriman.
     */
    if (penanda.current) delete penanda.current.dataset.ceklisHidup;
    const beres = await selesaikan();
    if (!beres) {
      if (penanda.current) penanda.current.dataset.ceklisHidup = "ya";
      return;
    }
    if (cara === "replace") router.replace(href);
    else router.push(href);
  };

  /**
   * Pindah ke TP lain. Di sub-elemen yang sama cukup di klien (keputusan 8): judul, sub-judul,
   * "TP i dari n", dan nilainya sudah ada di layar, jadi tidak ada yang perlu dimuat. Isian yang
   * belum terkirim tetap aman — pengirim tidak ikut dilepas karena komponennya tidak dimuat ulang.
   */
  const pindahTp = (tujuan: TautanTp, cara: "push" | "replace" = "push", tujuanPindahSinyal: string = TEKS.ceklisPerTp.tujuanSubelemen) => {
    if (idSekitar.has(tujuan.id)) {
      setButuhSinyal(null);
      setTpDipilih(tujuan.id);
      if (cara === "replace") window.history.replaceState(null, "", tujuan.href);
      else window.history.pushState(null, "", tujuan.href);
      return;
    }
    void pindahJauh(tujuan.href, TEKS.ceklisPerTp.tujuanSubelemen, cara, tujuanPindahSinyal);
  };

  /** Alamat kembali ke ceklis kelas ini: tujuan remah laptop dan tombol kembali kepala HP. */
  const tautanKembali = `/kelas/${classId}/ceklis`;

  /**
   * Tautan kembali (remah laptop dan panah kembali KepalaHP) TIDAK boleh berpindah dengan caranya
   * sendiri (T-053). Kalau ia dimuat biasa, guru yang luring jatuh ke halaman galat dan isian yang
   * masih di antrean perangkat tidak terlihat lagi; isian yang masih menunggu juga tidak dikirim.
   * Karena itu kliknya diambil alih lalu diteruskan ke pindahJauh() — jalur yang sama dengan
   * pindah sub-elemen — supaya aturan "tanpa sinyal tidak pindah" dan selesaikan() berlaku juga di
   * sini. Kit tidak diubah: tautannya tetap <a href> asli, jadi klik dengan Ctrl/Meta/Shift/tombol
   * tengah (buka tab baru) dibiarkan lewat apa adanya.
   */
  const pembungkusTautan = (isi: ReactNode) => (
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
        void pindahJauh(href, TEKS.ceklisPerTp.tujuanCeklis, "push", TEKS.ceklisPerTp.tujuanCeklis);
      }}
    >
      {isi}
    </div>
  );

  /** Tombol utama: TP berikutnya di sub-elemen ini, atau menutup pengisian bila TP sudah habis. */
  const lanjut = () => {
    if (tautan.berikutnya) {
      pindahTp(tautan.berikutnya);
      return;
    }
    void pindahJauh(tautan.selesai, TEKS.ceklisPerTp.tujuanPilihanTp);
  };

  /*
   * Tombol Kembali/Forward peramban: alamatnya sudah berganti (entri riwayat dari pushState),
   * tetapi halaman tidak dimuat ulang, jadi TP aktif dibaca ulang dari alamat. Hanya TP di
   * sub-elemen ini yang bisa dipulihkan di klien; alamat lain ditangani router seperti biasa.
   */
  useEffect(() => {
    const saatPop = () => {
      const id = idTpDariPath(window.location.pathname);
      if (id === null || !idSekitar.has(id)) return;
      setTpDipilih(id);
      setButuhSinyal(null);
    };
    window.addEventListener("popstate", saatPop);
    return () => window.removeEventListener("popstate", saatPop);
  }, [idSekitar]);

  const namaAnak = (enrollmentId: string) => anak.find((a) => a.enrollmentId === enrollmentId)?.nama ?? "-";

  /*
   * Pilihan semester dipanggil sebagai fungsi, bukan disimpan sebagai satu elemen: elemen yang
   * sama dirender dua kali (laptop dan HP) akan memakai useId yang sama, jadi id labelnya kembar.
   */
  const pilihanSemester = () => (
    <BidangPilih
      label={TEKS.ceklisPerTp.labelSemester}
      pilihan={semesterPilihan}
      value={semesterId}
      onChange={(e) => void pindahJauh(`/kelas/${classId}/ceklis/${tpAktif}?semester=${e.target.value}`, TEKS.ceklisPerTp.tujuanSemester, "replace")}
    />
  );

  return (
    <>
      {pembungkusTautan(
        <KepalaHP
          judul={TEKS.ceklisPerTp.posisi(posisi, totalDalamElemen)}
          sub={TEKS.ceklisPerTp.subHp(judulElemen, labelSubelemen)}
          kembaliKe={tautanKembali}
          labelKembali={TEKS.ceklisPerTp.remah}
        />,
      )}

      {/* Kepala laptop: remah + StatusSimpan sebaris, lalu judul TP dan sub-judulnya. */}
      <div className="hidden lg:block">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-garis bg-kertas px-7 py-3.5">
          {pembungkusTautan(
            <Remah
              item={[
                { href: tautanKembali, label: namaKelas },
                { label: TEKS.ceklisPerTp.remah },
              ]}
            />,
          )}
          <div className="ml-auto">
            <StatusSimpan keadaan={keadaan} />
          </div>
        </div>
        <KepalaLaptop judul={judulTp} sub={sub} />
      </div>

      <div
        ref={penanda}
        data-ceklis-hidup="belum"
        className="flex flex-col gap-4 px-4 pb-8 pt-3 lg:px-7 lg:pt-4"
      >
        {/*
         * Antrean memori (Rancangan L05-4 keputusan 5): penyimpanan di HP tidak tersedia, jadi isian
         * hanya hidup selama halaman terbuka. Guru harus tahu itu SEBELUM sinyalnya putus.
         */}
        {jenis === "memori" && <Catatan ragam="perhatian">{TEKS.ceklisPerTp.penyimpananMemori}</Catatan>}

        {/* Pindah ke sub-elemen lain butuh sinyal (keputusan 8): layar tetap di tempat. */}
        {butuhSinyal !== null && (
          <Catatan ragam="perhatian">{TEKS.ceklisPerTp.butuhSinyal(butuhSinyal, jenis !== "memori")}</Catatan>
        )}

        {/* Sel yang ditolak server: siapa anaknya dan kenapa, bukan hanya warna. */}
        {ditolak.map((d) => (
          <Catatan key={d.enrollmentId} ragam="bahaya">
            {TEKS.ceklisPerTp.ditolak(namaAnak(d.enrollmentId), TEKS.ceklisPerTp.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {/* Laptop: dua pilihan sebaris, seperti gambar G3 (tempat "Kegiatan kokurikuler kelas"). */}
        <div className="hidden gap-4 lg:grid lg:grid-cols-2">
          <BidangPilih
            label={TEKS.ceklisPerTp.labelTp}
            pilihan={opsiTp}
            value={tpAktif}
            onChange={(e) => {
              const tujuan = tpPilihan.find((p) => p.nilai === e.target.value);
              if (tujuan) pindahTp({ id: tujuan.nilai, href: `/kelas/${classId}/ceklis/${tujuan.nilai}?semester=${semesterId}` }, "push", TEKS.ceklisPerTp.tujuanPilihanTp);
            }}
          />
          {pilihanSemester()}
        </div>

        {/* HP: judul TP, hitungan terisi, StatusSimpan, lalu pilihan semester di atas daftar. */}
        <div className="flex flex-col gap-3 lg:hidden">
          <div>
            <h2 className="text-judul-hp font-bold text-map">{judulTp}</h2>
            <p className="text-kecil text-tinta-redup">{TEKS.ceklisPerTp.terisi(terisi, jumlahAnak)}</p>
          </div>
          <StatusSimpan keadaan={keadaan} />
          {pilihanSemester()}
        </div>

        {anak.length === 0 ? (
          <Kosong judul={TEKS.ceklisPerTp.anakKosong} keterangan={TEKS.ceklisPerTp.anakKosongKet} />
        ) : (
          <>
            <div className="hidden lg:block" onKeyDown={papanKetik} onFocusCapture={sorotBaris} onBlurCapture={lepasSorot}>
              <section aria-label={judulTp} className="overflow-hidden rounded-sedang border border-garis bg-kertas">
                <div className={cn(KOLOM_ANAK, "bg-map py-2 text-keterangan font-semibold text-putih")} aria-hidden="true">
                  <span>{TEKS.ceklisPerTp.kolom.anak}</span>
                  {TINGKAT.map((t) => (
                    <span key={t} className="text-center" title={NAMA_TINGKAT[t]}>
                      {TEKS.ceklisPerTp.kolom[t]}
                    </span>
                  ))}
                </div>
                {anak.map((a, i) => (
                  <div
                    key={a.enrollmentId}
                    ref={(el) => {
                      barisRef.current[i] = el;
                    }}
                  >
                    <BarisCeklisAnak
                      nama={a.nama}
                      /*
                       * Nama grup diberi akhiran "laptop"/"hp": kedua tata letak hidup bersamaan di
                       * DOM (yang satu disembunyikan CSS), dan radio bergrup nama sama hanya boleh
                       * punya SATU yang terpilih. Tanpa akhiran, baris HP yang dirender belakangan
                       * mematikan pilihan di baris laptop, sehingga laptop tampak tidak tersimpan.
                       */
                      name={`${a.enrollmentId}-${tpAktif}-laptop`}
                      nilai={nilai(a.enrollmentId, tpAktif)}
                      onPilih={(t) => ubah(a.enrollmentId, tpAktif, t)}
                      sorot={barisFokus === i}
                    />
                  </div>
                ))}
              </section>
              <p className="mt-2 text-keterangan text-tinta-redup">{TEKS.ceklisPerTp.bantuanPapanKetik}</p>
            </div>

            <div className="border-t border-garis bg-kertas lg:hidden">
              {anak.map((a) => (
                <ButirCeklisAnakHP
                  key={a.enrollmentId}
                  nama={a.panggilan || a.nama}
                  name={`${a.enrollmentId}-${tpAktif}-hp`}
                  nilai={nilai(a.enrollmentId, tpAktif)}
                  onPilih={(t) => ubah(a.enrollmentId, tpAktif, t)}
                />
              ))}
            </div>

            {isiMassalLuring && <Catatan ragam="perhatian">{TEKS.ceklisPerTp.isiKosongButuhSinyal}</Catatan>}
            {kosong.length > 0 && (
              <div className="px-4 lg:px-0">
                <Tombol ragam="teks" onClick={isiKosongDenganSM}>
                  {TEKS.ceklisPerTp.isiKosongSM(kosong.length)}
                </Tombol>
              </div>
            )}
          </>
        )}

        {/* Bilah bawah: TP sebelumnya (nonaktif di TP pertama), lalu TP berikutnya atau Selesai. */}
        <div className="flex gap-2.5 pt-1 lg:justify-end">
          <Tombol
            ragam="kedua"
            ukuran="hp"
            className="flex-1 lg:flex-none"
            disabled={!tautan.sebelumnya}
            onClick={() => tautan.sebelumnya && pindahTp(tautan.sebelumnya)}
          >
            {TEKS.ceklisPerTp.tombolSebelumnya}
          </Tombol>
          <Tombol
            ragam="utama"
            ukuran="hp"
            className="flex-1 lg:flex-none"
            onClick={lanjut}
            data-ke-tp={tautan.berikutnya ? "berikutnya" : "selesai"}
          >
            {tautan.berikutnya ? TEKS.ceklisPerTp.tombolBerikutnya : TEKS.ceklisPerTp.tombolSelesai}
          </Tombol>
        </div>
      </div>

      <Toast
        buka={toastBuka}
        onBukaBerubah={setToastBuka}
        pesan={pesanToast}
        aksi={
          isiMassal
            ? { label: TEKS.ceklisPerTp.urungkan, altText: TEKS.ceklisPerTp.urungkanAlt, onClick: urungkanIsiMassal }
            : undefined
        }
      />
    </>
  );
}
