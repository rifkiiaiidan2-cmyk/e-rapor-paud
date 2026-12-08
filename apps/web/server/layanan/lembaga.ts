import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import { tanggalWib } from "@/lib/tanggal";
import { PROGRAM_PAUD, UKURAN_KERTAS, type ProgramPaud, type UkuranKertas } from "@/lib/lembaga";

export type { ProgramPaud, UkuranKertas };
import { samarkanKode } from "@/lib/tokens/kode";
import { accessTokens, institutionProfiles, member, organization } from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbApp as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga } from "@/server/scoped";
import { SkemaNpsn } from "@/server/validasi";
import { TEKS } from "@/messages/id";
import { bacaKuota, type KuotaToken } from "./token";

/**
 * Pembacaan data lembaga untuk LAYAR (server component), supaya halaman tidak menulis kueri
 * sendiri. Aturan server di laporan 002 berlaku juga di sini: hak akses diperiksa authorize()
 * dan setiap kueri difilter institution_id dari SESI lewat scoped.ts, tidak pernah dari input.
 *
 * Kenapa di layanan, bukan di page: halaman yang membaca tabel langsung mudah ditiru tanpa
 * penyaring lembaga (butir tinjauan T-006). Di sini penyaringnya satu tempat dan bisa dites.
 */

/** Nama lembaga untuk kepala layar. Boleh dipakai semua peran yang punya lembaga aktif. */
export interface NamaLembaga {
  institutionId: string;
  nama: string;
}

/** Ringkasan lembaga + kuota. Hanya admin lembaga dan kepala satuan (aksi token.lihat, PRD). */
export interface RingkasLembaga extends NamaLembaga {
  /** null bila lembaga belum punya token aktif (mis. baru dibuat tanpa token) */
  kuota: KuotaToken | null;
}

/** Nama lembaga milik sesi. institution_id SELALU dari Konteks, bukan dari pemanggil. */
async function namaLembaga(db: PangkalanData, institutionId: string): Promise<string> {
  const [baris] = await db
    .select({ nama: organization.name })
    .from(organization)
    .where(milikLembaga(institutionId, organization.id));
  return baris?.nama ?? "";
}

/**
 * Nama lembaga aktif, untuk kepala layar. Tanpa aksi authorize khusus karena semua peran
 * lembaga memang melihat nama lembaganya sendiri; yang dijaga adalah penyaringnya.
 */
export async function bacaNamaLembaga(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<NamaLembaga>> {
  return bungkus(async () => {
    const institutionId = lembagaAktif(ctx);
    return denganLembaga(institutionId, async (tx) => ({ institutionId, nama: await namaLembaga(tx, institutionId) }), db);
  });
}

/** Satu keanggotaan seorang pengguna di sebuah lembaga, apa adanya dari tabel Better Auth. */
export interface Keanggotaan {
  lembagaId: string;
  /** organization.name */
  lembaga: string;
  /** member.role: peran lembaga berkoma, dibaca lewat bacaPeran() oleh pemanggil */
  role: string;
}

/**
 * Semua keanggotaan seorang pengguna, lintas lembaga (layar M4 pilih peran).
 *
 * Tanpa aksi authorize dan TANPA konteks lembaga, dan itu memang tujuannya: layar M4 justru
 * menanyakan lembaga mana yang mau dipakai, jadi belum ada lembaga aktif untuk dipasang. Tabel
 * member dan organization milik Better Auth tidak ber-RLS, sehingga erapor_app membacanya tanpa
 * konteks (T-040). Satu-satunya penyaring adalah user id dari sesi, tidak pernah dari input klien;
 * halaman tidak boleh menulis kueri ini sendiri (aturan laporan 006).
 */
export async function bacaKeanggotaan(userId: string, db: BasisData = dbBawaan): Promise<Keanggotaan[]> {
  return db
    .select({ lembagaId: organization.id, lembaga: organization.name, role: member.role })
    .from(member)
    .innerJoin(organization, eq(organization.id, member.organizationId))
    .where(eq(member.userId, userId));
}

/**
 * Ringkasan beranda lembaga: nama dan kuota anak. Memeriksa aksi "token.lihat"
 * (admin lembaga dan kepala satuan; guru dan super admin tanpa lembaga tidak termasuk),
 * lalu membaca token AKTIF lembaga itu saja. Yang dipakai layar adalah sisa, bukan total:
 * kuota terpakai dihitung dari students sejak langkah 4.
 */
export async function bacaRingkasLembaga(ctx: Konteks, db: BasisData = dbBawaan): Promise<Hasil<RingkasLembaga>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "token.lihat");
    const institutionId = lembagaAktif(ctx);

    return denganLembaga(
      institutionId,
      async (tx) => {
        const [token] = await tx
          .select({ id: accessTokens.id })
          .from(accessTokens)
          .where(and(milikLembaga(institutionId, accessTokens.institutionId), eq(accessTokens.status, "aktif")));

        return {
          institutionId,
          nama: await namaLembaga(tx, institutionId),
          kuota: token ? await bacaKuota(tx, token.id) : null,
        };
      },
      db,
    );
  });
}
/* ------------------------------------------------------------------ *
 * A7 Pengaturan lembaga (nama, identitas, cetak, token, perjanjian)
 * ------------------------------------------------------------------ */

