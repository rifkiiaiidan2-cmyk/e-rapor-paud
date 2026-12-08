// tujuan: apps/web/server/rls.test.ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import {
  academicYears,
  accessTokens,
  auditLogs,
  classTeachers,
  classes,
  curriculumVersions,
  institutionProfiles,
  member,
  organization,
  quotaChanges,
  students,
} from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  buatTokenAktifUji,
  dbPemilik,
  dbSiap,
  jadikanAnggotaUji,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { daftarAnakKelas } from "@/server/layanan/anak";
import { dbApp as dbAppPeran, URL_DATABASE_APP, URL_DATABASE_PLATFORM } from "@/server/db";
import { denganLembaga } from "@/server/rls";

/**
 * Rancangan L04-1: Row Level Security PostgreSQL.
 *
 * Fixture ditulis lewat koneksi PEMILIK (DATABASE_URL, superuser, melewati RLS; dbPemilik dari
 * db/uji.ts sejak L04-2 bagian C, karena koneksi bawaan web kini erapor_app). Perilaku diuji
 * lewat koneksi erapor_app dan erapor_platform yang sungguhan, masing-masing pool satu koneksi,
 * supaya kebocoran konteks antar-transaksi di koneksi yang sama ikut teruji.
 */

/** Tabel yang SENGAJA tanpa RLS. Tabel lain di skema public WAJIB memakai RLS + kebijakan. */
const TANPA_RLS = [
  "account",
  "curriculum_nodes",
  "curriculum_versions",
  "invitation",
  "member",
  "organization",
  "session",
  "user",
  "verification",
];

const poolApp = new Pool({ connectionString: URL_DATABASE_APP, max: 1 });
const dbApp = drizzle(poolApp, { schema });
const poolPlatform = new Pool({ connectionString: URL_DATABASE_PLATFORM, max: 1 });
const dbPlatform = drizzle(poolPlatform, { schema });

/** Kode galat PostgreSQL dari rantai `cause` DrizzleQueryError; undefined = perintahnya lolos. */
async function kodeGalatDb(aksi: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await aksi();
    return undefined;
  } catch (e) {
    let sebab: unknown = e;
    while (sebab !== null && typeof sebab === "object") {
      const kode = (sebab as { code?: unknown }).code;
      if (typeof kode === "string") return kode;
      sebab = (sebab as { cause?: unknown }).cause;
    }
    return undefined;
  }
}

interface IsiLembaga {
  id: string;
  kelas: string;
  token: string;
  anak: string;
}

/** Satu lembaga lengkap: profil, tahun ajaran, kelas + wali, token + tambahan kuota, anak, audit. */
async function isiLembaga(nama: string): Promise<IsiLembaga> {
  const id = await buatLembagaUji(nama);
  await dbPemilik.insert(institutionProfiles).values({ institutionId: id, program: "KB" });
  const tahun = await buatTahunAjaranUji(id);
  const kelas = await buatKelasUji(id, tahun.id);
  const guru = await buatPengguna();
  await dbPemilik.insert(classTeachers).values({ classId: kelas, userId: guru, role: "wali" });
  const token = await buatTokenAktifUji(id, 10, 5);
  const [anak] = await dbPemilik
    .insert(students)
    .values({ institutionId: id, fullName: `Anak ${nama}`, nickname: nama, birthDate: "2021-01-01", sex: "L" })
    .returning({ id: students.id });
  if (!anak) throw new Error("anak uji gagal dibuat");
  await dbPemilik.insert(auditLogs).values({ institutionId: id, actorKind: "sistem", action: "uji.rls", entity: "uji" });
  return { id, kelas, token, anak: anak.id };
}

