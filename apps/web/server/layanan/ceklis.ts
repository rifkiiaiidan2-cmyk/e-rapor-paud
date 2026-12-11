import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import {
  academicYears,
  checklistEntries,
  classes,
  curriculumNodes,
  enrollments,
  semesters,
  students,
} from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibEnrollmentTerlihat, wajibKelasTerlihat } from "@/server/scoped";
import { TEKS } from "@/messages/id";

/**
 * Ceklis TP (PRD F05 dan F06, Rancangan L05-1).
 *
 * Satu sel = satu anak (lewat enrollment), satu TP, satu semester, bernilai KM, SM, atau K.
 * Layanan ini hanya menyimpan dan membaca; layar G1 sampai G3 dan antrean tanpa sinyal menyusul
 * di L05-2 sampai L05-5.
 *
 * Empat aturan yang membentuk seluruh berkas ini (keputusan rancangan, jangan diubah diam-diam):
 *
 * 1. Sel yang dikosongkan TETAP punya baris dengan level NULL (keputusan 1). Karena itu kiriman
 *    lama dari antrean tanpa sinyal yang tiba belakangan tidak menghidupkan lagi nilai yang sudah
 *    dikosongkan: barisnya masih ada dan client_updated_at-nya lebih besar.
 * 2. Perubahan terakhir menang: upsert hanya berlaku bila client_updated_at kiriman LEBIH BESAR
 *    (ketat) dari yang tersimpan (keputusan 2). Sama atau lebih kecil = status "usang", dan
 *    hasilnya membawa nilai yang ada di server.
 * 3. Jam perangkat yang lebih dari 5 menit di depan jam server dipotong ke jam server
 *    (keputusan 3), supaya jam HP yang salah tidak mengunci sel selamanya.
 * 4. Tidak ada kunci tanggal (keputusan 4): kedua semester tahun ajaran kelas itu boleh diisi.
 *    Penguncian hanya lewat status rapor di langkah 8.
 *
 * Koneksi: seluruh fungsi memakai koneksi aplikasi (db = erapor_app, tunduk RLS) di dalam
 * denganLembaga (keputusan 7). dbPlatform TIDAK dipakai di sini.
 */

/** Nilai ceklis yang sah. Bukan BB/MB/BSH/BSB (keputusan pemilik produk). */
export const TINGKAT_CEKLIS = ["KM", "SM", "K"] as const;
export type Tingkat = (typeof TINGKAT_CEKLIS)[number];

/**
 * Jenis simpul yang boleh jadi sel ceklis: TP dan dimensi kokurikuler (L06-2). Hanya dipakai
 * simpanSelCeklis; pembaca lain mencari lewat id TP atau kind objective, jadi sel dimensi tidak
 * ikut terhitung di "Ceklis n%" dan peta TP (dikunci tes ceklis.test.ts).
 */
const KIND_SEL_CEKLIS = ["objective", "dimension"];

/** Kenapa satu sel ditolak. Ditolak per sel, bukan per kiriman. */
export type AlasanTolakSel = "anak_tidak_aktif" | "anak_bukan_kelas_ini" | "tp_tidak_dikenal";

export interface SelCeklisHasil {
  enrollmentId: string;
  nodeId: string;
  status: "tersimpan" | "usang" | "ditolak";
  /** nilai yang berlaku di server SESUDAH kiriman ini; null untuk sel yang ditolak */
  level: Tingkat | null;
  alasan: AlasanTolakSel | null;
}

export interface MatriksCeklis {
  tp: { id: string; kode: string; judul: string }[];
  anak: { enrollmentId: string; nama: string; panggilan: string }[];
  sel: { enrollmentId: string; nodeId: string; level: Tingkat }[];
}

/**
 * Peta TP satu kelas: pohon elemen > sub-elemen > TP beserta jumlah anak aktif yang BELUM terisi
 * di semester itu (Rancangan L05-3, layar G3). Dipakai dua hal: pilihan "Tujuan pembelajaran"
 * ("(n kosong)" pada label) dan pengalih /kelas/[kelasId]/ceklis yang membuka TP pertama yang
 * masih kosong.
 */
export interface PetaCeklis {
  /** anak berstatus aktif di kelas itu (sama dengan jumlah baris matriks) */
  jumlahAnak: number;
  elemen: {
    id: string;
    kode: string;
    judul: string;
    subelemen: {
      id: string;
      kode: string;
      /**
       * Kode capaian induknya. Buku rapor menyebut sub-elemen dengan kode CAPAIAN + kode
       * sub-elemen ("A.I", "D.II"), dan begitulah DESIGN.md 7.3 menuliskannya. Kolom code
       * sub-elemen sendiri hanya berisi angka romawi, jadi kode capaian ikut dibawa untuk
       * ditampilkan, bukan sebagai tingkat baru di pohon.
       */
      kodeCapaian: string;
      judul: string;
      tp: { id: string; kode: string; judul: string; kosong: number }[];
    }[];
  }[];
}

export interface CeklisAnak {
  bisaDiubah: boolean;
  elemen: {
    id: string;
    kode: string;
    judul: string;
    /** persen TP elemen ini yang sudah berisi, dibulatkan ke bawah */
    persen: number;
    subelemen: {
      id: string;
      kode: string;
      /** kode capaian induknya, untuk label "A.I" seperti buku (sama dengan PetaCeklis, T-051) */
      kodeCapaian: string;
      judul: string;
      tp: { id: string; kode: string; judul: string; level: Tingkat | null }[];
    }[];
  }[];
  /**
   * Delapan dimensi kokurikuler (L06-2): simpul akar kind dimension urut sort_order, dengan nilai
   * KM/SM/K anak ini. Kosong bila kurikulum versi itu tidak memuat dimensi (tab tidak tampil).
   * TIDAK ikut persen elemen dan "Ceklis n%": dimensi bukan TP.
   */
  kokurikuler: { id: string; kode: string; judul: string; level: Tingkat | null }[];
}

