// tujuan: apps/web/server/layanan/ceklis.test.ts
import { randomUUID } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditLogs, checklistEntries, classTeachers, curriculumNodes, enrollments, students } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  dbPemilik,
  dbSiap,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import type { Konteks } from "@/server/konteks";
import {
  bacaCeklisAnak,
  bacaCeklisAnakDiKelas,
  bacaMatriksCeklis,
  bacaPetaCeklis,
  bacaRingkasCeklisKelas,
  catatIsiKosongSM,
  simpanSelCeklis,
} from "@/server/layanan/ceklis";

/**
 * Rancangan L05-1: simpan dan baca ceklis TP (PRD F05, F06; Spesifikasi teknis bagian Ceklis).
 * Layanan dipanggil TANPA argumen db (erapor_app, di bawah RLS); fixture lewat dbPemilik.
 */

interface Dunia {
  lembaga: string;
  kelas: string;
  kelasLain: string;
  semester1: string;
  semesterTahunLain: string;
  subelemen: string;
  tp1: string;
  tp2: string;
  tpVersiLain: string;
  dim1: string; // dimensi kokurikuler (akar, kind dimension), L06-2
  dim2: string;
  dimVersiLain: string;
  butirTumbuh: string; // growth_item: bukan sel ceklis
  anak1: string; // enrollment aktif
  anak2: string; // enrollment aktif
  anakKeluar: string; // enrollment keluar
  anakKelasLain: string; // enrollment aktif di kelasLain
  guru: Konteks;
}

async function nodeUji(versionId: string, parentId: string | null, kind: string, code: string, sortOrder: number): Promise<string> {
  const [n] = await dbPemilik
    .insert(curriculumNodes)
    .values({ versionId, parentId, kind, code, title: `${kind} ${code}`, sortOrder })
    .returning({ id: curriculumNodes.id });
  if (!n) throw new Error("node uji gagal dibuat");
  return n.id;
}

async function anakUji(lembaga: string, kelas: string, tahun: string, nama: string, status: "aktif" | "keluar"): Promise<string> {
  const [s] = await dbPemilik
    .insert(students)
    .values({ institutionId: lembaga, fullName: nama, nickname: nama.split(" ")[0] ?? nama, birthDate: "2021-01-01", sex: "P" })
    .returning({ id: students.id });
  if (!s) throw new Error("anak uji gagal dibuat");
  const [e] = await dbPemilik
    .insert(enrollments)
    .values({ institutionId: lembaga, studentId: s.id, classId: kelas, academicYearId: tahun, status })
    .returning({ id: enrollments.id });
  if (!e) throw new Error("enrollment uji gagal dibuat");
  return e.id;
}

async function bangunDunia(): Promise<Dunia> {
  const lembaga = await buatLembagaUji("A");
  const tahun = await buatTahunAjaranUji(lembaga);
  const tahunLain = await buatTahunAjaranUji(lembaga, "2027/2028");
  const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
  const kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok A", "4-5");
  const guruId = await buatPengguna();
  await dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guruId, role: "wali" });

  const elemen = await nodeUji(tahun.curriculumVersionId, null, "element", "1", 1);
  const capaian = await nodeUji(tahun.curriculumVersionId, elemen, "outcome", "A", 1);
  const subelemen = await nodeUji(tahun.curriculumVersionId, capaian, "subelement", "1.A.1", 1);
  const tp1 = await nodeUji(tahun.curriculumVersionId, subelemen, "objective", "1", 1);
  const tp2 = await nodeUji(tahun.curriculumVersionId, subelemen, "objective", "2", 2);
  const elemenLain = await nodeUji(tahun.curriculumVersionId, null, "element", "2", 2);
  const capaianLain = await nodeUji(tahun.curriculumVersionId, elemenLain, "outcome", "A", 1);
  const subLain = await nodeUji(tahun.curriculumVersionId, capaianLain, "subelement", "2.A.1", 1);
  await nodeUji(tahun.curriculumVersionId, subLain, "objective", "1", 1);
  const tpVersiLain = await nodeUji(tahunLain.curriculumVersionId, null, "objective", "X", 1);
  const dim1 = await nodeUji(tahun.curriculumVersionId, null, "dimension", "1", 1);
  const dim2 = await nodeUji(tahun.curriculumVersionId, null, "dimension", "2", 2);
  const dimVersiLain = await nodeUji(tahunLain.curriculumVersionId, null, "dimension", "1", 1);
  const butirTumbuh = await nodeUji(tahun.curriculumVersionId, null, "growth_item", "1", 1);

  return {
    lembaga,
    kelas,
    kelasLain,
    semester1: tahun.semester[0] ?? "",
    semesterTahunLain: tahunLain.semester[0] ?? "",
    subelemen,
    tp1,
    tp2,
    tpVersiLain,
    dim1,
    dim2,
    dimVersiLain,
    butirTumbuh,
    anak1: await anakUji(lembaga, kelas, tahun.id, "Aisyah Putri", "aktif"),
    anak2: await anakUji(lembaga, kelas, tahun.id, "Bima Saputra", "aktif"),
    anakKeluar: await anakUji(lembaga, kelas, tahun.id, "Citra Lestari", "keluar"),
    anakKelasLain: await anakUji(lembaga, kelasLain, tahun.id, "Dewi Anggraini", "aktif"),
    guru: konteksUji({
      pengguna: { id: guruId, email: "guru@example.invalid", nama: "Guru" },
      peran: ["guru"],
      institutionId: lembaga,
      kelasGuru: [kelas],
    }),
  };
}