describe.skipIf(!dbSiap)("L04-2 bagian A: layanan memakai peran erapor_app", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  async function siapkanDuaLembaga() {
    const a = await buatLembagaUji("KB Tunas Melati");
    const tahunA = await buatTahunAjaranUji(a);
    const kelasA = await buatKelasUji(a, tahunA.id, "Kelompok A", "4-5");
    await buatTokenAktifUji(a, 5);
    const b = await buatLembagaUji("TK Bunga Bangsa");
    const tahunB = await buatTahunAjaranUji(b, "2026/2027");
    const kelasB = await buatKelasUji(b, tahunB.id, "Kelompok B", "5-6");
    await buatTokenAktifUji(b, 5);
    return { a, kelasA, b, kelasB };
  }

  it("dbApp tidak melihat satu pun baris berlembaga tanpa konteks lembaga (gagal tertutup)", async () => {
    const { a } = await siapkanDuaLembaga();
    expect(await dbAppPeran.select({ id: students.id }).from(students)).toEqual([]);
    expect(await dbAppPeran.select({ id: classes.id }).from(classes)).toEqual([]);
    expect(await dbAppPeran.select({ id: academicYears.id }).from(academicYears)).toEqual([]);
    expect(await dbAppPeran.select({ id: accessTokens.id }).from(accessTokens)).toEqual([]);

    /* Dengan konteks, barisnya muncul lagi: yang menahan barusan memang konteksnya, bukan izin. */
    const dariA = await denganLembaga(a, (tx) => tx.select({ id: classes.id }).from(classes), dbAppPeran);
    expect(dariA).toHaveLength(1);
  });

  it("layanan anak menolak kelas lembaga lain walau id-nya benar", async () => {
    const { a, kelasA, kelasB } = await siapkanDuaLembaga();
    const admin = konteksUji({ peran: ["admin"], institutionId: a });

    const sendiri = await daftarAnakKelas(admin, { classId: kelasA });
    expect(sendiri.ok).toBe(true);

    const asing = await daftarAnakKelas(admin, { classId: kelasB });
    expect(asing.ok).toBe(false);
    if (!asing.ok) expect(asing.code).toBe("FORBIDDEN");
  });

  it("keanggotaan Better Auth terbaca lewat dbPlatform walau lembaganya belum dipilih", async () => {
    const { a } = await siapkanDuaLembaga();
    const pengguna = await buatPengguna();
    await jadikanAnggotaUji(a, pengguna, "admin");

    /* Jalur konteksSesi: tabel Better Auth tidak ber-RLS, jadi keanggotaan terbaca tanpa konteks. */
    const lewatPlatform = await dbPlatform
      .select({ organizationId: member.organizationId })
      .from(member)
      .where(eq(member.userId, pengguna));
    expect(lewatPlatform.map((k) => k.organizationId)).toEqual([a]);

    /*
     * Dan lembaga itu benar-benar ada sebagai lembaga aktif: organization juga tidak ber-RLS,
     * sedangkan baris berlembaga (kelas) hanya terbaca sesudah konteksnya dipasang.
     */
    const [lembaga] = await dbAppPeran.select({ id: organization.id }).from(organization).where(eq(organization.id, a));
    expect(lembaga?.id).toBe(a);
    expect(await dbAppPeran.select({ id: classes.id }).from(classes)).toEqual([]);
  });
});

