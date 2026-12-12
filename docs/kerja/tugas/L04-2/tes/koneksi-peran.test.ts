// tujuan: apps/web/server/koneksi-peran.test.ts
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { academicYears, accessTokens } from "@/db/schema";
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
import { db, dbPlatform } from "@/server/db";
import { buatKelas, daftarKelas } from "@/server/layanan/akademik";
import { cekToken } from "@/server/layanan/token";

/**
 * Rancangan L04-2: proses web memakai erapor_app (tunduk RLS) untuk lembaga dan erapor_platform
 * untuk pengelola dan aktivasi token. Fixture lewat dbPemilik (db/uji.ts).
 */
describe.skipIf(!dbSiap)("koneksi web memakai peran basis data yang benar", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("db bawaan layanan = erapor_app, dbPlatform = erapor_platform", async () => {
    const app = await db.execute<{ peran: string }>(sql`select current_user as peran`);
    expect(app.rows[0]?.peran).toBe("erapor_app");
    const platform = await dbPlatform.execute<{ peran: string }>(sql`select current_user as peran`);
    expect(platform.rows[0]?.peran).toBe("erapor_platform");
  });

  it("db bawaan tanpa konteks tidak melihat data lembaga, jadi layanan yang lupa denganLembaga akan kosong", async () => {
    const lembaga = await buatLembagaUji("A");
    await buatTahunAjaranUji(lembaga);
    expect(await db.select({ id: academicYears.id }).from(academicYears)).toEqual([]);
    expect(await dbPemilik.select({ id: academicYears.id }).from(academicYears)).toHaveLength(1);
  });

  it("layanan lembaga bekerja lewat erapor_app: kelas yang dibuat muncul di daftar lembaganya saja", async () => {
    const a = await buatLembagaUji("A");
    const b = await buatLembagaUji("B");
    const tahunA = await buatTahunAjaranUji(a);
    const tahunB = await buatTahunAjaranUji(b);
    const admin = await buatPengguna();
    const ctxA = konteksUji({
      pengguna: { id: admin, email: "admin-a@example.invalid", nama: "Admin A" },
      peran: ["admin"],
      institutionId: a,
    });

    const dibuat = await buatKelas(ctxA, { academicYearId: tahunA.id, nama: "Kelompok A", ageGroup: "4-5" });
    expect(dibuat.ok).toBe(true);

    const daftar = await daftarKelas(ctxA, { academicYearId: tahunA.id });
    expect(daftar.ok && daftar.data.map((k) => k.nama)).toEqual(["Kelompok A"]);

    const lintas = await buatKelas(ctxA, { academicYearId: tahunB.id, nama: "Penyusup", ageGroup: "4-5" });
    expect(lintas.ok).toBe(false);
  });

  it("cek token tanpa sesi tetap menemukan token baru (lewat erapor_platform)", async () => {
    const pembuat = await buatPengguna();
    const kode = "ABCDEFGHJKLM";
    await dbPemilik.insert(accessTokens).values({ id: randomUUID(), code: kode, quota: 25, status: "baru", createdBy: pembuat });
    const hasil = await cekToken({ kode });
    expect(hasil.ok && hasil.data).toEqual({ berlaku: true, kuota: 25, intendedFor: null, alasan: null });
  });
});
