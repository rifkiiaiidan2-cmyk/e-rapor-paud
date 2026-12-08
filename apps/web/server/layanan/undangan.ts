import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { BATAS } from "@/lib/batas";
import { account, classTeachers, classes, invitation, invitationClasses, member, organization, user } from "@/db/schema";
import { catatAudit } from "@/server/audit";
import { wajibBoleh } from "@/server/authorize";
import { db as dbBawaan, type BasisData, type PangkalanData } from "@/server/db";
import { bungkus, galat, lempar, type Hasil } from "@/server/galat";
import type { Konteks } from "@/server/konteks";
import { bacaPeran, tulisPeran } from "@/server/peran";
import { denganLembaga } from "@/server/rls";
import { lembagaAktif, milikLembaga, wajibKelasTerlihat } from "@/server/scoped";
import { TEKS } from "@/messages/id";

/**
 * Undangan bergabung ke lembaga (PRD F01: "Guru diundang lewat tautan yang berlaku 7 hari").
 *
 * Belum ada SMTP, jadi layanan ini mengembalikan tautan untuk dibagikan admin/guru sendiri;
 * pengiriman email menyusul di langkah 12. Tautan memakai id undangan dari tabel invitation
 * milik Better Auth, sehingga endpoint acceptInvitation Better Auth tetap bisa dipakai.
 *
 * Koneksi (T-041): modul ini memakai koneksi aplikasi (erapor_app), BUKAN koneksi platform. Dulu
 * seluruh modul berjalan lewat erapor_platform karena "penerimaan undangan terjadi sebelum pengguna
 * punya lembaga aktif". Itu keliru: lembaga yang dipakai sudah pasti — lembaga pada undangannya —
 * sehingga RLS bisa dan harus menjaga modul ini.
 *
 *   - undangGuru: admin lembaga, jadi lembaganya dari sesi (lembagaAktif).
 *   - bacaUndanganUntukLayar, daftarLewatUndangan, terimaUndangan: lembaganya dibaca DULU dari
 *     invitation.organization_id (tabel Better Auth, tanpa RLS), lalu seluruh sisa logika berjalan
 *     di dalam denganLembaga(organizationId, ...). Lembaga undangan tidak pernah berubah, jadi
 *     bacaan awal tanpa kunci itu aman (Alur 2 rancangan L04-2).
 *
 * Yang tetap menjaga, selain RLS: aksi authorize "undangan.buat", pemeriksaan kepemilikan kelas
 * (wajibKelasTerlihat), dan email undangan sebagai satu-satunya sumber alamat akun.
 */

export const MASA_BERLAKU_UNDANGAN_HARI = 7;

export const SkemaUndangGuru = z.object({
  email: z.string().trim().toLowerCase().max(BATAS.email).email(),
  nama: z.string().trim().min(2).max(BATAS.namaOrangTua).optional(),
  /** Kelas tempat guru langsung ditempatkan (T-025). Kosong = undangan tanpa kelas. */
  classId: z.string().uuid().optional(),
  /** Peran guru DI KELAS itu; bawaan "pendamping" bila tidak disebut. */
  peran: z.enum(["wali", "pendamping"]).optional(),
});

export const SkemaTerimaUndangan = z.object({
  invitationId: z.string().min(1).max(BATAS.id),
});

export interface HasilUndangan {
  id: string;
  email: string;
  tautan: string;
  kedaluwarsa: Date;
  /** Nama kelas yang ditunjuk undangan, null bila undangan tanpa kelas (T-025). */
  kelas: string | null;
  /** Peran guru di kelas itu, null bila undangan tanpa kelas. */
  peran: "wali" | "pendamping" | null;
}

