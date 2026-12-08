import { Bidang } from "@/components/ui/Formulir";
import { Panel } from "@/components/ui/Panel";
import { TautanTombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { BATAS } from "@/lib/batas";
import { TEKS } from "@/messages/id";

/**
 * M3 Lupa kata sandi. Tautan atur ulang dikirim lewat email, dan SMTP baru dipasang pada
 * langkah 12 (PRD bagian Keamanan, Spesifikasi teknis bagian Email). Sampai itu layar ini
 * menjelaskan keadaannya, bukan menampilkan pesan "tautan sudah dikirim" yang tidak benar.
 */
export default function HalamanLupaSandi() {
  return (
    <div className="w-full max-w-sm">
      <Panel>
        <div className="flex flex-col gap-1">
          <h1 className="text-judul-hp font-bold text-map">{TEKS.lupaSandi.judul}</h1>
          <p className="text-tinta-redup">{TEKS.lupaSandi.sub}</p>
        </div>

        <Catatan ragam="perhatian">{TEKS.lupaSandi.belumAktif}</Catatan>

        {/* Tanpa tombol kirim: mengirim tautan baru mustahil sebelum SMTP ada (langkah 12),
            dan tombol utama yang tidak pernah bisa ditekan hanya menyesatkan. */}
        <Bidang
          label={TEKS.lupaSandi.labelEmail}
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={BATAS.email}
          readOnly
        />

        <TautanTombol href="/masuk">{TEKS.lupaSandi.kembaliMasuk}</TautanTombol>
      </Panel>
    </div>
  );
}