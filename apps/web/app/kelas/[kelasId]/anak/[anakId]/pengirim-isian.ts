"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { KeadaanSimpan } from "@/components/ui/Umpan";
import { bukaAntreanIsian, type AntreanIsian, type PerubahanIsian } from "@/lib/semester/antrean-isian";
import { denganKunciKirimIsian, kirimSemuaIsian } from "@/lib/semester/kirim-isian";
import { simpanIsianSemesterAction } from "@/server/actions/isian-semester";
import type { BidangUkuranSemester, RatingTumbuh } from "@/server/layanan/isian-semester";
import {
  adaTeksTakTerurai,
  isianSesudahHasil,
  keadaanSaatGagal,
  kunciMenunggu,
  kunciTumbuh,
  kunciUkuran,
  putuskanKetikan,
  teksTampil,
  terapkanPembaruan,
  timpaIsianDenganAntrean,
  type IsianDitolak,
  type NilaiIsian,
} from "./aturan-isian";

/**
 * Pengirim isian data semester satu anak (Rancangan L06-1 misi 7), padanan
 * app/kelas/[kelasId]/ceklis/pengirim.ts untuk tab "Data semester" di G2.
 *
 * Sama dengan ceklis: tanpa tombol Simpan. Setiap perubahan langsung tampil (optimis), DISIMPAN
 * DULU di perangkat (lib/semester/antrean-isian.ts), lalu dikirim sendiri. Pemicu kirim sama:
 * 600 ms sesudah perubahan terakhir, event `online`, saat layar dibuka bila antrean berisi, dan
 * tiap 15 detik selama masih ada yang tertunda. Pengirimannya (lib/semester/kirim-isian.ts)
 * dipakai bersama SinkronCeklis di tata letak /kelas, termasuk kunci satu kiriman serentak per tab.
 *
 * Beda dari ceklis: kolom angka diketik, bukan diklik. Karena itu hook ini juga memegang TEKS
 * kolom, galatnya, dan kolom mana yang sedang difokus:
 *
 *   - teks masuk antrean hanya bila terurai DAN berbeda dari nilai yang diketahui, 600 ms sesudah
 *     ketikan terakhir atau saat fokus lepas. Galat merah baru tampil saat fokus lepas atau saat
 *     selesaikan(), jadi "18," yang sedang diketik tidak berkedip merah;
 *   - jawaban server tidak menyentuh teks yang sedang diketik: bidang yang difokus ditunda sampai
 *     fokus lepas, bidang yang masih antre tidak ditimpa sama sekali;
 *   - penilaian K/C/B langsung masuk antrean seperti klik ceklis.
 *
 * Seluruh aturannya fungsi murni di aturan-isian.ts (dengan tes). Berkas ini hanya
 * menyambungkannya ke React dan ke antrean. Hook ini tidak bisa dites unit (tanpa DOM); kerjanya
 * dibuktikan e2e di misi 9.
 */

/** Jeda kirim sesudah perubahan terakhir, sama dengan ceklis. */
const JEDA_KIRIM_MS = 600;
/** Jeda percobaan ulang selama masih ada yang tertunda. */
const JEDA_ULANG_MS = 15_000;

export type JenisAntrean = AntreanIsian["jenis"];