/*
 * PROGRAM_PAUD dan UKURAN_KERTAS tinggal di lib/lembaga.ts supaya komponen klien A7 bisa
 * memakainya tanpa menarik modul server ini (dan pg) ke bundel peramban.
 */

export const SkemaUbahPengaturan = z.object({
  nama: z.string().trim().min(2, TEKS.pengaturan.galat.namaPendek).max(BATAS.namaLembaga),
  npsn: SkemaNpsn.optional(),
  program: z.enum(PROGRAM_PAUD),
  kepala: z.string().trim().max(BATAS.namaKepala).optional(),
  alamatJalan: z.string().trim().max(BATAS.alamatJalan).optional(),
  kelurahan: z.string().trim().max(BATAS.kelurahan).optional(),
  kecamatan: z.string().trim().max(BATAS.kecamatan).optional(),
  telepon: z
    .string()
    .trim()
    .max(BATAS.telepon)
    .regex(/^[0-9 +()-]*$/, TEKS.galat.teleponTidakSah)
    .optional(),
  ukuranKertas: z.enum(UKURAN_KERTAS),
  /** true = bolak-balik (institution_profiles.duplex) */
  bolakBalik: z.boolean(),
  /** 1 sampai 30 hari sesudah rapor terbit; bawaan 7 */
  batasRefleksi: z
    .number()
    .int(TEKS.pengaturan.galat.batasRefleksiTidakSah)
    .min(1, TEKS.pengaturan.galat.batasRefleksiTidakSah)
    .max(BATAS.batasRefleksi, TEKS.pengaturan.galat.batasRefleksiTidakSah),
});

export type InputUbahPengaturan = z.infer<typeof SkemaUbahPengaturan>;

/** Isi layar A7. Semua angka kuota berasal dari layanan token, bukan dihitung ulang di halaman. */
export interface PengaturanLembaga {
  institutionId: string;
  /** organization.name */
  nama: string;
  npsn: string | null;
  program: ProgramPaud;
  kepala: string | null;
  alamatJalan: string | null;
  kelurahan: string | null;
  kecamatan: string | null;
  /** kota dan provinsi DITAMPILKAN saja; nilainya dari aktivasi (keputusan A7) */
  kota: string;
  provinsi: string;
  telepon: string | null;
  ukuranKertas: UkuranKertas;
  bolakBalik: boolean;
  batasRefleksi: number;
  /** token aktif lembaga: kode TERSAMAR dan tanggal aktifnya; null bila belum ada token aktif */
  token: { kodeSamar: string; aktifSejak: string | null } | null;
  kuota: KuotaToken | null;
  /** tanggal persetujuan perjanjian pemrosesan data (ISO 'YYYY-MM-DD'), null bila belum pernah */
  perjanjianDisetujuiPada: string | null;
  /**
   * Tautan "Hubungi penjual map" (wa.me) berisi nama lembaga dan kode token tersamar.
   * null bila KONTAK_PENJUAL_WA kosong: tombolnya lalu tidak ditampilkan sama sekali.
   */
  waPenjual: string | null;
}

/** Nilai bawaan profil lembaga: dipakai bila baris institution_profiles belum ada. */
const PROFIL_BAWAAN = {
  npsn: null as string | null,
  program: "KB" as ProgramPaud,
  alamatJalan: null as string | null,
  kelurahan: null as string | null,
  kecamatan: null as string | null,
  kota: "Kota Cimahi",
  provinsi: "Jawa Barat",
  telepon: null as string | null,
  kepala: null as string | null,
  ukuranKertas: "A4" as UkuranKertas,
  bolakBalik: false,
  batasRefleksi: 7,
  perjanjianDisetujuiPada: null as string | null,
};

