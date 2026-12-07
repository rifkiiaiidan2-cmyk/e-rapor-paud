import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { invitation, member, organization, user } from "@/db/schema";
import { wajibBoleh } from "@/server/authorize";
import { db as dbBawaan, type BasisData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { bacaPeran, tulisPeran } from "@/server/peran";
import { lembagaAktif } from "@/server/scoped";
import { TEKS } from "@/messages/id";

/**
 * Undangan bergabung ke lembaga (PRD F01: "Guru diundang lewat tautan yang berlaku 7 hari").
 *
 * Belum ada SMTP, jadi layanan ini mengembalikan tautan untuk dibagikan admin/guru sendiri;
 * pengiriman email menyusul di langkah 12. Tautan memakai id undangan dari tabel invitation
 * milik Better Auth, sehingga endpoint acceptInvitation Better Auth tetap bisa dipakai.
 */

export const MASA_BERLAKU_UNDANGAN_HARI = 7;

export const SkemaUndangGuru = z.object({
  email: z.string().trim().toLowerCase().email(),
  nama: z.string().trim().min(2).max(120).optional(),
});

export const SkemaTerimaUndangan = z.object({
  invitationId: z.string().min(1),
});

export interface HasilUndangan {
  id: string;
  email: string;
  tautan: string;
  kedaluwarsa: Date;
}

/** Membuat undangan guru. Hanya admin lembaga dan kepala satuan. */
export async function undangGuru(
  ctx: Konteks,
  input: z.infer<typeof SkemaUndangGuru>,
  db: BasisData = dbBawaan,
): Promise<Hasil<HasilUndangan>> {
  return bungkus(async () => {
    wajibBoleh(ctx, "undangan.buat");
    const institutionId = lembagaAktif(ctx);
    const penggunaId = ctx.pengguna?.id ?? lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaUndangGuru.parse(input);

    /* Sudah menjadi anggota? Jangan kirim undangan kedua. */
    const [anggota] = await db
      .select({ id: member.id })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(and(eq(member.organizationId, institutionId), eq(user.email, isi.email)));
    if (anggota) lempar(galat("CONFLICT", TEKS.galat.undanganSudahAda, { email: TEKS.galat.undanganSudahAda }));

    /* Undangan aktif yang belum kedaluwarsa untuk email yang sama? */
    const [menunggu] = await db
      .select({ id: invitation.id })
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, institutionId),
          eq(invitation.email, isi.email),
          eq(invitation.status, "pending"),
          gt(invitation.expiresAt, new Date()),
        ),
      );
    if (menunggu) lempar(galat("CONFLICT", TEKS.galat.undanganSudahAda, { email: TEKS.galat.undanganSudahAda }));

    const id = randomUUID();
    const kedaluwarsa = new Date(Date.now() + MASA_BERLAKU_UNDANGAN_HARI * 24 * 60 * 60 * 1000);

    await db.insert(invitation).values({
      id,
      organizationId: institutionId,
      email: isi.email,
      role: "guru",
      status: "pending",
      expiresAt: kedaluwarsa,
      inviterId: penggunaId,
    });

    return { id, email: isi.email, tautan: `/undangan/${id}`, kedaluwarsa };
  });
}

/* ------------------------------------------------------------------ *
 * Layar M2: membaca satu undangan untuk halaman /undangan/<id>
 * ------------------------------------------------------------------ */

export type KeadaanUndanganLayar =
  | {
      status: "berlaku";
      undanganId: string;
      email: string;
      /** nama admin/kepala yang mengundang; "" bila barisnya sudah tidak ada */
      pengundang: string;
      lembaga: string;
    }
  | { status: "tidakDitemukan" | "sudahDipakai" | "kedaluwarsa" };

/**
 * Membaca undangan untuk layar M2 (tautan /undangan/<id>). TANPA sesi: tautannya sendiri yang
 * menjadi bukti, sama seperti layar M0. Yang dikembalikan hanya keadaan undangan dan nama
 * pengundang/lembaga; email yang diundang ikut karena formulir menampilkannya terkunci.
 *
 * Kedaluwarsa (7 hari) diperiksa DI SINI, bukan di halaman: halaman tidak boleh memanggil
 * Date.now() saat render (aturan react-hooks/purity) dan tidak membaca tabel sendiri
 * (pola T-006). Halaman hanya memetakan status ke teks.
 */
export async function bacaUndanganUntukLayar(token: string, db: BasisData = dbBawaan): Promise<KeadaanUndanganLayar> {
  if (token.trim().length === 0) return { status: "tidakDitemukan" };

  const [undangan] = await db
    .select({
      id: invitation.id,
      email: invitation.email,
      status: invitation.status,
      expiresAt: invitation.expiresAt,
      organizationId: invitation.organizationId,
      inviterId: invitation.inviterId,
    })
    .from(invitation)
    .where(eq(invitation.id, token));

  if (!undangan) return { status: "tidakDitemukan" };
  if (undangan.status !== "pending") return { status: "sudahDipakai" };
  if (undangan.expiresAt.getTime() < Date.now()) return { status: "kedaluwarsa" };

  const [lembaga] = await db
    .select({ nama: organization.name })
    .from(organization)
    .where(eq(organization.id, undangan.organizationId));
  const [pengundang] = await db.select({ nama: user.name }).from(user).where(eq(user.id, undangan.inviterId));

  return {
    status: "berlaku",
    undanganId: undangan.id,
    email: undangan.email,
    pengundang: pengundang?.nama ?? "",
    lembaga: lembaga?.nama ?? "",
  };
}

/**
 * Menerima undangan. Pemanggil harus sudah punya akun dengan email yang diundang.
 * Peran dari undangan DIGABUNG dengan peran yang sudah ada (satu akun boleh beberapa peran).
 */
export async function terimaUndangan(
  ctx: Konteks,
  input: z.infer<typeof SkemaTerimaUndangan>,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ institutionId: string; peran: string }>> {
  return bungkus(async () => {
    const pengguna = ctx.pengguna;
    if (!pengguna) lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaTerimaUndangan.parse(input);

    const [undangan] = await db.select().from(invitation).where(eq(invitation.id, isi.invitationId));
    if (!undangan || undangan.status !== "pending") lempar(galat("NOT_FOUND", TEKS.galat.undanganTidakAda));
    if (undangan.expiresAt.getTime() < Date.now()) lempar(galat("LOCKED", TEKS.galat.undanganKedaluwarsa));
    if (undangan.email.toLowerCase() !== pengguna.email.toLowerCase()) {
      lempar(galat("FORBIDDEN", "Undangan ini untuk alamat email lain. Masuk dengan email yang diundang."));
    }

    return await db.transaction(async (tx) => {
      const [sudah] = await tx
        .select({ id: member.id, role: member.role })
        .from(member)
        .where(and(eq(member.organizationId, undangan.organizationId), eq(member.userId, pengguna.id)));

      const peranBaru = tulisPeran([...bacaPeran(sudah?.role), ...bacaPeran(undangan.role ?? "guru")]);

      if (sudah) {
        await tx.update(member).set({ role: peranBaru }).where(eq(member.id, sudah.id));
      } else {
        await tx.insert(member).values({
          id: randomUUID(),
          organizationId: undangan.organizationId,
          userId: pengguna.id,
          role: peranBaru,
        });
      }

      await tx.update(invitation).set({ status: "accepted" }).where(eq(invitation.id, isi.invitationId));
      return { institutionId: undangan.organizationId, peran: peranBaru };
    });
  });
}
