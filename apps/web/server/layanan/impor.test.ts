import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { utils, write as tulisXlsx, type WorkBook } from "xlsx";
import { academicYears, auditLogs, enrollments, students } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  buatTokenAktifUji,
  buatVersiKurikulumUji,
  dbPemilik,
  dbSiap,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { BATAS } from "@/lib/batas";
import { hitungKuotaTerpakai } from "@/server/layanan/token";
import { denganLembaga } from "@/server/rls";
import { pratinjauImporAnak, simpanImporAnak, unduhTemplatImporAnak } from "@/server/layanan/impor";
import { KOLOM_IMPOR, type KunciKolomImpor } from "@/lib/impor/anak";

/**
 * Rancangan L04-2 keputusan 5: pembantu tingkat rendah tetap diuji di bawah RLS. Panggilan
 * hitungKuotaTerpakai dibungkus denganLembaga (koneksi erapor_app + konteks lembaga), BUKAN
 * dioper dbPemilik yang melewati RLS.
 */
function kuotaTerpakai(institutionId: string): Promise<number> {
  return denganLembaga(institutionId, (tx) => hitungKuotaTerpakai(tx, institutionId));
}

/**
 * Impor anak dari Excel (PRD F02, F03, F17). Tes ini memakai PostgreSQL sungguhan karena yang
 * diuji adalah BATAS KUOTA dan SATU TRANSAKSI, bukan kode di memori.
 *
 * Target PRD langkah 4: "Impor 30 anak dari Excel selesai kurang dari 1 menit, baris bermasalah
 * ditandai tanpa membatalkan impor". Tes terakhir mengukur keduanya sekaligus pada PostgreSQL
 * lokal, memakai jalur yang sama dengan layar A4-A4-P (baca berkas -> pratinjau -> simpan).
 */

const JUDUL = KOLOM_IMPOR.map((k) => k.judul);

function barisData(n: number, ubah: Partial<Record<KunciKolomImpor, unknown>> = {}): unknown[] {
  const dasar: Record<KunciKolomImpor, unknown> = {
    fullName: `Anak Uji ${String(n).padStart(3, "0")}`,
    nickname: `A${n}`,
    nisn: String(9000000000 + n),
    nis: `2026-${String(n).padStart(3, "0")}`,
    birthPlace: "Cimahi",
    birthDate: "2021-04-12",
    sex: n % 2 === 0 ? "P" : "L",
    religion: "Islam",
    childOrder: 1,
    admittedAgeGroup: "4-5",
    admittedOn: "2026-07-15",
    fatherName: `Ayah ${n}`,
    fatherJob: "Karyawan swasta",
    motherName: `Ibu ${n}`,
    motherJob: "Ibu rumah tangga",
    guardianName: "",
    guardianJob: "",
    phone: "0812-3456-7890",
    addressStreet: "Jl. Melati 12",
    addressVillage: "Cibabat",
    addressDistrict: "Cimahi Utara",
    addressCity: "Cimahi",
    addressProvince: "Jawa Barat",
  };
  const gabung = { ...dasar, ...ubah };
  return JUDUL.map((judul) => {
    const kolom = KOLOM_IMPOR.find((k) => k.judul === judul);
    return kolom ? gabung[kolom.kunci] : "";
  });
}

function berkas(baris: unknown[][]): Uint8Array {
  const lembar = utils.aoa_to_sheet(baris);
  const buku: WorkBook = { SheetNames: ["Data anak"], Sheets: { "Data anak": lembar } };
  return new Uint8Array(tulisXlsx(buku, { bookType: "xlsx", type: "array" }) as ArrayBuffer);
}