/**
 * Ceklis satu anak dilihat dari dalam kelasnya (layar G2, Rancangan L05-5 misi 1): isi ceklisnya
 * sama dengan bacaCeklisAnak, ditambah identitas anak dan urutannya di kelas untuk tombol
 * sebelumnya/berikutnya.
 */
export interface CeklisAnakDiKelas {
  enrollmentId: string;
  nama: string;
  panggilan: string;
  bisaDiubah: boolean;
  elemen: CeklisAnak["elemen"];
  kokurikuler: CeklisAnak["kokurikuler"];
  urutan: {
    /**
     * Nomor anak di antara anak AKTIF kelas itu, urut nama lengkap (1 = pertama). NULL bila anak
     * tidak termasuk urutan, yaitu anak berstatus keluar atau lulus: isiannya tetap terbaca, tetapi
     * ia tidak punya tetangga untuk dituju.
     */
    posisi: number | null;
    /** jumlah anak AKTIF di kelas itu; anak keluar tidak dihitung */
    jumlah: number;
    /** students.id anak sebelumnya/berikutnya dalam urutan; null di ujung atau di luar urutan */
    sebelumnya: string | null;
    berikutnya: string | null;
  };
}

/* ------------------------------------------------------------------ *
 * Skema masukan
 * ------------------------------------------------------------------ */

/**
 * Nilai ceklis dari klien. Ditulis sebagai refine, bukan z.enum, supaya pesan galatnya dari
 * messages/id.ts (Zod 4 memakai pesan bawaan berbahasa Inggris bila tidak diberi pesan).
 */
const SkemaTingkat = z
  .string()
  .refine((nilai): nilai is Tingkat => (TINGKAT_CEKLIS as readonly string[]).includes(nilai), TEKS.galat.levelCeklisTidakSah);

export const SkemaSimpanSelCeklis = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
  sel: z
    .array(
      z.object({
        enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
        nodeId: z.string().uuid(TEKS.galat.subelemenCeklisTidakAda),
        level: SkemaTingkat.nullable(),
        clientUpdatedAt: z.iso.datetime(TEKS.galat.waktuCeklisTidakSah),
      }),
    )
    .min(1, TEKS.galat.selCeklisKosong)
    .max(BATAS.selCeklisPerKirim, TEKS.galat.selCeklisTerlaluBanyak(BATAS.selCeklisPerKirim)),
});

export const SkemaBacaMatriks = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
  subelementId: z.string().uuid(TEKS.galat.subelemenCeklisTidakAda),
});

export const SkemaBacaPeta = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
});

export const SkemaBacaCeklisAnak = z.object({
  enrollmentId: z.string().uuid(TEKS.galat.anakTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
});

/**
 * G2 memakai studentId (students.id, sama dengan rute A3), BUKAN enrollmentId: alamat layar
 * menyebut anak, bukan baris pendaftarannya. Enrollment-nya dicari layanan dari kelas + tahun
 * ajaran kelas itu.
 */
export const SkemaBacaCeklisAnakDiKelas = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  studentId: z.string().uuid(TEKS.galat.anakTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
});

/** Rancangan L05-6 keputusan 7: audit isian massal SM; selnya sendiri tersimpan lewat simpanSelCeklis. */
export const SkemaCatatIsiKosongSM = z.object({
  classId: z.string().uuid(TEKS.galat.kelasTidakAda),
  semesterId: z.string().uuid(TEKS.galat.semesterCeklisTidakAda),
  nodeId: z.string().uuid(TEKS.galat.subelemenCeklisTidakAda),
  jumlah: z.number().int().min(1).max(BATAS.selCeklisPerKirim),
  urungkan: z.boolean(),
});

export type InputSimpanSelCeklis = z.infer<typeof SkemaSimpanSelCeklis>;
export type InputCatatIsiKosongSM = z.infer<typeof SkemaCatatIsiKosongSM>;
export type InputBacaMatriks = z.infer<typeof SkemaBacaMatriks>;
export type InputBacaPeta = z.infer<typeof SkemaBacaPeta>;
export type InputBacaCeklisAnak = z.infer<typeof SkemaBacaCeklisAnak>;
export type InputBacaCeklisAnakDiKelas = z.infer<typeof SkemaBacaCeklisAnakDiKelas>;

/* ------------------------------------------------------------------ *
 * Bantu
 * ------------------------------------------------------------------ */

/** Batas jam perangkat yang masih dipercaya: 5 menit di depan jam server (keputusan 3). */
const BATAS_JAM_MAJU_MS = 5 * 60 * 1000;

/**
 * Waktu kiriman dalam bentuk Date, dipotong ke jam server bila terlalu maju.
 * "Terlalu maju" = lebih dari 5 menit di depan jam server; potongannya = jam server saat ini.
 */
export function waktuKiriman(iso: string, jamServer: number): Date {
  const waktu = Date.parse(iso);
  return waktu > jamServer + BATAS_JAM_MAJU_MS ? new Date(jamServer) : new Date(waktu);
}

/** Nilai kolom level (text) menjadi Tingkat. Nilai di luar KM/SM/K dijaga check di database. */
function keTingkat(nilai: string | null): Tingkat | null {
  return nilai === "KM" || nilai === "SM" || nilai === "K" ? nilai : null;
}

