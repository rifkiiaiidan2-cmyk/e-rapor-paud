import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import { hariIni } from "@/lib/tanggal";
import { academicYears, accessTokens, classes, enrollments, quotaChanges, students } from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { SkemaTanggal } from "@/server/validasi";
import { SkemaNisn } from "./anak";
import { hitungKuotaTerpakai, type KuotaToken } from "./token";
import {
  BATAS_BARIS_IMPOR,
  bacaBerkasImporAnak,
  barisBermasalah,
  barisSiap,
  buatTemplatImporAnak,
  GalatBerkasImpor,
  type BarisImpor,
  type BarisImporSiap,
} from "@/lib/impor/anak";
import { TEKS } from "@/messages/id";

/**
 * Impor data anak dari Excel (PRD F02, F03, F17, layar A4 dan A4-P).
 *
 * Dua langkah, seperti layar acuannya:
 *   1. pratinjauImporAnak  membaca berkas DI MEMORI, memvalidasi setiap baris, dan TIDAK menulis
 *                          apa pun ke basis data. Hasilnya baris siap, baris bermasalah beserta
 *                          alasannya, dan sisa kuota.
 *   2. simpanImporAnak     menulis baris yang SIAP dalam SATU transaksi, dengan baris token
 *                          lembaga dikunci (SELECT ... FOR UPDATE) sebelum kuota dihitung.
 *                          Satu baris gagal = seluruh impor batal, tanpa baris setengah jadi.
 *
 * Berkas unggahan tidak disimpan ke disk maupun objek penyimpanan: belum ada MinIO menurut
 * keputusan STATUS.md 2026-12-07, dan PRD memang tidak meminta berkas asal disimpan. Yang
 * disimpan hanya datanya. Catatan impor masuk audit_logs dengan nama berkas dan jumlah baris.
 *
 * Aturan kuota sama dengan tambahAnak (server/layanan/anak.ts): satu anak satu kuota sampai lulus,
 * kuota habis hanya menahan penambahan, dan baris bermasalah tidak memakai kuota.
 */

export const SkemaPratinjauImporAnak = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  /** nama berkas asal, hanya untuk ditampilkan; tidak menentukan apa pun */
  namaBerkas: z.string().trim().max(BATAS.namaBerkas).optional(),
});

export const SkemaSimpanImporAnak = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  namaBerkas: z.string().trim().max(BATAS.namaBerkas).optional(),
  /**
   * Baris yang benar-benar disimpan. Klien mengirim hasil pratinjau, tetapi server TIDAK
   * mempercayainya: bentuknya divalidasi ulang di sini lewat skema baris di bawah.
   */
  baris: z.array(
    z.object({
      baris: z.number().int().min(1),
      fullName: z.string().trim().min(2).max(BATAS.namaAnak),
      nickname: z.string().trim().min(1).max(BATAS.panggilanAnak),
      /* SkemaTanggal, bukan pola tanggal saja: 2021-13-45 harus ditolak sebagai VALIDATION,
         bukan lolos ke PostgreSQL dan berakhir sebagai galat 500. */
      birthDate: SkemaTanggal,
      sex: z.enum(["L", "P"]),
      /* SkemaNisn yang sama dengan isian A3: NISN tepat 10 angka, kosong boleh (T-034b). */
      nisn: SkemaNisn.nullable().optional(),
      nis: z.string().max(BATAS.nis).nullable().optional(),
      birthPlace: z.string().max(BATAS.tempatLahir).nullable().optional(),
      religion: z.string().max(BATAS.agama).nullable().optional(),
      childOrder: z.number().int().min(1).max(20).nullable().optional(),
      admittedAgeGroup: z.enum(["2-3", "3-4", "4-5", "5-6"]).nullable().optional(),
      admittedOn: SkemaTanggal.nullable().optional(),
      fatherName: z.string().max(BATAS.namaOrangTua).nullable().optional(),
      fatherJob: z.string().max(BATAS.pekerjaanOrangTua).nullable().optional(),
      motherName: z.string().max(BATAS.namaOrangTua).nullable().optional(),
      motherJob: z.string().max(BATAS.pekerjaanOrangTua).nullable().optional(),
      guardianName: z.string().max(BATAS.namaOrangTua).nullable().optional(),
      guardianJob: z.string().max(BATAS.pekerjaanOrangTua).nullable().optional(),
      phone: z.string().max(BATAS.telepon).nullable().optional(),
      addressStreet: z.string().max(BATAS.alamatJalan).nullable().optional(),
      addressVillage: z.string().max(BATAS.kelurahan).nullable().optional(),
      addressDistrict: z.string().max(BATAS.kecamatan).nullable().optional(),
      addressCity: z.string().max(BATAS.kota).nullable().optional(),
      addressProvince: z.string().max(BATAS.provinsi).nullable().optional(),
    }),
  )
  /**
   * Tanpa batas ini klien bisa mengirim baris sebanyak apa pun; PRD layar A4 membatasi 200 baris
   * per berkas, jadi permintaan simpan pun dibatasi angka yang sama.
   */
  .max(BATAS.barisImpor, TEKS.imporAnak.galat.barisKelebihan(BATAS.barisImpor, BATAS.barisImpor + 1)),
});

