// tujuan: apps/web/server/rls-isian-semester.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { enrollments, growthRatings, semesterRecords } from "@/db/schema";
import {
  buatAnakUji,
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatSimpulUji,
  buatTahunAjaranUji,
  dbPemilik,
  dbSiap,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { URL_DATABASE_APP } from "@/server/db";
import { denganLembaga } from "@/server/rls";

/**
 * Rancangan L06-1 misi 1: skema data semester dan tumbuh kembang.
 *
 * Dua hal diuji. RLS (migrasi 0011): konteks lembaga A tidak melihat atau menulis baris B, dan
 * tanpa konteks tidak ada baris yang terlihat. Batas kolom (migrasi 0010): 1080 cm HARUS muat,
 * karena contoh G2-D memperingatkan angka itu, bukan menolaknya.
 */

const poolApp = new Pool({ connectionString: URL_DATABASE_APP, max: 1 });
const dbApp = drizzle(poolApp, { schema });

/** Kode galat PostgreSQL dari rantai `cause`; undefined = perintahnya lolos. */
async function kodeGalatDb(aksi: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await aksi();
    return undefined;
  } catch (e) {
    let sebab: unknown = e;
    while (sebab && typeof sebab === "object") {
      const kode = (sebab as { code?: unknown }).code;
      if (typeof kode === "string" && /^[0-9A-Z]{5}$/.test(kode)) return kode;
      sebab = (sebab as { cause?: unknown }).cause;
    }
    throw e;
  }
}

interface Lembaga {
  id: string;
  enrollment: string;
  semester: string;
  butir: string;
  pengguna: string;
}

async function bangunLembaga(nama: string): Promise<Lembaga> {
  const id = await buatLembagaUji(nama);
  const tahun = await buatTahunAjaranUji(id);
  const kelas = await buatKelasUji(id, tahun.id);
  const butir = await buatSimpulUji(tahun.curriculumVersionId, null, "growth_item", "1", 1);
  return {
    id,
    enrollment: await buatAnakUji(id, kelas, tahun.id, `Anak ${nama}`),
    semester: tahun.semester[0] ?? "",
    butir,
    pengguna: await buatPengguna(),
  };
}

async function isiBaris(l: Lembaga): Promise<void> {
  await dbPemilik.insert(semesterRecords).values({
    institutionId: l.id,
    enrollmentId: l.enrollment,
    semesterId: l.semester,
    weightKg: 18.4,
    updatedBy: l.pengguna,
  });
  await dbPemilik.insert(growthRatings).values({
    institutionId: l.id,
    enrollmentId: l.enrollment,
    semesterId: l.semester,
    nodeId: l.butir,
    rating: "B",
    clientUpdatedAt: new Date("2026-10-01T08:00:00Z"),
    updatedBy: l.pengguna,
  });
}