/** Kunci satu sel untuk peta di memori: anak dan TP-nya. */
function kunciSel(enrollmentId: string, nodeId: string): string {
  return enrollmentId + "|" + nodeId;
}

/**
 * Kelas, tahun ajarannya, dan versi kurikulumnya. Kelas sudah dipastikan terlihat pemanggil
 * (wajibKelasTerlihat); pembacaan ulang ini hanya mengambil tahun ajaran dan versi kurikulumnya.
 */
export async function kelasDanVersi(
  db: PangkalanData,
  institutionId: string,
  classId: string,
): Promise<{ academicYearId: string; curriculumVersionId: string }> {
  const [baris] = await db
    .select({ academicYearId: classes.academicYearId, curriculumVersionId: academicYears.curriculumVersionId })
    .from(classes)
    .innerJoin(academicYears, eq(academicYears.id, classes.academicYearId))
    .where(and(eq(classes.id, classId), milikLembaga(institutionId, classes.institutionId)));
  if (!baris) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
  return baris;
}

/**
 * Memastikan semester yang dikirim memang semester tahun ajaran kelas itu (keputusan 4: yang
 * diperiksa HANYA kepemilikan tahun ajarannya, bukan tanggal; kedua semester selalu boleh diisi).
 * Selain itu VALIDATION untuk SELURUH kiriman, bukan per sel.
 */
export async function wajibSemesterTahunAjaran(
  db: PangkalanData,
  institutionId: string,
  semesterId: string,
  academicYearId: string,
): Promise<void> {
  const [semester] = await db
    .select({ academicYearId: semesters.academicYearId })
    .from(semesters)
    .where(and(eq(semesters.id, semesterId), milikLembaga(institutionId, semesters.institutionId)));
  if (!semester) {
    lempar(galat("VALIDATION", TEKS.galat.semesterCeklisTidakAda, { semesterId: TEKS.galat.semesterCeklisTidakAda }));
  }
  if (semester.academicYearId !== academicYearId) {
    lempar(
      galat("VALIDATION", TEKS.galat.semesterBukanTahunAjaranKelas, {
        semesterId: TEKS.galat.semesterBukanTahunAjaranKelas,
      }),
    );
  }
}

/** Id pengguna sesi; wajibBoleh sudah memastikan sesinya ada. */
export function penggunaSesi(ctx: Konteks): string {
  const id = ctx.pengguna?.id;
  if (!id) lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
  return id;
}

/* ------------------------------------------------------------------ *
 * Simpan sel (G3)
 * ------------------------------------------------------------------ */

/**
 * Menyimpan sekumpulan sel ceklis. Urutan hasil SAMA dengan urutan masukan.
 *
 * Ditolak PER SEL (bukan per kiriman): anak bukan anggota kelas+tahun ajaran ini
 * ("anak_bukan_kelas_ini"), anak berstatus keluar/lulus ("anak_tidak_aktif", keputusan 5), dan
 * simpul yang bukan TP atau dimensi kokurikuler dari versi kurikulum tahun ajaran kelas itu
 * ("tp_tidak_dikenal"; namanya tetap, L06-2 hanya menambah `dimension` sebagai simpul yang sah).
 * Dimensi memakai tabel, aturan terbaru-menang, dan antrean yang sama dengan TP.
 *
 * Sel ganda dalam satu kiriman (kunci sama muncul dua kali): hanya yang clientUpdatedAt-nya
 * terbesar yang diproses; sisanya berstatus "usang".
 */
