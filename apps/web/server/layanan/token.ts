import { randomUUID } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import {
  accessTokens,
  account,
  institutionProfiles,
  member,
  organization,
  quotaChanges,
  students,
  user,
} from "@/db/schema";
import { buatKodeToken, kodeSah, normalisasiKode, samarkanKode } from "@/lib/tokens/kode";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { dbPlatform as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { SkemaNpsn } from "@/server/validasi";
import { TEKS } from "@/messages/id";

/**
 * Layanan token akses dan kuota anak. TIDAK ada tagihan, pembayaran, atau invoice:
 * PAUD membeli map rapor di luar aplikasi, super admin membuat token berisi kuota
 * sejumlah map, dan PAUD mengaktifkannya sendiri sekali.
 *
 * Semua fungsi mengembalikan Hasil ({ ok: true, data } atau galat berformat standar) dan
 * tidak melempar galat yang dikenal, sehingga pemanggil (server action) tidak perlu try/catch.
 *
 * Koneksi: seluruh modul ini berjalan lewat erapor_platform (dbPlatform), sebab token memang
 * lintas lembaga — aktivasi belum tahu lembaga mana, dan pengelola platform melihat semua token.
 * Hak aksesnya dijaga authorize(), bukan RLS.
 *
 * Rujukan: PRD bagian "Model bisnis" dan F17, Spesifikasi teknis bagian "Skema database".
 */

type Tx = Parameters<Parameters<BasisData["transaction"]>[0]>[0];
type Basis = BasisData | Tx;

/* ------------------------------------------------------------------ *
 * Skema input (Zod, divalidasi di server)
 * ------------------------------------------------------------------ */

export const SkemaBuatToken = z.object({
  kuota: z.number().int().positive().max(100_000),
  /** nama calon PAUD, boleh kosong */
  intendedFor: z.string().trim().max(BATAS.calonLembaga).optional(),
});

export const SkemaBatalkanToken = z.object({
  tokenId: z.string().uuid(),
});

export const SkemaTambahKuota = z.object({
  institutionId: z.string().min(1).max(BATAS.id),
  jumlah: z.number().int().positive().max(100_000),
  catatan: z.string().trim().max(BATAS.catatan).optional(),
});

export const SkemaCekToken = z.object({
  kode: z.string().min(1).max(BATAS.kodeToken),
});

export const SkemaAktifkanToken = z.object({
  kode: z.string().min(1).max(BATAS.kodeToken),
  lembaga: z.object({
    nama: z.string().trim().min(2).max(BATAS.namaLembaga),
    program: z.enum(["KB", "TK", "TPA", "SPS", "POS PAUD"]),
    /* NPSN: opsional, tetapi bila diisi tepat 8 angka — aturan yang sama dengan layar A7. */
    npsn: SkemaNpsn.optional(),
    alamatJalan: z.string().trim().max(BATAS.alamatJalan).optional(),
    kelurahan: z.string().trim().max(BATAS.kelurahan).optional(),
    kecamatan: z.string().trim().max(BATAS.kecamatan).optional(),
    telepon: z.string().trim().max(BATAS.telepon).optional(),
    namaKepala: z.string().trim().max(BATAS.namaKepala).optional(),
  }),
  akun: z.object({
    nama: z.string().trim().min(2).max(BATAS.namaOrangTua),
    email: z.string().trim().toLowerCase().max(BATAS.email).email(),
    kataSandi: z.string().min(8).max(BATAS.sandi),
  }),
  /** PRD bagian Keamanan: lembaga menyetujui perjanjian pemrosesan data saat aktivasi. */
  setujuPemrosesanData: z.literal(true),
});

export type InputBuatToken = z.infer<typeof SkemaBuatToken>;
export type InputAktifkanToken = z.infer<typeof SkemaAktifkanToken>;

/* ------------------------------------------------------------------ *
 * Baca kuota
 * ------------------------------------------------------------------ */

export interface KuotaToken {
  total: number;
  /** jumlah students lembaga dengan deleted_at is null */
  terpakai: number;
  sisa: number;
}

/**
 * Kuota terpakai = jumlah students lembaga dengan deleted_at is null (PRD bagian Model bisnis).
 *
 * Anak lulus atau keluar TETAP dihitung: keadaannya ada di enrollments.status, bukan dengan
 * mengosongkan baris students. Hanya hapus karena salah input yang mengembalikan kuota, dan itu
 * hanya diizinkan selama rapor anak belum pernah dicetak (server/layanan/anak.ts).
 */
export async function hitungKuotaTerpakai(db: Basis, institutionId: string): Promise<number> {
  const [baris] = await db
    .select({ jumlah: sql<number>`count(*)::int` })
    .from(students)
    .where(and(eq(students.institutionId, institutionId), isNull(students.deletedAt)));
  return baris?.jumlah ?? 0;
}

/**
 * Kuota total = access_tokens.quota + sum(quota_changes.delta) (PRD), terpakai dari students.
 * Sejak langkah 4 angkanya pasti, jadi layar boleh menampilkannya.
 */
export async function bacaKuota(db: Basis, tokenId: string): Promise<KuotaToken> {
  const [token] = await db
    .select({ quota: accessTokens.quota, institutionId: accessTokens.institutionId })
    .from(accessTokens)
    .where(eq(accessTokens.id, tokenId));
  if (!token) lempar(galat("NOT_FOUND", TEKS.galat.tokenTidakAda));
  const [tambahan] = await db
    .select({ jumlah: sql<number>`coalesce(sum(${quotaChanges.delta}), 0)::int` })
    .from(quotaChanges)
    .where(eq(quotaChanges.tokenId, tokenId));
  const total = token.quota + (tambahan?.jumlah ?? 0);
  const terpakai = token.institutionId ? await hitungKuotaTerpakai(db, token.institutionId) : 0;
  return { total, terpakai, sisa: total - terpakai };
}

/**
 * Kuota lembaga dari token AKTIF-nya, disaring institution_id dari sesi. null bila lembaga belum
 * punya token aktif (mis. lembaga dibuat tanpa token): layar menampilkan keadaan itu, bukan
 * angka karangan.
 */
export async function bacaKuotaLembaga(db: Basis, institutionId: string): Promise<KuotaToken | null> {
  const [token] = await db
    .select({ id: accessTokens.id })
    .from(accessTokens)
    .where(and(eq(accessTokens.institutionId, institutionId), eq(accessTokens.status, "aktif")));
  return token ? bacaKuota(db, token.id) : null;
}

/* ------------------------------------------------------------------ *
 * Super admin: buat, batalkan, tambah kuota
 * ------------------------------------------------------------------ */

export interface TokenBaru {
  id: string;
  kode: string;
  kuota: number;
}

/** Membuat token baru. Hanya pengelola platform. Kode dikembalikan utuh sekali di sini. */
export async function buatToken(
  ctx: Konteks,
  input: InputBuatToken,
  db: BasisData = dbBawaan,
): Promise<Hasil<TokenBaru>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "token.kelola");
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaBuatToken.parse(input);

    /* Kode unik; tumbukan sangat jarang, tetapi tetap dicoba ulang beberapa kali. */
    for (let percobaan = 0; percobaan < 5; percobaan++) {
      const kode = buatKodeToken();
      const [sudahAda] = await db.select({ id: accessTokens.id }).from(accessTokens).where(eq(accessTokens.code, kode));
      if (sudahAda) continue;

      const [baru] = await db
        .insert(accessTokens)
        .values({
          code: kode,
          intendedFor: isi.intendedFor ?? null,
          quota: isi.kuota,
          status: "baru",
          createdBy: penggunaId,
        })
        .returning({ id: accessTokens.id, kode: accessTokens.code, kuota: accessTokens.quota });

      if (baru) {
        await catatAudit(db, {
          actorUserId: penggunaId,
          actorKind: "pengguna",
          action: "token.create",
          entity: "access_token",
          entityId: baru.id,
          data: { kuota: baru.kuota, intendedFor: isi.intendedFor ?? null },
        });
        return { id: baru.id, kode: baru.kode, kuota: baru.kuota };
      }
    }

    lempar(galat("CONFLICT", "Kode token gagal dibuat. Coba lagi."));
  });
}