/**
 * Tanggal (timestamp atau date) menjadi 'YYYY-MM-DD'; null tetap null.
 *
 * Timestamp dikonversi ke tanggal WIB (lib/tanggal.ts, butir tinjauan T-037): persetujuan perjanjian
 * pukul 03.00 WIB dulu tampil sebagai tanggal kemarin karena toISOString() memakai UTC. Nilai
 * berbentuk teks sudah berupa tanggal (kolom date) dan dipakai apa adanya.
 */
function keTanggalIso(nilai: Date | string | null): string | null {
  if (nilai === null) return null;
  if (typeof nilai === "string") return nilai.slice(0, 10);
  return tanggalWib(nilai);
}

/**
 * Nomor WhatsApp penjual map dari variabel lingkungan KONTAK_PENJUAL_WA (angka saja, awalan 62).
 *
 * Kosong = tombol "Hubungi penjual map" TIDAK ditampilkan (keputusan pemilik produk 2026-12-08):
 * tautan wa.me tanpa nomor hanya membuka WhatsApp tanpa tujuan. Nomor dinormalkan ke angka saja
 * supaya "62 812-3456" di .env tetap menjadi tautan yang sah.
 */
function waPenjual(nama: string, kodeSamar: string | null): string | null {
  const nomor = (process.env.KONTAK_PENJUAL_WA ?? "").replace(/\D/g, "");
  if (nomor === "") return null;
  const pesan = kodeSamar ? TEKS.pengaturan.pesanPenjual(nama, kodeSamar) : TEKS.pengaturan.pesanPenjualTanpaKode(nama);
  return `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`;
}

/**
 * Membaca pengaturan lembaga untuk layar A7. Hak: "lembaga.kelola" (admin lembaga dan kepala
 * satuan). Guru ditolak FORBIDDEN, dan kueri hanya menyentuh lembaga di SESI lewat scoped.ts.
 */
export async function bacaPengaturanLembaga(
  ctx: Konteks,
  db: BasisData = dbBawaan,
): Promise<Hasil<PengaturanLembaga>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "lembaga.kelola");
    const institutionId = lembagaAktif(ctx);
    return denganLembaga(institutionId, (tx) => bacaPengaturan(tx, institutionId), db);
  });
}

/** Isi bacaPengaturanLembaga di dalam transaksi berkonteks lembaga. */
async function bacaPengaturan(db: PangkalanData, institutionId: string): Promise<PengaturanLembaga> {
  const nama = await namaLembaga(db, institutionId);

  const [profil] = await db
    .select({
      npsn: institutionProfiles.npsn,
      program: institutionProfiles.program,
      alamatJalan: institutionProfiles.addressStreet,
      kelurahan: institutionProfiles.addressVillage,
      kecamatan: institutionProfiles.addressDistrict,
      kota: institutionProfiles.addressCity,
      provinsi: institutionProfiles.addressProvince,
      telepon: institutionProfiles.phone,
      kepala: institutionProfiles.headName,
      ukuranKertas: institutionProfiles.paperSize,
      bolakBalik: institutionProfiles.duplex,
      batasRefleksi: institutionProfiles.reflectionDeadlineDays,
      perjanjian: institutionProfiles.dataAgreementAt,
    })
    .from(institutionProfiles)
    .where(milikLembaga(institutionId, institutionProfiles.institutionId));

  const isi = profil
    ? {
        npsn: profil.npsn,
        program: (PROGRAM_PAUD.find((p) => p === profil.program) ?? "KB") as ProgramPaud,
        alamatJalan: profil.alamatJalan,
        kelurahan: profil.kelurahan,
        kecamatan: profil.kecamatan,
        kota: profil.kota,
        provinsi: profil.provinsi,
        telepon: profil.telepon,
        kepala: profil.kepala,
        ukuranKertas: (UKURAN_KERTAS.find((u) => u === profil.ukuranKertas) ?? "A4") as UkuranKertas,
        bolakBalik: profil.bolakBalik,
        batasRefleksi: profil.batasRefleksi,
        perjanjianDisetujuiPada: keTanggalIso(profil.perjanjian),
      }
    : PROFIL_BAWAAN;

  const [token] = await db
    .select({ id: accessTokens.id, kode: accessTokens.code, aktif: accessTokens.activatedAt })
    .from(accessTokens)
    .where(and(milikLembaga(institutionId, accessTokens.institutionId), eq(accessTokens.status, "aktif")));

  const kodeSamar = token ? samarkanKode(token.kode) : null;

  return {
    institutionId,
    nama,
    ...isi,
    token: token ? { kodeSamar: kodeSamar ?? "", aktifSejak: keTanggalIso(token.aktif) } : null,
    kuota: token ? await bacaKuota(db, token.id) : null,
    waPenjual: waPenjual(nama, kodeSamar),
  };
}

