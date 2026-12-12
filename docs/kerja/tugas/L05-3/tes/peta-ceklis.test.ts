// tujuan: apps/web/server/layanan/peta-ceklis.test.ts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { classTeachers, curriculumNodes, enrollments, students } from "@/db/schema";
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
import { bacaPetaCeklis, simpanSelCeklis } from "@/server/layanan/ceklis";

/** Rancangan L05-3: peta TP satu kelas + jumlah anak aktif yang belum terisi per TP. */

async function node(versionId: string, parentId: string | null, kind: string, code: string, sortOrder: number): Promise<string> {
  const [n] = await dbPemilik
    .insert(curriculumNodes)
    .values({ versionId, parentId, kind, code, title: `${kind} ${code}`, sortOrder })
    .returning({ id: curriculumNodes.id });
  if (!n) throw new Error("node uji gagal dibuat");
  return n.id;
}

async function anak(lembaga: string, kelas: string, tahun: string, nama: string, status: "aktif" | "keluar"): Promise<string> {
  const [s] = await dbPemilik
    .insert(students)
    .values({ institutionId: lembaga, fullName: nama, nickname: nama, birthDate: "2021-01-01", sex: "L" })
    .returning({ id: students.id });
  if (!s) throw new Error("anak uji gagal dibuat");
  const [e] = await dbPemilik
    .insert(enrollments)
    .values({ institutionId: lembaga, studentId: s.id, classId: kelas, academicYearId: tahun, status })
    .returning({ id: enrollments.id });
  if (!e) throw new Error("enrollment uji gagal dibuat");
  return e.id;
}

describe.skipIf(!dbSiap)("peta ceklis kelas (L05-3)", () => {
  let kelas: string;
  let semester1: string;
  let semester2: string;
  let tp: string[];
  let a1: string;
  let a2: string;
  let guru: Konteks;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    const lembaga = await buatLembagaUji("A");
    const tahun = await buatTahunAjaranUji(lembaga);
    kelas = await buatKelasUji(lembaga, tahun.id);
    semester1 = tahun.semester[0] ?? "";
    semester2 = tahun.semester[1] ?? "";
    const v = tahun.curriculumVersionId;
    // Elemen 2 sengaja ber-sort_order lebih kecil: urutan harus mengikuti sort_order, bukan waktu dibuat.
    const e1 = await node(v, null, "element", "1", 2);
    const e2 = await node(v, null, "element", "2", 1);
    const s1 = await node(v, await node(v, e1, "outcome", "A", 1), "subelement", "1.A.1", 1);
    const s2 = await node(v, await node(v, e2, "outcome", "A", 1), "subelement", "2.A.1", 1);
    tp = [
      await node(v, s2, "objective", "1", 1),
      await node(v, s1, "objective", "1", 1),
      await node(v, s1, "objective", "2", 2),
    ];
    a1 = await anak(lembaga, kelas, tahun.id, "Aisyah", "aktif");
    a2 = await anak(lembaga, kelas, tahun.id, "Bima", "aktif");
    await anak(lembaga, kelas, tahun.id, "Citra", "keluar");
    const guruId = await buatPengguna();
    await dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guruId, role: "wali" });
    guru = konteksUji({ pengguna: { id: guruId, email: "g@example.invalid", nama: "G" }, peran: ["guru"], institutionId: lembaga, kelasGuru: [kelas] });
  });

  it("pohon elemen → sub-elemen → TP urut sort_order, kosong = anak aktif tanpa nilai di semester itu", async () => {
    const t = new Date().toISOString();
    await simpanSelCeklis(guru, {
      classId: kelas,
      semesterId: semester1,
      sel: [
        { enrollmentId: a1, nodeId: tp[1] ?? "", level: "K", clientUpdatedAt: t },
        { enrollmentId: a2, nodeId: tp[1] ?? "", level: "SM", clientUpdatedAt: t },
        { enrollmentId: a1, nodeId: tp[2] ?? "", level: null, clientUpdatedAt: t },
      ],
    });
    const peta = await bacaPetaCeklis(guru, { classId: kelas, semesterId: semester1 });
    expect(peta.ok).toBe(true);
    if (!peta.ok) return;
    expect(peta.data.jumlahAnak).toBe(2);
    expect(peta.data.elemen.map((e) => e.kode)).toEqual(["2", "1"]);
    const datar = peta.data.elemen.flatMap((e) => e.subelemen.flatMap((s) => s.tp.map((x) => [x.id, x.kosong])));
    expect(datar).toEqual([
      [tp[0], 2],
      [tp[1], 0],
      [tp[2], 2],
    ]);

    const lain = await bacaPetaCeklis(guru, { classId: kelas, semesterId: semester2 });
    expect(lain.ok && lain.data.elemen.flatMap((e) => e.subelemen.flatMap((s) => s.tp.map((x) => x.kosong)))).toEqual([2, 2, 2]);
  });

  it("guru kelas lain dan admin saja ditolak FORBIDDEN", async () => {
    const lain = { ...guru, kelasGuru: [] };
    const r1 = await bacaPetaCeklis(lain, { classId: kelas, semesterId: semester1 });
    expect(r1.ok ? "ok" : r1.code).toBe("FORBIDDEN");
    const admin = { ...guru, peran: ["admin" as const], kelasGuru: [] };
    const r2 = await bacaPetaCeklis(admin, { classId: kelas, semesterId: semester1 });
    expect(r2.ok ? "ok" : r2.code).toBe("FORBIDDEN");
  });
});
