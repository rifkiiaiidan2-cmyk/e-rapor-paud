import { and, eq } from "drizzle-orm";
import { accessTokens, organization } from "@/db/schema";
import { wajibBoleh } from "@/server/authorize";
import { db as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { lembagaAktif, milikLembaga } from "@/server/scoped";
import { bacaKuota, type KuotaToken } from "./token";

/**
 * Pembacaan data lembaga untuk LAYAR (server component), supaya halaman tidak menulis kueri
 * sendiri. Aturan server di laporan 002 berlaku juga di sini: hak akses diperiksa authorize()
 * dan setiap kueri difilter institution_id dari SESI lewat scoped.ts, tidak pernah dari input.
 *
 * Kenapa di layanan, bukan di page: halaman yang membaca tabel langsung mudah ditiru tanpa
 * penyaring lembaga (butir tinjauan T-006). Di sini penyaringnya satu tempat dan bisa dites.
 */

/** Nama lembaga untuk kepala layar. Boleh dipakai semua peran yang punya lembaga aktif. */
export interface NamaLembaga {
  institutionId: string;
  nama: string;
}

/** Ringkasan lembaga + kuota. Hanya admin lembaga dan kepala satuan (aksi token.lihat, PRD). */
export interface RingkasLembaga extends NamaLembaga {
  /** null bila lembaga belum punya token aktif (mis. baru dibuat tanpa token) */
  kuota: KuotaToken | null;
}

/** Nama lembaga milik sesi. institution_id SELALU dari Konteks, bukan dari pemanggil. */
async function namaLembaga(db: BasisData, institutionId: string): Promise<string> {
  const [baris] = await db
    .select({ nama: organization.name })
    .from(organization)
    .where(milikLembaga(institutionId, organization.id));
  return baris?.nama ?? "";
}

/**
 * Nama lembaga aktif, untuk kepala layar. Tanpa aksi authorize khusus karena semua peran
 * lembaga memang melihat nama lembaganya sendiri; yang dijaga adalah penyaringnya.
 */
export async function bacaNamaLembaga(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<NamaLembaga>> {
  return bungkus(async () => {
    const institutionId = lembagaAktif(ctx);
    return { institutionId, nama: await namaLembaga(db, institutionId) };
  });
}

/**
 * Ringkasan beranda lembaga: nama dan kuota anak. Memeriksa aksi "token.lihat"
 * (admin lembaga dan kepala satuan; guru dan super admin tanpa lembaga tidak termasuk),
 * lalu membaca token AKTIF lembaga itu saja. Yang dipakai layar adalah sisa, bukan total:
 * kuota terpakai dihitung dari students sejak langkah 4.
 */
export async function bacaRingkasLembaga(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<RingkasLembaga>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "token.lihat");
    const institutionId = lembagaAktif(ctx);

    const [token] = await db
      .select({ id: accessTokens.id })
      .from(accessTokens)
      .where(and(milikLembaga(institutionId, accessTokens.institutionId), eq(accessTokens.status, "aktif")));

    return {
      institutionId,
      nama: await namaLembaga(db, institutionId),
      kuota: token ? await bacaKuota(db, token.id) : null,
    };
  });
}
