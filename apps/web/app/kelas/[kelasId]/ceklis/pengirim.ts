"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BATAS } from "@/lib/batas";
import type { KeadaanSimpan } from "@/components/ui/Umpan";
import type { Tingkat } from "@/components/ui/Ceklis";
import { bukaAntrean, type AntreanPerangkat, type PerubahanPerangkat } from "@/lib/ceklis/antrean-perangkat";
import { denganKunciKirim, kirimSemuaTertunda } from "@/lib/ceklis/kirim-antrean";
import { kunciSel, nilaiLayarDariHasil, timpaDenganAntrean, type Perubahan, type SelDitolak } from "./antrean";

/**
 * Pengirim simpanan ceklis per TP (Rancangan L05-3 layar G3, diganti antrean perangkat oleh
 * Rancangan L05-4 misi 2).
 *
 * Ceklis TIDAK punya tombol Simpan: setiap klik langsung tampil (optimis), DISIMPAN DULU di HP
 * (IndexedDB lewat lib/ceklis/antrean-perangkat.ts), lalu dikirim sendiri sesudah perubahan
 * terakhir. Dengan begitu guru di kelas bersinyal naik-turun tetap bisa mengisi: klik yang belum
 * sempat terkirim tidak hilang saat halaman ditutup atau dimuat ulang, dan terkirim sendiri saat
 * sinyal kembali. Antarmuka yang dipakai layar tidak berubah — layar tetap memanggil ubah(), tetap
 * membaca keadaan dan ditolak — kecuali `jenis`, yang memberi tahu layar apakah isian benar-benar
 * selamat saat halaman ditutup (antrean memori tidak).
 *
 * Aturan antrean ("usang", "ditolak", siapa menang) tetap di antrean.ts sebagai fungsi murni
 * dengan tesnya sendiri; berkas ini hanya menyambungkannya ke React dan ke antrean perangkat.
 * Sejak Rancangan L05-4 misi 4 bagian yang menghubungi server dipindah ke
 * lib/ceklis/kirim-antrean.ts, supaya SinkronCeklis di tata letak /kelas mengirim dengan fungsi
 * yang sama (termasuk kuncinya: satu kiriman serentak per tab).
 * Satu aturan yang dijaga: PERUBAHAN YANG LEBIH BARU SELALU MENANG (T-045, T-046).
 *
 * Keadaan simpan (Rancangan L05-4 keputusan 6):
 *   - "luring"    HP sedang tanpa sinyal, atau kiriman gagal karena jaringan — isian aman di HP;
 *   - "gagal"     server menjawab ok:false, atau antrean memori gagal mengirim;
 *   - "menyimpan", "tersimpan" seperti sebelumnya.
 *
 * Pemicu kirim (keputusan 7): 600 ms sesudah perubahan terakhir, event `online`, saat layar
 * dibuka bila antrean berisi, dan setiap 15 detik selama masih ada yang tertunda.
 */

/** Jeda kirim sesudah perubahan terakhir (keputusan 7). */
const JEDA_KIRIM_MS = 600;
/** Jeda kirim ulang selama masih ada yang tertunda: percobaan berkala tiap 15 detik. */
const JEDA_ULANG_MS = 15_000;

/** Dari mana antrean berasal: IndexedDB (isian selamat) atau memori (isian hilang saat ditutup). */
export type JenisAntrean = "perangkat" | "memori";

export type { SelDitolak };

export interface PengirimCeklis {
  /** nilai terkini satu sel (optimis); null = kosong */
  nilai: (enrollmentId: string, nodeId: string) => Tingkat | null;
  /** ubah satu sel; null mengosongkan */
  ubah: (enrollmentId: string, nodeId: string, level: Tingkat | null) => void;
  keadaan: KeadaanSimpan;
  ditolak: SelDitolak[];
  /**
   * Kirim semua yang tertunda SEKARANG, dipakai sebelum berpindah TP atau semester.
   * Hasilnya true bila layar boleh berpindah.
   */
  selesaikan: () => Promise<boolean>;
  /** jenis antrean yang dipakai; null selama antrean belum selesai dibuka */
  jenis: JenisAntrean | null;
}

/**
 * Keadaan simpan untuk kiriman yang gagal.
 *
 * "luring" hanya jujur bila isian benar-benar tersimpan di perangkat. Pada antrean memori tidak ada
 * yang selamat saat halaman ditutup, jadi kegagalan jaringan di sana tetap "gagal" seperti T-045.
 */
function keadaanSaatGagal(jenis: JenisAntrean, sebab: "luring" | "gagal"): KeadaanSimpan {
  return sebab === "luring" && jenis === "perangkat" ? "luring" : "gagal";
}

