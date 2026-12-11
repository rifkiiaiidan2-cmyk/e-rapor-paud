import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import { HARI_MAKS, UKURAN_MAKS } from "@/lib/semester/angka";
import { enrollments, semesterRecords } from "@/db/schema";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { TEKS } from "@/messages/id";
import { kelasDanVersi, penggunaSesi, waktuKiriman, wajibSemesterTahunAjaran } from "./ceklis";

/**
 * Data semester anak: ukuran badan dan ketidakhadiran (PRD F08, Rancangan L06-1 misi 3).
 *
 * Satuan kirim = SATU BIDANG (berat, tinggi, kepala, sakit, izin, tanpa_keterangan), bukan satu
 * baris anak. Tiap bidang membawa `clientUpdatedAt` sendiri dan server menyimpan stempel
 * terakhirnya per bidang di `semester_records.field_updated_at`, jadi wali yang menimbang dan
 * pendamping yang mengisi kehadiran tidak saling menimpa walau kirimannya datang tidak berurutan
 * dari antrean tanpa sinyal. Aturan lainnya sama dengan ceklis (L05-1):
 *
 *  - perubahan terbaru per bidang menang, ketat: waktu yang sama atau lebih tua = "usang" dan
 *    hasilnya membawa nilai di server;
 *  - bidang yang DIKOSONGKAN menyimpan NULL dan tetap menyimpan stempelnya, supaya kiriman lama
 *    tidak menghidupkannya lagi (hari tidak pernah kosong: bawaan 0);
 *  - jam perangkat yang lebih dari 5 menit di depan jam server dipotong ke jam server;
 *  - anak yang bukan aktif di kelas ini ditolak per bidang; tidak ada audit per bidang.
 *
 * Hak: `ceklis.isi` (lingkup kelas), sama dengan ceklis. Koneksi: erapor_app di dalam
 * denganLembaga (RLS), tanpa dbPlatform.
 */

export const BIDANG_UKURAN = ["berat", "tinggi", "kepala", "sakit", "izin", "tanpa_keterangan"] as const;
export type BidangUkuranSemester = (typeof BIDANG_UKURAN)[number];

/** Kenapa satu bidang ditolak. Ditolak per bidang, bukan per kiriman. */
export type AlasanTolakIsian = "anak_tidak_aktif" | "anak_bukan_kelas_ini" | "nilai_tidak_sah";

export interface IsianUkuranHasil {
  jenis: "ukuran";
  enrollmentId: string;
  bidang: BidangUkuranSemester;
  status: "tersimpan" | "usang" | "ditolak";
  /** nilai yang berlaku di server SESUDAH kiriman ini; null untuk bidang kosong atau yang ditolak */
  nilai: number | null;
  alasan: AlasanTolakIsian | null;
}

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

const SkemaBidang = z
  .string()
  .refine((b): b is BidangUkuranSemester => (BIDANG_UKURAN as readonly string[]).includes(b), TEKS.galat.bidangIsianTidakSah);

export const SkemaSimpanIsianSemester = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
  isian: z
    .array(
      z.object({
        jenis: z.literal("ukuran"),
        enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
        bidang: SkemaBidang,
        nilai: z.number().nullable(),
        clientUpdatedAt: z.iso.datetime(TEKS.galat.waktuCeklisTidakSah),
      }),
    )
    .min(1, TEKS.galat.isianSemesterKosong)
    .max(BATAS.selCeklisPerKirim, TEKS.galat.isianSemesterTerlaluBanyak(BATAS.selCeklisPerKirim)),
});

export type InputSimpanIsianSemester = z.infer<typeof SkemaSimpanIsianSemester>;

function kunci(enrollmentId: string, bidang: BidangUkuranSemester): string {
  return enrollmentId + "|" + bidang;
}

/**
 * Menyimpan sekumpulan bidang ukuran/ketidakhadiran. Hasilnya per bidang, urutannya sama dengan
 * kiriman. Dua bidang kembar dalam satu kiriman: yang `clientUpdatedAt`-nya terbesar yang
 * diproses, dan keduanya melaporkan hasil yang sama.
 */
export async function simpanIsianSemester(
  ctx: Konteks,
  input: InputSimpanIsianSemester,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ isian: IsianUkuranHasil[] }>> {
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

        /* 1. Saring per bidang; simpan alasan penolakan menurut urutan masukan. */
        const alasan: (AlasanTolakIsian | null)[] = isi.isian.map((c) => {
          const e = petaEnrollment.get(c.enrollmentId);
          if (!e || e.classId !== isi.classId || e.academicYearId !== kelas.academicYearId) return "anak_bukan_kelas_ini";
          if (e.status !== "aktif") return "anak_tidak_aktif";
          if (!nilaiSah(c.bidang, c.nilai)) return "nilai_tidak_sah";
          return null;
        });

        /* 2. Waktu kiriman (dipotong bila jam perangkat terlalu maju) dan pemenang per bidang. */
        const waktu = isi.isian.map((c) => waktuKiriman(c.clientUpdatedAt, jamServer));
        const pemenang = new Map<string, number>();
        isi.isian.forEach((c, i) => {
          if (alasan[i] !== null) return;
          const k = kunci(c.enrollmentId, c.bidang);
          const sekarang = pemenang.get(k);
          const waktuBaru = waktu[i];
          const waktuLama = sekarang === undefined ? undefined : waktu[sekarang];
          if (sekarang === undefined || (waktuBaru !== undefined && waktuLama !== undefined && waktuBaru > waktuLama)) {
            pemenang.set(k, i);
          }
        });

        /* 3. Pastikan barisnya ada, kunci, lalu terapkan hanya bidang yang lebih baru dari stempelnya. */
        const hasilBidang = new Map<string, { status: "tersimpan" | "usang"; nilai: number | null }>();
        const perAnak = new Map<string, number[]>();
        for (const i of pemenang.values()) {
          const c = isi.isian[i];
          if (!c) continue;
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
              if (!c || !w) continue;
              const kolom = KOLOM[c.bidang].kolom;
              const lama = stempel[kolom];
              if (lama === undefined || w.getTime() > Date.parse(lama)) {
                pasangNilai(ubah, c.bidang, c.nilai);
                stempel[kolom] = w.toISOString();
                berubah = true;
                hasilBidang.set(kunci(enrollmentId, c.bidang), { status: "tersimpan", nilai: c.nilai });
              } else {
                hasilBidang.set(kunci(enrollmentId, c.bidang), { status: "usang", nilai: nilaiDi(rekam, c.bidang) });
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

        const hasil: IsianUkuranHasil[] = isi.isian.map((c, i) => {
          const tolak = alasan[i] ?? null;
          if (tolak !== null) {
            return { jenis: "ukuran", enrollmentId: c.enrollmentId, bidang: c.bidang, status: "ditolak", nilai: null, alasan: tolak };
          }
          const h = hasilBidang.get(kunci(c.enrollmentId, c.bidang));
          return {
            jenis: "ukuran",
            enrollmentId: c.enrollmentId,
            bidang: c.bidang,
            status: h?.status ?? "usang",
            nilai: h?.nilai ?? null,
            alasan: null,
          };
        });
        return { isian: hasil };
      },
      db,
    );
  });
}