export interface PengirimIsian {
  /** seluruh nilai terkini (optimis), untuk hitungan tab dan ringkasan */
  nilai: NilaiIsian;
  /** angka terkini satu bidang (optimis); dipakai peringatan rentang, hitungan tab, dan kertas ringkas */
  ukuran: (bidang: BidangUkuranSemester) => number | null;
  /** penilaian terkini satu butir tumbuh kembang */
  rating: (nodeId: string) => RatingTumbuh | null;
  /** teks untuk kolom: ketikan guru bila belum dirapikan, selain itu dari angkanya */
  teks: (bidang: BidangUkuranSemester) => string;
  /** pesan galat kolom (merah); null bila tidak ada */
  galat: (bidang: BidangUkuranSemester) => string | null;
  ketik: (bidang: BidangUkuranSemester, teks: string) => void;
  fokus: (bidang: BidangUkuranSemester) => void;
  lepasFokus: (bidang: BidangUkuranSemester) => void;
  /** ubah penilaian satu butir; null mengosongkan */
  ubahRating: (nodeId: string, rating: RatingTumbuh | null) => void;
  keadaan: KeadaanSimpan;
  ditolak: IsianDitolak[];
  /** ada kolom yang tampil merah (untuk render) */
  adaGalat: boolean;
  /**
   * Ada kolom yang teksnya tak terbaca SEKARANG, dibaca langsung dari ref. Dipakai layar sesudah
   * `selesaikan()` bernilai false untuk memilih Catatan "Perbaiki isian yang bertanda merah dulu";
   * `adaGalat` tidak cukup karena nilainya di dalam closure sudah basi saat itu.
   */
  takTerurai: () => boolean;
  /**
   * Rapikan ketikan yang menggantung lalu kirim semua yang tertunda SEKARANG, dipakai sebelum
   * berpindah anak. Hasilnya false bila ada kolom tak terbaca (apa pun jenis antreannya), atau
   * antrean memori masih berisi; selain itu true.
   */
  selesaikan: () => Promise<boolean>;
  /** jenis antrean yang dipakai; null selama antrean belum selesai dibuka */
  jenis: JenisAntrean | null;
}

type Kotor = Partial<Record<BidangUkuranSemester, string>>;
type PesanGalat = Partial<Record<BidangUkuranSemester, string>>;