export type InputPratinjauImporAnak = z.infer<typeof SkemaPratinjauImporAnak>;
export type InputSimpanImporAnak = z.infer<typeof SkemaSimpanImporAnak>;

/** Satu baris seperti ditampilkan layar pratinjau A4-P. */
export interface BarisPratinjau {
  /** nomor baris di berkas Excel */
  baris: number;
  nama: string | null;
  panggilan: string | null;
  tanggalLahir: string | null;
  /** null = siap; berisi alasan yang tinggal ditampilkan */
  alasan: string | null;
  /** isi baris apa adanya, untuk dikirim balik saat menyimpan */
  data: BarisImpor;
}

export interface PratinjauImpor {
  namaBerkas: string | null;
  /** baris di berkas, termasuk yang bermasalah (paling banyak BATAS_TAMPIL) */
  baris: BarisPratinjau[];
  jumlahBaris: number;
  jumlahSiap: number;
  jumlahBermasalah: number;
  /** baris yang disimpan bila admin menekan tombol impor; kolom wajib sudah dijamin terisi */
  siap: BarisImporSiap[];
  kolomDiabaikan: string[];
  /** kuota lembaga sesudah pratinjau; null bila belum punya token aktif */
  kuota: KuotaToken | null;
  /** berapa anak yang boleh disimpan sekarang (min dari siap dan sisa kuota) */
  bisaDisimpan: number;
  /** pratinjau ini tidak bisa disimpan; admin harus memperbaiki berkas */
  terhambat: boolean;
  /** sisa kuota kurang dari baris siap (impor penuh ditolak, sebagian boleh) */
  kuotaKurang: boolean;
}

/**
 * Batas baris yang dikirim ke layar pratinjau. Layar acuan A4-P menampilkan 6 contoh dan menulis
 * "Menampilkan 6 dari 31 baris", jadi seluruh baris tidak perlu ikut; tetapi admin butuh
 * melihat SEMUA baris bermasalah supaya bisa memperbaikinya, ditambah baris siap secukupnya.
 */
export const BATAS_TAMPIL = 60;

/** Alasan pertama baris ditolak, digabung jadi satu kalimat untuk kolom Keadaan. */
function alasanBaris(b: BarisImpor): string | null {
  if (b.galat.length === 0) return null;
  return b.galat.map((g) => g.pesan).join(" ");
}

function kePratinjau(b: BarisImpor): BarisPratinjau {
  return {
    baris: b.baris,
    nama: b.fullName,
    panggilan: b.nickname,
    tanggalLahir: b.birthDate,
    alasan: alasanBaris(b),
    data: b,
  };
}

