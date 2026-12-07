import { TEKS } from "@/messages/id";
import { BATAS_BERKAS, SkemaKurikulum, type Kurikulum } from "./skema";

/**
 * Pemeriksa isi berkas template kurikulum (F04). Dipakai layar impor P3 sebelum satu baris
 * pun ditulis ke database: "Impor JSON diperiksa dulu sebelum menjadi versi baru".
 *
 * Aturan yang ditolak (PRD bagian "Data template kurikulum"):
 * - kode ganda pada tingkat yang sama (elemen, capaian dalam elemen, sub-elemen dalam capaian)
 * - sub-elemen tanpa TP
 * - judul atau TP kosong
 * - nama dimensi atau butir tumbuh kembang ganda
 *
 * Yang TIDAK ditolak: teks TP yang sama persis pada dua nomor berbeda. Buku memang memuat
 * 3.D.I TP 4 dan TP 5 dengan teks sama (lihat packages/curriculum/README.md), dan keduanya
 * harus tetap tersimpan sebagai TP terpisah.
 *
 * Hasil yang lolos memuat ringkasan jumlah TP per elemen, untuk dicocokkan dengan buku.
 */

const G = TEKS.kurikulum.galat;

export interface RingkasElemen {
  kode: string;
  judul: string;
  capaian: number;
  subElemen: number;
  tp: number;
}

export interface RingkasKurikulum {
  elemen: RingkasElemen[];
  totalElemen: number;
  totalCapaian: number;
  totalSubElemen: number;
  totalTp: number;
  dimensi: number;
  butirTumbuhKembang: number;
}

export type HasilPeriksa = { ok: true; ringkas: RingkasKurikulum } | { ok: false; masalah: string[] };

export type HasilBaca =
  | { ok: true; kurikulum: Kurikulum; ringkas: RingkasKurikulum }
  | { ok: false; masalah: string[] };

/** Nilai yang muncul lebih dari sekali, tanpa membedakan huruf besar-kecil dan spasi tepi. */
function nilaiGanda(daftar: readonly string[]): string[] {
  const jumlah = new Map<string, number>();
  for (const nilai of daftar) {
    const kunci = nilai.trim().toLocaleLowerCase("id-ID");
    jumlah.set(kunci, (jumlah.get(kunci) ?? 0) + 1);
  }
  return [...jumlah.entries()].filter(([, n]) => n > 1).map(([kunci]) => kunci);
}

function kosong(nilai: string): boolean {
  return nilai.trim().length === 0;
}

/**
 * Memeriksa isi kurikulum yang bentuknya sudah lolos skema Zod.
 * Daftar masalah berisi kalimat bahasa Indonesia yang menyebut letak kesalahannya.
 */
export function periksaKurikulum(kurikulum: Kurikulum): HasilPeriksa {
  const masalah: string[] = [];
  const elemen: RingkasElemen[] = [];

  if (kurikulum.elements.length === 0) masalah.push(G.elemenKosong);
  if (kurikulum.dimensions.length === 0) masalah.push(G.dimensiKosong);
  if (kurikulum.growthItems.length === 0) masalah.push(G.butirKosong);

  if (kosong(kurikulum.code)) masalah.push(G.kodeKosong);
  if (kosong(kurikulum.name)) masalah.push(G.judulKosong);

  for (const ganda of nilaiGanda(kurikulum.elements.map((e) => e.code))) {
    masalah.push(`Elemen: ${G.kodeGanda} ("${ganda}").`);
  }
  for (const ganda of nilaiGanda(kurikulum.dimensions)) {
    masalah.push(`Dimensi kokurikulum: ${G.judulGanda} ("${ganda}").`);
  }
  for (const ganda of nilaiGanda(kurikulum.growthItems)) {
    masalah.push(`Butir tumbuh kembang: ${G.judulGanda} ("${ganda}").`);
  }

  let totalCapaian = 0;
  let totalSubElemen = 0;
  let totalTp = 0;

  for (const el of kurikulum.elements) {
    const letakElemen = `Elemen ${el.code}`;
    if (kosong(el.code)) masalah.push(G.kodeKosong);
    if (kosong(el.title)) masalah.push(`${letakElemen}: ${G.judulKosong}`);

    for (const ganda of nilaiGanda(el.outcomes.map((c) => c.code))) {
      masalah.push(`${letakElemen}: capaian ${G.kodeGanda} ("${ganda}").`);
    }

    let tpElemen = 0;
    let subElemenElemen = 0;

    for (const capaian of el.outcomes) {
      const letakCapaian = `${letakElemen} > ${capaian.code}`;
      if (kosong(capaian.code)) masalah.push(G.kodeKosong);
      if (kosong(capaian.title)) masalah.push(`${letakCapaian}: ${G.judulKosong}`);

      for (const ganda of nilaiGanda(capaian.subelements.map((s) => s.code))) {
        masalah.push(`${letakCapaian}: sub-elemen ${G.kodeGanda} ("${ganda}").`);
      }

      for (const sub of capaian.subelements) {
        const letakSub = `${letakCapaian} > ${sub.code}`;
        if (kosong(sub.code)) masalah.push(G.kodeKosong);
        if (kosong(sub.title)) masalah.push(`${letakSub}: ${G.judulKosong}`);
        if (sub.objectives.length === 0) masalah.push(`${letakSub}: ${G.subElemenTanpaTp}`);

        for (const [urutan, tp] of sub.objectives.entries()) {
          if (kosong(tp)) masalah.push(`${letakSub} TP ${urutan + 1}: ${G.tpKosong}`);
        }

        subElemenElemen += 1;
        tpElemen += sub.objectives.length;
      }
    }

    totalCapaian += el.outcomes.length;
    totalSubElemen += subElemenElemen;
    totalTp += tpElemen;
    elemen.push({
      kode: el.code,
      judul: el.title,
      capaian: el.outcomes.length,
      subElemen: subElemenElemen,
      tp: tpElemen,
    });
  }

  if (masalah.length > 0) return { ok: false, masalah };

  return {
    ok: true,
    ringkas: {
      elemen,
      totalElemen: kurikulum.elements.length,
      totalCapaian,
      totalSubElemen,
      totalTp,
      dimensi: kurikulum.dimensions.length,
      butirTumbuhKembang: kurikulum.growthItems.length,
    },
  };
}

/**
 * Membaca teks berkas JSON kurikulum: parse, cek bentuk (Zod), lalu cek isi.
 * Semua kegagalan dikembalikan sebagai daftar kalimat, bukan dilempar.
 */
export function bacaBerkasKurikulum(teks: string): HasilBaca {
  if (teks.trim().length === 0) return { ok: false, masalah: [G.berkasKosong] };
  if (teks.length > BATAS_BERKAS) return { ok: false, masalah: [G.berkasTerlaluBesar] };

  let mentah: unknown;
  try {
    mentah = JSON.parse(teks);
  } catch {
    return { ok: false, masalah: [G.berkasBukanJson] };
  }

  const bentuk = SkemaKurikulum.safeParse(mentah);
  if (!bentuk.success) {
    const masalah = bentuk.error.issues.map((i) => {
      const letak = i.path.join(".");
      return letak ? `${letak}: ${i.message}` : i.message;
    });
    return { ok: false, masalah: masalah.length > 0 ? masalah : [G.bentukSalah] };
  }

  const hasil = periksaKurikulum(bentuk.data);
  if (!hasil.ok) return hasil;
  return { ok: true, kurikulum: bentuk.data, ringkas: hasil.ringkas };
}
