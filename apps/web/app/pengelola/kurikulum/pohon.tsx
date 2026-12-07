import { ChevronRight } from "lucide-react";
import { PitaSubElemen } from "@/components/ui/Ceklis";
import type { PohonKurikulum } from "@/server/layanan/kurikulum";
import { TEKS } from "@/messages/id";

/**
 * Pohon satu versi template kurikulum (P3): elemen > capaian > sub-elemen > TP, lalu dimensi
 * kokurikulum dan butir tumbuh kembang.
 *
 * Isi buku utuh berisi 343 simpul, jadi tiap elemen dilipat memakai <details> asli HTML
 * (bukan komponen tirai buatan sendiri): halaman tetap pendek, pembaca layar dan papan ketik
 * tetap bisa membukanya tanpa JavaScript tambahan.
 *
 * Karena <summary> di sini flex (penanda bawaan peramban hilang), tanda bisa dibuka dipasang
 * sendiri: ChevronRight yang berputar 90 derajat saat terbuka (group-open), seperti gambar P3.
 */
export function Pohon({ pohon }: { pohon: PohonKurikulum }) {
  return (
    <div className="flex flex-col gap-3">
      {pohon.elemen.map((elemen) => {
        const jumlahTp = elemen.capaian.reduce(
          (jumlah, capaian) => jumlah + capaian.subElemen.reduce((n, sub) => n + sub.tp.length, 0),
          0,
        );
        return (
          <details key={elemen.id} className="group rounded-sedang border border-garis bg-kertas">
            <summary className="flex min-h-sentuh cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-tinta-redup transition-transform group-open:rotate-90"
              />
              <span className="font-semibold text-map">Elemen {elemen.kode}</span>
              <span className="min-w-0 flex-1">{elemen.judul}</span>
              <span className="angka text-kecil text-tinta-redup">{TEKS.kurikulum.tpPerElemen(jumlahTp)}</span>
            </summary>

            <div className="flex flex-col gap-5 border-t border-garis px-4 py-4">
              {elemen.capaian.map((capaian) => (
                <section key={capaian.id} className="flex flex-col gap-2.5">
                  <h3 className="text-kecil font-semibold text-map">
                    {TEKS.kurikulum.capaian(capaian.kode, capaian.judul)}
                  </h3>
                  {capaian.subElemen.map((sub) => (
                    <div key={sub.id} className="overflow-hidden rounded-sedang border border-garis">
                      <PitaSubElemen kode={sub.kode} nama={sub.judul} />
                      <ol className="flex flex-col">
                        {sub.tp.map((tp) => (
                          <li
                            key={tp.id}
                            className="flex gap-2.5 border-b border-garis-muda px-3 py-2 last:border-b-0"
                          >
                            <span className="angka min-w-4 text-kecil text-tinta-redup">{tp.kode}</span>
                            <span className="text-kecil">{tp.judul}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </details>
        );
      })}

      <div className="grid gap-3 lg:grid-cols-2">
        <DaftarSingkat judul={TEKS.kurikulum.dimensiJudul} butir={pohon.dimensi} />
        <DaftarSingkat judul={TEKS.kurikulum.butirJudul} butir={pohon.butirTumbuhKembang} />
      </div>
    </div>
  );
}

/** Daftar pendek bernomor: dimensi kokurikulum dan butir tumbuh kembang. */
function DaftarSingkat({ judul, butir }: { judul: string; butir: { id: string; kode: string; judul: string }[] }) {
  return (
    <section className="flex flex-col gap-2 rounded-sedang border border-garis bg-kertas px-4 py-3">
      <h3 className="text-judul-kecil font-semibold text-map">{judul}</h3>
      <ol className="flex flex-col">
        {butir.map((b) => (
          <li key={b.id} className="flex gap-2.5 border-b border-garis-muda py-2 last:border-b-0">
            <span className="angka min-w-4 text-kecil text-tinta-redup">{b.kode}</span>
            <span className="text-kecil">{b.judul}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