/**
 * Membuat undangan guru. Hanya admin lembaga dan kepala satuan.
 *
 * Sejak T-025 undangan boleh MENUNJUK KELAS sekaligus: kelasnya diperiksa milik lembaga di sesi
 * (wajibKelasTerlihat) dan peran "wali" ditolak bila kelas itu sudah punya wali, karena satu
 * kelas tepat satu wali (T-020). Penunjukannya disimpan di tabel pendamping invitation_classes
 * dan baru berlaku saat undangan diterima (daftarLewatUndangan / terimaUndangan), sebab akun
 * gurunya belum ada sebelum itu.
 */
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
    const peranKelas: "wali" | "pendamping" = isi.peran ?? "pendamping";

    /* Kelas yang ditunjuk harus milik lembaga di sesi; kelas lembaga lain dijawab FORBIDDEN. */
    if (isi.classId) await wajibKelasTerlihat(ctx, isi.classId, db);

    const id = randomUUID();
    const kedaluwarsa = new Date(Date.now() + MASA_BERLAKU_UNDANGAN_HARI * 24 * 60 * 60 * 1000);
    let namaKelas: string | null = null;

    await denganLembaga(
      institutionId,
      async (tx) => {
        if (isi.classId) {
          const [kelas] = await tx
            .select({ nama: classes.name })
            .from(classes)
            .where(and(eq(classes.id, isi.classId), milikLembaga(institutionId, classes.institutionId)));
          if (!kelas) lempar(galat("FORBIDDEN", TEKS.galat.kelasLembagaLain));
          namaKelas = kelas.nama;

          if (peranKelas === "wali") {
            const [waliAda] = await tx
              .select({ userId: classTeachers.userId })
              .from(classTeachers)
              .where(and(eq(classTeachers.classId, isi.classId), eq(classTeachers.role, "wali")));
            if (waliAda) {
              lempar(
                galat("CONFLICT", TEKS.galat.waliKelasSudahAda(kelas.nama), { peran: TEKS.galat.waliKelasSudahAda(kelas.nama) }),
              );
            }
          }
        }

        /* Sudah menjadi anggota? Jangan kirim undangan kedua. */
        const [anggota] = await tx
          .select({ id: member.id })
          .from(member)
          .innerJoin(user, eq(user.id, member.userId))
          .where(and(eq(member.organizationId, institutionId), eq(user.email, isi.email)));
        if (anggota) lempar(galat("CONFLICT", TEKS.galat.undanganSudahAda, { email: TEKS.galat.undanganSudahAda }));

        /* Undangan aktif yang belum kedaluwarsa untuk email yang sama? */
        const [menunggu] = await tx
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

        await tx.insert(invitation).values({
          id,
          organizationId: institutionId,
          email: isi.email,
          role: "guru",
          status: "pending",
          expiresAt: kedaluwarsa,
          inviterId: penggunaId,
        });
        /* Penunjukan kelas disimpan terpisah dari tabel Better Auth (lihat invitation_classes). */
        if (isi.classId) {
          await tx.insert(invitationClasses).values({ invitationId: id, classId: isi.classId, role: peranKelas });
        }
      },
      db,
    );

    return {
      id,
      email: isi.email,
      tautan: `/undangan/${id}`,
      kedaluwarsa,
      kelas: namaKelas,
      peran: isi.classId ? peranKelas : null,
    };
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

  /*
   * Alur 2: lembaga undangan dibaca lebih dulu dari tabel invitation (Better Auth, tanpa RLS),
   * sebab hanya tautannya yang kita pegang dan konteks lembaga belum terpasang. Lembaga undangan
   * tidak pernah berubah, jadi bacaan awal tanpa kunci ini aman.
   */
  const [awal] = await db
    .select({ organizationId: invitation.organizationId })
    .from(invitation)
    .where(eq(invitation.id, token));
  if (!awal) return { status: "tidakDitemukan" };

  return denganLembaga(
    awal.organizationId,
    async (tx) => {
      /* Dibaca ulang di dalam konteks: status bisa berubah antara dua bacaan ini. */
      const [undangan] = await tx
        .select({
          id: invitation.id,
          email: invitation.email,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
          organizationId: invitation.organizationId,
          inviterId: invitation.inviterId,
        })
        .from(invitation)
        .where(and(eq(invitation.id, token), eq(invitation.organizationId, awal.organizationId)));

      if (!undangan) return { status: "tidakDitemukan" } as const;
      if (undangan.status !== "pending") return { status: "sudahDipakai" } as const;
      if (undangan.expiresAt.getTime() < Date.now()) return { status: "kedaluwarsa" } as const;

      const [lembaga] = await tx
        .select({ nama: organization.name })
        .from(organization)
        .where(eq(organization.id, undangan.organizationId));
      const [pengundang] = await tx.select({ nama: user.name }).from(user).where(eq(user.id, undangan.inviterId));

      return {
        status: "berlaku",
        undanganId: undangan.id,
        email: undangan.email,
        pengundang: pengundang?.nama ?? "",
        lembaga: lembaga?.nama ?? "",
      } as const;
    },
    db,
  );
}

