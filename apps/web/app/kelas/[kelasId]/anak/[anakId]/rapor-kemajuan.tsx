import { KertasRapor, KotakKemajuan } from "@/components/ui/KertasRapor";
import { TEKS } from "@/messages/id";

/**
 * Kolom kanan layar G2 (Rancangan L05-5 keputusan 2): kertas rapor halaman 6 berisi satu
 * KotakKemajuan per elemen, dengan hitungan "x dari y TP terisi" yang HIDUP — angkanya datang dari
 * nilai di layar, jadi berubah begitu guru mengklik ceklis, tanpa memuat ulang halaman.
 *
 * Narasi sungguhan menyusul di langkah 7; sampai bank kalimat disetujui, kertas ini menjawab satu
 * pertanyaan guru: elemen mana yang ceklisnya belum lengkap.
 *
 * Berkas terpisah dari layar.tsx karena kertas yang SAMA dipakai dua tempat: kolom kanan di laptop
 * dan lembar "Lihat rapor" di HP (Dialog ragam penuh, misi 3). Berkas ini sengaja tidak berisi
 * StatusSimpan maupun tombol: keduanya milik layar, bukan milik kertas.
 */

/** Kemajuan satu elemen: jumlah TP yang sudah berisi dan jumlah seluruh TP elemen itu. */
export interface KemajuanElemen {
  id: string;
  judul: string;
  terisi: number;
  total: number;
}

export function RaporKemajuan({
  lembaga,
  nama,
  semester,
  elemen,
}: {
  lembaga: string;
  nama: string;
  semester: string;
  /** SEMUA elemen kurikulum, urut seperti di tab — bukan hanya tab yang sedang dibuka */
  elemen: KemajuanElemen[];
}) {
  return (
    <KertasRapor lembaga={lembaga} judul={TEKS.ceklisAnak.judulKertas} nama={nama} semester={semester}>
      {elemen.map((e, i) => (
        <KotakKemajuan
          key={e.id}
          nomor={i + 1}
          elemen={e.judul}
          kemajuan={TEKS.ceklisAnak.kemajuan(e.terisi, e.total)}
          keterangan={TEKS.ceklisAnak.kemajuanKet}
        />
      ))}
    </KertasRapor>
  );
}