export function usePengirimCeklis({
  classId,
  semesterId,
  awal,
  pemilik,
}: {
  classId: string;
  semesterId: string;
  /** nilai yang sudah tersimpan di server saat layar dibuka; kuncinya "enrollmentId|nodeId" */
  awal: Record<string, Tingkat | null>;
  /**
   * Pemilik antrean di perangkat: `${userId}|${institutionId}` dari sesi. Guru lain yang memakai
   * HP yang sama tidak melihat atau mengirim isian orang lain (Rancangan L05-4 keputusan 4).
   */
  pemilik: string;
}): PengirimCeklis {
  const [nilai, setNilai] = useState<Record<string, Tingkat | null>>(awal);
  const [keadaan, setKeadaan] = useState<KeadaanSimpan>("tersimpan");
  const [ditolak, setDitolak] = useState<SelDitolak[]>([]);
  /** Ada perubahan kelas+semester ini yang belum terkirim. State, karena dipakai memasang beforeunload. */
  const [tertunda, setTertunda] = useState(false);
  const [jenis, setJenis] = useState<JenisAntrean | null>(null);

  /** Jenis antrean untuk keputusan di dalam callback (state bisa basi di sana). */
  const jenisRef = useRef<JenisAntrean | null>(null);
  /** Antrean perangkat; dibuka sekali per layar, lalu dipakai bersama oleh semua kiriman. */
  const janjiAntrean = useRef<Promise<AntreanPerangkat> | null>(null);
  /** Rantai penulisan ke antrean, supaya kiriman tidak berangkat sebelum kliknya mendarat. */
  const menulis = useRef<Promise<void>>(Promise.resolve());
  /** Kiriman yang sedang berjalan, supaya pemicu yang berdekatan tidak mengirim dua kali. */
  const sedangKirim = useRef<Promise<number> | null>(null);
  /** Sel yang sudah diklik di layar ini: isi antrean lama tidak boleh mengembalikannya. */
  const sudahDiklik = useRef<Set<string>>(new Set());
  /** Nilai terakhir yang sudah dipastikan server. */
  const tersimpan = useRef<Map<string, Tingkat | null>>(new Map(Object.entries(awal)));
  const pewaktu = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Layar bisa berpindah TP; pengiriman yang sedang jalan tidak boleh menimpa state sesudahnya. */
  const hidup = useRef(true);

  const buka = useCallback((): Promise<AntreanPerangkat> => {
    janjiAntrean.current ??= bukaAntrean(pemilik);
    return janjiAntrean.current;
  }, [pemilik]);

  /** Sisa perubahan kelas+semester ini di antrean. */
  const hitungSisa = useCallback(async (): Promise<number> => {
    const antrean = await buka();
    return (await antrean.ambil({ classId, semesterId })).length;
  }, [buka, classId, semesterId]);

  /*
   * Kiriman berikutnya dipanggil lewat ref, bukan lewat variabel kirim di bawah: kirim
   * menjadwalkan DIRINYA SENDIRI (kiriman berikutnya, dan percobaan ulang), dan memanggil variabel
   * yang belum selesai dideklarasikan ditolak aturan react-hooks/immutability.
   */
  const kirimRef = useRef<() => Promise<number>>(async () => 0);

  /** Menjalankan kirim() tanpa tumpang tindih; pemicu yang datang bersamaan menumpang kiriman yang sama. */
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
   * Mengirim isi antrean. Sel yang ditolak server (jawaban final) dihapus dari antrean dan layar
   * kembali ke nilai terakhir yang tersimpan; sel yang gagal karena jaringan atau ok:false TETAP di
   * antrean dan dicoba lagi. Aturan mainnya di antrean.ts.
   *
   * Hasilnya jumlah perubahan yang masih tertunda untuk kelas+semester ini.
   */
  const kirim = useCallback(async (): Promise<number> => {
    pewaktu.current = null;
    /* Semua klik yang sudah tercatat ubah() mendarat di antrean lebih dulu. */
    await menulis.current;
    const antrean = await buka();
    if (!hidup.current) return 0;

    /*
     * Kirimannya sendiri ada di lib/ceklis/kirim-antrean.ts, dipakai bersama SinkronCeklis di tata
     * letak /kelas. Yang khas layar ini hanya dua: berhenti bila layarnya sudah ditutup, dan
     * memperbarui nilai layar sesudah tiap kelompok dijawab server.
     */
    const hasil = await kirimSemuaTertunda(
      antrean,
      { classId, semesterId },
      {
        batas: BATAS.selCeklisPerKirim,
        bolehLanjut: () => hidup.current,
        sesudahKelompok: async ({ kelompok, jawaban }) => {
          if (!hidup.current) return;
          const sisa = await antrean.ambil({ classId: kelompok.classId, semesterId: kelompok.semesterId });
          const masihTertunda = new Map<string, Perubahan>(
            sisa.map((p) => [
              kunciSel(p.enrollmentId, p.nodeId),
              { enrollmentId: p.enrollmentId, nodeId: p.nodeId, level: p.level, clientUpdatedAt: p.clientUpdatedAt },
            ]),
          );
          const { layar, tersimpan: baru, ditolak: tolak } = nilaiLayarDariHasil(jawaban, masihTertunda, tersimpan.current);
          tersimpan.current = baru;
          if (Object.keys(layar).length > 0) setNilai((lama) => ({ ...lama, ...layar }));
          if (tolak.length > 0) setDitolak(tolak);
        },
      },
    );

    if (!hidup.current) return 0;

    setTertunda(hasil.sisa > 0);
    if (hasil.sisa === 0) {
      /*
       * Antrean bersih = semua sudah di server. Keadaan "tersimpan" juga dipasang di sini, bukan
       * hanya sesudah kiriman berhasil, karena antrean bisa KOSONG karena dikirim SinkronCeklis
       * (halaman lain) atau kiriman sebelumnya; tanpa ini StatusSimpan tertinggal di "menyimpan".
       */
      setKeadaan("tersimpan");
      return 0;
    }

    /* Masih ada sisa: percobaan ulang menurut sebabnya, dan sisa yang lebih dari batas segera dikirim. */
    setKeadaan(hasil.gagal === null ? "menyimpan" : keadaanSaatGagal(antrean.jenis, hasil.gagal));
    jadwalkan(hasil.gagal === null ? JEDA_KIRIM_MS : JEDA_ULANG_MS);
    return hasil.sisa;
  }, [buka, classId, semesterId, jadwalkan]);

  /*
   * Kiriman berikutnya selalu memakai versi kirim yang TERBARU, lewat effect. Ditulis di effect
   * (bukan saat render) karena mengubah ref saat render dilarang React.
   */
  useEffect(() => {
    kirimRef.current = kirim;
  }, [kirim]);

  /**
   * Saat layar dibuka: buka antrean, lalu timpa nilai server dengan isian yang masih menunggu di HP.
   * Kalau antreannya berisi, kirim SEKARANG juga (keputusan 7).
   *
   * Penimpaan terjadi sesudah antrean terbuka (bukan saat render), jadi layar sempat menampilkan
   * nilai server lebih dulu. Sel yang sudah diklik di layar ini dilewati: isi antrean yang terbaca
   * sebelum kliknya mendarat tidak boleh mengembalikan nilai yang barusan dipilih guru.
   */
  const muat = useCallback(async () => {
    let adaIsi = false;
    /*
     * Pembacaan antrean ikut memegang kunci kiriman (lib/ceklis/kirim-antrean.ts). Sejak
     * SinkronCeklis dipasang di tata letak /kelas, halaman ini bisa dibuka bersamaan dengan kiriman
     * dari halaman lain; bila kiriman itu mendahului, antrean sudah kosong saat layar membacanya dan
     * isian yang tersimpan di HP tidak tampil. Kuncinya berurutan, dan layar memasang kuncinya lebih
     * dulu (tata letak memasang SinkronCeklis SESUDAH halaman), jadi pembacaan ini didahulukan.
     */
    await denganKunciKirim(async () => {
      const antrean = await buka();
      if (!hidup.current) return;
      jenisRef.current = antrean.jenis;
      setJenis(antrean.jenis);

      const isi = await antrean.ambil({ classId, semesterId });
      if (!hidup.current || isi.length === 0) return;

      setNilai((lama) => {
        const baru = timpaDenganAntrean(lama, isi, { classId, semesterId });
        for (const kunci of sudahDiklik.current) baru[kunci] = lama[kunci] ?? null;
        return baru;
      });
      setTertunda(true);
      setKeadaan(navigator.onLine === false && antrean.jenis === "perangkat" ? "luring" : "menyimpan");
      adaIsi = true;
    });

    if (adaIsi && hidup.current) jadwalkan(0);
  }, [buka, classId, semesterId, jadwalkan]);

  useEffect(() => {
    hidup.current = true;
    void muat();
    return () => {
      hidup.current = false;
      if (pewaktu.current) clearTimeout(pewaktu.current);
    };
  }, [muat]);

  /*
   * Peringatan sebelum halaman ditutup HANYA untuk antrean memori (T-045c): di sana isian hilang
   * saat tab ditutup, sedangkan antrean perangkat sudah aman dan dikirim saat layar dibuka lagi.
   * Peramban menampilkan peringatan bawaannya sendiri; yang bisa dilakukan halaman hanya memintanya
   * lewat preventDefault.
   */
  useEffect(() => {
    if (!tertunda || jenis !== "memori") return;
    const cegah = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", cegah);
    return () => window.removeEventListener("beforeunload", cegah);
  }, [tertunda, jenis]);

  /* Percobaan berkala selama masih ada yang tertunda (keputusan 7: tiap 15 detik). */
  useEffect(() => {
    if (!tertunda) return;
    const berkala = setInterval(() => void jalankanKirim(), JEDA_ULANG_MS);
    return () => clearInterval(berkala);
  }, [tertunda, jalankanKirim]);

  /* Sinyal kembali: kirim yang tertunda saat itu juga (keputusan 7). */
  useEffect(() => {
    const saatOnline = () => void jalankanKirim();
    window.addEventListener("online", saatOnline);
    return () => window.removeEventListener("online", saatOnline);
  }, [jalankanKirim]);

  const ubah = useCallback(
    (enrollmentId: string, nodeId: string, level: Tingkat | null) => {
      const kunci = kunciSel(enrollmentId, nodeId);
      setNilai((lama) => ({ ...lama, [kunci]: level }));
      setDitolak((lama) => lama.filter((d) => d.enrollmentId !== enrollmentId));
      sudahDiklik.current.add(kunci);

      const perubahan: PerubahanPerangkat = {
        classId,
        semesterId,
        enrollmentId,
        nodeId,
        level,
        clientUpdatedAt: new Date().toISOString(),
      };
      /*
       * Ditulis ke antrean lewat satu rantai: dua klik berurutan pada sel yang sama tidak boleh
       * saling mendahului, dan kirim() menunggu rantai ini sebelum membaca antrean.
       */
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
    [buka, classId, semesterId, jadwalkan],
  );

  /**
   * Mengirim SEMUA yang tertunda sekarang, dipakai sebelum berpindah TP atau semester supaya klik
   * terakhir tidak hilang.
   *
   * Perulangannya berhenti begitu satu kiriman tidak mengurangi antrean (server menolak atau
   * jaringan putus). Tanpa syarat itu, kiriman yang gagal terus dicoba dan perulangannya tidak
   * pernah selesai — halaman tidak jadi berpindah sama sekali.
   *
   * Boleh tidaknya berpindah tergantung jenis antreannya (keputusan 5):
   *   - perangkat: SELALU boleh. Isian sudah ada di HP dan dikirim saat layar dibuka lagi.
   *   - memori: hanya bila antrean benar-benar kosong (T-045c), sebab berpindah halaman membuang
   *     isian yang tidak tersimpan di mana pun.
   */
  const selesaikan = useCallback(async (): Promise<boolean> => {
    /*
     * Pengiriman yang sedang jalan ditunggu lebih dulu. Tanpa ini, kiriman yang berangkat tepat
     * sebelum guru menekan "TP berikutnya" belum tercatat, jadi dianggap tidak ada yang perlu
     * dikirim dan perubahan terakhir bisa hilang.
     */
    if (sedangKirim.current) await sedangKirim.current;
    if (pewaktu.current) clearTimeout(pewaktu.current);
    pewaktu.current = null;
    /*
     * Klik yang baru saja dicatat ubah() mungkin belum mendarat di antrean (penulisannya berantai
     * dan asinkron). Tanpa menunggu rantai itu, sisa terbaca 0 padahal pewaktu kirimnya baru saja
     * dibatalkan di atas, sehingga perubahan itu tidak pernah terkirim dan StatusSimpan tertahan di
     * "menyimpan" (ditemukan Rancangan L05-6 misi 3: ubah() lalu selesaikan() di detik yang sama).
     */
    await menulis.current;

    let sisa = await hitungSisa();
    while (sisa > 0) {
      await jalankanKirim();
      const sekarang = await hitungSisa();
      if (sekarang >= sisa) break;
      sisa = sekarang;
    }

    const beres = (await hitungSisa()) === 0;
    return jenisRef.current === "memori" ? beres : true;
  }, [hitungSisa, jalankanKirim]);

  const nilaiSel = useCallback(
    (enrollmentId: string, nodeId: string): Tingkat | null => nilai[kunciSel(enrollmentId, nodeId)] ?? null,
    [nilai],
  );

  return { nilai: nilaiSel, ubah, keadaan, ditolak, selesaikan, jenis };
}
