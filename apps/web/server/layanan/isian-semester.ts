import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import { HARI_MAKS, UKURAN_MAKS } from "@/lib/semester/angka";
import { curriculumNodes, enrollments, growthRatings, semesterRecords } from "@/db/schema";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { TEKS } from "@/messages/id";
import { kelasDanVersi, penggunaSesi, waktuKiriman, wajibSemesterTahunAjaran } from "./ceklis";

/**
 * Data semester anak: ukuran badan, ketidakhadiran, dan tumbuh kembang (PRD F08, Rancangan L06-1
 * misi 3 dan 4).
 *
 * Satuan kirim = SATU BIDANG (berat, tinggi, kepala, sakit, izin, tanpa_keterangan) atau SATU
 * BUTIR tumbuh kembang, bukan satu baris anak. Tiap isian membawa `clientUpdatedAt` sendiri dan
 * server menyimpan stempelnya per bidang (`semester_records.field_updated_at`) atau per butir
 * (`growth_ratings.client_updated_at`), jadi wali yang menimbang dan pendamping yang mengisi
 * kehadiran tidak saling menimpa walau kirimannya datang tidak berurutan dari antrean tanpa
 * sinyal. Aturan lainnya sama dengan ceklis (L05-1):
 *
 *  - perubahan terbaru menang, ketat: waktu yang sama atau lebih tua = "usang" dan hasilnya
 *    membawa nilai di server;
 *  - yang DIKOSONGKAN menyimpan NULL dan tetap menyimpan stempelnya, supaya kiriman lama tidak
 *    menghidupkannya lagi (hari tidak pernah kosong: bawaan 0);
 *  - jam perangkat yang lebih dari 5 menit di depan jam server dipotong ke jam server;
 *  - anak yang bukan aktif di kelas ini ditolak per isian; tidak ada audit per isian.
 *
 * Hak: `ceklis.isi` (lingkup kelas), sama dengan ceklis. Koneksi: erapor_app di dalam
 * denganLembaga (RLS), tanpa dbPlatform.
 */

export const BIDANG_UKURAN = ["berat", "tinggi", "kepala", "sakit", "izin", "tanpa_keterangan"] as const;
export type BidangUkuranSemester = (typeof BIDANG_UKURAN)[number];

/** Penilaian tumbuh kembang: K = Kurang, C = Cukup, B = Baik (bukan KM/SM/K milik ceklis). */
export const RATING_TUMBUH = ["K", "C", "B"] as const;
export type RatingTumbuh = (typeof RATING_TUMBUH)[number];

/** Kenapa satu isian ditolak. Ditolak per isian, bukan per kiriman. */
export type AlasanTolakIsian = "anak_tidak_aktif" | "anak_bukan_kelas_ini" | "nilai_tidak_sah" | "butir_tidak_dikenal";

export interface IsianUkuranHasil {
  jenis: "ukuran";
  enrollmentId: string;
  bidang: BidangUkuranSemester;
  status: "tersimpan" | "usang" | "ditolak";
  /** nilai yang berlaku di server SESUDAH kiriman ini; null untuk bidang kosong atau yang ditolak */
  nilai: number | null;
  alasan: AlasanTolakIsian | null;
}

export interface IsianTumbuhHasil {
  jenis: "tumbuh";
  enrollmentId: string;
  nodeId: string;
  status: "tersimpan" | "usang" | "ditolak";
  /** nilai yang berlaku di server SESUDAH kiriman ini; null untuk butir kosong atau yang ditolak */
  rating: RatingTumbuh | null;
  alasan: AlasanTolakIsian | null;
}

export type IsianHasil = IsianUkuranHasil | IsianTumbuhHasil;

/** Nama kolom (kunci stempel waktu) dan apakah bidangnya bilangan bulat hari. */
const KOLOM: Record<BidangUkuranSemester, { kolom: string; hari: boolean }> = {
  berat: { kolom: "weight_kg", hari: false },
  tinggi: { kolom: "height_cm", hari: false },
  kepala: { kolom: "head_cm", hari: false },
  sakit: { kolom: "sick_days", hari: true },
  izin: { kolom: "permit_days", hari: true },
  tanpa_keterangan: { kolom: "absent_days", hari: true },
};

type BarisUkuran = typeof semesterRecords.$inferSelect;
type UbahUkuran = Partial<Pick<typeof semesterRecords.$inferInsert, "weightKg" | "heightCm" | "headCm" | "sickDays" | "permitDays" | "absentDays">>;