const t = (detik: number): string => new Date(Date.UTC(2026, 9, 1, 8, 0, detik)).toISOString();

/** Semua angka yang menyebut TP (G1, peta G3, persen G2, matriks G3), untuk dibandingkan sebelum dan sesudah sel dimensi. */
async function hitunganTp(d: Dunia) {
  const dasar = { classId: d.kelas, semesterId: d.semester1 };
  const ringkas = await bacaRingkasCeklisKelas(d.guru, dasar);
  const peta = await bacaPetaCeklis(d.guru, dasar);
  const anak = await bacaCeklisAnak(d.guru, { enrollmentId: d.anak1, semesterId: d.semester1 });
  const matriks = await bacaMatriksCeklis(d.guru, { ...dasar, subelementId: d.subelemen });
  if (!ringkas.ok || !peta.ok || !anak.ok || !matriks.ok) throw new Error("pembacaan ceklis gagal");
  return {
    ringkas: ringkas.data.anak.map((a) => [a.enrollmentId, a.terisi]),
    kosong: peta.data.elemen.flatMap((e) => e.subelemen.flatMap((s) => s.tp.map((tp) => [tp.id, tp.kosong]))),
    persen: anak.data.elemen.map((e) => [e.kode, e.persen]),
    sel: matriks.data.sel,
  };
}

