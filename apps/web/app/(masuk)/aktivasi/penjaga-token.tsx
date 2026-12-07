"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Catatan } from "@/components/ui/Umpan";
import { bacaDataAktivasi, bacaKodeAktivasi, type DataAktivasi } from "@/lib/aktivasi";
import { cekTokenAction } from "@/server/actions/token";
import { TEKS } from "@/messages/id";

export interface TokenDiperiksa {
  kode: string;
  kuota: number;
  /**
   * Isian langkah 1 (M6-1) yang tersimpan di perangkat; null bila belum pernah diisi.
   * Dibaca di sini, bukan di dalam formulir, karena formulir tidak boleh menyetel state di
   * badan effect (aturan react-hooks/set-state-in-effect).
   */
  data: DataAktivasi | null;
}

/**
 * Pintu masuk layar M6-1 dan M6-2. Kode token dibaca dari perangkat (lib/aktivasi.ts), BUKAN
 * dari URL, lalu diperiksa ulang ke server sebelum layarnya dibuka. Kode yang tidak ada di
 * perangkat, sudah dipakai, atau dibatalkan dikembalikan ke /aktivasi.
 *
 * Pemeriksaan yang mengikat tetap di server: `aktifkanToken` memeriksa kode sekali lagi saat
 * akun dibuat, jadi pintu ini hanya menjaga tampilan dan isi kuota yang ditampilkan.
 *
 * Isian lembaga dari M6-1 ikut dioper ke layar M6-2 sebagai prop, supaya formulir akun tidak
 * perlu membaca perangkat sendiri lalu menyetel state di dalam effect.
 */
export function PenjagaToken({ children }: { children: (token: TokenDiperiksa) => ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<TokenDiperiksa | null>(null);
  const [galat, setGalat] = useState<string | undefined>(undefined);

  useEffect(() => {
    let dibatalkan = false;

    async function periksa() {
      const kode = bacaKodeAktivasi();
      if (!kode) {
        router.replace("/aktivasi");
        return;
      }
      const data = bacaDataAktivasi();
      const jawab = await cekTokenAction({ kode });
      if (dibatalkan) return;
      if (!jawab.ok) {
        setGalat(jawab.message);
        return;
      }
      if (!jawab.data.berlaku) {
        router.replace("/aktivasi");
        return;
      }
      setToken({ kode, kuota: jawab.data.kuota ?? 0, data });
    }

    void periksa();
    return () => {
      dibatalkan = true;
    };
  }, [router]);

  if (galat) return <Catatan ragam="bahaya">{galat}</Catatan>;
  if (!token) return <p className="text-tinta-redup">{TEKS.aktivasi.memeriksaToken}</p>;
  return <>{children(token)}</>;
}