/**
 * Butir tinjauan T-035a: kelas tujuan impor HARUS berada di tahun ajaran yang belum berakhir.
 *
 * Sebelumnya kelas dari semua tahun ajaran boleh dipilih, sehingga admin bisa tidak sengaja
 * mengimpor anak ke kelas tahun ajaran yang sudah lewat. Anak itu tidak muncul di A1 tahun
 * berjalan (daftar A1 hanya satu tahun ajaran), jadi datanya seperti hilang.
 *
 * Aturan ini dipasang di server, bukan hanya di layar, karena layar bisa dilewati (Server Action
 * dipanggil langsung). Dipanggil SESUDAH wajibKelasTerlihat, jadi kelas lembaga lain sudah
 * dijawab FORBIDDEN lebih dulu dan tidak ada beda pesan yang membocorkan keberadaan kelas itu.
 */
async function wajibTahunAjaranBelumBerakhir(ctx: Konteks, classId: string): Promise<void> {
  const institutionId = lembagaAktif(ctx);
  type BarisTahun = { selesai: string; nama: string };
  const [satu] = await denganLembaga<BarisTahun[]>(
    institutionId,
    (tx) =>
      tx
        .select({ selesai: academicYears.endsOn, nama: academicYears.name })
        .from(classes)
        .innerJoin(academicYears, eq(academicYears.id, classes.academicYearId))
        .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId))),
    /*
     * Koneksi yang dipakai di sini SELALU menunjuk dbApp: denganLembaga hanya menerima koneksi
     * dasar, bukan transaksi. Pemanggil yang sudah di dalam transaksi tetap mendapat SAVEPOINT
     * di transaksi yang sama, jadi konteks lembaganya tidak hilang.
     */
    dbBawaan,
  );
  if (!satu) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
  if (satu.selesai < hariIni()) {
    const pesan = TEKS.imporAnak.galat.tahunAjaranBerakhir(satu.nama);
    lempar(galat("VALIDATION", pesan, { classId: pesan }));
  }
}

/** Sisa kuota tanpa mengunci baris token: untuk pratinjau, bukan untuk keputusan akhir. */
async function sisaKuota(db: PangkalanData, institutionId: string): Promise<KuotaToken | null> {
  const [token] = await db
    .select({ id: accessTokens.id, quota: accessTokens.quota })
    .from(accessTokens)
    .where(and(eq(accessTokens.institutionId, institutionId), eq(accessTokens.status, "aktif")));
  if (!token) return null;
  const [tambahan] = await db
    .select({ jumlah: sql<number>`coalesce(sum(${quotaChanges.delta}), 0)::int` })
    .from(quotaChanges)
    .where(eq(quotaChanges.tokenId, token.id));
  const total = token.quota + (tambahan?.jumlah ?? 0);
  const terpakai = await hitungKuotaTerpakai(db, institutionId);
  return { total, terpakai, sisa: total - terpakai };
}

/**
 * Langkah 1 (layar A4-A4-P): baca berkas di memori dan kembalikan pratinjau.
 *
 * Tidak menulis ke basis data. Hanya admin lembaga dan kepala satuan (anak.kelola), dan kelas
 * tujuannya harus kelas lembaga sesi (wajibKelasTerlihat).
 */