/** Membandingkan nilai baru dengan lama; null dan teks kosong dianggap sama. */
function beda(a: string | null | undefined, b: string | null | undefined): boolean {
  return (a ?? "") !== (b ?? "");
}

/**
 * Menyimpan pengaturan lembaga dari layar A7: SATU transaksi (organization.name + profil lembaga)
 * dan SATU catatan audit "institution.update" berisi NAMA KOLOM yang berubah, bukan nilainya.
 *
 * Nama kolom saja, tanpa nilai: log audit dibaca kepala satuan dan pengelola platform, sedangkan
 * isinya bisa memuat nomor telepon dan alamat lembaga. Yang perlu bisa ditelusuri adalah "apa yang
 * berubah dan kapan", bukan salinan isian lama dan baru.
 *
 * Bila tidak ada yang berubah, tidak ada baris yang ditulis dan tidak ada audit: menyimpan ulang
 * tanpa perubahan bukan peristiwa yang perlu dicatat.
 */
export async function ubahPengaturanLembaga(
  ctx: Konteks,
  input: InputUbahPengaturan,
  db: BasisData = dbBawaan,
): Promise<Hasil<PengaturanLembaga>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "lembaga.kelola");
    const institutionId = lembagaAktif(ctx);
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaUbahPengaturan.parse(input);

    const sebelum = await bacaPengaturanLembaga(ctx, db);
    if (!sebelum.ok) lempar(sebelum);
    const lama = sebelum.data;

    const nilai = {
      npsn: isi.npsn ? isi.npsn : null,
      program: isi.program,
      addressStreet: isi.alamatJalan ? isi.alamatJalan : null,
      addressVillage: isi.kelurahan ? isi.kelurahan : null,
      addressDistrict: isi.kecamatan ? isi.kecamatan : null,
      phone: isi.telepon ? isi.telepon : null,
      headName: isi.kepala ? isi.kepala : null,
      paperSize: isi.ukuranKertas,
      duplex: isi.bolakBalik,
      reflectionDeadlineDays: isi.batasRefleksi,
    };

    /* Nama kolom database yang berubah, urut seperti di layar. */
    const kolom: string[] = [];
    if (beda(isi.nama, lama.nama)) kolom.push("name");
    if (beda(nilai.npsn, lama.npsn)) kolom.push("npsn");
    if (nilai.program !== lama.program) kolom.push("program");
    if (beda(nilai.headName, lama.kepala)) kolom.push("head_name");
    if (beda(nilai.addressStreet, lama.alamatJalan)) kolom.push("address_street");
    if (beda(nilai.addressVillage, lama.kelurahan)) kolom.push("address_village");
    if (beda(nilai.addressDistrict, lama.kecamatan)) kolom.push("address_district");
    if (beda(nilai.phone, lama.telepon)) kolom.push("phone");
    if (nilai.paperSize !== lama.ukuranKertas) kolom.push("paper_size");
    if (nilai.duplex !== lama.bolakBalik) kolom.push("duplex");
    if (nilai.reflectionDeadlineDays !== lama.batasRefleksi) kolom.push("reflection_deadline_days");

    if (kolom.length === 0) return lama;

    await denganLembaga(
      institutionId,
      async (tx) => {
        if (beda(isi.nama, lama.nama)) {
          await tx
            .update(organization)
            .set({ name: isi.nama })
            .where(milikLembaga(institutionId, organization.id));
        }

        /*
         * onConflictDoUpdate, bukan update biasa: baris profil selalu lahir saat aktivasi token,
         * tetapi lembaga yang dibuat lewat jalur lain (skrip, data uji) bisa belum punya barisnya.
         * Dengan begitu menyimpan pengaturan tidak pernah gagal hanya karena baris itu tidak ada.
         */
        await tx
          .insert(institutionProfiles)
          .values({ institutionId, ...nilai })
          .onConflictDoUpdate({ target: institutionProfiles.institutionId, set: nilai });

        await catatAudit(tx, {
          institutionId,
          actorUserId: penggunaId,
          actorKind: "pengguna",
          action: "institution.update",
          entity: "institution",
          entityId: institutionId,
          data: { kolom },
        });
      },
      db,
    );

    const sesudah = await bacaPengaturanLembaga(ctx, db);
    if (!sesudah.ok) lempar(sesudah);
    return sesudah.data;
  });
}
