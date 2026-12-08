import { randomUUID } from "node:crypto";
import { asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { curriculumNodes, curriculumVersions } from "@/db/schema";
import type { Kurikulum } from "@/lib/kurikulum/skema";
import { bacaBerkasKurikulum, type RingkasKurikulum } from "@/lib/kurikulum/validasi";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbPlatform as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { TEKS } from "@/messages/id";

/**
 * Layanan template kurikulum (F04): impor berkas JSON, daftar versi, dan pohon satu versi.
 *
 * Tabel kurikulum bersifat GLOBAL (tidak punya institution_id), jadi tidak ada penyaringan
 * lembaga di sini. Penjaganya adalah authorize("kurikulum.kelola") yang hanya lolos untuk
 * pengelola platform. Versi baru tidak mengubah rapor yang sudah terbit: tahun ajaran
 * menyimpan curriculum_version_id-nya sendiri (langkah 4).
 *
 * Koneksi: modul ini berjalan lewat erapor_platform (dbPlatform). Impor kurikulum menulis tabel
 * global yang justru dicabut dari erapor_app oleh migrasi 0006 (REVOKE INSERT/UPDATE/DELETE).
 *
 * Rujukan: PRD F04, Spesifikasi teknis bagian "Data template kurikulum".
 */

/** Batas keras ukuran teks yang boleh masuk; batas yang dipakai pengguna (1 MB) ada di validator. */
const BATAS_UNGGAH = 2_000_000;

export const SkemaImporKurikulum = z.object({
  /** isi berkas JSON sebagai teks, dibaca di peramban lalu dikirim ke server action */
  berkas: z.string().max(BATAS_UNGGAH, { message: TEKS.kurikulum.galat.berkasTerlaluBesar }),
});

export const SkemaPohonKurikulum = z.object({
  /** kosong = versi aktif terbaru */
  versionId: z.string().uuid().optional(),
});

export type InputImporKurikulum = z.infer<typeof SkemaImporKurikulum>;

export interface VersiKurikulum {
  id: string;
  kode: string;
  nama: string;
  /** nomor versi berurutan, tampil di kolom "Versi" layar P3 */
  versi: number;
  status: "aktif" | "arsip";
  jumlahElemen: number;
  jumlahTp: number;
  /**
   * Jumlah lembaga yang memakainya. Selalu 0 sampai tabel academic_years ada di langkah 4,
   * karena "dipakai" berarti tahun ajaran mana yang menunjuk versi ini.
   */
  jumlahLembaga: number;
  diimporPada: string;
}

export interface HasilImpor {
  versi: VersiKurikulum;
  ringkas: RingkasKurikulum;
}

export interface SimpulTp {
  id: string;
  kode: string;
  judul: string;
}

export interface SimpulSubElemen extends SimpulTp {
  tp: SimpulTp[];
}

export interface SimpulCapaian extends SimpulTp {
  subElemen: SimpulSubElemen[];
}

export interface SimpulElemen extends SimpulTp {
  capaian: SimpulCapaian[];
}

export interface PohonKurikulum {
  versi: VersiKurikulum;
  elemen: SimpulElemen[];
  dimensi: SimpulTp[];
  butirTumbuhKembang: SimpulTp[];
}

type BarisSimpul = typeof curriculumNodes.$inferInsert;

/**
 * Menyusun baris curriculum_nodes dari kurikulum yang sudah lolos validator.
 * Id dibuat lebih dulu (randomUUID) supaya hubungan induk-anak bisa diisi dalam satu jalan,
 * lalu disimpan berurutan: akar, capaian, sub-elemen, TP. Urutan itu penting karena kunci
 * asing parent_id diperiksa saat baris disisipkan.
 */
function susunSimpul(versionId: string, kurikulum: Kurikulum): {
  akar: BarisSimpul[];
  capaian: BarisSimpul[];
  subElemen: BarisSimpul[];
  tp: BarisSimpul[];
} {
  const akar: BarisSimpul[] = [];
  const capaian: BarisSimpul[] = [];
  const subElemen: BarisSimpul[] = [];
  const tp: BarisSimpul[] = [];

  for (const [urutanElemen, el] of kurikulum.elements.entries()) {
    const idElemen = randomUUID();
    akar.push({
      id: idElemen,
      versionId,
      parentId: null,
      kind: "element",
      code: el.code,
      title: el.title,
      sortOrder: urutanElemen + 1,
    });

    for (const [urutanCapaian, cap] of el.outcomes.entries()) {
      const idCapaian = randomUUID();
      capaian.push({
        id: idCapaian,
        versionId,
        parentId: idElemen,
        kind: "outcome",
        code: cap.code,
        title: cap.title,
        sortOrder: urutanCapaian + 1,
      });

      for (const [urutanSub, sub] of cap.subelements.entries()) {
        const idSub = randomUUID();
        subElemen.push({
          id: idSub,
          versionId,
          parentId: idCapaian,
          kind: "subelement",
          code: sub.code,
          title: sub.title,
          sortOrder: urutanSub + 1,
        });

        for (const [urutanTp, teks] of sub.objectives.entries()) {
          tp.push({
            id: randomUUID(),
            versionId,
            parentId: idSub,
            kind: "objective",
            /* Nomor TP dibuat dari urutan di array (PRD), bukan dari teksnya. */
            code: String(urutanTp + 1),
            title: teks,
            sortOrder: urutanTp + 1,
          });
        }
      }
    }
  }

  for (const [urutan, nama] of kurikulum.dimensions.entries()) {
    akar.push({
      id: randomUUID(),
      versionId,
      parentId: null,
      kind: "dimension",
      code: String(urutan + 1),
      title: nama,
      sortOrder: urutan + 1,
    });
  }

  for (const [urutan, nama] of kurikulum.growthItems.entries()) {
    akar.push({
      id: randomUUID(),
      versionId,
      parentId: null,
      kind: "growth_item",
      code: String(urutan + 1),
      title: nama,
      sortOrder: urutan + 1,
    });
  }

  return { akar, capaian, subElemen, tp };
}

function keVersi(baris: {
  id: string;
  code: string;
  name: string;
  versionNumber: number;
  status: string;
  createdAt: Date;
}, jumlah: { elemen: number; tp: number }): VersiKurikulum {
  return {
    id: baris.id,
    kode: baris.code,
    nama: baris.name,
    versi: baris.versionNumber,
    status: baris.status === "arsip" ? "arsip" : "aktif",
    jumlahElemen: jumlah.elemen,
    jumlahTp: jumlah.tp,
    /* Langkah 4 mengisi angka ini dari academic_years.curriculum_version_id. */
    jumlahLembaga: 0,
    diimporPada: baris.createdAt.toISOString(),
  };
}

/* ------------------------------------------------------------------ *
 * Impor versi baru
 * ------------------------------------------------------------------ */

/**
 * Mengimpor satu berkas JSON menjadi versi template BARU.
 *
 * Seluruh berkas diperiksa lebih dulu (bentuk dan isi); bila ada satu masalah, tidak ada
 * baris yang ditulis. Versi yang diimpor langsung berstatus aktif dan versi aktif
 * sebelumnya menjadi arsip — sesuai catatan layar P3 "Versi aktif tidak bisa diubah,
 * hanya diganti". Kode template yang sudah pernah diimpor ditolak (CONFLICT), karena
 * berkas yang sama tidak boleh menjadi dua versi.
 */
export async function imporKurikulum(
  ctx: Konteks,
  input: InputImporKurikulum,
  db: BasisData = dbBawaan,
): Promise<Hasil<HasilImpor>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kurikulum.kelola");
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaImporKurikulum.parse(input);

    const dibaca = bacaBerkasKurikulum(isi.berkas);
    if (!dibaca.ok) {
      lempar(galat("VALIDATION", dibaca.masalah[0] ?? TEKS.kurikulum.galat.bentukSalah, {
        berkas: dibaca.masalah.join(" "),
      }));
    }

    return db.transaction(async (tx) => {
      const [sudahAda] = await tx
        .select({ id: curriculumVersions.id })
        .from(curriculumVersions)
        .where(eq(curriculumVersions.code, dibaca.kurikulum.code));
      if (sudahAda) lempar(galat("CONFLICT", TEKS.kurikulum.galat.versiSudahAda));

      const [terakhir] = await tx
        .select({ nomor: sql<number>`coalesce(max(${curriculumVersions.versionNumber}), 0)::int` })
        .from(curriculumVersions);
      const nomor = (terakhir?.nomor ?? 0) + 1;

      /* Hanya satu versi aktif pada satu waktu. */
      await tx.update(curriculumVersions).set({ status: "arsip" }).where(eq(curriculumVersions.status, "aktif"));

      const [versi] = await tx
        .insert(curriculumVersions)
        .values({
          code: dibaca.kurikulum.code,
          name: dibaca.kurikulum.name,
          sourceNote: dibaca.kurikulum.source_note ?? null,
          versionNumber: nomor,
          status: "aktif",
          publishedAt: new Date(),
        })
        .returning({
          id: curriculumVersions.id,
          code: curriculumVersions.code,
          name: curriculumVersions.name,
          versionNumber: curriculumVersions.versionNumber,
          status: curriculumVersions.status,
          createdAt: curriculumVersions.createdAt,
        });
      if (!versi) lempar(galat("CONFLICT", TEKS.kurikulum.galat.versiSudahAda));

      const simpul = susunSimpul(versi.id, dibaca.kurikulum);
      await tx.insert(curriculumNodes).values(simpul.akar);
      await tx.insert(curriculumNodes).values(simpul.capaian);
      await tx.insert(curriculumNodes).values(simpul.subElemen);
      await tx.insert(curriculumNodes).values(simpul.tp);

      await catatAudit(tx, {
        actorUserId: penggunaId,
        actorKind: "pengguna",
        action: "curriculum.import",
        entity: "curriculum_version",
        entityId: versi.id,
        data: {
          kode: versi.code,
          versi: versi.versionNumber,
          elemen: dibaca.ringkas.totalElemen,
          capaian: dibaca.ringkas.totalCapaian,
          subElemen: dibaca.ringkas.totalSubElemen,
          tp: dibaca.ringkas.totalTp,
        },
      });

      return {
        versi: keVersi(versi, { elemen: dibaca.ringkas.totalElemen, tp: dibaca.ringkas.totalTp }),
        ringkas: dibaca.ringkas,
      };
    });
  });
}

