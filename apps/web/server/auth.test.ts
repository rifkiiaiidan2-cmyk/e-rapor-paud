import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { account, member, organization, session, user } from "@/db/schema";
import { dbSiap, kosongkanDb, siapkanDb } from "@/db/uji";
import { auth } from "@/server/auth";
import { db } from "@/server/db";

/**
 * Better Auth benar-benar jalan di atas skema kita (bukan hanya cocok di atas kertas).
 * Yang diuji: daftar akun dengan email + kata sandi, masuk, sesi terbaca, kata sandi
 * tersimpan sebagai hash (bukan teks biasa), dan akun bisa memegang dua peran sekaligus.
 *
 * Layar masuk (M1) dibangun pada tugas 003; tes ini menguji sisi servernya saja.
 */

const EMAIL = "guru@contoh.invalid";
const SANDI = "rahasia123";

describe.skipIf(!dbSiap)("Better Auth di atas PostgreSQL", () => {
  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
  });

  it("mendaftar akun, menyimpan kata sandi sebagai hash, lalu bisa masuk", async () => {
    const daftar = await auth.api.signUpEmail({
      body: { email: EMAIL, password: SANDI, name: "Guru Uji" },
    });
    expect(daftar.user.email).toBe(EMAIL);

    const [barisAkun] = await db.select().from(account).where(eq(account.providerId, "credential"));
    expect(barisAkun?.password).toBeTruthy();
    expect(barisAkun?.password).not.toBe(SANDI);
    expect(barisAkun?.password?.length).toBeGreaterThan(30);

    const masuk = await auth.api.signInEmail({ body: { email: EMAIL, password: SANDI } });
    expect(masuk.user.id).toBe(daftar.user.id);
    expect(masuk.token).toBeTruthy();
  });

  it("menolak kata sandi yang salah", async () => {
    await auth.api.signUpEmail({ body: { email: EMAIL, password: SANDI, name: "Guru Uji" } });
    await expect(auth.api.signInEmail({ body: { email: EMAIL, password: "salah-sekali" } })).rejects.toThrow();
  });

  it("menolak kata sandi kurang dari 8 karakter", async () => {
    await expect(auth.api.signUpEmail({ body: { email: EMAIL, password: "pendek", name: "Guru Uji" } })).rejects.toThrow();
    expect(await db.select().from(user)).toHaveLength(0);
  });

  it("mendaftar ulang dengan email yang sama tidak membuat akun kedua", async () => {
    const pertama = await auth.api.signUpEmail({ body: { email: EMAIL, password: SANDI, name: "Guru Uji" } });

    /*
     * Better Auth sengaja TIDAK memberi tahu bahwa email sudah dipakai (mencegah orang
     * menebak email terdaftar): permintaan kedua tidak melempar galat, tetapi juga tidak
     * membuat baris baru. Yang penting: hanya ada satu akun dan akun asli tidak berubah.
     */
    await auth.api.signUpEmail({ body: { email: EMAIL, password: "sandi-lain-123", name: "Guru Lain" } });

    const semua = await db.select().from(user);
    expect(semua).toHaveLength(1);
    expect(semua[0]?.id).toBe(pertama.user.id);
    expect(semua[0]?.name).toBe("Guru Uji");
  });

  it("masuk membuat sesi tersimpan dan sesi tanpa cookie dianggap tamu", async () => {
    const daftar = await auth.api.signUpEmail({ body: { email: EMAIL, password: SANDI, name: "Guru Uji" } });
    const masuk = await auth.api.signInEmail({ body: { email: EMAIL, password: SANDI } });
    expect(masuk.token).toBeTruthy();

    /*
     * Sesi disimpan di tabel session dengan masa berlaku, terikat ke pengguna yang benar.
     * Alur cookie penuh (masuk lalu membuka halaman) diuji Playwright saat layar M1 dibangun
     * di tugas 003; di sini yang dijaga adalah datanya.
     */
    const sesi = await db.select().from(session).where(eq(session.userId, daftar.user.id));
    expect(sesi).toHaveLength(1);
    expect(sesi[0]?.token).toBe(masuk.token);
    expect(sesi[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now());

    /* Tanpa cookie sesi, permintaan dianggap tamu. */
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });

  it("satu akun memegang dua peran di satu lembaga", async () => {
    const daftar = await auth.api.signUpEmail({ body: { email: EMAIL, password: SANDI, name: "Ratna Sari" } });
    await db.insert(organization).values({ id: "lembaga-a", name: "KB Tunas Melati", slug: "kb-tunas-melati" });
    await db.insert(member).values({
      id: "anggota-1",
      organizationId: "lembaga-a",
      userId: daftar.user.id,
      role: "admin,kepala_satuan",
    });

    const [anggota] = await db.select().from(member).where(eq(member.userId, daftar.user.id));
    expect(anggota?.role.split(",")).toEqual(["admin", "kepala_satuan"]);
  });
});
