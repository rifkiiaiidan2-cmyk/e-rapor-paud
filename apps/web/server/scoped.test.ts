import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { academicYears, classes, curriculumVersions, enrollments, students } from "@/db/schema";
import { dbPemilik, dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { eq } from "drizzle-orm";
import { GalatAksi } from "@/server/galat";
import {
  kelasTerlihat,
  lembagaAktif,
  milikLembaga,
  wajibAnakTerlihat,
  wajibEnrollmentTerlihat,
  wajibKelasTerlihat,
} from "@/server/scoped";
import { organization, accessTokens } from "@/db/schema";

/**
 * Penyaring lembaga (scoped.ts). Aturan PRD: setiap kueri difilter dengan institution_id
 * DARI SESI, dan tidak boleh ada kueri lintas lembaga.
 *
 * Yang diuji: institution_id tidak pernah bisa kosong diam-diam, penyaring memakai nilai sesi,
 * guru tidak bisa menyentuh kelas yang bukan tugasnya, dan (butir tinjauan T-003) kelas milik
 * lembaga LAIN ditolak untuk SEMUA peran, termasuk admin dan kepala satuan.
 */

async function buatLembaga(nama: string): Promise<string> {
  const id = randomUUID();
  await dbPemilik.insert(organization).values({ id, name: nama, slug: "uji-" + id.slice(0, 8) });
  return id;
}

async function buatVersiKurikulum(): Promise<string> {
  const [versi] = await dbPemilik
    .insert(curriculumVersions)
    .values({ code: "uji-" + randomUUID().slice(0, 8), name: "Uji", versionNumber: Math.floor(Math.random() * 100000) })
    .returning({ id: curriculumVersions.id });
  if (!versi) throw new Error("versi kurikulum uji gagal dibuat");
  return versi.id;
}

let nomorTahun = 0;

async function buatTahunDanKelas(institutionId: string, namaKelas: string): Promise<string> {
  nomorTahun += 1;
  const [tahun] = await dbPemilik
    .insert(academicYears)
    .values({
      institutionId,
      /* nama tahun ajaran unik per lembaga, jadi tiap pemanggilan memakai nomor sendiri */
      name: `202${nomorTahun % 10}/202${(nomorTahun % 10) + 1}` + "x".repeat(Math.floor(nomorTahun / 10)),
      startsOn: "2026-07-01",
      endsOn: "2027-06-30",
      curriculumVersionId: await buatVersiKurikulum(),
    })
    .returning({ id: academicYears.id });
  if (!tahun) throw new Error("tahun ajaran uji gagal dibuat");
  const [kelas] = await dbPemilik
    .insert(classes)
    .values({ institutionId, academicYearId: tahun.id, name: namaKelas, ageGroup: "5-6" })
    .returning({ id: classes.id });
  if (!kelas) throw new Error("kelas uji gagal dibuat");
  return kelas.id;
}

describe("scoped: penyaring lembaga dari sesi", () => {
  it("mengembalikan institution_id sesi", () => {
    expect(lembagaAktif(konteksUji({ institutionId: "lembaga-a" }))).toBe("lembaga-a");
  });

  it("menolak jalan tanpa lembaga di sesi, bukan mengembalikan string kosong", () => {
    expect(() => lembagaAktif(konteksUji({ institutionId: null }))).toThrow(GalatAksi);
    try {
      lembagaAktif(konteksUji({ institutionId: null }));
    } catch (e) {
      expect((e as GalatAksi).galat.code).toBe("FORBIDDEN");
    }
  });

  it("penyaring memakai kolom dan nilai yang diberikan, bukan nilai lain", () => {
    const syarat = milikLembaga("lembaga-a", accessTokens.institutionId);
    /* SQL yang dihasilkan menyebut kolom institution_id dengan parameter bernilai lembaga sesi. */
    expect(syarat.queryChunks.length).toBeGreaterThan(0);
    const teks = JSON.stringify(syarat.queryChunks.map((c) => String((c as { value?: unknown }).value ?? "")));
    expect(teks).toContain("lembaga-a");
  });

  it("guru hanya melihat kelas yang ditugaskan", () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: "lembaga-a", kelasGuru: ["kelas-b"] });
    expect(kelasTerlihat(guru)).toEqual(["kelas-b"]);
  });
});