/* ------------------------------------------------------------------ *
 * T-025: guru yang menerima undangan langsung masuk kelas yang ditunjuk
 * ------------------------------------------------------------------ */

export interface PenempatanKelas {
  classId: string;
  /** peran yang akhirnya dipakai: bisa turun dari wali menjadi pendamping */
  peran: "wali" | "pendamping";
  /** true bila undangan meminta wali tetapi kelasnya sudah berwali saat diterima */
  diturunkan: boolean;
}

/**
 * Menautkan guru yang baru diterima ke kelas pada undangannya (T-025), di transaksi yang sama
 * dengan pembuatan akun/keanggotaan.
 *
 * Aturan yang dijaga: satu kelas tepat satu wali (T-020). Undangan berlaku 7 hari, jadi kelasnya
 * bisa keburu mendapat wali lain. Bila itu terjadi, guru tetap masuk sebagai pendamping (hak
 * isinya sama) dan penurunannya dicatat di audit oleh pemanggil — bukan gagal, karena menolak
 * keanggotaan hanya gara-gara wali sudah terisi akan membingungkan guru yang sudah menerima
 * tautan.
 *
 * Arah penurunan hanya SATU arah (T-032): wali bisa turun jadi pendamping hanya lewat alur di
 * atas, dan guru yang sudah wali tidak pernah turun karena menerima undangan pendamping.
 */
async function tautkanGuruKeKelas(
  tx: PangkalanData,
  undanganId: string,
  userId: string,
): Promise<PenempatanKelas | null> {
  const [penunjukan] = await tx
    .select({ classId: invitationClasses.classId, role: invitationClasses.role })
    .from(invitationClasses)
    .where(eq(invitationClasses.invitationId, undanganId));
  if (!penunjukan) return null;

  const [waliAda] = await tx
    .select({ userId: classTeachers.userId })
    .from(classTeachers)
    .where(and(eq(classTeachers.classId, penunjukan.classId), eq(classTeachers.role, "wali")));
  /* Baris penugasan yang SUDAH ada untuk guru ini, bila undangannya diulang (T-032). */
  const [sebelumnya] = await tx
    .select({ role: classTeachers.role })
    .from(classTeachers)
    .where(and(eq(classTeachers.classId, penunjukan.classId), eq(classTeachers.userId, userId)));
  const diminta: "wali" | "pendamping" = penunjukan.role === "wali" ? "wali" : "pendamping";

  /*
   * Butir tinjauan T-032: guru yang SUDAH wali di kelas ini tidak pernah turun menjadi pendamping
   * karena menerima undangan berperan pendamping ke kelasnya sendiri. Sebelumnya baris lama
   * ditimpa apa adanya (onConflictDoUpdate set role), sehingga namanya hilang dari rapor.
   * Kenaikan pendamping menjadi wali tetap boleh, dan hanya bila kelasnya memang belum berwali.
   */
  let peran: "wali" | "pendamping";
  if (sebelumnya?.role === "wali") {
    peran = "wali";
  } else if (diminta === "wali" && waliAda && waliAda.userId !== userId) {
    peran = "pendamping";
  } else {
    peran = diminta;
  }

  if (peran === "wali") {
    /* Naik jadi wali (atau memang sudah wali): barisnya boleh ditulis ulang. */
    await tx
      .insert(classTeachers)
      .values({ classId: penunjukan.classId, userId, role: "wali" })
      .onConflictDoUpdate({ target: [classTeachers.classId, classTeachers.userId], set: { role: "wali" } });
  } else {
    /*
     * Pendamping TIDAK PERNAH menimpa peran yang sudah ada: onConflictDoNothing menjaga wali
     * tetap wali, dan undangan yang diulang tidak menggandakan barisnya.
     */
    await tx
      .insert(classTeachers)
      .values({ classId: penunjukan.classId, userId, role: "pendamping" })
      .onConflictDoNothing({ target: [classTeachers.classId, classTeachers.userId] });
  }

  /* diturunkan = permintaan wali yang tidak bisa dipenuhi; wali yang dipertahankan bukan penurunan. */
  return { classId: penunjukan.classId, peran, diturunkan: diminta === "wali" && peran === "pendamping" };
}

