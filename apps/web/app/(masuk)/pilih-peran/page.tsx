import { redirect } from "next/navigation";
import { Kosong } from "@/components/ui/Formulir";
import { Panel } from "@/components/ui/Panel";
import { TautanTombol } from "@/components/ui/Tombol";
import { bacaKeanggotaan } from "@/server/layanan/lembaga";
import { NAMA_PERAN, bacaPeran } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { berandaPeran } from "@/lib/beranda";
import { TEKS } from "@/messages/id";
import { DaftarPeran, type PilihanPeran } from "./daftar";

/**
 * M4 Pilih lembaga dan peran. Muncul hanya bila akun memegang lebih dari satu peran; bila
 * pilihannya cuma satu, halaman ini langsung meneruskan ke beranda peran itu.
 *
 * Catatan: peran yang dipilih hanya menentukan menu yang ditampilkan. Hak akses tetap diperiksa
 * server dari SELURUH peran akun (server/authorize.ts), bukan dari pilihan di layar ini.
 */
export default async function HalamanPilihPeran() {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /*
   * Keanggotaan lintas lembaga dibaca lewat layanan, bukan tabel (aturan laporan 006). Layanan itu
   * menyaringnya ke user id dari sesi; tabel Better Auth tidak ber-RLS, jadi koneksi aplikasi
   * membacanya tanpa konteks lembaga (T-040).
   */
  const baris = await bacaKeanggotaan(pengguna.id);

  const pilihan: PilihanPeran[] = baris.flatMap((satu) =>
    bacaPeran(satu.role).map((peran) => ({
      lembagaId: satu.lembagaId,
      lembaga: satu.lembaga,
      peran,
      label: NAMA_PERAN[peran],
    })),
  );

  if (pilihan.length === 0) {
    return (
      <div className="w-full max-w-sm">
        <Panel>
          <h1 className="text-judul-hp font-bold text-map">{TEKS.pilihPeran.judul}</h1>
          <Kosong
            judul={TEKS.pilihPeran.judulTanpaPilihan}
            keterangan={TEKS.pilihPeran.tanpaPilihan}
            aksi={<TautanTombol href="/masuk">{TEKS.masuk.judul}</TautanTombol>}
          />
        </Panel>
      </div>
    );
  }

  const satuSatunya = pilihan[0];
  if (pilihan.length === 1 && satuSatunya) redirect(berandaPeran([satuSatunya.peran]));

  return (
    <div className="w-full max-w-sm">
      <Panel>
        <h1 className="text-judul-hp font-bold text-map">{TEKS.pilihPeran.judul}</h1>
        <DaftarPeran pilihan={pilihan} />
        <p className="text-kecil text-tinta-redup">{TEKS.pilihPeran.catatan}</p>
      </Panel>
    </div>
  );
}