/* ------------------------------------------------------------------ *
 * Baca: daftar versi dan pohon satu versi
 * ------------------------------------------------------------------ */

/** Daftar versi untuk tabel layar P3, terbaru di atas. */
export async function daftarVersiKurikulum(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<VersiKurikulum[]>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kurikulum.kelola");

    const versi = await db
      .select({
        id: curriculumVersions.id,
        code: curriculumVersions.code,
        name: curriculumVersions.name,
        versionNumber: curriculumVersions.versionNumber,
        status: curriculumVersions.status,
        createdAt: curriculumVersions.createdAt,
      })
      .from(curriculumVersions)
      .orderBy(desc(curriculumVersions.versionNumber));

    const hitungan = await db
      .select({
        versionId: curriculumNodes.versionId,
        kind: curriculumNodes.kind,
        jumlah: sql<number>`count(*)::int`,
      })
      .from(curriculumNodes)
      .groupBy(curriculumNodes.versionId, curriculumNodes.kind);

    return versi.map((v) => {
      const milik = hitungan.filter((h) => h.versionId === v.id);
      const ambil = (kind: string) => milik.find((h) => h.kind === kind)?.jumlah ?? 0;
      return keVersi(v, { elemen: ambil("element"), tp: ambil("objective") });
    });
  });
}