describe.skipIf(!dbSiap)("skema data semester dan tumbuh kembang (L06-1 misi 1)", () => {
  let a: Lembaga;
  let b: Lembaga;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    a = await bangunLembaga("A");
    b = await bangunLembaga("B");
    await isiBaris(a);
    await isiBaris(b);
  });

  afterAll(async () => {
    await poolApp.end();
  });

  it("konteks A hanya melihat baris A di kedua tabel", async () => {
    const terlihat = await denganLembaga(
      a.id,
      async (tx) => ({
        ukuran: (await tx.select({ e: semesterRecords.enrollmentId }).from(semesterRecords)).map((r) => r.e),
        tumbuh: (await tx.select({ e: growthRatings.enrollmentId }).from(growthRatings)).map((r) => r.e),
      }),
      dbApp,
    );
    expect(terlihat).toEqual({ ukuran: [a.enrollment], tumbuh: [a.enrollment] });
  });

  it("tanpa konteks lembaga, erapor_app tidak melihat baris apa pun (gagal tertutup)", async () => {
    expect(await dbApp.select({ e: semesterRecords.enrollmentId }).from(semesterRecords)).toEqual([]);
    expect(await dbApp.select({ e: growthRatings.enrollmentId }).from(growthRatings)).toEqual([]);
  });

  it("baris B tidak bisa diubah atau dihapus dari konteks A, dan baris baru untuk B ditolak 42501", async () => {
    const hasil = await denganLembaga(
      a.id,
      async (tx) => ({
        ubah: await tx.update(semesterRecords).set({ sickDays: 9 }).where(eq(semesterRecords.enrollmentId, b.enrollment)).returning(),
        hapus: await tx.delete(growthRatings).where(eq(growthRatings.enrollmentId, b.enrollment)).returning(),
      }),
      dbApp,
    );
    expect(hasil).toEqual({ ubah: [], hapus: [] });

    const ukuranUntukB = await kodeGalatDb(() =>
      denganLembaga(
        a.id,
        (tx) => tx.insert(semesterRecords).values({ institutionId: b.id, enrollmentId: b.enrollment, semesterId: b.semester, updatedBy: a.pengguna }),
        dbApp,
      ),
    );
    expect(ukuranUntukB).toBe("42501");
    const tumbuhUntukB = await kodeGalatDb(() =>
      denganLembaga(
        a.id,
        (tx) =>
          tx.insert(growthRatings).values({
            institutionId: b.id,
            enrollmentId: b.enrollment,
            semesterId: b.semester,
            nodeId: b.butir,
            rating: "K",
            clientUpdatedAt: new Date(),
            updatedBy: a.pengguna,
          }),
        dbApp,
      ),
    );
    expect(tumbuhUntukB).toBe("42501");
  });

  it("erapor_app boleh menulis baris lembaganya sendiri", async () => {
    const diubah = await denganLembaga(
      a.id,
      (tx) =>
        tx.update(semesterRecords).set({ sickDays: 2 }).where(eq(semesterRecords.enrollmentId, a.enrollment)).returning({ hari: semesterRecords.sickDays }),
      dbApp,
    );
    expect(diubah).toEqual([{ hari: 2 }]);
  });

  it("tinggi 1080 cm dan berat 1840 muat di kolom (peringatan, bukan galat basis data)", async () => {
    const galat = await kodeGalatDb(() =>
      dbPemilik
        .update(semesterRecords)
        .set({ heightCm: 1080, headCm: 50, weightKg: 1840 })
        .where(eq(semesterRecords.enrollmentId, a.enrollment)),
    );
    expect(galat).toBeUndefined();
    const [baris] = await dbPemilik.select().from(semesterRecords).where(eq(semesterRecords.enrollmentId, a.enrollment));
    expect(baris?.heightCm).toBe(1080);
    expect(baris?.weightKg).toBe(1840);
  });

  it("batas keras kolom: angka meluap 22003, negatif dan hari di luar 0-366 ditolak 23514, K/C/B saja", async () => {
    const ubah = (nilai: Partial<typeof semesterRecords.$inferInsert>) =>
      kodeGalatDb(() => dbPemilik.update(semesterRecords).set(nilai).where(eq(semesterRecords.enrollmentId, a.enrollment)));
    expect(await ubah({ heightCm: 10000 })).toBe("22003");
    expect(await ubah({ heightCm: -1 })).toBe("23514");
    expect(await ubah({ sickDays: 367 })).toBe("23514");
    expect(await ubah({ absentDays: -1 })).toBe("23514");
    expect(await ubah({ sickDays: 366, heightCm: 9999.9 })).toBeUndefined();
    const rating = await kodeGalatDb(() =>
      dbPemilik.update(growthRatings).set({ rating: "X" }).where(eq(growthRatings.enrollmentId, a.enrollment)),
    );
    expect(rating).toBe("23514");
    const kosong = await kodeGalatDb(() =>
      dbPemilik.update(growthRatings).set({ rating: null }).where(eq(growthRatings.enrollmentId, a.enrollment)),
    );
    expect(kosong).toBeUndefined();
  });

  it("satu baris per anak dan semester (kunci utama), dan enrollment tidak bisa dihapus selagi ada isian (restrict)", async () => {
    const ganda = await kodeGalatDb(() =>
      dbPemilik.insert(semesterRecords).values({ institutionId: a.id, enrollmentId: a.enrollment, semesterId: a.semester, updatedBy: a.pengguna }),
    );
    expect(ganda).toBe("23505");
    const hapus = await kodeGalatDb(() => dbPemilik.delete(enrollments).where(eq(enrollments.id, a.enrollment)));
    expect(hapus).toBe("23503");
  });
});