/** Membatalkan token yang belum diaktifkan. Token aktif tidak bisa dibatalkan. */
export async function batalkanToken(
  ctx: Konteks,
  input: z.infer<typeof SkemaBatalkanToken>,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ id: string }>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "token.kelola");
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaBatalkanToken.parse(input);

    const [token] = await db.select().from(accessTokens).where(eq(accessTokens.id, isi.tokenId));
    if (!token) lempar(galat("NOT_FOUND", TEKS.galat.tokenTidakAda));
    if (token.status !== "baru") lempar(galat("CONFLICT", TEKS.galat.tokenBukanBaru));

    await db.transaction(async (tx) => {
      const diubah = await tx
        .update(accessTokens)
        .set({ status: "batal", cancelledAt: new Date() })
        .where(and(eq(accessTokens.id, isi.tokenId), eq(accessTokens.status, "baru")))
        .returning({ id: accessTokens.id });
      if (diubah.length === 0) lempar(galat("CONFLICT", TEKS.galat.tokenBukanBaru));
      await catatAudit(tx, {
        actorUserId: penggunaId,
        actorKind: "pengguna",
        action: "token.cancel",
        entity: "access_token",
        entityId: isi.tokenId,
      });
    });

    return { id: isi.tokenId };
  });
}

/** Menambah kuota token milik satu lembaga (PAUD membeli map lagi). */
export async function tambahKuota(
  ctx: Konteks,
  input: z.infer<typeof SkemaTambahKuota>,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ total: number; sisa: number }>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "kuota.tambah");
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaTambahKuota.parse(input);

    const [token] = await db
      .select({ id: accessTokens.id, status: accessTokens.status })
      .from(accessTokens)
      .where(eq(accessTokens.institutionId, isi.institutionId));
    if (!token) lempar(galat("NOT_FOUND", TEKS.galat.tokenTidakAda));
    if (token.status !== "aktif") lempar(galat("CONFLICT", TEKS.galat.kuotaTokenBelumAktif));

    await db.transaction(async (tx) => {
      await tx.insert(quotaChanges).values({
        tokenId: token.id,
        delta: isi.jumlah,
        note: isi.catatan ?? null,
        createdBy: penggunaId,
      });
      await catatAudit(tx, {
        institutionId: isi.institutionId,
        actorUserId: penggunaId,
        actorKind: "pengguna",
        action: "quota.add",
        entity: "access_token",
        entityId: token.id,
        data: { delta: isi.jumlah, note: isi.catatan ?? null },
      });
    });

    const kuota = await bacaKuota(db, token.id);
    return { total: kuota.total, sisa: kuota.sisa };
  });
}