/** Pohon satu versi (P3): elemen > capaian > sub-elemen > TP, ditambah dimensi dan butir. */
export async function pohonKurikulum(
  ctx: Konteks,
  input: { versionId?: string } = {},
  db: BasisData = dbBawaan,
): Promise<Hasil<PohonKurikulum>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kurikulum.kelola");
    const isi = SkemaPohonKurikulum.parse(input);

    const kolom = {
      id: curriculumVersions.id,
      code: curriculumVersions.code,
      name: curriculumVersions.name,
      versionNumber: curriculumVersions.versionNumber,
      status: curriculumVersions.status,
      createdAt: curriculumVersions.createdAt,
    };

    const [versi] = isi.versionId
      ? await db.select(kolom).from(curriculumVersions).where(eq(curriculumVersions.id, isi.versionId))
      : await db
          .select(kolom)
          .from(curriculumVersions)
          .where(eq(curriculumVersions.status, "aktif"))
          .orderBy(desc(curriculumVersions.versionNumber))
          .limit(1);

    if (!versi) lempar(galat("NOT_FOUND", isi.versionId ? TEKS.kurikulum.galat.versiTidakAda : TEKS.kurikulum.galat.belumAdaVersi));

    const simpul = await db
      .select({
        id: curriculumNodes.id,
        parentId: curriculumNodes.parentId,
        kind: curriculumNodes.kind,
        code: curriculumNodes.code,
        title: curriculumNodes.title,
      })
      .from(curriculumNodes)
      .where(eq(curriculumNodes.versionId, versi.id))
      .orderBy(asc(curriculumNodes.sortOrder));

    const anak = new Map<string, typeof simpul>();
    for (const s of simpul) {
      if (!s.parentId) continue;
      const daftar = anak.get(s.parentId) ?? [];
      daftar.push(s);
      anak.set(s.parentId, daftar);
    }

    const akar = simpul.filter((s) => !s.parentId);
    const tpDari = (indukId: string): SimpulTp[] =>
      (anak.get(indukId) ?? []).map((t) => ({ id: t.id, kode: t.code, judul: t.title }));

    const elemen: SimpulElemen[] = akar
      .filter((s) => s.kind === "element")
      .map((el) => ({
        id: el.id,
        kode: el.code,
        judul: el.title,
        capaian: (anak.get(el.id) ?? []).map((cap) => ({
          id: cap.id,
          kode: cap.code,
          judul: cap.title,
          subElemen: (anak.get(cap.id) ?? []).map((sub) => ({
            id: sub.id,
            kode: sub.code,
            judul: sub.title,
            tp: tpDari(sub.id),
          })),
        })),
      }));

    const jumlahTp = simpul.filter((s) => s.kind === "objective").length;
    return {
      versi: keVersi(versi, { elemen: elemen.length, tp: jumlahTp }),
      elemen,
      dimensi: akar.filter((s) => s.kind === "dimension").map((d) => ({ id: d.id, kode: d.code, judul: d.title })),
      butirTumbuhKembang: akar
        .filter((s) => s.kind === "growth_item")
        .map((d) => ({ id: d.id, kode: d.code, judul: d.title })),
    };
  });
}