/* ------------------------------------------------------------------ *
 * T-016: akun guru lahir dari tautan undangan, bukan pendaftaran bebas
 * ------------------------------------------------------------------ */

export const SkemaDaftarLewatUndangan = z.object({
  undanganId: z.string().min(1).max(BATAS.id),
  nama: z.string().trim().min(2).max(BATAS.namaOrangTua),
  kataSandi: z.string().min(8).max(BATAS.sandi),
});

export interface HasilDaftarUndangan {
  institutionId: string;
  userId: string;
  email: string;
  peran: string;
  /** Kelas yang langsung ditautkan dari undangan (T-025), null bila undangan tanpa kelas. */
  kelas: PenempatanKelas | null;
}

/**
 * Mendaftar lewat tautan undangan (layar M2). TANPA sesi: tautannya sendiri yang menjadi bukti,
 * sama seperti aktivasi token. Ini satu-satunya jalan membuat akun guru, karena pendaftaran
 * lewat HTTP dimatikan di server/auth.ts (T-016).
 *
 * Yang diperiksa sebelum akun dibuat: undangan ada, berstatus pending, belum lewat 7 hari, dan
 * email akun diambil DARI UNDANGAN (bukan dari isian klien), sehingga akun tidak bisa dibuat
 * untuk alamat lain. Akun, keanggotaan, dan perubahan status undangan ditulis dalam SATU
 * transaksi; baris undangan dikunci FOR UPDATE supaya dua permintaan bersamaan tidak membuat
 * dua akun dari satu undangan.
 */
export async function daftarLewatUndangan(
  input: z.infer<typeof SkemaDaftarLewatUndangan>,
  db: BasisData = dbBawaan,
): Promise<Hasil<HasilDaftarUndangan>> {
  return bungkus(async () => {
    const isi = SkemaDaftarLewatUndangan.parse(input);

    /* Alur 2: lembaga undangan dibaca lebih dulu (tabel tanpa RLS), lalu sisanya berkonteks. */
    const [awal] = await db
      .select({ organizationId: invitation.organizationId })
      .from(invitation)
      .where(eq(invitation.id, isi.undanganId));
    if (!awal) lempar(galat("NOT_FOUND", TEKS.galat.undanganTidakAda));

    /* Hash di luar transaksi: scrypt memakan waktu, kunci baris tidak perlu ditahan selama itu. */
    const kataSandiHash = await hashPassword(isi.kataSandi);

    return await denganLembaga(
      awal.organizationId,
      async (tx) => {
        /*
         * FOR UPDATE dengan syarat id DAN organization_id: yang dikunci hanya undangan lembaga ini,
         * dan baris yang berpindah lembaga (tidak pernah terjadi) tidak ikut terbaca.
         */
        const [undangan] = await tx
          .select()
          .from(invitation)
          .where(and(eq(invitation.id, isi.undanganId), eq(invitation.organizationId, awal.organizationId)))
          .for("update");
        if (!undangan || undangan.status !== "pending") lempar(galat("NOT_FOUND", TEKS.galat.undanganTidakAda));
        if (undangan.expiresAt.getTime() < Date.now()) lempar(galat("LOCKED", TEKS.galat.undanganKedaluwarsa));

        const email = undangan.email.trim().toLowerCase();
        const [sudahAda] = await tx.select({ id: user.id }).from(user).where(eq(user.email, email));
        if (sudahAda) lempar(galat("CONFLICT", TEKS.galat.akunSudahAda));

        const userId = randomUUID();
        const peran = tulisPeran(bacaPeran(undangan.role ?? "guru")) || "guru";

        await tx.insert(user).values({ id: userId, name: isi.nama, email });
        await tx.insert(account).values({
          id: randomUUID(),
          accountId: userId,
          providerId: "credential",
          userId,
          password: kataSandiHash,
        });
        await tx.insert(member).values({
          id: randomUUID(),
          organizationId: undangan.organizationId,
          userId,
          role: peran,
        });
        /* T-025: guru langsung masuk kelas yang ditunjuk undangan, dalam transaksi yang sama. */
        const kelas = await tautkanGuruKeKelas(tx, undangan.id, userId);
        await tx.update(invitation).set({ status: "accepted" }).where(eq(invitation.id, undangan.id));

        await catatAudit(tx, {
          institutionId: undangan.organizationId,
          actorUserId: userId,
          actorKind: "pengguna",
          action: "invitation.accept",
          entity: "invitation",
          entityId: undangan.id,
          data: {
            peran,
            kelasId: kelas?.classId ?? null,
            peranKelas: kelas?.peran ?? null,
            /* Wali yang sudah terisi saat undangan diterima: guru turun jadi pendamping. */
            peranKelasDiturunkan: kelas?.diturunkan ?? false,
          },
        });

        return { institutionId: undangan.organizationId, userId, email, peran, kelas };
      },
      db,
    );
  });
}

