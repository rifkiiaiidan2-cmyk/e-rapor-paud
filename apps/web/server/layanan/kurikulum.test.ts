import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { auditLogs, curriculumNodes, curriculumVersions } from "@/db/schema";
import { buatPengguna, dbPemilik, dbSiap, konteksUji, kosongkanDb, siapkanDb } from "@/db/uji";
import { daftarVersiKurikulum, imporKurikulum, pohonKurikulum } from "@/server/layanan/kurikulum";
import { TEKS } from "@/messages/id";

/**
 * Tes integrasi template kurikulum (F04, syarat selesai langkah 3: "Contoh Data template
 * terimpor dan pohonnya tampil"). Berkas yang diimpor adalah transkripsi buku asli di
 * packages/curriculum/buku-lacp-paud-2025.json, bukan data karangan.
 *
 * Memakai PostgreSQL dari docker-compose; dilewati bila server tidak menyala.
 */

const TEKS_BUKU = readFileSync(
  new URL("../../../../packages/curriculum/buku-lacp-paud-2025.json", import.meta.url),
  "utf8",
);

/**
 * Menjalankan satu perintah yang seharusnya ditolak PostgreSQL dan mengembalikan kode SQLSTATE-nya
 * (mis. "23503" = pelanggaran kunci asing). undefined berarti perintahnya lolos.
 *
 * Drizzle membungkus galat pengandar pg menjadi DrizzleQueryError, jadi kode aslinya dibaca dari
 * rantai `cause`, bukan dari galat terluar.
 */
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

/** Berkas buku yang sama dengan kode template lain, untuk menguji versi kedua. */
function berkasDenganKode(kode: string): string {
  const isi = JSON.parse(TEKS_BUKU) as Record<string, unknown>;
  isi.code = kode;
  return JSON.stringify(isi);
}

async function konteksPengelola() {
  const id = await buatPengguna("pengelola-kurikulum@contoh.invalid", "Pengelola");
  return konteksUji({ pengguna: { id, email: "pengelola-kurikulum@contoh.invalid", nama: "Pengelola" }, superAdmin: true });
}

