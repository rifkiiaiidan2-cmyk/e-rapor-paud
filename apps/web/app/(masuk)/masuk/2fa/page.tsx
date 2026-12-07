import { Bidang } from "@/components/ui/Formulir";
import { Panel } from "@/components/ui/Panel";
import { TautanTombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";

/**
 * M5 Verifikasi dua langkah (wajib untuk pengelola platform, PRD bagian Keamanan).
 * Plugin two-factor Better Auth belum dipasang di server (Spesifikasi teknis menyebutnya untuk
 * pengelola), jadi layar ini tampil dengan penjelasan, bukan formulir yang menerima kode palsu.
 */
export default function HalamanDuaLangkah() {
  return (
    <div className="w-full max-w-sm">
      <Panel>
        <div className="flex flex-col gap-1">
          <h1 className="text-judul-hp font-bold text-map">{TEKS.duaLangkah.judul}</h1>
          <p className="text-tinta-redup">{TEKS.duaLangkah.sub}</p>
        </div>

        <Catatan ragam="perhatian">{TEKS.duaLangkah.belumAktif}</Catatan>

        {/* Tanpa tombol verifikasi: server belum memeriksa kode apa pun (langkah 12), dan
            tombol utama yang selalu nonaktif hanya menyesatkan. */}
        <Bidang
          label={TEKS.duaLangkah.labelKode}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          readOnly
        />

        <TautanTombol href="/masuk">{TEKS.duaLangkah.keMasuk}</TautanTombol>
      </Panel>
    </div>
  );
}