/**
 * Batas KERAS satu bidang (yang tak mungkin disimpan). Angka yang janggal tapi sah, misalnya
 * tinggi 1080 cm, LOLOS: itu peringatan di layar (lib/semester/rentang.ts), bukan penolakan.
 */
function nilaiSah(bidang: BidangUkuranSemester, nilai: number | null): boolean {
  if (KOLOM[bidang].hari) return nilai !== null && Number.isInteger(nilai) && nilai >= 0 && nilai <= HARI_MAKS;
  if (nilai === null) return true;
  if (!(nilai >= 0 && nilai <= UKURAN_MAKS)) return false;
  return Math.abs(nilai * 10 - Math.round(nilai * 10)) < 1e-6;
}

function nilaiDi(baris: BarisUkuran, bidang: BidangUkuranSemester): number | null {
  switch (bidang) {
    case "berat":
      return baris.weightKg;
    case "tinggi":
      return baris.heightCm;
    case "kepala":
      return baris.headCm;
    case "sakit":
      return baris.sickDays;
    case "izin":
      return baris.permitDays;
    case "tanpa_keterangan":
      return baris.absentDays;
  }
}

function pasangNilai(ubah: UbahUkuran, bidang: BidangUkuranSemester, nilai: number | null): void {
  switch (bidang) {
    case "berat":
      ubah.weightKg = nilai;
      return;
    case "tinggi":
      ubah.heightCm = nilai;
      return;
    case "kepala":
      ubah.headCm = nilai;
      return;
    case "sakit":
      if (nilai !== null) ubah.sickDays = nilai;
      return;
    case "izin":
      if (nilai !== null) ubah.permitDays = nilai;
      return;
    case "tanpa_keterangan":
      if (nilai !== null) ubah.absentDays = nilai;
      return;
  }
}

function keRating(nilai: string | null): RatingTumbuh | null {
  return nilai === "K" || nilai === "C" || nilai === "B" ? nilai : null;
}

const SkemaBidang = z
  .string()
  .refine((b): b is BidangUkuranSemester => (BIDANG_UKURAN as readonly string[]).includes(b), TEKS.galat.bidangIsianTidakSah);

const SkemaRating = z
  .string()
  .refine((r): r is RatingTumbuh => (RATING_TUMBUH as readonly string[]).includes(r), TEKS.galat.ratingTumbuhTidakSah);

const SkemaIsianUkuran = z.object({
  jenis: z.literal("ukuran"),
  enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
  bidang: SkemaBidang,
  nilai: z.number().nullable(),
  clientUpdatedAt: z.iso.datetime(TEKS.galat.waktuCeklisTidakSah),
});

const SkemaIsianTumbuh = z.object({
  jenis: z.literal("tumbuh"),
  enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
  nodeId: z.string().uuid(TEKS.galat.butirTumbuhTidakAda),
  rating: SkemaRating.nullable(),
  clientUpdatedAt: z.iso.datetime(TEKS.galat.waktuCeklisTidakSah),
});

export const SkemaSimpanIsianSemester = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
  isian: z
    .array(z.discriminatedUnion("jenis", [SkemaIsianUkuran, SkemaIsianTumbuh]))
    .min(1, TEKS.galat.isianSemesterKosong)
    .max(BATAS.selCeklisPerKirim, TEKS.galat.isianSemesterTerlaluBanyak(BATAS.selCeklisPerKirim)),
});

export type InputSimpanIsianSemester = z.infer<typeof SkemaSimpanIsianSemester>;
type Isian = InputSimpanIsianSemester["isian"][number];

/** Kunci satu isian untuk peta di memori: ukuran per bidang, tumbuh kembang per butir. */
function kunciIsian(c: Isian): string {
  return c.jenis === "ukuran" ? "u|" + c.enrollmentId + "|" + c.bidang : "t|" + c.enrollmentId + "|" + c.nodeId;
}

/**
 * Menyimpan sekumpulan isian (bidang ukuran/ketidakhadiran dan butir tumbuh kembang). Hasilnya
 * per isian, urutannya sama dengan kiriman. Dua isian kembar dalam satu kiriman: yang
 * `clientUpdatedAt`-nya terbesar yang diproses, dan keduanya melaporkan hasil yang sama.
 */