describe.skipIf(!dbSiap)("wajibKelasTerlihat: kepemilikan kelas (T-003)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("guru diterima untuk kelas tugasnya, ditolak untuk kelas lain di lembaganya", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelasA = await buatTahunDanKelas(lembaga, "Kelompok A");
    const kelasB = await buatTahunDanKelas(lembaga, "Kelompok B");

    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasA] });
    await expect(wajibKelasTerlihat(guru, kelasA)).resolves.toBeUndefined();

    await expect(wajibKelasTerlihat(guru, kelasB)).rejects.toThrow(GalatAksi);
    await expect(wajibKelasTerlihat(guru, kelasB)).rejects.toMatchObject({
      galat: { code: "FORBIDDEN", message: expect.stringContaining("bukan kelas yang ditugaskan") },
    });
  });

  it("admin dan kepala satuan menjangkau semua kelas lembaganya sendiri", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelas = await buatTahunDanKelas(lembaga, "Kelompok A");

    for (const peran of ["admin", "kepala_satuan"] as const) {
      const ctx = konteksUji({ peran: [peran], institutionId: lembaga, kelasGuru: [] });
      await expect(wajibKelasTerlihat(ctx, kelas)).resolves.toBeUndefined();
    }
  });

  it("kepala satuan lembaga A memakai classId lembaga B ditolak FORBIDDEN", async () => {
    const a = await buatLembaga("KB A");
    const b = await buatLembaga("KB B");
    const kelasB = await buatTahunDanKelas(b, "Kelompok B");

    const kepalaA = konteksUji({ peran: ["kepala_satuan"], institutionId: a, kelasGuru: [] });
    await expect(wajibKelasTerlihat(kepalaA, kelasB)).rejects.toMatchObject({
      galat: { code: "FORBIDDEN", message: expect.stringContaining("tidak ada di lembaga Anda") },
    });

    /* admin lembaga A juga tidak lolos, walau perannya menjangkau semua kelas */
    const adminA = konteksUji({ peran: ["admin"], institutionId: a, kelasGuru: [] });
    await expect(wajibKelasTerlihat(adminA, kelasB)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });

    /* guru lembaga B memang boleh membuka kelasnya sendiri */
    const guruB = konteksUji({ peran: ["guru"], institutionId: b, kelasGuru: [kelasB] });
    await expect(wajibKelasTerlihat(guruB, kelasB)).resolves.toBeUndefined();
  });

  it("classId yang bukan uuid atau tidak ada ditolak FORBIDDEN, bukan galat basis data", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga });

    await expect(wajibKelasTerlihat(kepala, "kelas-karangan")).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
    await expect(wajibKelasTerlihat(kepala, randomUUID())).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });

  it("sesi tanpa lembaga tidak bisa memeriksa kelas mana pun", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const kelas = await buatTahunDanKelas(lembaga, "Kelompok A");
    const tanpa = konteksUji({ peran: ["kepala_satuan"], institutionId: null });

    await expect(wajibKelasTerlihat(tanpa, kelas)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });
});

/** Satu tahun ajaran kosong (tanpa kelas) untuk lembaga tertentu. */
let nomorTahunAnak = 0;

async function buatTahunLembaga(institutionId: string): Promise<string> {
  nomorTahunAnak += 1;
  const [tahun] = await dbPemilik
    .insert(academicYears)
    .values({
      institutionId,
      name: `20${30 + nomorTahunAnak}/20${31 + nomorTahunAnak}`,
      startsOn: "2026-07-01",
      endsOn: "2027-06-30",
      curriculumVersionId: await buatVersiKurikulum(),
    })
    .returning({ id: academicYears.id });
  if (!tahun) throw new Error("tahun ajaran uji gagal dibuat");
  return tahun.id;
}

async function buatKelasDiTahun(institutionId: string, academicYearId: string, nama: string): Promise<string> {
  const [kelas] = await dbPemilik
    .insert(classes)
    .values({ institutionId, academicYearId, name: nama, ageGroup: "5-6" })
    .returning({ id: classes.id });
  if (!kelas) throw new Error("kelas uji gagal dibuat");
  return kelas.id;
}

/** enrollmentId milik anak tertentu (untuk menguji penjaga berbasis enrollmentId). */
async function leaseEnrollment(studentId: string): Promise<{ enrollmentId: string }> {
  const [baris] = await dbPemilik
    .select({ enrollmentId: enrollments.id })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));
  if (!baris) throw new Error("enrollment uji tidak ada");
  return baris;
}

/** Satu anak beserta enrollment-nya di kelas yang diberikan. */
async function buatAnakDiKelas(institutionId: string, classId: string, academicYearId: string, nama: string): Promise<string> {
  const [anak] = await dbPemilik
    .insert(students)
    .values({ institutionId, fullName: nama, nickname: nama, birthDate: "2021-04-12", sex: "P" })
    .returning({ id: students.id });
  if (!anak) throw new Error("anak uji gagal dibuat");
  await dbPemilik.insert(enrollments).values({
    institutionId,
    studentId: anak.id,
    classId,
    academicYearId,
    status: "aktif",
  });
  return anak.id;
}