describe.skipIf(!dbSiap)("RLS: peran basis data dan kebijakan per lembaga", () => {
  let a: IsiLembaga;
  let b: IsiLembaga;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    a = await isiLembaga("A");
    b = await isiLembaga("B");
  });

  afterAll(async () => {
    await poolApp.end();
    await poolPlatform.end();
  });

  it("katalog: setiap tabel di luar daftar TANPA_RLS memakai RLS dan punya kebijakan", async () => {
    const hasil = await dbPemilik.execute<{ tabel: string; rls: boolean; kebijakan: number }>(sql`
      select c.relname as tabel, c.relrowsecurity as rls,
        (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as kebijakan
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by 1`);
    const tanpaRls = hasil.rows.filter((r) => !r.rls).map((r) => r.tabel);
    expect(tanpaRls).toEqual(TANPA_RLS);
    const tanpaKebijakan = hasil.rows.filter((r) => r.rls && r.kebijakan < 1).map((r) => r.tabel);
    expect(tanpaKebijakan).toEqual([]);
  });

  it("peran: erapor_app bukan superuser dan tidak melewati RLS; tidak ada peran aplikasi yang memiliki tabel", async () => {
    const peran = await dbPemilik.execute<{ nama: string; superuser: boolean; lewati: boolean }>(sql`
      select rolname as nama, rolsuper as superuser, rolbypassrls as lewati
      from pg_roles where rolname in ('erapor_app', 'erapor_platform') order by 1`);
    expect(peran.rows).toEqual([
      { nama: "erapor_app", superuser: false, lewati: false },
      { nama: "erapor_platform", superuser: false, lewati: true },
    ]);
    const milik = await dbPemilik.execute<{ jumlah: number }>(sql`
      select count(*)::int as jumlah from pg_tables
      where schemaname = 'public' and tableowner in ('erapor_app', 'erapor_platform')`);
    expect(milik.rows[0]?.jumlah).toBe(0);
  });

  it("konteks lembaga A hanya melihat baris A di semua tabel berlembaga", async () => {
    const terlihat = await denganLembaga(
      a.id,
      async (tx) => ({
        anak: (await tx.select({ id: students.id }).from(students)).map((r) => r.id),
        kelas: (await tx.select({ id: classes.id }).from(classes)).map((r) => r.id),
        token: (await tx.select({ id: accessTokens.id }).from(accessTokens)).map((r) => r.id),
        profil: (await tx.select({ id: institutionProfiles.institutionId }).from(institutionProfiles)).map((r) => r.id),
        tambahanKuota: (await tx.select({ token: quotaChanges.tokenId }).from(quotaChanges)).map((r) => r.token),
        waliKelas: (await tx.select({ kelas: classTeachers.classId }).from(classTeachers)).map((r) => r.kelas),
        audit: (await tx.select({ lembaga: auditLogs.institutionId }).from(auditLogs)).map((r) => r.lembaga),
      }),
      dbApp,
    );
    expect(terlihat).toEqual({
      anak: [a.anak],
      kelas: [a.kelas],
      token: [a.token],
      profil: [a.id],
      tambahanKuota: [a.token],
      waliKelas: [a.kelas],
      audit: [a.id],
    });
  });

  it("baris lembaga B tidak bisa dibaca, diubah, atau dihapus dari konteks A walau id-nya diketahui", async () => {
    const hasil = await denganLembaga(
      a.id,
      async (tx) => ({
        baca: await tx.select({ id: students.id }).from(students).where(eq(students.id, b.anak)),
        ubah: await tx.update(students).set({ nickname: "diubah" }).where(eq(students.id, b.anak)).returning({ id: students.id }),
        hapus: await tx.delete(students).where(eq(students.id, b.anak)).returning({ id: students.id }),
      }),
      dbApp,
    );
    expect(hasil).toEqual({ baca: [], ubah: [], hapus: [] });
    const [anakB] = await dbPemilik.select({ panggilan: students.nickname }).from(students).where(eq(students.id, b.anak));
    expect(anakB?.panggilan).toBe("B");
  });

  it("baris baru milik lembaga B ditolak 42501 dari konteks A, termasuk tabel turunan kelas", async () => {
    const anakUntukB = await kodeGalatDb(() =>
      denganLembaga(
        a.id,
        (tx) => tx.insert(students).values({ institutionId: b.id, fullName: "Penyusup", nickname: "x", birthDate: "2021-01-01", sex: "P" }),
        dbApp,
      ),
    );
    expect(anakUntukB).toBe("42501");
    const guru = await buatPengguna();
    const guruKeKelasB = await kodeGalatDb(() =>
      denganLembaga(a.id, (tx) => tx.insert(classTeachers).values({ classId: b.kelas, userId: guru, role: "pendamping" }), dbApp),
    );
    expect(guruKeKelasB).toBe("42501");
  });

  it("tanpa konteks lembaga, erapor_app tidak melihat baris apa pun (gagal tertutup)", async () => {
    expect(await dbApp.select({ id: students.id }).from(students)).toEqual([]);
    expect(await dbApp.select({ id: accessTokens.id }).from(accessTokens)).toEqual([]);
    expect(await dbApp.select({ kelas: classTeachers.classId }).from(classTeachers)).toEqual([]);
  });

  it("konteks tidak bocor ke kueri berikutnya di koneksi yang sama", async () => {
    const dalam = await denganLembaga(a.id, (tx) => tx.select({ id: students.id }).from(students), dbApp);
    expect(dalam).toHaveLength(1);
    const sesudah = await dbApp.select({ id: students.id }).from(students);
    expect(sesudah).toEqual([]);
    const nilai = await dbApp.execute<{ lembaga: string | null }>(
      sql`select nullif(current_setting('app.lembaga', true), '') as lembaga`,
    );
    expect(nilai.rows[0]?.lembaga).toBeNull();
  });

  it("log audit hanya bisa ditambah: ubah dan hapus ditolak 42501 untuk erapor_app dan erapor_platform", async () => {
    const tambah = await kodeGalatDb(() =>
      denganLembaga(a.id, (tx) => tx.insert(auditLogs).values({ institutionId: a.id, actorKind: "sistem", action: "uji.tambah", entity: "uji" }), dbApp),
    );
    expect(tambah).toBeUndefined();
    const ubah = await kodeGalatDb(() => denganLembaga(a.id, (tx) => tx.update(auditLogs).set({ action: "dipalsukan" }), dbApp));
    expect(ubah).toBe("42501");
    const hapus = await kodeGalatDb(() => denganLembaga(a.id, (tx) => tx.delete(auditLogs), dbApp));
    expect(hapus).toBe("42501");
    const hapusPlatform = await kodeGalatDb(() => dbPlatform.delete(auditLogs));
    expect(hapusPlatform).toBe("42501");
  });

  it("kurikulum global: erapor_app membaca tanpa konteks tetapi tidak bisa menulis", async () => {
    const versi = await dbApp.select({ id: curriculumVersions.id }).from(curriculumVersions);
    expect(versi.length).toBeGreaterThanOrEqual(2);
    const tulis = await kodeGalatDb(() =>
      dbApp.insert(curriculumVersions).values({ code: "penyusup", name: "Penyusup", versionNumber: 999_999_999 }),
    );
    expect(tulis).toBe("42501");
  });

  it("erapor_platform melihat semua lembaga tanpa konteks", async () => {
    const anak = await dbPlatform.select({ id: students.id }).from(students);
    expect(anak.map((r) => r.id).sort()).toEqual([a.anak, b.anak].sort());
  });

  it("tabel Better Auth tetap terbaca erapor_app tanpa konteks (penyaringnya di kode aplikasi)", async () => {
    const lembaga = await dbApp.select({ id: organization.id }).from(organization);
    expect(lembaga.map((r) => r.id).sort()).toEqual([a.id, b.id].sort());
  });

  it("denganLembaga menolak institutionId kosong sebelum menyentuh basis data", async () => {
    await expect(denganLembaga("", (tx) => tx.select({ id: students.id }).from(students), dbApp)).rejects.toThrow();
  });
});
/**
 * Rancangan L04-2 bagian A: proses web memakai peran erapor_app dan erapor_platform, bukan lagi
 * koneksi pemilik. Yang diuji di sini akibat paling berbahaya bila pemasangannya salah: kueri
 * berlembaga yang lupa dipasangi konteks harus GAGAL TERTUTUP (nol baris), bukan membocorkan baris
 * lembaga lain; dan sesi harus tetap terbangun karena keanggotaan Better Auth dibaca lewat
 * erapor_platform.
 */