describe.skipIf(!dbSiap)("layanan ceklis (L05-1)", () => {
  let d: Dunia;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    d = await bangunDunia();
  });

  it("guru kelas menyimpan sel lalu membacanya lagi di matriks sub-elemen", async () => {
    const simpan = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak2, nodeId: d.tp2, level: "SM", clientUpdatedAt: t(1) },
      ],
    });
    expect(simpan.ok && simpan.data.sel.map((s) => s.status)).toEqual(["tersimpan", "tersimpan"]);

    const matriks = await bacaMatriksCeklis(d.guru, { classId: d.kelas, semesterId: d.semester1, subelementId: d.subelemen });
    expect(matriks.ok).toBe(true);
    if (!matriks.ok) return;
    expect(matriks.data.tp.map((x) => x.id)).toEqual([d.tp1, d.tp2]);
    expect(matriks.data.anak.map((a) => a.enrollmentId)).toEqual([d.anak1, d.anak2]);
    expect(matriks.data.sel).toEqual(
      expect.arrayContaining([
        { enrollmentId: d.anak1, nodeId: d.tp1, level: "K" },
        { enrollmentId: d.anak2, nodeId: d.tp2, level: "SM" },
      ]),
    );
    expect(matriks.data.sel).toHaveLength(2);
  });

  it("perubahan terakhir menang menurut clientUpdatedAt; kiriman yang lebih lama berstatus usang", async () => {
    const kirim = (level: "KM" | "SM" | "K" | null, detik: number) =>
      simpanSelCeklis(d.guru, {
        classId: d.kelas,
        semesterId: d.semester1,
        sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level, clientUpdatedAt: t(detik) }],
      });
    await kirim("SM", 10);
    await kirim("K", 20);
    const lama = await kirim("KM", 15);
    expect(lama.ok && lama.data.sel[0]).toEqual({ enrollmentId: d.anak1, nodeId: d.tp1, status: "usang", level: "K", alasan: null });
    const sama = await kirim("KM", 20);
    expect(sama.ok && sama.data.sel[0]?.status).toBe("usang");
  });

  it("mengosongkan sel menyimpan penanda kosong, jadi kiriman lama yang datang belakangan tidak menghidupkannya lagi", async () => {
    const kirim = (level: "KM" | "SM" | "K" | null, detik: number) =>
      simpanSelCeklis(d.guru, {
        classId: d.kelas,
        semesterId: d.semester1,
        sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level, clientUpdatedAt: t(detik) }],
      });
    await kirim("SM", 10);
    const kosong = await kirim(null, 30);
    expect(kosong.ok && kosong.data.sel[0]).toEqual({ enrollmentId: d.anak1, nodeId: d.tp1, status: "tersimpan", level: null, alasan: null });
    const telat = await kirim("K", 20);
    expect(telat.ok && telat.data.sel[0]?.status).toBe("usang");
    const matriks = await bacaMatriksCeklis(d.guru, { classId: d.kelas, semesterId: d.semester1, subelementId: d.subelemen });
    expect(matriks.ok && matriks.data.sel).toEqual([]);
  });

  it("jam perangkat yang terlalu maju dipotong ke jam server", async () => {
    const besok = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "SM", clientUpdatedAt: besok }],
    });
    const sebentarLagi = new Date(Date.now() + 1000).toISOString();
    const susulan = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: sebentarLagi }],
    });
    expect(susulan.ok && susulan.data.sel[0]?.status).toBe("tersimpan");
  });

  it("sel ditolak per sel: anak keluar, anak kelas lain, node bukan TP, TP versi kurikulum lain", async () => {
    const hasil = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anakKeluar, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anakKelasLain, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak1, nodeId: d.subelemen, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak1, nodeId: d.tpVersiLain, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak2, nodeId: d.tp1, level: "KM", clientUpdatedAt: t(1) },
      ],
    });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.sel.map((s) => [s.status, s.alasan])).toEqual([
      ["ditolak", "anak_tidak_aktif"],
      ["ditolak", "anak_bukan_kelas_ini"],
      ["ditolak", "tp_tidak_dikenal"],
      ["ditolak", "tp_tidak_dikenal"],
      ["tersimpan", null],
    ]);
  });

  it("matriks hanya memuat anak aktif kelas itu", async () => {
    const matriks = await bacaMatriksCeklis(d.guru, { classId: d.kelas, semesterId: d.semester1, subelementId: d.subelemen });
    expect(matriks.ok && matriks.data.anak.map((a) => a.nama)).toEqual(["Aisyah Putri", "Bima Saputra"]);
  });

  it("semester dari tahun ajaran lain ditolak VALIDATION untuk seluruh kiriman", async () => {
    const hasil = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semesterTahunLain,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) }],
    });
    expect(hasil.ok ? "ok" : hasil.code).toBe("VALIDATION");
  });

  it("lebih dari 200 sel dalam satu kiriman ditolak VALIDATION", async () => {
    const sel = Array.from({ length: 201 }, (_, i) => ({ enrollmentId: d.anak1, nodeId: d.tp1, level: "K" as const, clientUpdatedAt: t(i % 60) }));
    const hasil = await simpanSelCeklis(d.guru, { classId: d.kelas, semesterId: d.semester1, sel });
    expect(hasil.ok ? "ok" : hasil.code).toBe("VALIDATION");
  });

  it("guru yang bukan pengajar kelas itu, admin saja, dan guru lembaga lain ditolak FORBIDDEN", async () => {
    const input = {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "K" as const, clientUpdatedAt: t(1) }],
    };
    const bukanPengajar = { ...d.guru, kelasGuru: [d.kelasLain] };
    const adminSaja = { ...d.guru, peran: ["admin" as const], kelasGuru: [] };
    const lembagaB = await buatLembagaUji("B");
    const guruLembagaB = { ...d.guru, institutionId: lembagaB };
    for (const ctx of [bukanPengajar, adminSaja, guruLembagaB]) {
      const simpan = await simpanSelCeklis(ctx, input);
      expect(simpan.ok ? "ok" : simpan.code).toBe("FORBIDDEN");
      const baca = await bacaMatriksCeklis(ctx, { classId: d.kelas, semesterId: d.semester1, subelementId: d.subelemen });
      expect(baca.ok ? "ok" : baca.code).toBe("FORBIDDEN");
    }
  });

  it("ceklis per anak: persen terisi per elemen dibulatkan ke bawah, anak keluar hanya bisa dibaca", async () => {
    await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "SM", clientUpdatedAt: t(1) }],
    });
    const anak = await bacaCeklisAnak(d.guru, { enrollmentId: d.anak1, semesterId: d.semester1 });
    expect(anak.ok).toBe(true);
    if (!anak.ok) return;
    expect(anak.data.bisaDiubah).toBe(true);
    expect(anak.data.elemen.map((e) => [e.kode, e.persen])).toEqual([
      ["1", 50],
      ["2", 0],
    ]);
    /* T-051: kode capaian ikut, supaya G2 bisa menulis "A.I" seperti G3 (pola PetaCeklis). */
    expect(anak.data.elemen[0]?.subelemen[0]?.kodeCapaian).toBe("A");
    const tp = anak.data.elemen[0]?.subelemen[0]?.tp ?? [];
    expect(tp.map((x) => [x.id, x.level])).toEqual([
      [d.tp1, "SM"],
      [d.tp2, null],
    ]);

    const keluar = await bacaCeklisAnak(d.guru, { enrollmentId: d.anakKeluar, semesterId: d.semester1 });
    expect(keluar.ok && keluar.data.bisaDiubah).toBe(false);
  });

  /*
   * Butir tinjauan T-043b: penjaga kepemilikan kelas benar-benar diuji. Laporan 029 mencatat
   * bahwa menghapus wajibKelasTerlihat dari simpanSelCeklis tidak menggagalkan tes mana pun.
   * Dua kasus di bawah menutup celah itu: kepala satuan LEMBAGA LAIN memakai classId kelas
   * lembaga ini (authorize meloloskan perannya karena kepala satuan menjangkau semua kelas), dan
   * classId yang tidak ada sama sekali.
   */
  /*
   * Rancangan L05-6 misi 1: ringkasan G1. Anak keluar tidak ikut, sel yang dikosongkan lagi
   * (level NULL) tidak terhitung, dan penyebutnya = seluruh TP versi kurikulum kelas (3 di dunia uji:
   * tp1, tp2, dan TP di sub-elemen elemen kedua).
   */
  it("ringkas ceklis kelas: TP terisi per anak aktif, sel yang dikosongkan tidak terhitung", async () => {
    await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak1, nodeId: d.tp2, level: "SM", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak2, nodeId: d.tp1, level: "KM", clientUpdatedAt: t(1) },
        { enrollmentId: d.anakKeluar, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
      ],
    });
    await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak2, nodeId: d.tp1, level: null, clientUpdatedAt: t(2) }],
    });

    const ringkas = await bacaRingkasCeklisKelas(d.guru, { classId: d.kelas, semesterId: d.semester1 });
    expect(ringkas.ok).toBe(true);
    if (!ringkas.ok) return;
    expect(ringkas.data.jumlahTp).toBe(3);
    expect(ringkas.data.anak.map((a) => [a.enrollmentId, a.nama, a.terisi])).toEqual([
      [d.anak1, "Aisyah Putri", 2],
      [d.anak2, "Bima Saputra", 0],
    ]);
  });

  it("catat isi kosong SM menulis audit; TP versi lain ditolak, guru kelas lain FORBIDDEN", async () => {
    const isi = await catatIsiKosongSM(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      nodeId: d.tp1,
      jumlah: 2,
      urungkan: false,
    });
    expect(isi.ok).toBe(true);
    const urung = await catatIsiKosongSM(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      nodeId: d.tp1,
      jumlah: 2,
      urungkan: true,
    });
    expect(urung.ok).toBe(true);

    const log = await dbPemilik
      .select({ action: auditLogs.action, entityId: auditLogs.entityId, data: auditLogs.data })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, d.kelas));
    expect(log.map((l) => l.action).sort()).toEqual(["checklist.fill_empty_sm", "checklist.undo_fill_empty_sm"]);
    expect(log[0]?.data).toEqual({ semesterId: d.semester1, nodeId: d.tp1, jumlah: 2 });

    const versiLain = await catatIsiKosongSM(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      nodeId: d.tpVersiLain,
      jumlah: 1,
      urungkan: false,
    });
    expect(versiLain.ok ? "ok" : versiLain.code).toBe("VALIDATION");

    const bukanPengajar = { ...d.guru, kelasGuru: [d.kelasLain] };
    const catat = await catatIsiKosongSM(bukanPengajar, {
      classId: d.kelas,
      semesterId: d.semester1,
      nodeId: d.tp1,
      jumlah: 1,
      urungkan: false,
    });
    expect(catat.ok ? "ok" : catat.code).toBe("FORBIDDEN");
    const ringkas = await bacaRingkasCeklisKelas(bukanPengajar, { classId: d.kelas, semesterId: d.semester1 });
    expect(ringkas.ok ? "ok" : ringkas.code).toBe("FORBIDDEN");
  });

  /*
   * Rancangan L06-2 butir 3 dan 4: dimensi kokurikuler memakai tabel dan jalur simpan yang sama
   * dengan TP, tetapi hanya simpul kind dimension (versi kurikulum kelas itu) yang sah.
   */
  it("dimensi kokurikuler tersimpan; growth_item, dimensi versi lain, dan anak keluar ditolak per sel", async () => {
    const hasil = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anak1, nodeId: d.dim1, level: "SM", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak1, nodeId: d.butirTumbuh, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak1, nodeId: d.dimVersiLain, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anakKeluar, nodeId: d.dim1, level: "K", clientUpdatedAt: t(1) },
      ],
    });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.sel.map((s) => [s.status, s.alasan])).toEqual([
      ["tersimpan", null],
      ["ditolak", "tp_tidak_dikenal"],
      ["ditolak", "tp_tidak_dikenal"],
      ["ditolak", "anak_tidak_aktif"],
    ]);
    const baris = await dbPemilik.select({ nodeId: checklistEntries.nodeId }).from(checklistEntries).where(eq(checklistEntries.institutionId, d.lembaga));
    expect(baris.map((x) => x.nodeId)).toEqual([d.dim1]);
  });

  it("dimensi: perubahan terakhir menang, dikosongkan menyimpan penanda kosong seperti TP", async () => {
    const kirim = async (level: "KM" | "SM" | "K" | null, detik: number) => {
      const hasil = await simpanSelCeklis(d.guru, {
        classId: d.kelas,
        semesterId: d.semester1,
        sel: [{ enrollmentId: d.anak1, nodeId: d.dim1, level, clientUpdatedAt: t(detik) }],
      });
      if (!hasil.ok) throw new Error(hasil.message);
      return hasil.data.sel[0];
    };
    expect(await kirim("SM", 5)).toMatchObject({ status: "tersimpan", level: "SM" });
    expect(await kirim("K", 3)).toMatchObject({ status: "usang", level: "SM" });
    expect(await kirim(null, 9)).toMatchObject({ status: "tersimpan", level: null });
    expect(await kirim("KM", 7)).toMatchObject({ status: "usang", level: null });
  });

  it("sel dimensi TIDAK mengubah hitungan TP: G1, peta G3, persen G2, matriks; hanya membaca kokurikuler anak", async () => {
    await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) },
        { enrollmentId: d.anak2, nodeId: d.tp2, level: "SM", clientUpdatedAt: t(1) },
      ],
    });
    const sebelum = await hitunganTp(d);
    expect(sebelum.ringkas).toEqual([
      [d.anak1, 1],
      [d.anak2, 1],
    ]);

    const simpan = await simpanSelCeklis(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      sel: [
        { enrollmentId: d.anak1, nodeId: d.dim1, level: "SM", clientUpdatedAt: t(2) },
        { enrollmentId: d.anak1, nodeId: d.dim2, level: "K", clientUpdatedAt: t(2) },
        { enrollmentId: d.anak2, nodeId: d.dim1, level: "KM", clientUpdatedAt: t(2) },
        { enrollmentId: d.anak2, nodeId: d.dim2, level: "KM", clientUpdatedAt: t(2) },
      ],
    });
    expect(simpan.ok && simpan.data.sel.every((s) => s.status === "tersimpan")).toBe(true);
    expect(await hitunganTp(d)).toEqual(sebelum);

    /* Yang berubah hanya daftar kokurikuler, urut sort_order, juga lewat pembaca G2. */
    const anak = await bacaCeklisAnak(d.guru, { enrollmentId: d.anak1, semesterId: d.semester1 });
    expect(anak.ok && anak.data.kokurikuler.map((x) => [x.id, x.kode, x.level])).toEqual([
      [d.dim1, "1", "SM"],
      [d.dim2, "2", "K"],
    ]);
    const [anakDb] = await dbPemilik.select({ studentId: enrollments.studentId }).from(enrollments).where(eq(enrollments.id, d.anak1));
    const diKelas = await bacaCeklisAnakDiKelas(d.guru, { classId: d.kelas, studentId: anakDb?.studentId ?? "", semesterId: d.semester1 });
    expect(diKelas.ok && diKelas.data.kokurikuler.map((x) => x.level)).toEqual(["SM", "K"]);
    /* Anak keluar tetap terbaca (kosong), tanpa melempar. */
    const keluar = await bacaCeklisAnak(d.guru, { enrollmentId: d.anakKeluar, semesterId: d.semester1 });
    expect(keluar.ok && keluar.data.kokurikuler.map((x) => x.level)).toEqual([null, null]);

    /* "Isi kosong dengan SM" hanya untuk TP: simpul dimensi ditolak VALIDATION. */
    const isiKosong = await catatIsiKosongSM(d.guru, {
      classId: d.kelas,
      semesterId: d.semester1,
      nodeId: d.dim1,
      jumlah: 1,
      urungkan: false,
    });
    expect(isiKosong.ok ? "ok" : isiKosong.code).toBe("VALIDATION");
  });

  it("kepala satuan lembaga lain dan classId acak ditolak FORBIDDEN (T-043b)", async () => {
    const lembagaB = await buatLembagaUji("B");
    const kepalaB = konteksUji({
      pengguna: { id: await buatPengguna(), email: "kepala-b@example.invalid", nama: "Kepala B" },
      peran: ["kepala_satuan"],
      institutionId: lembagaB,
    });
    const acak = randomUUID();
    const sel = [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "K" as const, clientUpdatedAt: t(1) }];

    for (const classId of [d.kelas, acak]) {
      const simpan = await simpanSelCeklis(kepalaB, { classId, semesterId: d.semester1, sel });
      expect(simpan.ok ? "ok" : simpan.code).toBe("FORBIDDEN");
      const baca = await bacaMatriksCeklis(kepalaB, { classId, semesterId: d.semester1, subelementId: d.subelemen });
      expect(baca.ok ? "ok" : baca.code).toBe("FORBIDDEN");
    }

    /* Tidak ada yang tersimpan: penolakan terjadi sebelum transaksi, bukan sesudahnya. */
    const tersimpan = await dbPemilik.select().from(checklistEntries).where(eq(checklistEntries.institutionId, d.lembaga));
    expect(tersimpan).toEqual([]);
  });

  it("classId acak ditolak FORBIDDEN untuk guru kelas itu juga (T-043b)", async () => {
    const acak = randomUUID();
    const simpan = await simpanSelCeklis(d.guru, {
      classId: acak,
      semesterId: d.semester1,
      sel: [{ enrollmentId: d.anak1, nodeId: d.tp1, level: "K", clientUpdatedAt: t(1) }],
    });
    expect(simpan.ok ? "ok" : simpan.code).toBe("FORBIDDEN");
    const baca = await bacaMatriksCeklis(d.guru, { classId: acak, semesterId: d.semester1, subelementId: d.subelemen });
    expect(baca.ok ? "ok" : baca.code).toBe("FORBIDDEN");
  });
});