export async function pratinjauImporAnak(
  ctx: Konteks,
  input: InputPratinjauImporAnak,
  berkas: Uint8Array,
  db: BasisData = dbBawaan,
): Promise<Hasil<PratinjauImpor>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const isi = SkemaPratinjauImporAnak.parse(input);
    await wajibKelasTerlihat(ctx, isi.classId, db);
    await wajibTahunAjaranBelumBerakhir(ctx, isi.classId);

    let terbaca;
    try {
      terbaca = bacaBerkasImporAnak(berkas);
    } catch (e) {
      if (e instanceof GalatBerkasImpor) lempar(galat("VALIDATION", e.pesan, { berkas: e.pesan }));
      throw e;
    }

    if (terbaca.kolomHilang.length > 0) {
      const pesan = TEKS.imporAnak.galat.kolomWajibHilang(terbaca.kolomHilang);
      lempar(galat("VALIDATION", pesan, { berkas: pesan }));
    }

    const siap = barisSiap(terbaca.baris);
    const bermasalah = barisBermasalah(terbaca.baris);
    const kuota = await denganLembaga(institutionId, (tx) => sisaKuota(tx, institutionId), db);
    const sisa = kuota?.sisa ?? 0;
    const bisaDisimpan = Math.min(siap.length, Math.max(0, sisa));

    /*
     * Urutan tampil: baris bermasalah lebih dulu (layar acuan A4-P), lalu baris siap. Masing-masing
     * menurut nomor baris berkas supaya admin bisa langsung membuka baris yang dimaksud di Excel.
     * Bila baris bermasalah lebih dari BATAS_TAMPIL, sisanya tetap dihitung di jumlahBermasalah.
     */
    const urutBermasalah = [...bermasalah].sort((a, b) => a.baris - b.baris);
    const urutSiap = [...siap].sort((a, b) => a.baris - b.baris);
    const tampil = [...urutBermasalah, ...urutSiap].slice(0, BATAS_TAMPIL);

    return {
      namaBerkas: isi.namaBerkas ?? null,
      baris: tampil.map(kePratinjau),
      jumlahBaris: terbaca.baris.length,
      jumlahSiap: siap.length,
      jumlahBermasalah: bermasalah.length,
      siap,
      kolomDiabaikan: terbaca.kolomDiabaikan,
      kuota,
      bisaDisimpan,
      terhambat: siap.length === 0 || kuota === null,
      kuotaKurang: kuota !== null && sisa < siap.length,
    };
  });
}

export interface HasilImpor {
  jumlahDiimpor: number;
  namaBerkas: string | null;
  kuota: KuotaToken;
}

/**
 * Langkah 3 (tombol "Impor N anak"): simpan SEMUA baris dalam SATU transaksi.
 *
 * Urutan di dalam transaksi:
 *   1. kunci baris token aktif lembaga (FOR UPDATE) supaya impor bersamaan berbaris;
 *   2. hitung sisa kuota SESUDAH kunci, bukan dari angka pratinjau;
 *   3. tolak seluruh impor bila sisa kuota kurang dari jumlah baris;
 *   4. insert students + enrollments untuk setiap baris;
 *   5. catat audit student.import di transaksi yang sama.
 *
 * Galat di langkah mana pun me-rollback semuanya: impor tidak pernah setengah jadi.
 */