/* ------------------------------------------------------------------ *
 * Publik: cek dan aktivasi token (tanpa sesi)
 * ------------------------------------------------------------------ */

export interface HasilCekToken {
  berlaku: boolean;
  /** hanya terisi bila berlaku */
  kuota: number | null;
  intendedFor: string | null;
  alasan: "tidak_ada" | "sudah_dipakai" | "dibatalkan" | null;
}

/**
 * Memeriksa token sebelum aktivasi (layar M0). Tanpa sesi, dan TIDAK menyebut lembaga mana
 * yang sudah memakainya: hanya keadaan token.
 */
export async function cekToken(input: { kode: string }, db: BasisData = dbBawaan): Promise<Hasil<HasilCekToken>> {
  return bungkus(async () => {
    const isi = SkemaCekToken.parse(input);
    const kode = normalisasiKode(isi.kode);
    if (!kodeSah(kode)) lempar(galat("VALIDATION", TEKS.galat.tokenKodeSalah, { kode: TEKS.galat.tokenKodeSalah }));

    const [token] = await db
      .select({ status: accessTokens.status, quota: accessTokens.quota, intendedFor: accessTokens.intendedFor })
      .from(accessTokens)
      .where(eq(accessTokens.code, kode));

    if (!token) return { berlaku: false, kuota: null, intendedFor: null, alasan: "tidak_ada" };
    if (token.status === "batal") return { berlaku: false, kuota: null, intendedFor: null, alasan: "dibatalkan" };
    if (token.status === "aktif") return { berlaku: false, kuota: null, intendedFor: null, alasan: "sudah_dipakai" };

    return { berlaku: true, kuota: token.quota, intendedFor: token.intendedFor, alasan: null };
  });
}

