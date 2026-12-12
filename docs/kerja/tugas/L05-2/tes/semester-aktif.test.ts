// tujuan: apps/web/server/layanan/semester-aktif.test.ts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { auditLogs } from "@/db/schema";
import {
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
import { aturSemesterAktif, daftarTahunAjaran } from "@/server/layanan/akademik";

/** Rancangan L05-2: admin/kepala satuan memilih semester aktif tahun ajaran (tanpa kunci tanggal). */
describe.skipIf(!dbSiap)("semester aktif tahun ajaran (L05-2)", () => {
  let lembaga: string;
  let tahunId: string;
  let admin: Konteks;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    lembaga = await buatLembagaUji("A");
    tahunId = (await buatTahunAjaranUji(lembaga)).id;
    const id = await buatPengguna();
    admin = konteksUji({ pengguna: { id, email: "admin@example.invalid", nama: "Admin" }, peran: ["admin"], institutionId: lembaga });
  });

  it("tahun ajaran baru mulai di semester I", async () => {
    const daftar = await daftarTahunAjaran(admin);
    expect(daftar.ok && daftar.data.map((t) => t.semesterAktif)).toEqual([1]);
  });

  it("admin memindah ke semester II: tersimpan, terbaca, dan tercatat di audit dengan nilai lama dan baru", async () => {
    const hasil = await aturSemesterAktif(admin, { academicYearId: tahunId, nomor: 2 });
    expect(hasil.ok && hasil.data.semesterAktif).toBe(2);
    const daftar = await daftarTahunAjaran(admin);
    expect(daftar.ok && daftar.data[0]?.semesterAktif).toBe(2);
    const audit = await dbPemilik
      .select({ data: auditLogs.data, entityId: auditLogs.entityId })
      .from(auditLogs)
      .where(and(eq(auditLogs.institutionId, lembaga), eq(auditLogs.action, "academic_year.set_active_semester")));
    expect(audit).toEqual([{ data: { dari: 1, ke: 2 }, entityId: tahunId }]);
  });

  it("memilih semester yang sudah aktif tidak menulis audit", async () => {
    const hasil = await aturSemesterAktif(admin, { academicYearId: tahunId, nomor: 1 });
    expect(hasil.ok).toBe(true);
    const audit = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "academic_year.set_active_semester"));
    expect(audit).toEqual([]);
  });

  it("nomor selain 1 dan 2 ditolak VALIDATION", async () => {
    const hasil = await aturSemesterAktif(admin, { academicYearId: tahunId, nomor: 3 as 1 });
    expect(hasil.ok ? "ok" : hasil.code).toBe("VALIDATION");
  });

  it("guru ditolak FORBIDDEN; tahun ajaran lembaga lain NOT_FOUND", async () => {
    const guru = { ...admin, peran: ["guru" as const] };
    const olehGuru = await aturSemesterAktif(guru, { academicYearId: tahunId, nomor: 2 });
    expect(olehGuru.ok ? "ok" : olehGuru.code).toBe("FORBIDDEN");

    const lembagaB = await buatLembagaUji("B");
    const adminB = { ...admin, institutionId: lembagaB };
    const lintas = await aturSemesterAktif(adminB, { academicYearId: tahunId, nomor: 2 });
    expect(lintas.ok ? "ok" : lintas.code).toBe("NOT_FOUND");
    const daftar = await daftarTahunAjaran(admin);
    expect(daftar.ok && daftar.data[0]?.semesterAktif).toBe(1);
  });
});
