"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarisPilihan } from "@/components/ui/BarisPilihan";
import { authClient } from "@/lib/auth-client";
import { berandaPeran } from "@/lib/beranda";
import type { PeranLembaga } from "@/server/peran";

export interface PilihanPeran {
  lembagaId: string;
  lembaga: string;
  peran: PeranLembaga;
  label: string;
}

/**
 * Daftar pilihan peran (M4). Memilih satu baris mengganti lembaga aktif di sesi lalu membuka
 * beranda peran itu; pilihan tidak mengubah hak akses, hanya menu yang tampil.
 */
export function DaftarPeran({ pilihan }: { pilihan: PilihanPeran[] }) {
  const router = useRouter();
  const [memuat, setMemuat] = useState<string | null>(null);

  async function pilih(butir: PilihanPeran) {
    setMemuat(`${butir.lembagaId}:${butir.peran}`);
    try {
      await authClient.organization.setActive({ organizationId: butir.lembagaId });
    } catch {
      /* gagal mengganti lembaga aktif: server memakai keanggotaan pertama (server/sesi.ts) */
    }
    router.replace(berandaPeran([butir.peran]));
  }

  return (
    <ul className="flex flex-col gap-2.5">
      {pilihan.map((butir) => {
        const kunci = `${butir.lembagaId}:${butir.peran}`;
        return (
          <li key={kunci}>
            <BarisPilihan
              judul={butir.label}
              keterangan={butir.lembaga}
              onClick={() => void pilih(butir)}
              memuat={memuat === kunci}
            />
          </li>
        );
      })}
    </ul>
  );
}