export function usePengirimIsian({
  classId,
  semesterId,
  enrollmentId,
  awal,
  pemilik,
}: {
  classId: string;
  semesterId: string;
  enrollmentId: string;
  /** nilai yang sudah tersimpan di server saat layar dibuka (`nilaiAwal(bacaIsianSemesterAnak(...))`) */
  awal: NilaiIsian;
  /** pemilik antrean di perangkat: `${userId}|${institutionId}`, sama dengan ceklis */
  pemilik: string;
}): PengirimIsian {
  const [nilai, setNilai] = useState<NilaiIsian>(awal);
  const [kotor, setKotor] = useState<Kotor>({});
  const [pesanGalat, setPesanGalat] = useState<PesanGalat>({});
  const [keadaan, setKeadaan] = useState<KeadaanSimpan>("tersimpan");
  const [ditolak, setDitolak] = useState<IsianDitolak[]>([]);
  /** Ada perubahan kelas+semester ini yang belum terkirim. State, karena dipakai memasang beforeunload. */
  const [tertunda, setTertunda] = useState(false);
  const [jenis, setJenis] = useState<JenisAntrean | null>(null);

  /*
   * Salinan sinkron untuk dibaca pewaktu dan jawaban server (state bisa basi di sana). Ditulis
   * hanya di penangan kejadian lewat pasangNilai/pasangKotor, tidak pernah saat render.
   */
  const nilaiRef = useRef<NilaiIsian>(awal);
  const kotorRef = useRef<Kotor>({});
  /** Nilai terakhir yang dipastikan server; dasar mengembalikan layar saat ditolak dan saat penundaan. */
  const tersimpan = useRef<NilaiIsian>(awal);
  /** Kunci yang sudah diubah guru di layar ini: isi antrean lama tidak boleh mengembalikannya. */
  const sudahDiubah = useRef<Set<string>>(new Set());
  /** Kolom yang sedang difokus; hanya satu pada satu waktu. */
  const fokusRef = useRef<string | null>(null);
  /** Kunci yang jawaban servernya dilewati karena sedang difokus; dipasang saat fokus lepas. */
  const ditunda = useRef<Set<string>>(new Set());
  const pewaktuKetik = useRef<Map<BidangUkuranSemester, ReturnType<typeof setTimeout>>>(new Map());

  const jenisRef = useRef<JenisAntrean | null>(null);
  const janjiAntrean = useRef<Promise<AntreanIsian> | null>(null);
  /** Rantai penulisan ke antrean, supaya kiriman tidak berangkat sebelum ubahannya mendarat. */
  const menulis = useRef<Promise<void>>(Promise.resolve());
  const sedangKirim = useRef<Promise<number> | null>(null);
  const pewaktu = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hidup = useRef(true);

  const pasangNilai = useCallback((baru: NilaiIsian) => {
    nilaiRef.current = baru;
    setNilai(baru);
  }, []);

  const pasangKotor = useCallback((baru: Kotor) => {
    kotorRef.current = baru;
    setKotor(baru);
  }, []);

  const buka = useCallback((): Promise<AntreanIsian> => {
    janjiAntrean.current ??= bukaAntreanIsian(pemilik);
    return janjiAntrean.current;
  }, [pemilik]);

  /** Sisa perubahan kelas+semester ini di antrean (semua anak: pengirimnya satu per kelas). */
  const hitungSisa = useCallback(async (): Promise<number> => {
    const antrean = await buka();
    return (await antrean.ambil({ classId, semesterId })).length;
  }, [buka, classId, semesterId]);

  /* Kiriman berikutnya lewat ref: kirim menjadwalkan dirinya sendiri (aturan react-hooks/immutability). */
  const kirimRef = useRef<() => Promise<number>>(async () => 0);

  const jalankanKirim = useCallback(async (): Promise<number> => {
    if (sedangKirim.current) return sedangKirim.current;
    const jalan = kirimRef.current();
    sedangKirim.current = jalan;
    try {
      return await jalan;
    } finally {
      if (sedangKirim.current === jalan) sedangKirim.current = null;
    }
  }, []);

  const jadwalkan = useCallback(
    (ms: number) => {
      if (pewaktu.current) clearTimeout(pewaktu.current);
      pewaktu.current = setTimeout(() => void jalankanKirim(), ms);
    },
    [jalankanKirim],
  );

  /**
   * Mengirim isi antrean kelas+semester ini. Isian yang ditolak server (jawaban final) dihapus dari
   * antrean dan layar kembali ke nilai terakhir yang tersimpan; yang gagal karena jaringan atau
   * ok:false TETAP di antrean dan dicoba lagi. Hasilnya jumlah yang masih tertunda.
   */
  const kirim = useCallback(async (): Promise<number> => {
    pewaktu.current = null;
    await menulis.current;
    const antrean = await buka();
    if (!hidup.current) return 0;

    const hasil = await kirimSemuaIsian(
      antrean,
      simpanIsianSemesterAction,
      { classId, semesterId },
      {
        bolehLanjut: () => hidup.current,
        sesudahKelompok: async ({ jawaban }) => {
          if (!hidup.current) return;
          /* Ubahan yang baru saja dicatat harus sudah mendarat sebelum antrean dibaca. */
          await menulis.current;
          const sisa = await antrean.ambil({ classId, semesterId });
          const sesudah = isianSesudahHasil(jawaban, enrollmentId, {
            antre: kunciMenunggu(sisa, enrollmentId),
            fokus: fokusRef.current,
            tersimpan: tersimpan.current,
          });
          tersimpan.current = sesudah.tersimpan;
          for (const kunci of sesudah.ditunda) ditunda.current.add(kunci);
          pasangNilai(terapkanPembaruan(nilaiRef.current, sesudah.layar));
          if (sesudah.ditolak.length > 0) setDitolak(sesudah.ditolak);
        },
      },
    );

    if (!hidup.current) return 0;

    setTertunda(hasil.sisa > 0);
    if (hasil.sisa === 0) {
      /* Antrean bersih juga bisa karena SinkronCeklis yang mengirim; tanpa ini status tertahan di "menyimpan". */
      setKeadaan("tersimpan");
      return 0;
    }

    setKeadaan(hasil.gagal === null ? "menyimpan" : keadaanSaatGagal(antrean.jenis, hasil.gagal));
    jadwalkan(hasil.gagal === null ? JEDA_KIRIM_MS : JEDA_ULANG_MS);
    return hasil.sisa;
  }, [buka, classId, semesterId, enrollmentId, jadwalkan, pasangNilai]);

  useEffect(() => {
    kirimRef.current = kirim;
  }, [kirim]);

  /**
   * Saat layar dibuka: buka antrean, lalu timpa nilai server dengan isian anak INI yang masih
   * menunggu di perangkat. Kalau antreannya berisi, kirim SEKARANG juga.
   *
   * Pembacaan memegang kunci kiriman SEBELUM ada await lain. SinkronCeklis dipasang sesudah halaman
   * di tata letak, jadi efek halaman jalan lebih dulu dan kuncinya didahulukan; kalau kiriman dari
   * SinkronCeklis mendahului, antrean sudah kosong saat dibaca dan isian yang tersimpan di perangkat
   * tidak tampil. Sama dengan alasan di pengirim ceklis.
   */
  const muat = useCallback(async () => {
    let adaIsi = false;
    await denganKunciKirimIsian(async () => {
      const antrean = await buka();
      if (!hidup.current) return;
      jenisRef.current = antrean.jenis;
      setJenis(antrean.jenis);

      const isi = await antrean.ambil({ classId, semesterId });
      if (!hidup.current || isi.length === 0) return;

      pasangNilai(
        timpaIsianDenganAntrean(nilaiRef.current, isi, {
          classId,
          semesterId,
          enrollmentId,
          lewati: sudahDiubah.current,
        }),
      );
      setTertunda(true);
      setKeadaan(navigator.onLine === false && antrean.jenis === "perangkat" ? "luring" : "menyimpan");
      adaIsi = true;
    });

    if (adaIsi && hidup.current) jadwalkan(0);
  }, [buka, classId, semesterId, enrollmentId, jadwalkan, pasangNilai]);

  useEffect(() => {
    hidup.current = true;
    const ketikan = pewaktuKetik.current;
    void muat();
    return () => {
      hidup.current = false;
      if (pewaktu.current) clearTimeout(pewaktu.current);
      for (const p of ketikan.values()) clearTimeout(p);
      ketikan.clear();
    };
  }, [muat]);

  /* Peringatan sebelum halaman ditutup hanya untuk antrean memori (isian hilang bila ditutup). */
  useEffect(() => {
    if (!tertunda || jenis !== "memori") return;
    const cegah = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", cegah);
    return () => window.removeEventListener("beforeunload", cegah);
  }, [tertunda, jenis]);

  useEffect(() => {
    if (!tertunda) return;
    const berkala = setInterval(() => void jalankanKirim(), JEDA_ULANG_MS);
    return () => clearInterval(berkala);
  }, [tertunda, jalankanKirim]);

  useEffect(() => {
    const saatOnline = () => void jalankanKirim();
    window.addEventListener("online", saatOnline);
    return () => window.removeEventListener("online", saatOnline);
  }, [jalankanKirim]);

  /** Mencatat satu perubahan ke antrean lewat satu rantai, lalu menjadwalkan kirim. */
  const masukAntrean = useCallback(
    (perubahan: PerubahanIsian) => {
      menulis.current = menulis.current
        .then(async () => {
          const antrean = await buka();
          await antrean.simpan(perubahan);
        })
        .catch(() => {
          /* Antrean menolak menulis (penyimpanan penuh/diblokir): jujur lewat keadaan simpan. */
          if (hidup.current) setKeadaan("gagal");
        });

      setTertunda(true);
      setKeadaan(navigator.onLine === false && jenisRef.current !== "memori" ? "luring" : "menyimpan");
      jadwalkan(JEDA_KIRIM_MS);
    },
    [buka, jadwalkan],
  );

  /** Mengubah angka satu bidang: tampil seketika, masuk antrean. Perubahan baru membatalkan penundaan. */
  const ubahUkuran = useCallback(
    (bidang: BidangUkuranSemester, nilaiBaru: number | null) => {
      const kunci = kunciUkuran(bidang);
      sudahDiubah.current.add(kunci);
      ditunda.current.delete(kunci);
      pasangNilai({ ...nilaiRef.current, ukuran: { ...nilaiRef.current.ukuran, [bidang]: nilaiBaru } });
      setDitolak((lama) => lama.filter((d) => d.kunci !== kunci));
      masukAntrean({
        jenis: "ukuran",
        classId,
        semesterId,
        enrollmentId,
        bidang,
        nilai: nilaiBaru,
        clientUpdatedAt: new Date().toISOString(),
      });
    },
    [classId, semesterId, enrollmentId, masukAntrean, pasangNilai],
  );

  const ubahRating = useCallback(
    (nodeId: string, rating: RatingTumbuh | null) => {
      const kunci = kunciTumbuh(nodeId);
      sudahDiubah.current.add(kunci);
      pasangNilai({ ...nilaiRef.current, rating: { ...nilaiRef.current.rating, [nodeId]: rating } });
      setDitolak((lama) => lama.filter((d) => d.kunci !== kunci));
      masukAntrean({
        jenis: "tumbuh",
        classId,
        semesterId,
        enrollmentId,
        nodeId,
        rating,
        clientUpdatedAt: new Date().toISOString(),
      });
    },
    [classId, semesterId, enrollmentId, masukAntrean, pasangNilai],
  );

  /**
   * Menilai ketikan satu kolom. `lepas` = fokus lepas (atau selesaikan): galat ditampilkan dan teks
   * dirapikan dari angkanya. Tanpa `lepas` (jeda 600 ms saat masih mengetik) teks dibiarkan apa
   * adanya dan teks yang belum terbaca tidak menimbulkan galat.
   */
  const rapikan = useCallback(
    (bidang: BidangUkuranSemester, lepas: boolean) => {
      const teks = kotorRef.current[bidang];
      if (teks === undefined) return;

      const putusan = putuskanKetikan(bidang, teks, nilaiRef.current.ukuran[bidang]);
      if (putusan.jenis === "galat") {
        if (lepas) setPesanGalat((lama) => ({ ...lama, [bidang]: putusan.pesan }));
        return;
      }

      setPesanGalat((lama) => {
        if (!(bidang in lama)) return lama;
        const sisa = { ...lama };
        delete sisa[bidang];
        return sisa;
      });
      if (putusan.jenis === "kirim") ubahUkuran(bidang, putusan.nilai);
      if (lepas) {
        const sisa = { ...kotorRef.current };
        delete sisa[bidang];
        pasangKotor(sisa);
      }
    },
    [pasangKotor, ubahUkuran],
  );

  const ketik = useCallback(
    (bidang: BidangUkuranSemester, teks: string) => {
      pasangKotor({ ...kotorRef.current, [bidang]: teks });
      /* Galat lama dihapus begitu guru mengetik lagi; yang baru dinilai saat fokus lepas. */
      setPesanGalat((lama) => {
        if (!(bidang in lama)) return lama;
        const sisa = { ...lama };
        delete sisa[bidang];
        return sisa;
      });
      const lama = pewaktuKetik.current.get(bidang);
      if (lama) clearTimeout(lama);
      pewaktuKetik.current.set(
        bidang,
        setTimeout(() => {
          pewaktuKetik.current.delete(bidang);
          rapikan(bidang, false);
        }, JEDA_KIRIM_MS),
      );
    },
    [pasangKotor, rapikan],
  );

  const fokus = useCallback((bidang: BidangUkuranSemester) => {
    fokusRef.current = kunciUkuran(bidang);
  }, []);

  const lepasFokus = useCallback(
    (bidang: BidangUkuranSemester) => {
      const menunggu = pewaktuKetik.current.get(bidang);
      if (menunggu) clearTimeout(menunggu);
      pewaktuKetik.current.delete(bidang);

      rapikan(bidang, true);

      const kunci = kunciUkuran(bidang);
      if (fokusRef.current === kunci) fokusRef.current = null;
      /*
       * Jawaban server yang tadi dilewati karena kolom ini difokus dipasang sekarang, kecuali guru
       * mengubahnya lagi (ubahUkuran membatalkan penundaan).
       */
      if (ditunda.current.delete(kunci)) {
        pasangNilai({
          ...nilaiRef.current,
          ukuran: { ...nilaiRef.current.ukuran, [bidang]: tersimpan.current.ukuran[bidang] },
        });
      }
    },
    [pasangNilai, rapikan],
  );

  /**
   * Merapikan semua ketikan, lalu mengirim SEMUA yang tertunda sekarang (padanan selesaikan ceklis).
   *
   * Perulangannya berhenti begitu satu kiriman tidak mengurangi antrean (server menolak atau
   * jaringan putus), supaya halaman tetap bisa berpindah. Boleh tidaknya berpindah:
   *   - ada kolom yang teksnya tak terbaca: TIDAK, apa pun jenis antreannya;
   *   - antrean perangkat: boleh, isian sudah aman di HP dan dikirim saat layar dibuka lagi;
   *   - antrean memori: hanya bila antrean benar-benar kosong.
   */
  const selesaikan = useCallback(async (): Promise<boolean> => {
    for (const bidang of Object.keys(kotorRef.current) as BidangUkuranSemester[]) {
      const menunggu = pewaktuKetik.current.get(bidang);
      if (menunggu) clearTimeout(menunggu);
      pewaktuKetik.current.delete(bidang);
      rapikan(bidang, true);
    }
    /* Yang tersisa di kotorRef sekarang hanya teks yang tak terbaca. */
    const takTerurai = adaTeksTakTerurai(kotorRef.current);

    if (sedangKirim.current) await sedangKirim.current;
    if (pewaktu.current) clearTimeout(pewaktu.current);
    pewaktu.current = null;
    /* Ubahan yang baru dicatat mungkin belum mendarat di antrean (penulisan berantai dan asinkron). */
    await menulis.current;

    let sisa = await hitungSisa();
    while (sisa > 0) {
      await jalankanKirim();
      const sekarang = await hitungSisa();
      if (sekarang >= sisa) break;
      sisa = sekarang;
    }

    if (takTerurai) return false;
    const beres = (await hitungSisa()) === 0;
    return jenisRef.current === "memori" ? beres : true;
  }, [hitungSisa, jalankanKirim, rapikan]);

  const nilaiUkuran = useCallback((bidang: BidangUkuranSemester) => nilai.ukuran[bidang], [nilai]);
  const nilaiRating = useCallback((nodeId: string) => nilai.rating[nodeId] ?? null, [nilai]);
  const teksKolom = useCallback(
    (bidang: BidangUkuranSemester) => teksTampil(kotor[bidang], nilai.ukuran[bidang]),
    [kotor, nilai],
  );
  const galatKolom = useCallback((bidang: BidangUkuranSemester) => pesanGalat[bidang] ?? null, [pesanGalat]);
  const takTerurai = useCallback(() => adaTeksTakTerurai(kotorRef.current), []);

  return {
    nilai,
    ukuran: nilaiUkuran,
    rating: nilaiRating,
    teks: teksKolom,
    galat: galatKolom,
    ketik,
    fokus,
    lepasFokus,
    ubahRating,
    keadaan,
    ditolak,
    adaGalat: Object.keys(pesanGalat).length > 0,
    takTerurai,
    selesaikan,
    jenis,
  };
}
