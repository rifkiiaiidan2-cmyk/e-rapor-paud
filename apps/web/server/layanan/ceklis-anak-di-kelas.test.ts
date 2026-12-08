// tujuan: apps/web/server/layanan/ceklis-anak-di-kelas.test.ts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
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
import { bacaCeklisAnakDiKelas, simpanSelCeklis } from "@/server/layanan/ceklis";

/**
 * Rancangan L05-5 misi 1: data layar G2 (ceklis satu anak) dicari dari kelas + id ANAK (students.id,
 * sama dengan rute A3), termasuk urutan anak untuk tombol sebelumnya/berikutnya.
 */

async function node(versionId: string, parentId: string | null, kind: string, code: string, sortOrder: number): Promise<string> {
  const [n] = await dbPemilik
    .insert(curriculumNodes)
    .values({ versionId, parentId, kind, code, title: `${kind} ${code}`, sortOrder })
    .returning({ id: curriculumNodes.id });
  if (!n) throw new Error("node uji gagal dibuat");
  return n.id;
}

async function anak(lembaga: string, kelas: string, tahun: string, nama: string, status: "aktif" | "keluar") {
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
  return { studentId: s.id, enrollmentId: e.id };
}

describe.skipIf(!dbSiap)("ceklis satu anak di kelas (L05-5)", () => {
  let kelas: string;
  let kelasLain: string;
  let semester1: string;
  let semesterTahunLain: string;
  let tp1: string;
  let aisyah: { studentId: string; enrollmentId: string };
  let bima: { studentId: string; enrollmentId: string };
  let citra: { studentId: string; enrollmentId: string };
  let dewi: { studentId: string; enrollmentId: string };
  let guru: Konteks;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    const lembaga = await buatLembagaUji("A");
    const tahun = await buatTahunAjaranUji(lembaga);
    const tahunLain = await buatTahunAjaranUji(lembaga, "2027/2028");
    kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
    kelasLain = await buatKelasUji(lembaga, tahun.id, "Kelompok A", "4-5");
    semester1 = tahun.semester[0] ?? "";
    semesterTahunLain = tahunLain.semester[0] ?? "";
    const v = tahun.curriculumVersionId;
    const e1 = await node(v, null, "element", "1", 1);
    const s1 = await node(v, await node(v, e1, "outcome", "A", 1), "subelement", "1.A.1", 1);
    tp1 = await node(v, s1, "objective", "1", 1);
    await node(v, s1, "objective", "2", 2);
    // Dibuat tidak urut abjad: urutan layar harus menurut nama lengkap, bukan waktu dibuat.
    bima = await anak(lembaga, kelas, tahun.id, "Bima Saputra", "aktif");
    aisyah = await anak(lembaga, kelas, tahun.id, "Aisyah Putri", "aktif");
    citra = await anak(lembaga, kelas, tahun.id, "Citra Lestari", "keluar");
    dewi = await anak(lembaga, kelasLain, tahun.id, "Dewi Anggraini", "aktif");
    const guruId = await buatPengguna();
    await dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guruId, role: "wali" });
    guru = konteksUji({
      pengguna: { id: guruId, email: "g@example.invalid", nama: "G" },
      peran: ["guru"],
      institutionId: lembaga,
      kelasGuru: [kelas],
    });
  });

  it("membaca ceklis anak aktif beserta urutannya di kelas (urut nama lengkap)", async () => {
    await simpanSelCeklis(guru, {
      classId: kelas,
      semesterId: semester1,
      sel: [{ enrollmentId: bima.enrollmentId, nodeId: tp1, level: "K", clientUpdatedAt: new Date().toISOString() }],
    });
    const hasil = await bacaCeklisAnakDiKelas(guru, { classId: kelas, studentId: bima.studentId, semesterId: semester1 });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.enrollmentId).toBe(bima.enrollmentId);
    expect(hasil.data.nama).toBe("Bima Saputra");
    expect(hasil.data.panggilan).toBe("Bima");
    expect(hasil.data.bisaDiubah).toBe(true);
    expect(hasil.data.urutan).toEqual({ posisi: 2, jumlah: 2, sebelumnya: aisyah.studentId, berikutnya: null });
    expect(hasil.data.elemen[0]?.persen).toBe(50);
    expect(hasil.data.elemen[0]?.subelemen[0]?.tp.map((t) => t.level)).toEqual(["K", null]);

    const pertama = await bacaCeklisAnakDiKelas(guru, { classId: kelas, studentId: aisyah.studentId, semesterId: semester1 });
    expect(pertama.ok && pertama.data.urutan).toEqual({ posisi: 1, jumlah: 2, sebelumnya: null, berikutnya: bima.studentId });
  });

  it("anak keluar tetap terbaca tetapi tidak bisa diubah dan tidak masuk urutan", async () => {
    const hasil = await bacaCeklisAnakDiKelas(guru, { classId: kelas, studentId: citra.studentId, semesterId: semester1 });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.bisaDiubah).toBe(false);
    expect(hasil.data.urutan).toEqual({ posisi: null, jumlah: 2, sebelumnya: null, berikutnya: null });
  });

  it("anak kelas lain dan id acak ditolak FORBIDDEN, sama persis", async () => {
    for (const studentId of [dewi.studentId, randomUUID()]) {
      const hasil = await bacaCeklisAnakDiKelas(guru, { classId: kelas, studentId, semesterId: semester1 });
      expect(hasil.ok ? "ok" : hasil.code).toBe("FORBIDDEN");
    }
  });

  it("guru kelas lain dan admin saja ditolak FORBIDDEN", async () => {
    const guruLain = { ...guru, kelasGuru: [kelasLain] };
    const adminSaja = { ...guru, peran: ["admin" as const], kelasGuru: [] };
    for (const ctx of [guruLain, adminSaja]) {
      const hasil = await bacaCeklisAnakDiKelas(ctx, { classId: kelas, studentId: aisyah.studentId, semesterId: semester1 });
      expect(hasil.ok ? "ok" : hasil.code).toBe("FORBIDDEN");
    }
  });

  it("semester dari tahun ajaran lain ditolak VALIDATION", async () => {
    const hasil = await bacaCeklisAnakDiKelas(guru, { classId: kelas, studentId: aisyah.studentId, semesterId: semesterTahunLain });
    expect(hasil.ok ? "ok" : hasil.code).toBe("VALIDATION");
  });
});
