"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BATAS } from "@/lib/batas";
import type { KeadaanSimpan } from "@/components/ui/Umpan";
import type { Tingkat } from "@/components/ui/Ceklis";
import { simpanSelCeklisAction } from "@/server/actions/ceklis";

/**
 * Pengirim simpanan ceklis per TP (Rancangan L05-3, layar G3).
 *
 * Ceklis TIDAK punya tombol Simpan: setiap klik langsung tampil (optimis), lalu dikirim sendiri
 * sesudah perubahan terakhir. Isi berkas ini sengaja dipisah dari layarnya karena L05-4 akan
 * MENGGANTI isinya dengan antrean Dexie (tanpa sinyal) tanpa mengubah antarmukanya: layar tetap
 * memanggil ubah(), tetap membaca keadaan dan ditolak.
 *
 * Tiga keadaan yang harus benar (rancangan keputusan 5):
 *   - "usang"   nilai yang dikirim kalah dari yang ada di server; layar memakai nilai server.
 *   - "ditolak" (anak keluar, TP bukan versi kurikulum kelas, anak bukan kelas ini) nilai
 *               dikembalikan ke nilai terakhir yang tersimpan, dan alasannya disebut di layar.
 *   - gagal     jaringan atau server tidak menjawab: keadaan "gagal", kirim ulang 5 detik lagi.
 *
 * Antarmuka rancangan: usePengirimCeklis({ classId, semesterId }) -> { ubah, keadaan, ditolak }.
 * Tambahan yang tidak disebut rancangan tetapi dibutuhkan layar: "awal" (nilai yang sudah ada di
 * server, supaya tampilan pertama benar), "nilai" (pembaca nilai terkini untuk dirender), dan
 * "selesaikan" (kirim semua yang tertunda sebelum berpindah TP atau semester).
 */

/** Jeda kirim sesudah perubahan terakhir (rancangan keputusan 5). */
const JEDA_KIRIM_MS = 600;
/** Jeda kirim ulang setelah gagal. */
const JEDA_GAGAL_MS = 5000;

/** Satu sel yang ditolak server, untuk Catatan bahaya di layar. */
export interface SelDitolak {
  enrollmentId: string;
  alasan: string;
}

interface Perubahan {
  enrollmentId: string;
  nodeId: string;
  level: Tingkat | null;
  clientUpdatedAt: string;
}

function kunciSel(enrollmentId: string, nodeId: string): string {
  return enrollmentId + "|" + nodeId;
}

export interface PengirimCeklis {
  /** nilai terkini satu sel (optimis); null = kosong */
  nilai: (enrollmentId: string, nodeId: string) => Tingkat | null;
  /** ubah satu sel; null mengosongkan */
  ubah: (enrollmentId: string, nodeId: string, level: Tingkat | null) => void;
  keadaan: KeadaanSimpan;
  ditolak: SelDitolak[];
  /** kirim semua yang tertunda SEKARANG, dipakai sebelum berpindah TP atau semester */
  selesaikan: () => Promise<void>;
}