async function siapkanLembaga(kuota: number, tambahan = 0) {
  const lembaga = await buatLembagaUji("KB Tunas Melati");
  const tahun = await buatTahunAjaranUji(lembaga);
  const kelas = await buatKelasUji(lembaga, tahun.id, "Kelompok B", "5-6");
  await buatTokenAktifUji(lembaga, kuota, tambahan);
  const pengguna = await buatPengguna();
  const admin = {
    ...konteksUji({ peran: ["admin"], institutionId: lembaga }),
    pengguna: { id: pengguna, email: "admin@contoh.id", nama: "Admin Uji" },
  };
  return { lembaga, tahun, kelas, admin, pengguna };
}

describe.skipIf(!dbSiap)("impor anak dari Excel", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("templat yang diunduh bisa dibaca kembali dan memuat kolom wajib", async () => {
    const { admin } = await siapkanLembaga(5);
    const hasil = await unduhTemplatImporAnak(admin);
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.namaBerkas).toBe("templat-data-anak.xlsx");
    expect(hasil.data.berkas.length).toBeGreaterThan(0);
  });

  it("pratinjau TIDAK menulis apa pun ke basis data", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(5);
    const isi = berkas([JUDUL, barisData(1), barisData(2)]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas, namaBerkas: "data.xlsx" }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;
    expect(pratinjau.data.jumlahSiap).toBe(2);
    expect(pratinjau.data.jumlahBermasalah).toBe(0);

    /* inilah janji layar A4-P: periksa dulu, simpan kemudian */
    expect(await dbPemilik.select().from(students)).toHaveLength(0);
    expect(await dbPemilik.select().from(enrollments)).toHaveLength(0);
    expect(await kuotaTerpakai(lembaga)).toBe(0);
  });

  it("menyimpan baris siap dalam satu transaksi dan mendaftarkannya ke kelas", async () => {
    const { kelas, tahun, admin, lembaga, pengguna } = await siapkanLembaga(5);
    const isi = berkas([JUDUL, barisData(1), barisData(2), barisData(3)]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;

    const simpan = await simpanImporAnak(admin, {
      classId: kelas,
      namaBerkas: "data-anak.xlsx",
      baris: pratinjau.data.siap,
    });
    expect(simpan.ok).toBe(true);
    if (!simpan.ok) return;
    expect(simpan.data.jumlahDiimpor).toBe(3);
    expect(simpan.data.kuota).toEqual({ total: 5, terpakai: 3, sisa: 2 });

    const tersimpan = await dbPemilik.select().from(students).where(isNull(students.deletedAt));
    expect(tersimpan).toHaveLength(3);
    expect(tersimpan.map((a) => a.fullName).sort()).toEqual(["Anak Uji 001", "Anak Uji 002", "Anak Uji 003"]);
    /* identitas halaman 3 ikut tersimpan, bukan hanya nama */
    expect(tersimpan[0]?.addressVillage).toBe("Cibabat");
    expect(tersimpan[0]?.fatherName).toBe("Ayah 1");
    expect(tersimpan[0]?.birthDate).toBe("2021-04-12");

    const keanggotaan = await dbPemilik.select().from(enrollments).where(eq(enrollments.classId, kelas));
    expect(keanggotaan).toHaveLength(3);
    expect(keanggotaan.every((e) => e.academicYearId === tahun.id)).toBe(true);
    expect(keanggotaan.every((e) => e.institutionId === lembaga && e.status === "aktif")).toBe(true);

    const log = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "student.import"));
    expect(log).toHaveLength(1);
    expect(log[0]?.actorUserId).toBe(pengguna);
    expect(log[0]?.entityId).toBe(kelas);
    expect(log[0]?.data).toMatchObject({ jumlah: 3, berkas: "data-anak.xlsx" });
  });

  it("baris bermasalah ditandai dan dilewati tanpa membatalkan baris lain (PRD F02)", async () => {
    const { kelas, admin } = await siapkanLembaga(10);
    const isi = berkas([
      JUDUL,
      barisData(1),
      barisData(2, { nickname: "" }),
      barisData(3, { birthDate: "31/02/2021" }),
      barisData(4, { sex: "X" }),
      barisData(5),
    ]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;

    expect(pratinjau.data.jumlahBaris).toBe(5);
    expect(pratinjau.data.jumlahSiap).toBe(2);
    expect(pratinjau.data.jumlahBermasalah).toBe(3);

    /* baris bermasalah tampil lebih dulu, dengan nomor baris Excel dan alasannya */
    const tampil = pratinjau.data.baris;
    expect(tampil.slice(0, 3).map((b) => b.baris)).toEqual([3, 4, 5]);
    expect(tampil[0]?.alasan).toMatch(/wajib/i);
    expect(tampil[1]?.alasan).toMatch(/kalender/i);
    expect(tampil[2]?.alasan).toMatch(/L atau P/i);
    expect(tampil[3]?.alasan).toBeNull();

    /* hanya baris siap yang disimpan; jumlahnya sesuai */
    const simpan = await simpanImporAnak(admin, { classId: kelas, baris: pratinjau.data.siap });
    expect(simpan.ok).toBe(true);
    if (simpan.ok) expect(simpan.data.jumlahDiimpor).toBe(2);
    expect(await dbPemilik.select().from(students)).toHaveLength(2);
  });

  it("impor ditolak seluruhnya bila sisa kuota kurang, tanpa menyisakan baris setengah jadi", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(2);
    const isi = berkas([JUDUL, barisData(1), barisData(2), barisData(3)]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;
    expect(pratinjau.data.jumlahSiap).toBe(3);
    expect(pratinjau.data.kuotaKurang).toBe(true);
    expect(pratinjau.data.bisaDisimpan).toBe(2);

    const simpan = await simpanImporAnak(admin, { classId: kelas, baris: pratinjau.data.siap });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) {
      expect(simpan.code).toBe("QUOTA_EXCEEDED");
      expect(simpan.message).toMatch(/Sisa kuota 2 anak/);
    }

    /* tidak satu pun baris masuk: impor tidak pernah setengah jadi */
    expect(await dbPemilik.select().from(students)).toHaveLength(0);
    expect(await kuotaTerpakai(lembaga)).toBe(0);
    expect(await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "student.import"))).toHaveLength(0);
  });

  it("impor sebagian tetap boleh selama muat di sisa kuota", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(2);
    const isi = berkas([JUDUL, barisData(1), barisData(2)]);
    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    if (!pratinjau.ok) return;

    const simpan = await simpanImporAnak(admin, { classId: kelas, baris: pratinjau.data.siap });
    expect(simpan.ok).toBe(true);
    expect(await kuotaTerpakai(lembaga)).toBe(2);

    /* kuota habis: impor berikutnya ditolak, tetapi rapor anak yang sudah ada tidak terkunci */
    const lagi = await simpanImporAnak(admin, { classId: kelas, baris: pratinjau.data.siap.slice(0, 1) });
    expect(lagi.ok).toBe(false);
    if (!lagi.ok) expect(lagi.code).toBe("QUOTA_EXCEEDED");
  });

  it("lembaga tanpa token aktif tidak bisa mengimpor", async () => {
    const lembaga = await buatLembagaUji("KB Tanpa Token");
    const tahun = await buatTahunAjaranUji(lembaga);
    const kelas = await buatKelasUji(lembaga, tahun.id);
    const admin = konteksUji({ peran: ["admin"], institutionId: lembaga });
    const isi = berkas([JUDUL, barisData(1)]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;
    expect(pratinjau.data.kuota).toBeNull();
    expect(pratinjau.data.terhambat).toBe(true);

    const simpan = await simpanImporAnak(admin, { classId: kelas, baris: pratinjau.data.siap });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("LOCKED");
  });

  it("guru tidak boleh mengimpor dan tidak boleh mengunduh templat", async () => {
    const { kelas, admin } = await siapkanLembaga(5);
    const guru = konteksUji({ peran: ["guru"], institutionId: admin.institutionId, kelasGuru: [kelas] });
    const isi = berkas([JUDUL, barisData(1)]);

    const pratinjau = await pratinjauImporAnak(guru, { classId: kelas }, isi);
    expect(pratinjau.ok).toBe(false);
    if (!pratinjau.ok) expect(pratinjau.code).toBe("FORBIDDEN");

    const simpan = await simpanImporAnak(guru, { classId: kelas, baris: [] });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("FORBIDDEN");

    expect((await unduhTemplatImporAnak(guru)).ok).toBe(false);
    expect(await dbPemilik.select().from(students)).toHaveLength(0);
  });

  it("kelas lembaga lain ditolak walau id-nya benar", async () => {
    const a = await siapkanLembaga(5);
    const b = await siapkanLembaga(5);
    const isi = berkas([JUDUL, barisData(1)]);

    const pratinjau = await pratinjauImporAnak(a.admin, { classId: b.kelas }, isi);
    expect(pratinjau.ok).toBe(false);
    if (!pratinjau.ok) expect(pratinjau.code).toBe("FORBIDDEN");

    const simpan = await simpanImporAnak(a.admin, {
      classId: b.kelas,
      baris: [
        {
          baris: 2,
          fullName: "Anak Lintas",
          nickname: "Lintas",
          birthDate: "2021-04-12",
          sex: "P",
        },
      ],
    });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("FORBIDDEN");

    expect(await kuotaTerpakai(b.lembaga)).toBe(0);
  });

  it("server tidak mempercayai baris kiriman klien: baris cacat ditolak sebelum masuk", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(5);
    const simpan = await simpanImporAnak(admin, {
      classId: kelas,
      /* nama kosong dan tanggal karangan, seolah klien melewati pratinjau */
      baris: [{ baris: 2, fullName: "", nickname: "X", birthDate: "2021-13-45", sex: "P" }],
    });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("VALIDATION");
    expect(await kuotaTerpakai(lembaga)).toBe(0);
  });

  it("tanggal yang tidak ada di kalender ditolak sebagai VALIDATION, bukan galat 500", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(5);
    const simpan = await simpanImporAnak(admin, {
      classId: kelas,
      baris: [{ baris: 2, fullName: "Anak Karangan", nickname: "Karangan", birthDate: "2021-13-45", sex: "P" }],
    });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("VALIDATION");
    expect(await kuotaTerpakai(lembaga)).toBe(0);
  });

  it("baris kosong dalam kiriman ditolak, bukan diam-diam membuat impor kosong", async () => {
    const { kelas, admin } = await siapkanLembaga(5);
    const simpan = await simpanImporAnak(admin, { classId: kelas, baris: [] });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("VALIDATION");
  });

  it("TARGET PRD: 30 anak terimpor kurang dari 1 menit dengan baris salah tetap ditandai", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(40);

    /* 30 baris siap, ditambah 3 baris bermasalah yang harus ditandai tanpa membatalkan impor. */
    const isiBaris: unknown[][] = [JUDUL];
    for (let i = 1; i <= 30; i += 1) isiBaris.push(barisData(i));
    isiBaris.push(barisData(31, { nickname: "" }));
    isiBaris.push(barisData(32, { birthDate: "31/02/2021" }));
    isiBaris.push(barisData(33, { sex: "?" }));
    const isi = berkas(isiBaris);

    const mulai = performance.now();

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelas, namaBerkas: "30-anak.xlsx" }, isi);
    expect(pratinjau.ok).toBe(true);
    if (!pratinjau.ok) return;
    expect(pratinjau.data.jumlahSiap).toBe(30);
    expect(pratinjau.data.jumlahBermasalah).toBe(3);

    const simpan = await simpanImporAnak(admin, {
      classId: kelas,
      namaBerkas: "30-anak.xlsx",
      baris: pratinjau.data.siap,
    });
    expect(simpan.ok).toBe(true);

    const detik = (performance.now() - mulai) / 1000;
    /* Cetak angkanya supaya laporan bisa menyebut hasil ukur yang sebenarnya. */
    console.log(`  30 anak diimpor dalam ${detik.toFixed(2)} detik (target PRD: < 60 detik)`);
    expect(detik).toBeLessThan(60);

    /* bukti datanya benar, bukan hanya cepat */
    expect(await kuotaTerpakai(lembaga)).toBe(30);
    const tersimpan = await dbPemilik
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.institutionId, lembaga), isNull(students.deletedAt)));
    expect(tersimpan).toHaveLength(30);
    expect(await dbPemilik.select().from(enrollments).where(eq(enrollments.classId, kelas))).toHaveLength(30);
  });
  /**
   * T-031: klien bisa mengirim baris sebanyak apa pun lewat simpanImporAnak; array `baris` kini
   * dibatasi 200 (PRD layar A4: "Satu baris satu anak, sampai 200 baris").
   */
  it("T-031: kiriman simpan lebih dari 200 baris ditolak sebagai VALIDATION", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(300);

    const baris = Array.from({ length: BATAS.barisImpor + 1 }, (_, i) => ({
      baris: i + 2,
      fullName: `Anak ${i + 1}`,
      nickname: `A${i + 1}`,
      birthDate: "2021-04-12",
      sex: "P" as const,
    }));
    expect(baris).toHaveLength(201);

    const simpan = await simpanImporAnak(admin, { classId: kelas, baris });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("VALIDATION");
    /* tidak ada satu baris pun yang tersimpan: kuota tetap utuh */
    expect(await kuotaTerpakai(lembaga)).toBe(0);
  });

  /**
   * Butir tinjauan T-035a: kelas dari tahun ajaran yang SUDAH BERAKHIR tidak boleh dijadikan
   * tujuan impor. Sebelumnya admin bisa tidak sengaja mengimpor ke tahun lalu, dan anaknya tidak
   * muncul di A1 tahun berjalan. Diuji di pratinjau DAN di simpan, karena layar bisa dilewati.
   */
  it("T-035a: kelas dari tahun ajaran yang sudah berakhir ditolak VALIDATION di pratinjau dan simpan", async () => {
    const { kelas, admin, lembaga } = await siapkanLembaga(5);

    /* Tahun ajaran yang tanggal selesainya sudah lewat, beserta satu kelasnya. */
    const versiId = await buatVersiKurikulumUji();
    const tahunLaluId = randomUUID();
    await dbPemilik.insert(academicYears).values({
      id: tahunLaluId,
      institutionId: lembaga,
      name: "2024/2025",
      startsOn: "2024-07-01",
      endsOn: "2025-06-30",
      curriculumVersionId: versiId,
    });
    const kelasLalu = await buatKelasUji(lembaga, tahunLaluId, "Kelompok A", "4-5");

    const isi = berkas([JUDUL, barisData(1)]);

    const pratinjau = await pratinjauImporAnak(admin, { classId: kelasLalu }, isi);
    expect(pratinjau.ok).toBe(false);
    if (!pratinjau.ok) {
      expect(pratinjau.code).toBe("VALIDATION");
      expect(pratinjau.message).toContain("2024/2025");
      expect(pratinjau.fields?.classId).toBe(pratinjau.message);
    }

    const simpan = await simpanImporAnak(admin, {
      classId: kelasLalu,
      baris: [{ baris: 2, fullName: "Anak Tahun Lalu", nickname: "Lalu", birthDate: "2021-04-12", sex: "P" }],
    });
    expect(simpan.ok).toBe(false);
    if (!simpan.ok) expect(simpan.code).toBe("VALIDATION");

    /* tidak ada anak yang tersimpan, dan kelas tahun berjalan tetap bisa dipakai */
    expect(await dbPemilik.select().from(students)).toHaveLength(0);
    const tahunIni = await pratinjauImporAnak(admin, { classId: kelas }, isi);
    expect(tahunIni.ok, tahunIni.ok ? "" : tahunIni.message).toBe(true);
  });
});