export async function simpanIsianSemester(
  ctx: Konteks,
  input: InputSimpanIsianSemester,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ isian: IsianHasil[] }>> {
  return bungkus(async () => {
    const isi = SkemaSimpanIsianSemester.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    const penggunaId = penggunaSesi(ctx);
    const jamServer = Date.now();
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        const idEnrollment = [...new Set(isi.isian.map((s) => s.enrollmentId))];
        const barisEnrollment = await tx
          .select({
            id: enrollments.id,
            classId: enrollments.classId,
            academicYearId: enrollments.academicYearId,
            status: enrollments.status,
          })
          .from(enrollments)
          .where(and(milikLembaga(institutionId, enrollments.institutionId), inArray(enrollments.id, idEnrollment)));
        const petaEnrollment = new Map(barisEnrollment.map((b) => [b.id, b]));

        /* Butir tumbuh kembang yang sah: kind growth_item dari versi kurikulum tahun ajaran kelas ini. */
        const idButir = [...new Set(isi.isian.flatMap((c) => (c.jenis === "tumbuh" ? [c.nodeId] : [])))];
        const petaButir = new Set<string>();
        if (idButir.length > 0) {
          const barisButir = await tx
            .select({ id: curriculumNodes.id })
            .from(curriculumNodes)
            .where(
              and(
                eq(curriculumNodes.versionId, kelas.curriculumVersionId),
                eq(curriculumNodes.kind, "growth_item"),
                inArray(curriculumNodes.id, idButir),
              ),
            );
          for (const b of barisButir) petaButir.add(b.id);
        }

        /* 1. Saring per isian; simpan alasan penolakan menurut urutan masukan. */
        const alasan: (AlasanTolakIsian | null)[] = isi.isian.map((c) => {
          const e = petaEnrollment.get(c.enrollmentId);
          if (!e || e.classId !== isi.classId || e.academicYearId !== kelas.academicYearId) return "anak_bukan_kelas_ini";
          if (e.status !== "aktif") return "anak_tidak_aktif";
          if (c.jenis === "ukuran") return nilaiSah(c.bidang, c.nilai) ? null : "nilai_tidak_sah";
          return petaButir.has(c.nodeId) ? null : "butir_tidak_dikenal";
        });

        /* 2. Waktu kiriman (dipotong bila jam perangkat terlalu maju) dan pemenang per isian. */
        const waktu = isi.isian.map((c) => waktuKiriman(c.clientUpdatedAt, jamServer));
        const pemenang = new Map<string, number>();
        isi.isian.forEach((c, i) => {
          if (alasan[i] !== null) return;
          const k = kunciIsian(c);
          const sekarang = pemenang.get(k);
          const waktuBaru = waktu[i];
          const waktuLama = sekarang === undefined ? undefined : waktu[sekarang];
          if (sekarang === undefined || (waktuBaru !== undefined && waktuLama !== undefined && waktuBaru > waktuLama)) {
            pemenang.set(k, i);
          }
        });

        /* 3a. Ukuran: pastikan barisnya ada, kunci, lalu terapkan hanya bidang yang lebih baru dari stempelnya. */
        const hasilUkuran = new Map<string, { status: "tersimpan" | "usang"; nilai: number | null }>();
        const perAnak = new Map<string, number[]>();
        for (const i of pemenang.values()) {
          const c = isi.isian[i];
          if (!c || c.jenis !== "ukuran") continue;
          perAnak.set(c.enrollmentId, [...(perAnak.get(c.enrollmentId) ?? []), i]);
        }

        if (perAnak.size > 0) {
          const idSah = [...perAnak.keys()];
          await tx
            .insert(semesterRecords)
            .values(idSah.map((enrollmentId) => ({ institutionId, enrollmentId, semesterId: isi.semesterId, updatedBy: penggunaId })))
            .onConflictDoNothing();
          const baris = await tx
            .select()
            .from(semesterRecords)
            .where(
              and(
                milikLembaga(institutionId, semesterRecords.institutionId),
                eq(semesterRecords.semesterId, isi.semesterId),
                inArray(semesterRecords.enrollmentId, idSah),
              ),
            )
            .for("update");
          const petaBaris = new Map(baris.map((b) => [b.enrollmentId, b]));

          for (const [enrollmentId, daftarIndeks] of perAnak) {
            const rekam = petaBaris.get(enrollmentId);
            if (!rekam) continue;
            const stempel: Record<string, string> = { ...rekam.fieldUpdatedAt };
            const ubah: UbahUkuran = {};
            let berubah = false;
            for (const i of daftarIndeks) {
              const c = isi.isian[i];
              const w = waktu[i];
              if (!c || c.jenis !== "ukuran" || !w) continue;
              const kolom = KOLOM[c.bidang].kolom;
              const lama = stempel[kolom];
              if (lama === undefined || w.getTime() > Date.parse(lama)) {
                pasangNilai(ubah, c.bidang, c.nilai);
                stempel[kolom] = w.toISOString();
                berubah = true;
                hasilUkuran.set(kunciIsian(c), { status: "tersimpan", nilai: c.nilai });
              } else {
                hasilUkuran.set(kunciIsian(c), { status: "usang", nilai: nilaiDi(rekam, c.bidang) });
              }
            }
            if (berubah) {
              await tx
                .update(semesterRecords)
                .set({ ...ubah, fieldUpdatedAt: stempel, updatedBy: penggunaId, updatedAt: sql`now()` })
                .where(and(eq(semesterRecords.enrollmentId, enrollmentId), eq(semesterRecords.semesterId, isi.semesterId)));
            }
          }
        }

        /* 3b. Tumbuh kembang: satu upsert, polanya sama dengan ceklis (yang kalah dari server tidak kembali dari returning). */
        const hasilTumbuh = new Map<string, { status: "tersimpan" | "usang"; rating: RatingTumbuh | null }>();
        const indeksTumbuh = [...pemenang.values()].filter((i) => isi.isian[i]?.jenis === "tumbuh");
        if (indeksTumbuh.length > 0) {
          const nilai = indeksTumbuh.flatMap((i) => {
            const c = isi.isian[i];
            const w = waktu[i];
            if (!c || c.jenis !== "tumbuh" || !w) return [];
            return [
              {
                institutionId,
                enrollmentId: c.enrollmentId,
                semesterId: isi.semesterId,
                nodeId: c.nodeId,
                rating: c.rating,
                clientUpdatedAt: w,
                updatedBy: penggunaId,
              },
            ];
          });
          const kembali = await tx
            .insert(growthRatings)
            .values(nilai)
            .onConflictDoUpdate({
              target: [growthRatings.enrollmentId, growthRatings.semesterId, growthRatings.nodeId],
              set: {
                rating: sql`excluded.rating`,
                clientUpdatedAt: sql`excluded.client_updated_at`,
                updatedBy: sql`excluded.updated_by`,
                updatedAt: sql`now()`,
              },
              /* Ketat: nilai yang sama atau lebih baru di server tidak ditimpa. */
              setWhere: sql`${growthRatings.clientUpdatedAt} < excluded.client_updated_at`,
            })
            .returning({ enrollmentId: growthRatings.enrollmentId, nodeId: growthRatings.nodeId, rating: growthRatings.rating });
          for (const b of kembali) {
            hasilTumbuh.set("t|" + b.enrollmentId + "|" + b.nodeId, { status: "tersimpan", rating: keRating(b.rating) });
          }

          /* Yang tidak kembali dari returning berstatus "usang": bawa nilai yang ada di server. */
          const usang = nilai.filter((n) => !hasilTumbuh.has("t|" + n.enrollmentId + "|" + n.nodeId));
          if (usang.length > 0) {
            const baris = await tx
              .select({ enrollmentId: growthRatings.enrollmentId, nodeId: growthRatings.nodeId, rating: growthRatings.rating })
              .from(growthRatings)
              .where(
                and(
                  milikLembaga(institutionId, growthRatings.institutionId),
                  eq(growthRatings.semesterId, isi.semesterId),
                  inArray(growthRatings.enrollmentId, [...new Set(usang.map((n) => n.enrollmentId))]),
                  inArray(growthRatings.nodeId, [...new Set(usang.map((n) => n.nodeId))]),
                ),
              );
            const peta = new Map(baris.map((b) => [b.enrollmentId + "|" + b.nodeId, keRating(b.rating)]));
            for (const n of usang) {
              hasilTumbuh.set("t|" + n.enrollmentId + "|" + n.nodeId, {
                status: "usang",
                rating: peta.get(n.enrollmentId + "|" + n.nodeId) ?? null,
              });
            }
          }
        }

        const hasil: IsianHasil[] = isi.isian.map((c, i) => {
          const tolak = alasan[i] ?? null;
          if (c.jenis === "ukuran") {
            if (tolak !== null) {
              return { jenis: "ukuran", enrollmentId: c.enrollmentId, bidang: c.bidang, status: "ditolak", nilai: null, alasan: tolak };
            }
            const h = hasilUkuran.get(kunciIsian(c));
            return { jenis: "ukuran", enrollmentId: c.enrollmentId, bidang: c.bidang, status: h?.status ?? "usang", nilai: h?.nilai ?? null, alasan: null };
          }
          if (tolak !== null) {
            return { jenis: "tumbuh", enrollmentId: c.enrollmentId, nodeId: c.nodeId, status: "ditolak", rating: null, alasan: tolak };
          }
          const h = hasilTumbuh.get(kunciIsian(c));
          return { jenis: "tumbuh", enrollmentId: c.enrollmentId, nodeId: c.nodeId, status: h?.status ?? "usang", rating: h?.rating ?? null, alasan: null };
        });
        return { isian: hasil };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Baca data semester satu anak (G2, tab Data semester)
 * ------------------------------------------------------------------ */

export const SkemaBacaIsianSemesterAnak = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
});

export type InputBacaIsianSemesterAnak = z.infer<typeof SkemaBacaIsianSemesterAnak>;

export interface IsianSemesterAnak {
  /** false untuk anak keluar/lulus: isiannya tetap terbaca tetapi tidak bisa diubah */
  bisaDiubah: boolean;
  /** ukuran dan hari; hari tanpa baris = 0, ukuran tanpa baris = null */
  ukuran: Record<BidangUkuranSemester, number | null>;
  /** butir tumbuh kembang versi kurikulum kelas, urut buku, beserta nilainya (null = belum diisi) */
  butir: { id: string; kode: string; judul: string; rating: RatingTumbuh | null }[];
}

/**
 * Seluruh data semester satu anak di satu semester: dibaca SEKALI saat G2 dibuka, jadi pindah tab
 * tetap jalan tanpa sinyal (Rancangan L06-1 keputusan 13). `enrollmentId` harus pendaftaran anak
 * itu di kelas dan tahun ajaran ini; selain itu FORBIDDEN.
 */
export async function bacaIsianSemesterAnak(
  ctx: Konteks,
  input: InputBacaIsianSemesterAnak,
  db: BasisData = dbBawaan,
): Promise<Hasil<IsianSemesterAnak>> {
  return bungkus(async () => {
    const isi = SkemaBacaIsianSemesterAnak.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        const [enrollment] = await tx
          .select({ status: enrollments.status })
          .from(enrollments)
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.id, isi.enrollmentId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.academicYearId, kelas.academicYearId),
            ),
          );
        if (!enrollment) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

        const butir = await tx
          .select({ id: curriculumNodes.id, kode: curriculumNodes.code, judul: curriculumNodes.title })
          .from(curriculumNodes)
          .where(and(eq(curriculumNodes.versionId, kelas.curriculumVersionId), eq(curriculumNodes.kind, "growth_item")))
          .orderBy(asc(curriculumNodes.sortOrder));

        const [rekam] = await tx
          .select()
          .from(semesterRecords)
          .where(
            and(
              milikLembaga(institutionId, semesterRecords.institutionId),
              eq(semesterRecords.enrollmentId, isi.enrollmentId),
              eq(semesterRecords.semesterId, isi.semesterId),
            ),
          );
        const nilaiTumbuh = await tx
          .select({ nodeId: growthRatings.nodeId, rating: growthRatings.rating })
          .from(growthRatings)
          .where(
            and(
              milikLembaga(institutionId, growthRatings.institutionId),
              eq(growthRatings.enrollmentId, isi.enrollmentId),
              eq(growthRatings.semesterId, isi.semesterId),
            ),
          );
        const petaRating = new Map(nilaiTumbuh.map((n) => [n.nodeId, keRating(n.rating)]));

        return {
          bisaDiubah: enrollment.status === "aktif",
          ukuran: {
            berat: rekam?.weightKg ?? null,
            tinggi: rekam?.heightCm ?? null,
            kepala: rekam?.headCm ?? null,
            sakit: rekam?.sickDays ?? 0,
            izin: rekam?.permitDays ?? 0,
            tanpa_keterangan: rekam?.absentDays ?? 0,
          },
          butir: butir.map((b) => ({ ...b, rating: petaRating.get(b.id) ?? null })),
        };
      },
      db,
    );
  });
}
