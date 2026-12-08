import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { classes, classTeachers, member } from "@/db/schema";
import { auth } from "./auth";
import { db, dbApp } from "./db";
import { KONTEKS_TAMU, type Konteks } from "./konteks";
import { apakahSuperAdmin, bacaPeran } from "./peran";
import { denganLembaga } from "./rls";

/**
 * Membangun Konteks dari sesi Better Auth. Ini SATU-SATUNYA jalan masuk peran, lembaga,
 * dan penugasan kelas ke server action; tidak ada nilainya yang boleh datang dari input klien.
 *
 * Lembaga aktif = session.activeOrganizationId (plugin organization). Bila sesi belum memilih
 * lembaga, dipakai keanggotaan pertama supaya guru yang baru menerima undangan tetap bisa bekerja.
 *
 * Sejak L04-2 rantai ini menentukan lembaga aktif yang dipakai SELURUH kueri sesudahnya:
 *   1. Keanggotaan dibaca lewat koneksi aplikasi TANPA konteks lembaga. Tabel member dan
 *      organization milik Better Auth tidak ber-RLS, jadi erapor_app membacanya walau konteksnya
 *      belum ada — dan memang belum bisa ada, sebab lembaga aktif justru hasil bacaan ini (T-040;
 *      dulu keliru memakai koneksi platform, yang memperluas jalan pintas RLS tanpa alasan).
 *      Kuerinya disempitkan ke satu user id dari Better Auth, tidak pernah ke input klien.
 *   2. Setelah lembaganya diketahui, semua bacaan berlembaga lewat dbApp di dalam denganLembaga().
 */
export async function konteksSesi(): Promise<Konteks> {
  const sesi = await auth.api.getSession({ headers: await headers() });
  if (!sesi?.user) return KONTEKS_TAMU;

  const email = sesi.user.email;
  const keanggotaan = await db
    .select({ organizationId: member.organizationId, role: member.role })
    .from(member)
    .where(eq(member.userId, sesi.user.id));

  const aktifId = sesi.session.activeOrganizationId;
  const dipilih = keanggotaan.find((k) => k.organizationId === aktifId) ?? keanggotaan[0] ?? null;
  const institutionId = dipilih?.organizationId ?? null;

  return {
    pengguna: { id: sesi.user.id, email, nama: sesi.user.name },
    peran: bacaPeran(dipilih?.role),
    superAdmin: apakahSuperAdmin(email),
    institutionId,
    kelasGuru: institutionId ? await kelasYangDitugaskan(sesi.user.id, institutionId) : [],
  };
}

/**
 * Kelas yang ditugaskan kepada pengguna ini di lembaga aktif (tabel class_teachers, langkah 4).
 *
 * Penyaring lembaga ikut di kueri, bukan hanya di sisi guru: penugasan yang tertinggal dari
 * lembaga lain tidak boleh membuat guru bisa membuka kelas lembaga itu (T-003). Kepala satuan
 * dan admin tidak memakai daftar ini; mereka menjangkau semua kelas lembaganya (authorize).
 */
async function kelasYangDitugaskan(userId: string, institutionId: string): Promise<string[]> {
  const baris = await denganLembaga(
    institutionId,
    (tx) =>
      tx
        .select({ id: classes.id })
        .from(classTeachers)
        .innerJoin(classes, eq(classes.id, classTeachers.classId))
        .where(and(eq(classTeachers.userId, userId), eq(classes.institutionId, institutionId))),
    dbApp,
  );
  return baris.map((b) => b.id);
}
