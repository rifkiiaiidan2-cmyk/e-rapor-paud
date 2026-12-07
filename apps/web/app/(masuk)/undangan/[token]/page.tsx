import Link from "next/link";
import { Panel } from "@/components/ui/Panel";
import { Catatan } from "@/components/ui/Umpan";
import { bacaUndanganUntukLayar } from "@/server/layanan/undangan";
import { TEKS } from "@/messages/id";
import { FormUndangan } from "./formulir";

/**
 * M2 Terima undangan guru (tautan /undangan/<id> dari undangGuru). Undangan berlaku 7 hari.
 * Bila tautan tidak ada, sudah dipakai, atau lewat 7 hari, layar menjelaskan keadaannya dan
 * menyuruh minta undangan baru ke admin lembaga.
 *
 * Halaman ini tidak membaca tabel dan tidak memeriksa waktu sendiri: semuanya lewat
 * `bacaUndanganUntukLayar` di server/layanan/undangan.ts (pola T-006), sehingga tidak ada
 * Date.now() saat render (aturan react-hooks/purity).
 */
const PESAN_TIDAK_BERLAKU = {
  tidakDitemukan: TEKS.undanganLayar.tidakDitemukan,
  sudahDipakai: TEKS.undanganLayar.sudahDipakai,
  kedaluwarsa: TEKS.undanganLayar.kedaluwarsa,
} as const;

export default async function HalamanUndangan({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const undangan = await bacaUndanganUntukLayar(token);

  if (undangan.status !== "berlaku") return <TidakBerlaku pesan={PESAN_TIDAK_BERLAKU[undangan.status]} />;

  return (
    <div className="w-full max-w-sm">
      <FormUndangan
        undanganId={undangan.undanganId}
        email={undangan.email}
        pengundang={undangan.pengundang}
        lembaga={undangan.lembaga}
      />
    </div>
  );
}

function TidakBerlaku({ pesan }: { pesan: string }) {
  return (
    <div className="w-full max-w-sm">
      <Panel>
        <h1 className="text-judul-hp font-bold text-map">{TEKS.undanganLayar.tidakBerlaku}</h1>
        <Catatan ragam="bahaya">{pesan}</Catatan>
        <Link href="/masuk" className="text-pita underline underline-offset-4 hover:text-map">
          {TEKS.undanganLayar.keMasuk}
        </Link>
      </Panel>
    </div>
  );
}