export async function simpanImporAnak(
  ctx: Konteks,
  input: InputSimpanImporAnak,
  db: BasisData = dbBawaan,
): Promise<Hasil<HasilImpor>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    const institutionId = lembagaAktif(ctx);
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaSimpanImporAnak.parse(input);

    if (isi.baris.length === 0) lempar(galat("VALIDATION", TEKS.imporAnak.galat.tidakAdaYangSiap));
    if (isi.baris.length > BATAS_BARIS_IMPOR) {
      lempar(galat("VALIDATION", TEKS.imporAnak.galat.barisKelebihan(BATAS_BARIS_IMPOR, isi.baris.length)));
    }
    await wajibKelasTerlihat(ctx, isi.classId, db);

    await denganLembaga(
      institutionId,
      async (tx) => {
        const [kelas] = await tx
          .select({ id: classes.id, academicYearId: classes.academicYearId })
          .from(classes)
          .where(and(eq(classes.id, isi.classId), milikLembaga(institutionId, classes.institutionId)));
        if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
        /* T-035a: tahun ajaran diperiksa ULANG di dalam transaksi, sesudah kelasnya dipastikan ada. */
        await wajibTahunAjaranBelumBerakhir(ctx, isi.classId);

        /* Kunci token aktif: semua penambahan anak lembaga ini berbaris di sini. */
        const [token] = await tx
          .select({ id: accessTokens.id, quota: accessTokens.quota })
          .from(accessTokens)
          .where(and(eq(accessTokens.institutionId, institutionId), eq(accessTokens.status, "aktif")))
          .for("update");
        if (!token) lempar(galat("LOCKED", TEKS.galat.kuotaBelumAktif));

        const [tambahan] = await tx
          .select({ jumlah: sql<number>`coalesce(sum(${quotaChanges.delta}), 0)::int` })
          .from(quotaChanges)
          .where(eq(quotaChanges.tokenId, token.id));
        const total = token.quota + (tambahan?.jumlah ?? 0);
        const terpakai = await hitungKuotaTerpakai(tx, institutionId);
        const sisa = total - terpakai;
        if (sisa < isi.baris.length) {
          const pesan =
            sisa <= 0
              ? TEKS.galat.kuotaPenuh(sisa, isi.baris.length)
              : TEKS.imporAnak.galat.kuotaTidakCukup(sisa, isi.baris.length);
          lempar(galat("QUOTA_EXCEEDED", pesan, { kuota: pesan }));
        }

        /*
         * Data anak di-insert sekaligus (satu perintah) supaya 200 baris tidak menjadi 200
         * perjalanan bolak-balik ke basis data; keanggotaan kelas menyusul dengan cara yang sama.
         */
        const barisAnak = isi.baris.map((b) => ({
          id: randomUUID(),
          institutionId,
          fullName: b.fullName,
          nickname: b.nickname,
          birthDate: b.birthDate,
          sex: b.sex,
          nisn: b.nisn ?? null,
          nis: b.nis ?? null,
          birthPlace: b.birthPlace ?? null,
          religion: b.religion ?? null,
          childOrder: b.childOrder ?? null,
          admittedAgeGroup: b.admittedAgeGroup ?? null,
          admittedOn: b.admittedOn ?? null,
          fatherName: b.fatherName ?? null,
          fatherJob: b.fatherJob ?? null,
          motherName: b.motherName ?? null,
          motherJob: b.motherJob ?? null,
          guardianName: b.guardianName ?? null,
          guardianJob: b.guardianJob ?? null,
          phone: b.phone ?? null,
          addressStreet: b.addressStreet ?? null,
          addressVillage: b.addressVillage ?? null,
          addressDistrict: b.addressDistrict ?? null,
          addressCity: b.addressCity ?? null,
          addressProvince: b.addressProvince ?? null,
        }));

        await tx.insert(students).values(barisAnak);
        await tx.insert(enrollments).values(
          barisAnak.map((a) => ({
            id: randomUUID(),
            institutionId,
            studentId: a.id,
            classId: isi.classId,
            academicYearId: kelas.academicYearId,
            status: "aktif" as const,
          })),
        );

        await catatAudit(tx, {
          institutionId,
          actorUserId: penggunaId,
          actorKind: "pengguna",
          action: "student.import",
          entity: "class",
          entityId: isi.classId,
          data: { berkas: isi.namaBerkas ?? null, jumlah: barisAnak.length },
        });
      },
      db,
    );

    const sesudah = await denganLembaga(institutionId, (tx) => sisaKuota(tx, institutionId), db);
    if (!sesudah) lempar(galat("LOCKED", TEKS.galat.kuotaBelumAktif));
    return { jumlahDiimpor: isi.baris.length, namaBerkas: isi.namaBerkas ?? null, kuota: sesudah };
  });
}

/** Templat .xlsx untuk diunduh di layar A4. Haknya sama dengan impor, jadi admin dan kepala. */
export async function unduhTemplatImporAnak(ctx: Konteks): Promise<Hasil<{ berkas: Uint8Array; namaBerkas: string }>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "anak.kelola");
    lembagaAktif(ctx);
    return { berkas: buatTemplatImporAnak(), namaBerkas: "templat-data-anak.xlsx" };
  });
}