export function usePengirimCeklis({
  classId,
  semesterId,
  awal,
}: {
  classId: string;
  semesterId: string;
  /** nilai yang sudah tersimpan di server saat layar dibuka; kuncinya "enrollmentId|nodeId" */
  awal: Record<string, Tingkat | null>;
}): PengirimCeklis {
  const [nilai, setNilai] = useState<Record<string, Tingkat | null>>(awal);
  const [keadaan, setKeadaan] = useState<KeadaanSimpan>("tersimpan");
  const [ditolak, setDitolak] = useState<SelDitolak[]>([]);

  /** Kiriman yang sedang berjalan (kosong = tidak ada), supaya selesaikan() bisa menunggunya. */
  const jalannya = useRef<Promise<void>>(Promise.resolve());

  /* Perubahan yang belum terkirim, dan nilai terakhir yang sudah dipastikan server. */
  const antre = useRef(new Map<string, Perubahan>());
  const tersimpan = useRef(new Map<string, Tingkat | null>(Object.entries(awal)));
  const pewaktu = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Layar bisa berpindah TP; pengiriman yang sedang jalan tidak boleh menimpa state sesudahnya. */
  const hidup = useRef(true);

  useEffect(() => {
    hidup.current = true;
    return () => {
      hidup.current = false;
      if (pewaktu.current) clearTimeout(pewaktu.current);
    };
  }, []);

  /*
   * Kiriman berikutnya dipanggil lewat ref, bukan lewat variabel kirim di bawah: kirim
   * menjadwalkan DIRINYA SENDIRI (kirim ulang setelah gagal, dan sisa antrean), dan memanggil
   * variabel yang belum selesai dideklarasikan ditolak aturan react-hooks/immutability.
   */
  const kirimRef = useRef<() => Promise<void>>(async () => {});

  const jadwalkan = useCallback((ms: number) => {
    if (pewaktu.current) clearTimeout(pewaktu.current);
    pewaktu.current = setTimeout(() => void kirimRef.current(), ms);
  }, []);

  /**
   * Mengirim antrean. Sel yang gagal dikembalikan ke antrean supaya tidak hilang; sel yang
   * ditolak dikembalikan ke nilai terakhir yang tersimpan.
   */
  const kirim = useCallback(async () => {
    pewaktu.current = null;
    if (antre.current.size === 0) return;

    const kiriman = [...antre.current.entries()].slice(0, BATAS.selCeklisPerKirim);
    for (const [kunci] of kiriman) antre.current.delete(kunci);

    /*
     * Sisa antrean dikirim sesudah kiriman ini, bukan dibiarkan menunggu pewaktu: sesudah
     * kiriman pertama antrean tadi sudah kosong, jadi tanpa penjadwalan ini sisa yang lebih dari
     * BATAS per kiriman tidak pernah terkirim dan status terus berbunyi "Menyimpan".
     */
    if (antre.current.size > 0) jadwalkan(JEDA_KIRIM_MS);

    let hasil;
    try {
      hasil = await simpanSelCeklisAction({
        classId,
        semesterId,
        sel: kiriman.map(([, p]) => ({
          enrollmentId: p.enrollmentId,
          nodeId: p.nodeId,
          level: p.level,
          clientUpdatedAt: p.clientUpdatedAt,
        })),
      });
    } catch {
      for (const [kunci, p] of kiriman) antre.current.set(kunci, p);
      if (!hidup.current) return;
      setKeadaan("gagal");
      jadwalkan(JEDA_GAGAL_MS);
      return;
    }

    if (!hasil.ok) {
      for (const [kunci, p] of kiriman) antre.current.set(kunci, p);
      if (!hidup.current) return;
      setKeadaan("gagal");
      jadwalkan(JEDA_GAGAL_MS);
      return;
    }

    if (!hidup.current) return;

    const usang: Record<string, Tingkat | null> = {};
    const kembali: Record<string, Tingkat | null> = {};
    const tolak: SelDitolak[] = [];
    for (const sel of hasil.data.sel) {
      const kunci = kunciSel(sel.enrollmentId, sel.nodeId);
      if (sel.status === "usang") {
        usang[kunci] = sel.level;
        tersimpan.current.set(kunci, sel.level);
      } else if (sel.status === "ditolak") {
        kembali[kunci] = tersimpan.current.get(kunci) ?? null;
        tolak.push({ enrollmentId: sel.enrollmentId, alasan: sel.alasan ?? "anak_bukan_kelas_ini" });
      } else {
        tersimpan.current.set(kunci, sel.level);
      }
    }

    const adaPerubahanLayar = Object.keys(usang).length > 0 || Object.keys(kembali).length > 0;
    if (adaPerubahanLayar) setNilai((lama) => ({ ...lama, ...usang, ...kembali }));
    if (tolak.length > 0) setDitolak(tolak);

    if (antre.current.size > 0) {
      setKeadaan("menyimpan");
      jadwalkan(JEDA_KIRIM_MS);
      return;
    }
    setKeadaan("tersimpan");
  }, [classId, semesterId, jadwalkan]);

  /*
   * Kiriman berikutnya selalu memakai versi kirim yang TERBARU, lewat effect. Ditulis di effect
   * (bukan saat render) karena mengubah ref saat render dilarang React.
   */
  useEffect(() => {
    kirimRef.current = kirim;
  }, [kirim]);

  /** Membungkus kirim() supaya setiap pengiriman tercatat sebagai "sedang berjalan". */
  const kirimSekarang = useCallback(async () => {
    const jalan = kirimRef.current();
    jalannya.current = jalan;
    try {
      await jalan;
    } finally {
      if (jalannya.current === jalan) jalannya.current = Promise.resolve();
    }
  }, []);

  const ubah = useCallback(
    (enrollmentId: string, nodeId: string, level: Tingkat | null) => {
      const kunci = kunciSel(enrollmentId, nodeId);
      setNilai((lama) => ({ ...lama, [kunci]: level }));
      setDitolak((lama) => lama.filter((d) => d.enrollmentId !== enrollmentId));
      antre.current.set(kunci, { enrollmentId, nodeId, level, clientUpdatedAt: new Date().toISOString() });
      setKeadaan("menyimpan");
      jadwalkan(JEDA_KIRIM_MS);
    },
    [jadwalkan],
  );

  /**
   * Mengirim SEMUA yang tertunda sekarang, dipakai sebelum berpindah TP atau semester supaya klik
   * terakhir tidak hilang.
   *
   * Perulangannya berhenti begitu satu kiriman tidak mengurangi antrean (server menolak atau
   * jaringan putus). Tanpa syarat itu, kiriman yang gagal terus dikembalikan ke antrean dan
   * perulangannya tidak pernah selesai — halaman tidak jadi berpindah sama sekali.
   */
  const selesaikan = useCallback(async () => {
    /*
     * Pengiriman yang sedang jalan ditunggu lebih dulu. Tanpa ini, kiriman yang berangkat tepat
     * sebelum guru menekan "TP berikutnya" belum masuk antrean saat diperiksa, jadi dianggap
     * tidak ada yang perlu dikirim dan perubahan terakhir bisa hilang.
     */
    await jalannya.current;
    if (pewaktu.current) clearTimeout(pewaktu.current);
    pewaktu.current = null;
    let sisa = antre.current.size;
    while (sisa > 0) {
      await kirimSekarang();
      const sekarang = antre.current.size;
      if (sekarang >= sisa) break;
      sisa = sekarang;
    }
  }, [kirimSekarang]);

  const nilaiSel = useCallback(
    (enrollmentId: string, nodeId: string): Tingkat | null => nilai[kunciSel(enrollmentId, nodeId)] ?? null,
    [nilai],
  );

  return { nilai: nilaiSel, ubah, keadaan, ditolak, selesaikan };
}