describe.skipIf(!dbSiap)("wajibAnakTerlihat: identitas anak hanya untuk kelas yang ditugaskan (T-019)", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("guru kelas A membaca anak kelas B di lembaga yang sama ditolak FORBIDDEN", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const tahun = await buatTahunLembaga(lembaga);
    const kelasA = await buatKelasDiTahun(lembaga, tahun, "Kelompok A");
    const kelasB = await buatKelasDiTahun(lembaga, tahun, "Kelompok B");
    const anakB = await buatAnakDiKelas(lembaga, kelasB, tahun, "Bima Pratama");

    const guruA = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasA] });
    await expect(wajibAnakTerlihat(guruA, anakB)).rejects.toMatchObject({
      galat: { code: "FORBIDDEN", message: expect.stringContaining("tidak ada di kelas yang ditugaskan") },
    });
  });

  it("guru membaca anak kelasnya sendiri, juga dari tahun ajaran sebelumnya", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const tahunLama = await buatTahunLembaga(lembaga);
    const tahunBaru = await buatTahunLembaga(lembaga);
    const kelasLama = await buatKelasDiTahun(lembaga, tahunLama, "Kelompok A");
    const kelasBaru = await buatKelasDiTahun(lembaga, tahunBaru, "Kelompok A");
    const anak = await buatAnakDiKelas(lembaga, kelasLama, tahunLama, "Naura Zahira");

    /* guru mengampu KEDUA tahun ajaran: riwayat anak tetap terbaca */
    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasLama, kelasBaru] });
    await expect(wajibAnakTerlihat(guru, anak)).resolves.toBeUndefined();
  });

  it("kepala satuan dan admin membaca semua anak lembaganya, tetapi bukan anak lembaga lain", async () => {
    const a = await buatLembaga("KB A");
    const b = await buatLembaga("KB B");
    const tahunB = await buatTahunLembaga(b);
    const kelasB = await buatKelasDiTahun(b, tahunB, "Kelompok B");
    const anakB = await buatAnakDiKelas(b, kelasB, tahunB, "Bima Pratama");

    for (const peran of ["kepala_satuan", "admin"] as const) {
      const ctxB = konteksUji({ peran: [peran], institutionId: b, kelasGuru: [] });
      await expect(wajibAnakTerlihat(ctxB, anakB)).resolves.toBeUndefined();

      const ctxA = konteksUji({ peran: [peran], institutionId: a, kelasGuru: [] });
      await expect(wajibAnakTerlihat(ctxA, anakB)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
    }
  });

  it("guru tanpa penugasan kelas dan studentId karangan ditolak FORBIDDEN", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const tahun = await buatTahunLembaga(lembaga);
    const kelas = await buatKelasDiTahun(lembaga, tahun, "Kelompok A");
    const anak = await buatAnakDiKelas(lembaga, kelas, tahun, "Naura Zahira");

    const guru = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [] });
    await expect(wajibAnakTerlihat(guru, anak)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });

    const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga });
    await expect(wajibAnakTerlihat(kepala, "anak-karangan")).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
    await expect(wajibAnakTerlihat(kepala, randomUUID())).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });

  it("wajibEnrollmentTerlihat memakai aturan yang sama lewat enrollmentId", async () => {
    const lembaga = await buatLembaga("KB Tunas Melati");
    const tahun = await buatTahunLembaga(lembaga);
    const kelasA = await buatKelasDiTahun(lembaga, tahun, "Kelompok A");
    const kelasB = await buatKelasDiTahun(lembaga, tahun, "Kelompok B");
    const anakB = await buatAnakDiKelas(lembaga, kelasB, tahun, "Bima Pratama");
    const enrollmentB = (await leaseEnrollment(anakB)).enrollmentId;
    const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: lembaga });

    await expect(wajibEnrollmentTerlihat(kepala, enrollmentB)).resolves.toMatchObject({
      studentId: anakB,
      classId: kelasB,
    });

    const guruA = konteksUji({ peran: ["guru"], institutionId: lembaga, kelasGuru: [kelasA] });
    await expect(wajibEnrollmentTerlihat(guruA, enrollmentB)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });

    /* enrollmentId karangan dan milik lembaga lain dijawab FORBIDDEN yang sama */
    await expect(wajibEnrollmentTerlihat(kepala, randomUUID())).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
    const lembagaLain = await buatLembaga("KB Lain");
    const kepalaLain = konteksUji({ peran: ["kepala_satuan"], institutionId: lembagaLain });
    await expect(wajibEnrollmentTerlihat(kepalaLain, enrollmentB)).rejects.toMatchObject({ galat: { code: "FORBIDDEN" } });
  });
});
