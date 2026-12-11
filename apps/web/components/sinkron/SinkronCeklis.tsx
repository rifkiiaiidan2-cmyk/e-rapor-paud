"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bukaAntrean, type AntreanPerangkat } from "@/lib/ceklis/antrean-perangkat";
import { kirimSemuaTertunda } from "@/lib/ceklis/kirim-antrean";
import { bukaAntreanIsian, type AntreanIsian } from "@/lib/semester/antrean-isian";
import { kirimSemuaIsian } from "@/lib/semester/kirim-isian";
import { simpanIsianSemesterAction } from "@/server/actions/isian-semester";

/**
 * Pengirim isian ceklis dan isian data semester dari halaman guru MANA PUN (Rancangan L05-4 misi 4;
 * isian semester ditambahkan L06-1 misi 7).
 *
 * Layar G3 punya pengirimnya sendiri (app/kelas/[kelasId]/ceklis/pengirim.ts), tetapi guru bisa
 * meninggalkan G3 dengan isian yang belum terkirim: sinyal putus saat mengisi, lalu halaman
 * ditutup atau guru pindah ke daftar kelas. Tanpa komponen ini isian itu baru terkirim saat G3
 * dibuka lagi. Komponen ini dipasang di tata letak /kelas (app/kelas/layout.tsx), jadi selama guru
 * berada di area guru, antrean perangkat miliknya tetap dikirim: saat halaman dibuka, saat sinyal
 * kembali (event `online`), dan tiap 15 detik selama antrean masih berisi.
 *
 * Yang dikirim adalah SELURUH isi antrean pemilik ini — semua kelas dan semua semester — karena
 * tata letak tidak tahu kelas mana yang sedang dibuka, dan antrean memang dipisah per pemilik
 * (keputusan 4). Pengirimannya memakai fungsi yang SAMA dengan G3 (lib/ceklis/kirim-antrean.ts),
 * termasuk kuncinya: satu kiriman serentak per tab, jadi kiriman di sini tidak pernah berjalan
 * bersamaan dengan kiriman G3.
 *
 * Isian data semester (ukuran badan, ketidakhadiran, tumbuh kembang; tab "Data semester" di G2)
 * punya antrean sendiri (lib/semester/antrean-isian.ts) dan kunci kiriman sendiri, jadi dikirim
 * di jalur terpisah. Dua jalur itu dijalankan serentak dan dinilai sendiri-sendiri: galat di satu
 * antrean (misalnya penyimpanan perangkat yang diblokir) tidak boleh menghentikan yang lain.
 *
 * Komponen ini TIDAK menampilkan apa pun. Keadaan simpan hanya ditampilkan di layar isian (G3, G2)
 * lewat StatusSimpan; kaki menu ada di Kerangka dan tidak boleh diubah.
 */

/** Jeda percobaan ulang selama antrean masih berisi (keputusan 7). */
const JEDA_ULANG_MS = 15_000;

/** Sisa isian satu jalur kirim; jalur yang galat dianggap masih berisi. */
function sisaDari(hasil: PromiseSettledResult<{ sisa: number }>): number {
  return hasil.status === "fulfilled" ? hasil.value.sisa : 1;
}

export function SinkronCeklis({ pemilik }: { pemilik: string }) {
  /** Ada isian tertunda milik pemilik ini; selama true, kiriman diulang tiap 15 detik. */
  const [tertunda, setTertunda] = useState(false);
  /** Antrean dibuka sekali per pemilik, lalu dipakai semua kiriman. */
  const janjiAntrean = useRef<Promise<AntreanPerangkat> | null>(null);
  const janjiAntreanIsian = useRef<Promise<AntreanIsian> | null>(null);

  const buka = useCallback((): Promise<AntreanPerangkat> => {
    janjiAntrean.current ??= bukaAntrean(pemilik);
    return janjiAntrean.current;
  }, [pemilik]);

  const bukaIsian = useCallback((): Promise<AntreanIsian> => {
    janjiAntreanIsian.current ??= bukaAntreanIsian(pemilik);
    return janjiAntreanIsian.current;
  }, [pemilik]);

  /**
   * Satu kali kirim. Antrean kosong berarti tidak ada yang perlu dikirim (dan tidak ada permintaan
   * ke server sama sekali), jadi memanggilnya sesudah tiap pemicu tetap murah. Jalur yang galat
   * dianggap masih berisi (sisa 1) supaya dicoba lagi tiap 15 detik.
   */
  const kirim = useCallback(async () => {
    const [ceklis, isian] = await Promise.allSettled([
      buka().then((antrean) => kirimSemuaTertunda(antrean)),
      bukaIsian().then((antrean) => kirimSemuaIsian(antrean, simpanIsianSemesterAction)),
    ]);
    setTertunda(sisaDari(ceklis) > 0 || sisaDari(isian) > 0);
  }, [buka, bukaIsian]);

  /* Saat area guru dibuka: kirim bila antreannya berisi (keputusan 7). */
  useEffect(() => {
    void kirim();
  }, [kirim]);

  /* Selama masih ada yang tertunda, coba lagi tiap 15 detik (keputusan 7). */
  useEffect(() => {
    if (!tertunda) return;
    const berkala = setInterval(() => void kirim(), JEDA_ULANG_MS);
    return () => clearInterval(berkala);
  }, [tertunda, kirim]);

  /* Sinyal kembali: kirim saat itu juga, tanpa menunggu jeda 15 detik. */
  useEffect(() => {
    const saatOnline = () => void kirim();
    window.addEventListener("online", saatOnline);
    return () => window.removeEventListener("online", saatOnline);
  }, [kirim]);

  return null;
}
