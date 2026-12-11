// tujuan: apps/web/server/layanan/isian-semester.test.ts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { classTeachers, growthRatings, semesterRecords } from "@/db/schema";
import {
  buatAnakUji,
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatSimpulUji,
  buatTahunAjaranUji,
  dbPemilik,
  dbSiap,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import type { Konteks } from "@/server/konteks";
import {
  bacaIsianSemesterAnak,
  simpanIsianSemester,
  type BidangUkuranSemester,
  type RatingTumbuh,
} from "@/server/layanan/isian-semester";

/**
 * Rancangan L06-1 misi 3 dan 4: simpan ukuran badan, ketidakhadiran, dan tumbuh kembang per
 * isian, serta baca semuanya untuk satu anak (PRD F08).
 * Layanan dipanggil TANPA argumen db (erapor_app, di bawah RLS); fixture lewat dbPemilik.
 */

interface Dunia {
  lembaga: string;
  kelas: string;
  kelasLain: string;
  semester1: string;
  semester2: string;
  semesterTahunLain: string;
  anak1: string;
  anak2: string;
  anakKeluar: string;
  anakKelasLain: string;
  butir1: string;
  butir2: string;
  butirVersiLain: string;
  bukanButir: string;
  guru: Konteks;
  guruKelasLain: Konteks;
  admin: Konteks;
  guruLembagaLain: Konteks;
}

async function bangunDunia(): Promise<Dunia> {
  const lembaga = await buatLembagaUji("A");
  const tahun = await buatTahunAjaranUji(lembaga);
  const tahunLain = await buatTahunAjaranUji(lembaga, "2027/2028");
  const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
  const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok A", "4-5");
  const guruId = await buatPengguna();
  await dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guruId, role: "wali" });
  const guruLainId = await buatPengguna();
  await dbPemilik.insert(classTeachers).values({ classId: kelasLain, userId: guruLainId, role: "wali" });

  const lembagaB = await buatLembagaUji("B");
  const kelasB = await buatKelasUji(lembagaB, (await buatTahunAjaranUji(lembagaB)).id);
  const guruBId = await buatPengguna();
  await dbPemilik.insert(classTeachers).values({ classId: kelasB, userId: guruBId, role: "wali" });

  const butir1 = await buatSimpulUji(tahun.curriculumVersionId, null, "growth_item", "1", 1);
  const butir2 = await buatSimpulUji(tahun.curriculumVersionId, null, "growth_item", "2", 2);
  const butirVersiLain = await buatSimpulUji(tahunLain.curriculumVersionId, null, "growth_item", "1", 1);
  const bukanButir = await buatSimpulUji(tahun.curriculumVersionId, null, "objective", "1", 1);

  const sebagai = (id: string, peran: "guru" | "admin", lembagaId: string, kelasGuru: string[]): Konteks =>
    konteksUji({
      pengguna: { id, email: id + "@example.invalid", nama: "Pengguna" },
      peran: [peran],
      institutionId: lembagaId,
      kelasGuru,
    });

  return {
    lembaga,
    kelas,
    kelasLain,
    semester1: tahun.semester[0] ?? "",
    semester2: tahun.semester[1] ?? "",
    semesterTahunLain: tahunLain.semester[0] ?? "",
    anak1: await buatAnakUji(lembaga, kelas, tahun.id, "Aisyah Putri"),
    anak2: await buatAnakUji(lembaga, kelas, tahun.id, "Bima Saputra"),
    anakKeluar: await buatAnakUji(lembaga, kelas, tahun.id, "Citra Lestari", "keluar"),
    anakKelasLain: await buatAnakUji(lembaga, kelasLain, tahun.id, "Dewi Anggraini"),
    butir1,
    butir2,
    butirVersiLain,
    bukanButir,
    guru: sebagai(guruId, "guru", lembaga, [kelas]),
    guruKelasLain: sebagai(guruLainId, "guru", lembaga, [kelasLain]),
    admin: sebagai(await buatPengguna(), "admin", lembaga, []),
    guruLembagaLain: sebagai(guruBId, "guru", lembagaB, [kelasB]),
  };
}

const t = (detik: number): string => new Date(Date.UTC(2026, 9, 1, 8, 0, detik)).toISOString();