describe.skipIf(!dbSiap)("template kurikulum", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("pengelola mengimpor berkas buku: versi 1 aktif dengan 266 TP", async () => {
    const ctx = await konteksPengelola();
    const hasil = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.versi.kode).toBe("buku-lacp-paud-2025");
    expect(hasil.data.versi.versi).toBe(1);
    expect(hasil.data.versi.status).toBe("aktif");
    expect(hasil.data.versi.jumlahTp).toBe(266);
    expect(hasil.data.versi.jumlahElemen).toBe(3);
    expect(hasil.data.ringkas.totalSubElemen).toBe(45);
    expect(hasil.data.ringkas.dimensi).toBe(8);
    expect(hasil.data.ringkas.butirTumbuhKembang).toBe(7);

    /* 3 elemen + 14 capaian + 45 sub-elemen + 266 TP + 8 dimensi + 7 butir. */
    const simpul = await dbPemilik.select().from(curriculumNodes);
    expect(simpul).toHaveLength(343);

    const [versi] = await dbPemilik.select().from(curriculumVersions);
    expect(versi?.status).toBe("aktif");
    expect(versi?.publishedAt).not.toBeNull();
  });

  it("bukan pengelola platform tidak bisa mengimpor dan tidak ada baris yang ditulis", async () => {
    for (const peran of ["admin", "kepala_satuan", "guru"] as const) {
      const hasil = await imporKurikulum(
        konteksUji({ peran: [peran], institutionId: "lembaga-a", kelasGuru: ["kelas-a"] }),
        { berkas: TEKS_BUKU },
      );
      expect(hasil.ok, `peran ${peran} seharusnya ditolak`).toBe(false);
      if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
    }
    expect(await dbPemilik.select().from(curriculumVersions)).toHaveLength(0);
    expect(await dbPemilik.select().from(curriculumNodes)).toHaveLength(0);
  });

  it("berkas yang tidak lolos validator tidak menulis apa pun", async () => {
    const ctx = await konteksPengelola();
    const rusak = JSON.parse(TEKS_BUKU) as { elements: { outcomes: { subelements: { objectives: string[] }[] }[] }[] };
    rusak.elements[0]!.outcomes[0]!.subelements[0]!.objectives = [];

    const hasil = await imporKurikulum(ctx, { berkas: JSON.stringify(rusak) });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.code).toBe("VALIDATION");
      expect(hasil.message).toContain(TEKS.kurikulum.galat.subElemenTanpaTp);
    }

    expect(await dbPemilik.select().from(curriculumVersions)).toHaveLength(0);
    expect(await dbPemilik.select().from(curriculumNodes)).toHaveLength(0);
  });

  it("kode template yang sudah pernah diimpor ditolak CONFLICT", async () => {
    const ctx = await konteksPengelola();
    expect((await imporKurikulum(ctx, { berkas: TEKS_BUKU })).ok).toBe(true);

    const kedua = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("CONFLICT");

    expect(await dbPemilik.select().from(curriculumVersions)).toHaveLength(1);
  });

  it("versi baru menggantikan versi aktif, versi lama menjadi arsip", async () => {
    const ctx = await konteksPengelola();
    const pertama = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(pertama.ok).toBe(true);
    if (!pertama.ok) return;

    const kedua = await imporKurikulum(ctx, { berkas: berkasDenganKode("buku-lacp-paud-2026") });
    expect(kedua.ok, kedua.ok ? "" : kedua.message).toBe(true);
    if (!kedua.ok) return;
    expect(kedua.data.versi.versi).toBe(2);
    expect(kedua.data.versi.status).toBe("aktif");

    const daftar = await daftarVersiKurikulum(ctx);
    expect(daftar.ok).toBe(true);
    if (!daftar.ok) return;
    expect(daftar.data).toHaveLength(2);
    /* Terbaru di atas, dan hanya satu yang aktif. */
    expect(daftar.data[0]?.versi).toBe(2);
    expect(daftar.data[0]?.status).toBe("aktif");
    expect(daftar.data[1]?.status).toBe("arsip");
    expect(daftar.data.filter((v) => v.status === "aktif")).toHaveLength(1);

    /* Pohon versi lama tetap bisa dibuka (rapor terbit memakai versinya sendiri). */
    const pohonLama = await pohonKurikulum(ctx, { versionId: pertama.data.versi.id });
    expect(pohonLama.ok).toBe(true);
    if (pohonLama.ok) expect(pohonLama.data.versi.versi).toBe(1);
  });

  it("pohon versi aktif memuat 3 elemen, 45 sub-elemen, dan teks TP dari buku", async () => {
    const ctx = await konteksPengelola();
    const impor = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(impor.ok).toBe(true);
    if (!impor.ok) return;

    const pohon = await pohonKurikulum(ctx);
    expect(pohon.ok, pohon.ok ? "" : pohon.message).toBe(true);
    if (!pohon.ok) return;

    const { elemen, dimensi, butirTumbuhKembang, versi } = pohon.data;
    expect(versi.kode).toBe("buku-lacp-paud-2025");
    expect(elemen).toHaveLength(3);
    expect(elemen.map((e) => e.kode)).toEqual(["1", "2", "3"]);
    expect(elemen.map((e) => e.capaian.length)).toEqual([4, 5, 5]);

    const jumlahSub = elemen.map((e) => e.capaian.reduce((n, c) => n + c.subElemen.length, 0));
    expect(jumlahSub).toEqual([9, 14, 22]);
    const jumlahTp = elemen.map((e) =>
      e.capaian.reduce((n, c) => n + c.subElemen.reduce((m, s) => m + s.tp.length, 0), 0),
    );
    expect(jumlahTp).toEqual([57, 76, 133]);

    /* Teks TP pertama elemen 1 sub-elemen I, persis seperti di buku. */
    const tpPertama = elemen[0]?.capaian[0]?.subElemen[0]?.tp[0];
    expect(tpPertama?.judul).toBe("Murid mulai senang mendengar cerita sederhana tentang Allah Sang Maha Pencipta");
    expect(tpPertama?.kode).toBe("1");

    expect(dimensi.map((d) => d.judul)).toEqual([
      "Keimanan dan Ketakwaan terhadap Tuhan YME",
      "Kewargaan",
      "Penalaran Kritis",
      "Kreativitas",
      "Kolaborasi",
      "Kemandirian",
      "Kesehatan",
      "Komunikasi",
    ]);
    expect(butirTumbuhKembang.map((b) => b.judul)).toEqual([
      "Perkembangan Fisik",
      "Penglihatan",
      "Pendengaran",
      "Kesehatan",
      "Kebersihan",
      "Kerapian",
      "Keamanan",
    ]);
  });

  it("pohon tanpa versi saat belum ada template memberi NOT_FOUND, bukan galat server", async () => {
    const ctx = await konteksPengelola();
    const pohon = await pohonKurikulum(ctx);
    expect(pohon.ok).toBe(false);
    if (!pohon.ok) {
      expect(pohon.code).toBe("NOT_FOUND");
      expect(pohon.message).toBe(TEKS.kurikulum.galat.belumAdaVersi);
    }
  });

  it("versi yang tidak ada memberi NOT_FOUND", async () => {
    const ctx = await konteksPengelola();
    const pohon = await pohonKurikulum(ctx, { versionId: "00000000-0000-4000-8000-000000000000" });
    expect(pohon.ok).toBe(false);
    if (!pohon.ok) expect(pohon.code).toBe("NOT_FOUND");
  });

  /*
   * T-011: kedua kunci asing pohon kurikulum memakai ON DELETE restrict. Satu DELETE pada
   * curriculum_versions tidak boleh ikut menghapus pohon yang mulai langkah 5 ditunjuk hasil
   * ceklis dan narasi rapor anak. Versi memang tidak pernah dihapus, hanya diarsip.
   */
  it("basis data menolak menghapus versi kurikulum yang masih punya simpul", async () => {
    const ctx = await konteksPengelola();
    const impor = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(impor.ok, impor.ok ? "" : impor.message).toBe(true);
    if (!impor.ok) return;

    const kode = await kodeGalatDb(() =>
      dbPemilik.delete(curriculumVersions).where(eq(curriculumVersions.id, impor.data.versi.id)),
    );
    expect(kode).toBe("23503");

    /* Pohonnya utuh: versi dan 343 simpulnya tidak berkurang satu pun. */
    expect(await dbPemilik.select().from(curriculumVersions)).toHaveLength(1);
    expect(await dbPemilik.select().from(curriculumNodes)).toHaveLength(343);
  });

  it("basis data menolak menghapus simpul kurikulum yang masih punya anak", async () => {
    const ctx = await konteksPengelola();
    const impor = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(impor.ok, impor.ok ? "" : impor.message).toBe(true);
    if (!impor.ok) return;

    const [elemen] = await dbPemilik.select().from(curriculumNodes).where(eq(curriculumNodes.kind, "element")).limit(1);
    expect(elemen).toBeDefined();
    if (!elemen) return;

    expect(await kodeGalatDb(() => dbPemilik.delete(curriculumNodes).where(eq(curriculumNodes.id, elemen.id)))).toBe("23503");
    expect(await dbPemilik.select().from(curriculumNodes)).toHaveLength(343);
  });

  it("versi tanpa simpul tetap boleh dihapus: yang ditahan hanya pohon yang dipakai rapor", async () => {
    await dbPemilik.insert(curriculumVersions).values({ code: "uji-tanpa-simpul", name: "Uji", versionNumber: 99 });

    expect(
      await kodeGalatDb(() => dbPemilik.delete(curriculumVersions).where(eq(curriculumVersions.code, "uji-tanpa-simpul"))),
    ).toBeUndefined();
    expect(await dbPemilik.select().from(curriculumVersions)).toHaveLength(0);
  });

  it("impor tercatat di log audit sebagai curriculum.import", async () => {
    const ctx = await konteksPengelola();
    const impor = await imporKurikulum(ctx, { berkas: TEKS_BUKU });
    expect(impor.ok).toBe(true);
    if (!impor.ok) return;

    const log = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "curriculum.import"));
    expect(log).toHaveLength(1);
    expect(log[0]?.entityId).toBe(impor.data.versi.id);
    expect(log[0]?.actorUserId).toBe(ctx.pengguna?.id);
    const data = log[0]?.data as { kode?: string; tp?: number };
    expect(data.kode).toBe("buku-lacp-paud-2025");
    expect(data.tp).toBe(266);
  });
});
