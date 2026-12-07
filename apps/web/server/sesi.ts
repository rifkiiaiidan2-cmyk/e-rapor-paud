import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { member } from "@/db/schema";
import { auth } from "./auth";
import { db } from "./db";
import { KONTEKS_TAMU, type Konteks } from "./konteks";
import { apakahSuperAdmin, bacaPeran } from "./peran";

/**
 * Membangun Konteks dari sesi Better Auth. Ini SATU-SATUNYA jalan masuk peran, lembaga,
 * dan penugasan kelas ke server action; tidak ada nilainya yang boleh datang dari input klien.
 *
 * Lembaga aktif = session.activeOrganizationId (plugin organization). Bila sesi belum memilih
 * lembaga, dipakai keanggotaan pertama supaya guru yang baru menerima undangan tetap bisa bekerja.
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

  return {
    pengguna: { id: sesi.user.id, email, nama: sesi.user.name },
    peran: bacaPeran(dipilih?.role),
    superAdmin: apakahSuperAdmin(email),
    institutionId: dipilih?.organizationId ?? null,
    /*
     * Penugasan kelas (class_teachers) baru dibuat pada langkah 4. Sampai itu daftarnya kosong,
     * sehingga guru belum bisa membuka kelas mana pun; kepala satuan dan admin tidak terpengaruh.
     */
    kelasGuru: [],
  };
}