describe.skipIf(!dbSiap)("layanan isian semester (L06-1 misi 3 dan 4)", () => {
  let d: Dunia;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    d = await bangunDunia();
  });

  const kirim = (
    bidang: BidangUkuranSemester,
    nilai: number | null,
    detik: number,
    opsi: { anak?: string; ctx?: Konteks; kelas?: string; semester?: string } = {},
  ) =>
    simpanIsianSemester(opsi.ctx ?? d.guru, {
      classId: opsi.kelas ?? d.kelas,
      semesterId: opsi.semester ?? d.semester1,
      isian: [{ jenis: "ukuran", enrollmentId: opsi.anak ?? d.anak1, bidang, nilai, clientUpdatedAt: t(detik) }],
    });

  const bacaBaris = async (anak: string) => {
    const [b] = await dbPemilik
      .select()
      .from(semesterRecords)
      .where(and(eq(semesterRecords.enrollmentId, anak), eq(semesterRecords.semesterId, d.semester1)));
    return b;
  };

  it("menyimpan ukuran; barisnya lahir dengan hari bawaan 0 dan stempel per bidang", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "berat", nilai: 18.4, clientUpdatedAt: t(1) },
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "tinggi", nilai: 108, clientUpdatedAt: t(2) },
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "kepala", nilai: 50, clientUpdatedAt: t(3) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => (h.jenis === "ukuran" ? [h.bidang, h.status, h.nilai] : null))).toEqual([
      ["berat", "tersimpan", 18.4],
      ["tinggi", "tersimpan", 108],
      ["kepala", "tersimpan", 50],
    ]);
    const baris = await bacaBaris(d.anak1);
    expect(baris).toMatchObject({ weightKg: 18.4, heightCm: 108, headCm: 50, sickDays: 0, permitDays: 0, absentDays: 0 });
    expect(baris?.fieldUpdatedAt).toEqual({ weight_kg: t(1), height_cm: t(2), head_cm: t(3) });
  });

  it("bidang BERBEDA dari kiriman tak berurutan sama-sama tersimpan (wali menimbang, pendamping mengisi hadir)", async () => {
    expect((await kirim("sakit", 2, 20)).ok).toBe(true);
    const berat = await kirim("berat", 18.4, 10);
    expect(berat.ok && berat.data.isian[0]?.status).toBe("tersimpan");
    const baris = await bacaBaris(d.anak1);
    expect(baris).toMatchObject({ sickDays: 2, weightKg: 18.4 });
  });

  it("bidang yang SAMA: terbaru menang; yang lebih lama atau sama berstatus usang dan membawa nilai server", async () => {
    await kirim("berat", 18, 10);
    await kirim("berat", 19, 20);
    const lama = await kirim("berat", 17, 15);
    expect(lama.ok && lama.data.isian[0]).toMatchObject({ status: "usang", nilai: 19, alasan: null });
    const sama = await kirim("berat", 16, 20);
    expect(sama.ok && sama.data.isian[0]).toMatchObject({ status: "usang", nilai: 19 });
    expect((await bacaBaris(d.anak1))?.weightKg).toBe(19);
  });

  it("mengosongkan menyimpan NULL, dan kiriman lama yang datang belakangan tidak menghidupkannya lagi", async () => {
    await kirim("tinggi", 108, 10);
    const kosong = await kirim("tinggi", null, 20);
    expect(kosong.ok && kosong.data.isian[0]).toMatchObject({ status: "tersimpan", nilai: null });
    expect((await bacaBaris(d.anak1))?.heightCm).toBeNull();
    const lama = await kirim("tinggi", 99, 15);
    expect(lama.ok && lama.data.isian[0]).toMatchObject({ status: "usang", nilai: null });
    expect((await bacaBaris(d.anak1))?.heightCm).toBeNull();
  });

  it("hari: bilangan bulat 0-366 tersimpan; 367, negatif, pecahan, dan kosong ditolak nilai_tidak_sah", async () => {
    const sah = await kirim("sakit", 366, 1);
    expect(sah.ok && sah.data.isian[0]?.status).toBe("tersimpan");
    for (const [nilai, detik] of [[367, 2], [-1, 3], [1.5, 4], [null, 5]] as const) {
      const h = await kirim("izin", nilai, detik);
      expect(h.ok && h.data.isian[0], String(nilai)).toMatchObject({ status: "ditolak", alasan: "nilai_tidak_sah", nilai: null });
    }
    expect(await bacaBaris(d.anak1)).toMatchObject({ sickDays: 366, permitDays: 0 });
  });

  it("angka: 1080 cm tersimpan (peringatan itu urusan layar); 10000, negatif, dan dua desimal ditolak tanpa galat basis data", async () => {
    const tinggi = await kirim("tinggi", 1080, 1);
    expect(tinggi.ok && tinggi.data.isian[0]).toMatchObject({ status: "tersimpan", nilai: 1080 });
    expect((await kirim("berat", 9999.9, 2)).ok).toBe(true);
    expect((await kirim("kepala", 0, 3)).ok).toBe(true);
    for (const [nilai, detik] of [[10000, 4], [-1, 5], [18.45, 6]] as const) {
      const h = await kirim("berat", nilai, detik);
      expect(h.ok && h.data.isian[0], String(nilai)).toMatchObject({ status: "ditolak", alasan: "nilai_tidak_sah" });
    }
    expect(await bacaBaris(d.anak1)).toMatchObject({ heightCm: 1080, weightKg: 9999.9, headCm: 0 });
  });

  it("anak keluar dan anak kelas lain ditolak per bidang; bidang lain di kiriman yang sama tetap tersimpan", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "ukuran", enrollmentId: d.anakKeluar, bidang: "berat", nilai: 15, clientUpdatedAt: t(1) },
        { jenis: "ukuran", enrollmentId: d.anakKelasLain, bidang: "berat", nilai: 15, clientUpdatedAt: t(1) },
        { jenis: "ukuran", enrollmentId: d.anak2, bidang: "berat", nilai: 16, clientUpdatedAt: t(1) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => [h.status, h.alasan])).toEqual([
      ["ditolak", "anak_tidak_aktif"],
      ["ditolak", "anak_bukan_kelas_ini"],
      ["tersimpan", null],
    ]);
    /* Yang ditolak tidak boleh meninggalkan baris kosong. */
    expect(await bacaBaris(d.anakKeluar)).toBeUndefined();
    expect(await bacaBaris(d.anakKelasLain)).toBeUndefined();
    expect((await bacaBaris(d.anak2))?.weightKg).toBe(16);
  });

  it("bidang kembar dalam satu kiriman: yang terbaru menang dan keduanya melaporkan hasil yang sama", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "berat", nilai: 17, clientUpdatedAt: t(30) },
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "berat", nilai: 18, clientUpdatedAt: t(10) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => (h.jenis === "ukuran" ? [h.status, h.nilai] : null))).toEqual([
      ["tersimpan", 17],
      ["tersimpan", 17],
    ]);
    expect((await bacaBaris(d.anak1))?.weightKg).toBe(17);
  });

  it("jam perangkat yang jauh di depan dipotong ke jam server", async () => {
    const depan = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [{ jenis: "ukuran", enrollmentId: d.anak1, bidang: "berat", nilai: 18, clientUpdatedAt: depan }],
    });
    expect(hasil.ok && hasil.data.isian[0]?.status).toBe("tersimpan");
    const stempel = (await bacaBaris(d.anak1))?.fieldUpdatedAt.weight_kg;
    expect(Date.parse(stempel ?? "")).toBeLessThanOrEqual(Date.now() + 1000);
  });

  it("semester tahun ajaran lain, bidang tak dikenal, dan lebih dari 200 isian ditolak VALIDATION", async () => {
    const lain = await kirim("berat", 18, 1, { semester: d.semesterTahunLain });
    expect(lain.ok ? "ok" : lain.code).toBe("VALIDATION");
    const asing = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [{ jenis: "ukuran", enrollmentId: d.anak1, bidang: "tinggi_badan" as BidangUkuranSemester, nilai: 1, clientUpdatedAt: t(1) }],
    });
    expect(asing.ok ? "ok" : asing.code).toBe("VALIDATION");
    const banyak = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: Array.from({ length: 201 }, () => ({ jenis: "ukuran" as const, enrollmentId: d.anak1, bidang: "berat" as const, nilai: 18, clientUpdatedAt: t(1) })),
    });
    expect(banyak.ok ? "ok" : banyak.code).toBe("VALIDATION");
    expect(await bacaBaris(d.anak1)).toBeUndefined();
  });

  it("guru bukan pengajar kelas itu, admin saja, dan guru lembaga lain ditolak FORBIDDEN", async () => {
    for (const ctx of [d.guruKelasLain, d.admin, d.guruLembagaLain]) {
      const h = await kirim("berat", 18, 1, { ctx });
      expect(h.ok ? "ok" : h.code).toBe("FORBIDDEN");
    }
    expect(await bacaBaris(d.anak1)).toBeUndefined();
  });

  /* ---------------------------------------------------------------- *
   * Tumbuh kembang (misi 4)
   * ---------------------------------------------------------------- */

  const kirimTumbuh = (
    nodeId: string,
    rating: RatingTumbuh | null,
    detik: number,
    opsi: { anak?: string; ctx?: Konteks } = {},
  ) =>
    simpanIsianSemester(opsi.ctx ?? d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [{ jenis: "tumbuh", enrollmentId: opsi.anak ?? d.anak1, nodeId, rating, clientUpdatedAt: t(detik) }],
    });

  const bacaRating = async (anak: string, nodeId: string) => {
    const [b] = await dbPemilik
      .select()
      .from(growthRatings)
      .where(and(eq(growthRatings.enrollmentId, anak), eq(growthRatings.semesterId, d.semester1), eq(growthRatings.nodeId, nodeId)));
    return b;
  };

  it("tumbuh kembang: K, C, B tersimpan per butir", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "tumbuh", enrollmentId: d.anak1, nodeId: d.butir1, rating: "B", clientUpdatedAt: t(1) },
        { jenis: "tumbuh", enrollmentId: d.anak1, nodeId: d.butir2, rating: "K", clientUpdatedAt: t(2) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => (h.jenis === "tumbuh" ? [h.status, h.rating] : null))).toEqual([
      ["tersimpan", "B"],
      ["tersimpan", "K"],
    ]);
    expect((await bacaRating(d.anak1, d.butir1))?.rating).toBe("B");
    expect((await bacaRating(d.anak1, d.butir2))?.rating).toBe("K");
  });

  it("tumbuh kembang: terbaru menang per butir; yang lebih lama usang dan membawa nilai server", async () => {
    await kirimTumbuh(d.butir1, "C", 10);
    await kirimTumbuh(d.butir1, "B", 20);
    const lama = await kirimTumbuh(d.butir1, "K", 15);
    expect(lama.ok && lama.data.isian[0]).toMatchObject({ jenis: "tumbuh", status: "usang", rating: "B", alasan: null });
    const sama = await kirimTumbuh(d.butir1, "K", 20);
    expect(sama.ok && sama.data.isian[0]?.status).toBe("usang");
    /* butir lain tidak terpengaruh stempel butir ini */
    const lain = await kirimTumbuh(d.butir2, "C", 5);
    expect(lain.ok && lain.data.isian[0]?.status).toBe("tersimpan");
  });

  it("tumbuh kembang: dikosongkan menyimpan NULL dan kiriman lama tidak menghidupkannya lagi", async () => {
    await kirimTumbuh(d.butir1, "B", 10);
    const kosong = await kirimTumbuh(d.butir1, null, 20);
    expect(kosong.ok && kosong.data.isian[0]).toMatchObject({ status: "tersimpan", rating: null });
    const lama = await kirimTumbuh(d.butir1, "C", 15);
    expect(lama.ok && lama.data.isian[0]).toMatchObject({ status: "usang", rating: null });
    expect((await bacaRating(d.anak1, d.butir1))?.rating).toBeNull();
  });

  it("tumbuh kembang: simpul bukan growth_item, butir versi kurikulum lain, dan id acak ditolak butir_tidak_dikenal", async () => {
    for (const node of [d.bukanButir, d.butirVersiLain, "7b1d9c0e-5a3f-4c8e-9b2a-1f0e6d4c3b2a"]) {
      const h = await kirimTumbuh(node, "B", 1);
      expect(h.ok && h.data.isian[0], node).toMatchObject({ status: "ditolak", alasan: "butir_tidak_dikenal", rating: null });
    }
    expect(await bacaRating(d.anak1, d.bukanButir)).toBeUndefined();
  });

  it("tumbuh kembang: nilai selain K, C, B ditolak VALIDATION untuk seluruh kiriman", async () => {
    const h = await kirimTumbuh(d.butir1, "BSH" as RatingTumbuh, 1);
    expect(h.ok ? "ok" : h.code).toBe("VALIDATION");
  });

  it("tumbuh kembang: anak keluar dan anak kelas lain ditolak per butir", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "tumbuh", enrollmentId: d.anakKeluar, nodeId: d.butir1, rating: "B", clientUpdatedAt: t(1) },
        { jenis: "tumbuh", enrollmentId: d.anakKelasLain, nodeId: d.butir1, rating: "B", clientUpdatedAt: t(1) },
        { jenis: "tumbuh", enrollmentId: d.anak2, nodeId: d.butir1, rating: "C", clientUpdatedAt: t(1) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => [h.status, h.alasan])).toEqual([
      ["ditolak", "anak_tidak_aktif"],
      ["ditolak", "anak_bukan_kelas_ini"],
      ["tersimpan", null],
    ]);
    expect(await bacaRating(d.anakKeluar, d.butir1)).toBeUndefined();
  });

  it("satu kiriman campuran ukuran dan tumbuh kembang: hasil mengikuti urutan kiriman", async () => {
    const hasil = await simpanIsianSemester(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      isian: [
        { jenis: "tumbuh", enrollmentId: d.anak1, nodeId: d.butir1, rating: "C", clientUpdatedAt: t(1) },
        { jenis: "ukuran", enrollmentId: d.anak1, bidang: "berat", nilai: 18.4, clientUpdatedAt: t(2) },
        { jenis: "tumbuh", enrollmentId: d.anak1, nodeId: d.butir1, rating: "B", clientUpdatedAt: t(3) },
      ],
    });
    expect(hasil.ok && hasil.data.isian.map((h) => h.jenis)).toEqual(["tumbuh", "ukuran", "tumbuh"]);
    expect(hasil.ok && hasil.data.isian.map((h) => h.status)).toEqual(["tersimpan", "tersimpan", "tersimpan"]);
    /* kembar: yang terbaru (B) menang dan keduanya melaporkan B */
    expect(hasil.ok && [hasil.data.isian[0], hasil.data.isian[2]].map((h) => (h?.jenis === "tumbuh" ? h.rating : null))).toEqual(["B", "B"]);
    expect((await bacaRating(d.anak1, d.butir1))?.rating).toBe("B");
    expect((await bacaBaris(d.anak1))?.weightKg).toBe(18.4);
  });

  it("tumbuh kembang: guru kelas lain, admin saja, dan guru lembaga lain ditolak FORBIDDEN", async () => {
    for (const ctx of [d.guruKelasLain, d.admin, d.guruLembagaLain]) {
      const h = await kirimTumbuh(d.butir1, "B", 1, { ctx });
      expect(h.ok ? "ok" : h.code).toBe("FORBIDDEN");
    }
    expect(await bacaRating(d.anak1, d.butir1)).toBeUndefined();
  });

  /* ---------------------------------------------------------------- *
   * Baca satu anak (misi 4)
   * ---------------------------------------------------------------- */

  const baca = (opsi: { anak?: string; ctx?: Konteks; kelas?: string; semester?: string } = {}) =>
    bacaIsianSemesterAnak(opsi.ctx ?? d.guru, {
      classId: opsi.kelas ?? d.kelas,
      enrollmentId: opsi.anak ?? d.anak1,
      semesterId: opsi.semester ?? d.semester1,
    });

  it("baca: anak tanpa data = ukuran kosong, hari 0, butir urut buku dengan nilai null", async () => {
    const hasil = await baca();
    expect(hasil.ok && hasil.data).toEqual({
      bisaDiubah: true,
      ukuran: { berat: null, tinggi: null, kepala: null, sakit: 0, izin: 0, tanpa_keterangan: 0 },
      butir: [
        { id: d.butir1, kode: "1", judul: "growth_item 1", rating: null },
        { id: d.butir2, kode: "2", judul: "growth_item 2", rating: null },
      ],
    });
  });

  it("baca: mengembalikan apa yang disimpan, hanya milik anak dan semester itu", async () => {
    await kirim("berat", 18.4, 1);
    await kirim("tinggi", 1080, 2);
    await kirim("sakit", 2, 3);
    await kirim("berat", 99, 4, { anak: d.anak2 });
    await kirimTumbuh(d.butir2, "C", 5);
    const hasil = await baca();
    expect(hasil.ok && hasil.data.ukuran).toEqual({ berat: 18.4, tinggi: 1080, kepala: null, sakit: 2, izin: 0, tanpa_keterangan: 0 });
    expect(hasil.ok && hasil.data.butir.map((b) => b.rating)).toEqual([null, "C"]);
    const semester2 = await baca({ semester: d.semester2 });
    expect(semester2.ok && semester2.data.ukuran.berat).toBeNull();
    expect(semester2.ok && semester2.data.butir.map((b) => b.rating)).toEqual([null, null]);
  });

  it("baca: anak keluar tetap terbaca tetapi bisaDiubah false", async () => {
    const hasil = await baca({ anak: d.anakKeluar });
    expect(hasil.ok && hasil.data.bisaDiubah).toBe(false);
  });

  it("baca: enrollment anak kelas lain, guru kelas lain, admin, dan lembaga lain ditolak FORBIDDEN; semester tahun lain VALIDATION", async () => {
    const anakLain = await baca({ anak: d.anakKelasLain });
    expect(anakLain.ok ? "ok" : anakLain.code).toBe("FORBIDDEN");
    for (const ctx of [d.guruKelasLain, d.admin, d.guruLembagaLain]) {
      const h = await baca({ ctx });
      expect(h.ok ? "ok" : h.code).toBe("FORBIDDEN");
    }
    const lain = await baca({ semester: d.semesterTahunLain });
    expect(lain.ok ? "ok" : lain.code).toBe("VALIDATION");
  });
});