function slugLembaga(nama: string): string {
  const dasar = nama
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${dasar || "paud"}-${randomUUID().slice(0, 6)}`;
}

export interface HasilAktivasi {
  institutionId: string;
  userId: string;
  email: string;
}

/**
 * Aktivasi token (layar M0 lalu M6). Sekali pakai: dalam satu transaksi, baris token dikunci
 * (SELECT ... FOR UPDATE), diperiksa masih berstatus "baru", lalu lembaga, profil lembaga,
 * akun pertama, dan peran admin lembaga + kepala satuan dibuat. Token yang sama tidak bisa
 * dipakai lagi, termasuk bila dua permintaan datang bersamaan.
 */
export async function aktifkanToken(
  input: InputAktifkanToken,
  db: BasisData = dbBawaan,
): Promise<Hasil<HasilAktivasi>> {
  return bungkus(async () => {
    const isi = SkemaAktifkanToken.parse(input);
    const kode = normalisasiKode(isi.kode);
    if (!kodeSah(kode)) lempar(galat("VALIDATION", TEKS.galat.tokenKodeSalah, { kode: TEKS.galat.tokenKodeSalah }));

    const kataSandiHash = await hashPassword(isi.akun.kataSandi);

    try {
      return await db.transaction(async (tx) => {
        /* Kunci baris token: aktivasi bersamaan antre di sini, bukan balapan. */
        const [token] = await tx.select().from(accessTokens).where(eq(accessTokens.code, kode)).for("update");

        if (!token) lempar(galat("TOKEN_INVALID", TEKS.galat.tokenKodeSalah));
        if (token.status === "batal") lempar(galat("TOKEN_INVALID", TEKS.galat.tokenDibatalkan));
        if (token.status === "aktif" || token.institutionId) lempar(galat("TOKEN_USED", TEKS.galat.tokenSudahDipakai));

        const [emailDipakai] = await tx.select({ id: user.id }).from(user).where(eq(user.email, isi.akun.email));
        if (emailDipakai) lempar(galat("CONFLICT", TEKS.galat.emailSudahDipakai, { email: TEKS.galat.emailSudahDipakai }));

        const institutionId = randomUUID();
        const userId = randomUUID();

        await tx.insert(organization).values({ id: institutionId, name: isi.lembaga.nama, slug: slugLembaga(isi.lembaga.nama) });
        await tx.insert(institutionProfiles).values({
          institutionId,
          program: isi.lembaga.program,
          npsn: isi.lembaga.npsn ?? null,
          addressStreet: isi.lembaga.alamatJalan ?? null,
          addressVillage: isi.lembaga.kelurahan ?? null,
          addressDistrict: isi.lembaga.kecamatan ?? null,
          phone: isi.lembaga.telepon ?? null,
          headName: isi.lembaga.namaKepala ?? null,
          dataAgreementAt: new Date(),
        });

        await tx.insert(user).values({ id: userId, name: isi.akun.nama, email: isi.akun.email });
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: kataSandiHash,
        });

        /* Akun pertama memegang dua peran sekaligus (PRD: kepala satuan dan admin). */
        await tx.insert(member).values({
          id: randomUUID(),
          organizationId: institutionId,
          userId,
          role: "admin,kepala_satuan",
        });

        const terpakai = await tx
          .update(accessTokens)
          .set({ status: "aktif", institutionId, activatedAt: new Date() })
          .where(and(eq(accessTokens.id, token.id), eq(accessTokens.status, "baru")))
          .returning({ id: accessTokens.id });

        if (terpakai.length === 0) lempar(galat("TOKEN_USED", TEKS.galat.tokenSudahDipakai));

        await catatAudit(tx, {
          institutionId,
          actorUserId: userId,
          actorKind: "pengguna",
          action: "token.activate",
          entity: "access_token",
          entityId: token.id,
          data: { institutionId, kuota: token.quota },
        });

        return { institutionId, userId, email: isi.akun.email };
      });
    } catch (e) {
      /*
       * Kegagalan aktivasi tetap dicatat (PRD: token.failed). Ditulis di luar transaksi yang
       * sudah rollback supaya catatannya tidak ikut hilang.
       *
       * Kode token DISAMARKAN (4 karakter awal + "…"). Alasannya: bila aktivasi gagal karena
       * email sudah dipakai, token itu masih berstatus baru dan masih bisa dipakai orang lain;
       * menyimpannya utuh di audit_logs berarti membocorkan kunci akses ke pembaca log.
       */
      await catatAudit(db, {
        actorKind: "sistem",
        action: "token.failed",
        entity: "access_token",
        data: { kode: samarkanKode(kode), sebab: e instanceof Error ? e.name : "tidak diketahui" },
      }).catch(() => undefined);
      throw e;
    }
  });
}