/**
 * Menerima undangan. Pemanggil harus sudah punya akun dengan email yang diundang.
 * Peran dari undangan DIGABUNG dengan peran yang sudah ada (satu akun boleh beberapa peran).
 */
export async function terimaUndangan(
  ctx: Konteks,
  input: z.infer<typeof SkemaTerimaUndangan>,
  db: BasisData = dbBawaan,
): Promise<Hasil<{ institutionId: string; peran: string; kelas: PenempatanKelas | null }>> {
  return bungkus(async () => {
    const pengguna = ctx.pengguna;
    if (!pengguna) lempar(galat("FORBIDDEN", TEKS.galat.belumMasuk));
    const isi = SkemaTerimaUndangan.parse(input);

    /* Alur 2: lembaga undangan dibaca lebih dulu (tabel tanpa RLS), lalu sisanya berkonteks. */
    const [awal] = await db
      .select({ organizationId: invitation.organizationId })
      .from(invitation)
      .where(eq(invitation.id, isi.invitationId));
    if (!awal) lempar(galat("NOT_FOUND", TEKS.galat.undanganTidakAda));

    return await denganLembaga(
      awal.organizationId,
      async (tx) => {
        const [undangan] = await tx
          .select()
          .from(invitation)
          .where(and(eq(invitation.id, isi.invitationId), eq(invitation.organizationId, awal.organizationId)))
          .for("update");
        if (!undangan || undangan.status !== "pending") lempar(galat("NOT_FOUND", TEKS.galat.undanganTidakAda));
        if (undangan.expiresAt.getTime() < Date.now()) lempar(galat("LOCKED", TEKS.galat.undanganKedaluwarsa));
        if (undangan.email.toLowerCase() !== pengguna.email.toLowerCase()) {
          lempar(galat("FORBIDDEN", TEKS.galat.undanganEmailLain));
        }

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

        /*
         * T-025: undangan untuk guru yang SUDAH punya akun (mis. guru lembaga lain) juga menautkan
         * kelasnya. Tanpa ini, jalur ini diam-diam kehilangan penunjukan yang sama.
         */
        const kelas = await tautkanGuruKeKelas(tx, isi.invitationId, pengguna.id);
        await tx.update(invitation).set({ status: "accepted" }).where(eq(invitation.id, isi.invitationId));
        return { institutionId: undangan.organizationId, peran: peranBaru, kelas };
      },
      db,
    );
  });
}