export async function simpanSelCeklis(
  ctx: Konteks,
  input: InputSimpanSelCeklis,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ sel: SelCeklisHasil[] }>> {
  return bungkus(async () => {
    const isi = SkemaSimpanSelCeklis.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    const penggunaId = penggunaSesi(ctx);
    const jamServer = Date.now();

    /*
     * Penjaga kelas dipanggil SESUDAH authorize dan SEBELUM transaksi, sama seperti layanan lain
     * (akademik.ts, anak.ts, impor.ts): penjaganya menerima BasisData, bukan Transaksi, dan ia
     * membuka transaksinya sendiri dengan konteks lembaga yang sama.
     */
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        /* Keanggotaan kelas dan keadaan anak, satu kueri untuk semua sel kiriman ini. */
        const idEnrollment = [...new Set(isi.sel.map((s) => s.enrollmentId))];
        const barisEnrollment = await tx
          .select({
            id: enrollments.id,
            classId: enrollments.classId,
            academicYearId: enrollments.academicYearId,
            status: enrollments.status,
          })
          .from(enrollments)
          .where(and(milikLembaga(institutionId, enrollments.institutionId), inArray(enrollments.id, idEnrollment)));
        const petaEnrollment = new Map(barisEnrollment.map((b) => [b.id, b]));

        /* Simpul yang sah: TP (objective) atau dimensi kokurikuler (dimension) dari versi kurikulum tahun ajaran kelas ini. */
        const idNode = [...new Set(isi.sel.map((s) => s.nodeId))];
        const barisNodeSah = await tx
          .select({ id: curriculumNodes.id })
          .from(curriculumNodes)
          .where(
            and(
              eq(curriculumNodes.versionId, kelas.curriculumVersionId),
              inArray(curriculumNodes.kind, KIND_SEL_CEKLIS),
              inArray(curriculumNodes.id, idNode),
            ),
          );
        const petaNodeSah = new Set(barisNodeSah.map((b) => b.id));

        /* 1. Saring per sel; simpan alasan penolakan menurut urutan masukan. */
        const alasan: (AlasanTolakSel | null)[] = isi.sel.map((sel) => {
          const enrollment = petaEnrollment.get(sel.enrollmentId);
          if (
            !enrollment ||
            enrollment.classId !== isi.classId ||
            enrollment.academicYearId !== kelas.academicYearId
          ) {
            return "anak_bukan_kelas_ini";
          }
          if (enrollment.status !== "aktif") return "anak_tidak_aktif";
          if (!petaNodeSah.has(sel.nodeId)) return "tp_tidak_dikenal";
          return null;
        });

        /* 2. Waktu kiriman (dipotong bila jam perangkat terlalu maju), lalu buang sel ganda:
              yang clientUpdatedAt-nya terbesar yang diproses. */
        const waktu = isi.sel.map((sel) => waktuKiriman(sel.clientUpdatedAt, jamServer));
        const pemenang = new Map<string, number>();
        isi.sel.forEach((sel, i) => {
          if (alasan[i] !== null) return;
          const kunci = kunciSel(sel.enrollmentId, sel.nodeId);
          const sekarang = pemenang.get(kunci);
          if (sekarang === undefined) {
            pemenang.set(kunci, i);
            return;
          }
          const waktuLama = waktu[sekarang];
          const waktuBaru = waktu[i];
          if (waktuLama !== undefined && waktuBaru !== undefined && waktuBaru > waktuLama) {
            pemenang.set(kunci, i);
          }
        });

        /* 3. Upsert SATU pernyataan: yang kalah dari nilai di server tidak kembali dari returning. */
        const indeksPemenang = [...pemenang.values()];
        const tersimpan = new Map<string, Tingkat | null>();
        if (indeksPemenang.length > 0) {
          const nilai = indeksPemenang.flatMap((i) => {
            const sel = isi.sel[i];
            const w = waktu[i];
            if (!sel || !w) return [];
            return [
              {
                institutionId,
                enrollmentId: sel.enrollmentId,
                semesterId: isi.semesterId,
                nodeId: sel.nodeId,
                level: sel.level,
                clientUpdatedAt: w,
                updatedBy: penggunaId,
              },
            ];
          });
          if (nilai.length > 0) {
            const kembali = await tx
              .insert(checklistEntries)
              .values(nilai)
              .onConflictDoUpdate({
                target: [checklistEntries.enrollmentId, checklistEntries.semesterId, checklistEntries.nodeId],
                set: {
                  level: sql`excluded.level`,
                  clientUpdatedAt: sql`excluded.client_updated_at`,
                  updatedBy: sql`excluded.updated_by`,
                  updatedAt: sql`now()`,
                },
                /* Ketat: nilai yang sama atau lebih baru di server tidak ditimpa (keputusan 2). */
                setWhere: sql`${checklistEntries.clientUpdatedAt} < excluded.client_updated_at`,
              })
              .returning({
                enrollmentId: checklistEntries.enrollmentId,
                nodeId: checklistEntries.nodeId,
                level: checklistEntries.level,
              });
            for (const b of kembali) tersimpan.set(kunciSel(b.enrollmentId, b.nodeId), keTingkat(b.level));
          }
        }

        /* 4. Sel yang tidak kembali dari returning berstatus "usang": hasilnya membawa nilai
              yang ada di server, jadi nilainya dibaca sekali untuk semua sel seperti itu. */
        const butuhNilaiServer = isi.sel.filter(
          (sel, i) => alasan[i] === null && !tersimpan.has(kunciSel(sel.enrollmentId, sel.nodeId)),
        );
        const nilaiServer = new Map<string, Tingkat | null>();
        if (butuhNilaiServer.length > 0) {
          const idEnrollmentServer = [...new Set(butuhNilaiServer.map((s) => s.enrollmentId))];
          const idNodeServer = [...new Set(butuhNilaiServer.map((s) => s.nodeId))];
          const baris = await tx
            .select({
              enrollmentId: checklistEntries.enrollmentId,
              nodeId: checklistEntries.nodeId,
              level: checklistEntries.level,
            })
            .from(checklistEntries)
            .where(
              and(
                milikLembaga(institutionId, checklistEntries.institutionId),
                eq(checklistEntries.semesterId, isi.semesterId),
                inArray(checklistEntries.enrollmentId, idEnrollmentServer),
                inArray(checklistEntries.nodeId, idNodeServer),
              ),
            );
          for (const b of baris) nilaiServer.set(kunciSel(b.enrollmentId, b.nodeId), keTingkat(b.level));
        }

        const hasil: SelCeklisHasil[] = isi.sel.map((sel, i) => {
          const kunci = kunciSel(sel.enrollmentId, sel.nodeId);
          const tolak = alasan[i] ?? null;
          if (tolak !== null) {
            return { enrollmentId: sel.enrollmentId, nodeId: sel.nodeId, status: "ditolak", level: null, alasan: tolak };
          }
          if (tersimpan.has(kunci)) {
            return {
              enrollmentId: sel.enrollmentId,
              nodeId: sel.nodeId,
              status: "tersimpan",
              level: tersimpan.get(kunci) ?? null,
              alasan: null,
            };
          }
          return {
            enrollmentId: sel.enrollmentId,
            nodeId: sel.nodeId,
            status: "usang",
            level: nilaiServer.get(kunci) ?? null,
            alasan: null,
          };
        });

        return { sel: hasil };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Baca matriks satu sub-elemen untuk seluruh kelas (G3 laptop)
 * ------------------------------------------------------------------ */

/** Matriks TP x anak untuk satu sub-elemen dan satu semester. Hanya anak berstatus aktif. */
export async function bacaMatriksCeklis(
  ctx: Konteks,
  input: InputBacaMatriks,
  db: BasisData = dbBawaan,
): Promise<Hasil<MatriksCeklis>> {
  return bungkus(async () => {
    const isi = SkemaBacaMatriks.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        /* Sub-elemen harus dari versi kurikulum tahun ajaran kelas ini. */
        const [subelemen] = await tx
          .select({ id: curriculumNodes.id })
          .from(curriculumNodes)
          .where(
            and(
              eq(curriculumNodes.id, isi.subelementId),
              eq(curriculumNodes.versionId, kelas.curriculumVersionId),
              eq(curriculumNodes.kind, "subelement"),
            ),
          );
        if (!subelemen) {
          lempar(
            galat("VALIDATION", TEKS.galat.subelemenCeklisTidakAda, {
              subelementId: TEKS.galat.subelemenCeklisTidakAda,
            }),
          );
        }

        const tp = await tx
          .select({ id: curriculumNodes.id, kode: curriculumNodes.code, judul: curriculumNodes.title })
          .from(curriculumNodes)
          .where(and(eq(curriculumNodes.parentId, isi.subelementId), eq(curriculumNodes.kind, "objective")))
          .orderBy(asc(curriculumNodes.sortOrder));

        const anak = await tx
          .select({ enrollmentId: enrollments.id, nama: students.fullName, panggilan: students.nickname })
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.academicYearId, kelas.academicYearId),
              /* keputusan 5: anak keluar atau lulus tidak muncul di matriks kelas */
              eq(enrollments.status, "aktif"),
              isNull(students.deletedAt),
            ),
          )
          .orderBy(asc(students.fullName));

        const idAnak = anak.map((a) => a.enrollmentId);
        const idTp = tp.map((t) => t.id);
        const sel: { enrollmentId: string; nodeId: string; level: Tingkat }[] = [];
        if (idAnak.length > 0 && idTp.length > 0) {
          const baris = await tx
            .select({
              enrollmentId: checklistEntries.enrollmentId,
              nodeId: checklistEntries.nodeId,
              level: checklistEntries.level,
            })
            .from(checklistEntries)
            .where(
              and(
                milikLembaga(institutionId, checklistEntries.institutionId),
                eq(checklistEntries.semesterId, isi.semesterId),
                inArray(checklistEntries.enrollmentId, idAnak),
                inArray(checklistEntries.nodeId, idTp),
                /* sel kosong (level NULL) tidak ikut: layar menampilkannya sebagai kosong */
                isNotNull(checklistEntries.level),
              ),
            );
          for (const b of baris) {
            const level = keTingkat(b.level);
            if (level !== null) sel.push({ enrollmentId: b.enrollmentId, nodeId: b.nodeId, level });
          }
        }

        return { tp, anak, sel };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Baca peta TP satu kelas (G3): pohon kurikulum + jumlah sel kosong
 * ------------------------------------------------------------------ */

/**
 * Peta TP satu kelas untuk satu semester (Rancangan L05-3).
 *
 * "kosong" = jumlahAnak dikurangi banyaknya anak aktif yang sudah punya baris ceklis BERISI
 * (level bukan NULL) untuk TP itu di semester itu. Anak yang selnya dikosongkan kembali
 * (level NULL, keputusan 1 L05-1) kembali dihitung kosong.
 *
 * Satu kueri hitung dengan group by node_id, bukan satu kueri per TP: satu kelas bisa berisi
 * belasan anak dan satu kurikulum 266 TP, jadi kueri per TP akan menjadi ratusan kueri.
 *
 * Hak dan penjaganya sama dengan bacaMatriksCeklis (ceklis.isi + wajibKelasTerlihat), dan
 * seluruhnya berjalan di koneksi aplikasi di dalam denganLembaga. dbPlatform tidak dipakai.
 */
export async function bacaPetaCeklis(
  ctx: Konteks,
  input: InputBacaPeta,
  db: BasisData = dbBawaan,
): Promise<Hasil<PetaCeklis>> {
  return bungkus(async () => {
    const isi = SkemaBacaPeta.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        /* Anak aktif saja, sama dengan bacaMatriksCeklis (keputusan 5: anak keluar tidak dihitung). */
        const anak = await tx
          .select({ enrollmentId: enrollments.id })
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.academicYearId, kelas.academicYearId),
              eq(enrollments.status, "aktif"),
              isNull(students.deletedAt),
            ),
          );
        const jumlahAnak = anak.length;

        const simpul = await bacaPohonKurikulum(tx, kelas.curriculumVersionId);
        const anakKind = anakMenurutKind(simpul);

        const terisi = new Map<string, number>();
        if (jumlahAnak > 0) {
          const baris = await tx
            .select({ nodeId: checklistEntries.nodeId, jumlah: sql<number>`count(*)::int` })
            .from(checklistEntries)
            .where(
              and(
                milikLembaga(institutionId, checklistEntries.institutionId),
                eq(checklistEntries.semesterId, isi.semesterId),
                inArray(
                  checklistEntries.enrollmentId,
                  anak.map((a) => a.enrollmentId),
                ),
                isNotNull(checklistEntries.level),
              ),
            )
            .groupBy(checklistEntries.nodeId);
          for (const b of baris) terisi.set(b.nodeId, b.jumlah);
        }

        const elemen = simpul
          .filter((s) => s.kind === "element" && s.parentId === null)
          .map((e) => ({
            id: e.id,
            kode: e.kode,
            judul: e.judul,
            subelemen: anakKind(e.id, "outcome").flatMap((capaian) =>
              anakKind(capaian.id, "subelement").map((sub) => ({
                id: sub.id,
                kode: sub.kode,
                kodeCapaian: capaian.kode,
                judul: sub.judul,
                tp: anakKind(sub.id, "objective").map((tp) => ({
                  id: tp.id,
                  kode: tp.kode,
                  judul: tp.judul,
                  kosong: Math.max(0, jumlahAnak - (terisi.get(tp.id) ?? 0)),
                })),
              })),
            ),
          }));

        return { jumlahAnak, elemen };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Ringkas ceklis satu kelas (G1)
 * ------------------------------------------------------------------ */

export interface RingkasCeklisKelas {
  /** jumlah TP versi kurikulum tahun ajaran kelas itu, penyebut "Ceklis n%" */
  jumlahTp: number;
  /** anak AKTIF kelas itu, urut nama lengkap; terisi = TP berisi (level bukan NULL) semester itu */
  anak: { studentId: string; enrollmentId: string; nama: string; terisi: number }[];
}

/**
 * Berapa TP yang sudah terisi per anak aktif satu kelas di satu semester (G1, Rancangan L05-6
 * misi 1). Satu kueri hitung group by enrollment, hanya TP versi kurikulum tahun ajaran kelas itu,
 * jadi baris ceklis yang tersisa dari versi lain tidak ikut terhitung.
 *
 * Hak dan penjaga sama dengan bacaPetaCeklis (ceklis.isi + wajibKelasTerlihat, denganLembaga).
 */
export async function bacaRingkasCeklisKelas(
  ctx: Konteks,
  input: InputBacaPeta,
  db: BasisData = dbBawaan,
): Promise<Hasil<RingkasCeklisKelas>> {
  return bungkus(async () => {
    const isi = SkemaBacaPeta.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        const tpVersi = and(
          eq(curriculumNodes.versionId, kelas.curriculumVersionId),
          eq(curriculumNodes.kind, "objective"),
        );
        const [hitungTp] = await tx
          .select({ jumlah: sql<number>`count(*)::int` })
          .from(curriculumNodes)
          .where(tpVersi);

        /* Anak aktif saja (keputusan 5 L05-1), sama dengan bacaPetaCeklis. */
        const anak = await tx
          .select({ studentId: students.id, enrollmentId: enrollments.id, nama: students.fullName })
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.academicYearId, kelas.academicYearId),
              eq(enrollments.status, "aktif"),
              isNull(students.deletedAt),
            ),
          )
          .orderBy(asc(students.fullName));

        const terisi = new Map<string, number>();
        if (anak.length > 0) {
          const baris = await tx
            .select({ enrollmentId: checklistEntries.enrollmentId, jumlah: sql<number>`count(*)::int` })
            .from(checklistEntries)
            .innerJoin(curriculumNodes, eq(curriculumNodes.id, checklistEntries.nodeId))
            .where(
              and(
                milikLembaga(institutionId, checklistEntries.institutionId),
                eq(checklistEntries.semesterId, isi.semesterId),
                inArray(
                  checklistEntries.enrollmentId,
                  anak.map((a) => a.enrollmentId),
                ),
                isNotNull(checklistEntries.level),
                tpVersi,
              ),
            )
            .groupBy(checklistEntries.enrollmentId);
          for (const b of baris) terisi.set(b.enrollmentId, b.jumlah);
        }

        return {
          jumlahTp: hitungTp?.jumlah ?? 0,
          anak: anak.map((a) => ({ ...a, terisi: terisi.get(a.enrollmentId) ?? 0 })),
        };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Audit "Isi yang kosong dengan SM" (G3)
 * ------------------------------------------------------------------ */

/**
 * Mencatat isian massal SM atau urungkannya (Rancangan L05-6 keputusan 7). Sel-selnya TIDAK
 * ditulis di sini: layar mengisinya lewat jalur klik biasa (antrean + simpanSelCeklis), jadi aturan
 * last-write-wins dan penolakan per sel tetap satu sumber. Layar memanggil aksi ini sesudah
 * kirimannya selesai, dan tombolnya hanya jalan saat ada sinyal.
 *
 * Penjaga sama dengan simpanSelCeklis; nodeId wajib TP versi kurikulum kelas itu.
 */
export async function catatIsiKosongSM(
  ctx: Konteks,
  input: InputCatatIsiKosongSM,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ jumlah: number }>> {
  return bungkus(async () => {
    const isi = SkemaCatatIsiKosongSM.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    const penggunaId = penggunaSesi(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, kelas.academicYearId);

        const [tp] = await tx
          .select({ id: curriculumNodes.id })
          .from(curriculumNodes)
          .where(
            and(
              eq(curriculumNodes.id, isi.nodeId),
              eq(curriculumNodes.versionId, kelas.curriculumVersionId),
              eq(curriculumNodes.kind, "objective"),
            ),
          );
        if (!tp) {
          lempar(galat("VALIDATION", TEKS.galat.subelemenCeklisTidakAda, { nodeId: TEKS.galat.subelemenCeklisTidakAda }));
        }

        await catatAudit(tx, {
          institutionId,
          actorUserId: penggunaId,
          actorKind: "pengguna",
          action: isi.urungkan ? "checklist.undo_fill_empty_sm" : "checklist.fill_empty_sm",
          entity: "class",
          entityId: isi.classId,
          data: { semesterId: isi.semesterId, nodeId: isi.nodeId, jumlah: isi.jumlah },
        });
        return { jumlah: isi.jumlah };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Baca seluruh ceklis satu anak (G2)
 * ------------------------------------------------------------------ */

interface SimpulKurikulum {
  id: string;
  parentId: string | null;
  kind: string;
  kode: string;
  judul: string;
}

/** Seluruh simpul satu versi kurikulum, urut sort_order lalu kode: satu kueri, disusun di memori. */
async function bacaPohonKurikulum(db: PangkalanData, versionId: string): Promise<SimpulKurikulum[]> {
  return db
    .select({
      id: curriculumNodes.id,
      parentId: curriculumNodes.parentId,
      kind: curriculumNodes.kind,
      kode: curriculumNodes.code,
      judul: curriculumNodes.title,
    })
    .from(curriculumNodes)
    .where(eq(curriculumNodes.versionId, versionId))
    .orderBy(asc(curriculumNodes.sortOrder), asc(curriculumNodes.code));
}

/** Pencari anak simpul menurut kind. Capaian dilewati sendiri oleh pemanggil. */
function anakMenurutKind(simpul: SimpulKurikulum[]): (id: string, kind: string) => SimpulKurikulum[] {
  const anakDari = new Map<string, SimpulKurikulum[]>();
  for (const s of simpul) {
    if (!s.parentId) continue;
    const daftar = anakDari.get(s.parentId);
    if (daftar) daftar.push(s);
    else anakDari.set(s.parentId, [s]);
  }
  return (id, kind) => (anakDari.get(id) ?? []).filter((s) => s.kind === kind);
}

/**
 * Seluruh TP satu anak untuk satu semester, tersusun elemen > sub-elemen > TP (capaian dilewati,
 * karena rapor PAUD menyusun narasi per sub-elemen). persen = bagian TP elemen itu yang sudah
 * berisi, dibulatkan ke bawah.
 *
 * Anak berstatus keluar atau lulus tetap terbaca (keputusan 5): isian lamanya harus bisa dilihat,
 * tetapi bisaDiubah false sehingga layar menampilkannya tanpa papan ketik.
 */
export async function bacaCeklisAnak(
  ctx: Konteks,
  input: InputBacaCeklisAnak,
  db: BasisData = dbBawaan,
): Promise<Hasil<CeklisAnak>> {
  return bungkus(async () => {
    const isi = SkemaBacaCeklisAnak.parse(input);
    const institutionId = lembagaAktif(ctx);

    /*
     * Butir tinjauan T-043a: authorize LEBIH DULU, baru basis data. Urutan sebelumnya membaca
     * enrollment (wajibEnrollmentTerlihat) sebelum memeriksa peran, sehingga pemanggil tanpa hak
     * ceklis.isi sempat menyentuh basis data.
     *
     * Pemeriksaan pertama memakai classId kelas tugas guru (ctx.kelasGuru[0]) karena authorize
     * MENOLAK ceklis.isi tanpa classId untuk guru (authorize.test.ts "guru ditolak bila kelas tidak
     * disebut"), sedangkan rancangan menulis "tanpa classId". Yang diperiksa di sini tetap PERAN
     * dan keberadaan penugasan, bukan kelas anaknya; lingkup kelas yang sebenarnya diperiksa pada
     * panggilan kedua, dengan classId hasil penjaga. Dua-duanya sinkron, jadi tidak ada kueri di
     * antaranya selain penjaga itu sendiri.
     */
    wajibBoleh(ctx, "ceklis.isi", { classId: ctx.kelasGuru[0] });
    const { classId } = await wajibEnrollmentTerlihat(ctx, isi.enrollmentId, db);
    wajibBoleh(ctx, "ceklis.isi", { classId });

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [enrollment] = await tx
          .select({
            id: enrollments.id,
            academicYearId: enrollments.academicYearId,
            status: enrollments.status,
            curriculumVersionId: academicYears.curriculumVersionId,
          })
          .from(enrollments)
          .innerJoin(academicYears, eq(academicYears.id, enrollments.academicYearId))
          .where(and(eq(enrollments.id, isi.enrollmentId), milikLembaga(institutionId, enrollments.institutionId)));
        if (!enrollment) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));
        await wajibSemesterTahunAjaran(tx, institutionId, isi.semesterId, enrollment.academicYearId);

        /* Pohon kurikulum versi tahun ajaran anak ini: satu kueri, lalu disusun di memori. */
        const simpul = await bacaPohonKurikulum(tx, enrollment.curriculumVersionId);
        const anakKind = anakMenurutKind(simpul);

        /* Nilai yang tersimpan untuk anak ini di semester ini. */
        const baris = await tx
          .select({ nodeId: checklistEntries.nodeId, level: checklistEntries.level })
          .from(checklistEntries)
          .where(
            and(
              milikLembaga(institutionId, checklistEntries.institutionId),
              eq(checklistEntries.enrollmentId, isi.enrollmentId),
              eq(checklistEntries.semesterId, isi.semesterId),
            ),
          );
        const nilai = new Map(baris.map((b) => [b.nodeId, keTingkat(b.level)]));

        const elemen = simpul
          .filter((s) => s.kind === "element" && s.parentId === null)
          .map((e) => {
            const subelemen = anakKind(e.id, "outcome").flatMap((capaian) =>
              anakKind(capaian.id, "subelement").map((sub) => ({
                id: sub.id,
                kode: sub.kode,
                kodeCapaian: capaian.kode,
                judul: sub.judul,
                tp: anakKind(sub.id, "objective").map((tp) => ({
                  id: tp.id,
                  kode: tp.kode,
                  judul: tp.judul,
                  level: nilai.get(tp.id) ?? null,
                })),
              })),
            );
            const semuaTp = subelemen.flatMap((s) => s.tp);
            const berisi = semuaTp.filter((tp) => tp.level !== null).length;
            return {
              id: e.id,
              kode: e.kode,
              judul: e.judul,
              persen: semuaTp.length === 0 ? 0 : Math.floor((berisi * 100) / semuaTp.length),
              subelemen,
            };
          });

        const kokurikuler = simpul
          .filter((s) => s.kind === "dimension" && s.parentId === null)
          .map((dimensi) => ({
            id: dimensi.id,
            kode: dimensi.kode,
            judul: dimensi.judul,
            level: nilai.get(dimensi.id) ?? null,
          }));

        return { bisaDiubah: enrollment.status === "aktif", elemen, kokurikuler };
      },
      db,
    );
  });
}

/* ------------------------------------------------------------------ *
 * Baca ceklis satu anak DI DALAM kelasnya (G2)
 * ------------------------------------------------------------------ */

/**
 * Ceklis satu anak beserta urutannya di kelas (layar G2, Rancangan L05-5 misi 1).
 *
 * Kenapa ada fungsi kedua padahal bacaCeklisAnak sudah ada: layar G2 dibuka dari kelas
 * (/kelas/[kelasId]/anak/[anakId]), jadi hak dan kepemilikan yang diperiksa adalah KELAS dulu,
 * baru anaknya. Isi ceklisnya sendiri TIDAK disalin: sesudah enrollment ditemukan, fungsi ini
 * memanggil bacaCeklisAnak, sehingga susunan elemen, persen, dan aturan semester tetap satu
 * sumber. Jangan menyalin isi bacaCeklisAnak ke sini.
 *
 * Urutan hak: authorize (ceklis.isi untuk kelas ini) LEBIH DULU, lalu penjaga kelas
 * (wajibKelasTerlihat, yang membuka transaksinya sendiri dengan konteks lembaga), lalu pencarian
 * enrollment di dalam denganLembaga. Urutan ini sama dengan layanan lain: hak diperiksa sebelum
 * ada yang menyentuh basis data.
 *
 * Enrollment dicari dari classId + studentId + TAHUN AJARAN KELAS itu, tanpa melihat status:
 * anak keluar atau lulus tetap terbaca (keputusan 5), hanya bisaDiubah-nya false. Anak kelas lain,
 * anak lembaga lain, dan id acak dijawab FORBIDDEN yang SAMA (TEKS.galat.anakTidakAda), supaya
 * keberadaan anak di kelas lain tidak bisa ditebak dari beda pesan galat.
 *
 * Koneksi aplikasi (erapor_app) di dalam denganLembaga; dbPlatform tidak dipakai.
 */
export async function bacaCeklisAnakDiKelas(
  ctx: Konteks,
  input: InputBacaCeklisAnakDiKelas,
  db: BasisData = dbBawaan,
): Promise<Hasil<CeklisAnakDiKelas>> {
  return bungkus(async () => {
    const isi = SkemaBacaCeklisAnakDiKelas.parse(input);
    wajibBoleh(ctx, "ceklis.isi", { classId: isi.classId });
    const institutionId = lembagaAktif(ctx);
    await wajibKelasTerlihat(ctx, isi.classId, db);

    const { enrollmentId, nama, panggilan, urutan } = await denganLembaga(
      institutionId,
      async (tx) => {
        /* Tahun ajaran kelas ini yang menentukan enrollment mana yang dimaksud. */
        const kelas = await kelasDanVersi(tx, institutionId, isi.classId);

        const [enrollment] = await tx
          .select({
            id: enrollments.id,
            nama: students.fullName,
            panggilan: students.nickname,
          })
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.studentId, isi.studentId),
              eq(enrollments.academicYearId, kelas.academicYearId),
            ),
          );
        if (!enrollment) lempar(galat("FORBIDDEN", TEKS.galat.anakTidakAda));

        /*
         * Urutan tombol sebelumnya/berikutnya = anak AKTIF kelas itu, urut nama lengkap (sama
         * dengan urutan matriks G3 dan peta ceklis). Anak keluar tidak masuk urutan, jadi posisinya
         * null dan kedua tetangganya null.
         */
        const aktif = await tx
          .select({ studentId: enrollments.studentId })
          .from(enrollments)
          .innerJoin(students, eq(students.id, enrollments.studentId))
          .where(
            and(
              milikLembaga(institutionId, enrollments.institutionId),
              eq(enrollments.classId, isi.classId),
              eq(enrollments.academicYearId, kelas.academicYearId),
              eq(enrollments.status, "aktif"),
              isNull(students.deletedAt),
            ),
          )
          .orderBy(asc(students.fullName));

        const indeks = aktif.findIndex((a) => a.studentId === isi.studentId);
        return {
          enrollmentId: enrollment.id,
          nama: enrollment.nama,
          panggilan: enrollment.panggilan,
          urutan: {
            posisi: indeks < 0 ? null : indeks + 1,
            jumlah: aktif.length,
            sebelumnya: indeks > 0 ? (aktif[indeks - 1]?.studentId ?? null) : null,
            berikutnya: indeks < 0 ? null : (aktif[indeks + 1]?.studentId ?? null),
          },
        };
      },
      db,
    );

    /* Isi ceklis: dipakai ulang apa adanya dari bacaCeklisAnak (galatnya diteruskan apa adanya). */
    const anak = await bacaCeklisAnak(ctx, { enrollmentId, semesterId: isi.semesterId }, db);
    if (!anak.ok) lempar(anak);

    return {
      enrollmentId,
      nama,
      panggilan,
      bisaDiubah: anak.data.bisaDiubah,
      elemen: anak.data.elemen,
      kokurikuler: anak.data.kokurikuler,
      urutan,
    };
  });
}
