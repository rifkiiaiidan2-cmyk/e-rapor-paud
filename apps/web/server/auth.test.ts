import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { account, member, organization, session, user } from "@/db/schema";
import { buatAkunSandi, dbPemilik, dbSiap, kosongkanDb, siapkanDb } from "@/db/uji";
import { auth } from "@/server/auth";
import { apakahSuperAdmin } from "@/server/peran";

/**
 * Better Auth benar-benar jalan di atas skema kita (bukan hanya cocok di atas kertas).
 * Yang diuji: pendaftaran lewat HTTP DIMATIKAN (T-016), akun yang dibuat server bisa masuk,
 * kata sandi tersimpan sebagai hash (bukan teks biasa), sesi terbaca, dan akun bisa memegang
 * dua peran sekaligus.
 *
 * Sejak T-016 tidak ada lagi jalur sign-up publik: akun lahir lewat aktifkanToken,
 * daftarLewatUndangan, atau skrip `pnpm buat-pengelola`. Karena itu tes di sini membuat akun
 * dengan `buatAkunSandi` (db/uji.ts) yang menulis hash Better Auth yang sama.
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

  it("pendaftaran lewat API ditolak dan tidak membuat akun", async () => {
    /* T-016: POST /api/auth/sign-up/email tidak boleh melahirkan akun siapa pun. */
    await expect(auth.api.signUpEmail({ body: { email: EMAIL, password: SANDI, name: "Penyusup" } })).rejects.toThrow(
      /sign up is not enabled/i,
    );
    expect(await dbPemilik.select().from(user)).toHaveLength(0);
    expect(await dbPemilik.select().from(account)).toHaveLength(0);
  });

  it("email di SUPER_ADMIN_EMAILS tidak bisa mendaftar sendiri", async () => {
    /*
     * Inilah celah T-016: pengelola platform hanya ditentukan oleh daftar email di
     * SUPER_ADMIN_EMAILS, jadi akun dengan email itu tidak boleh bisa dibuat dari luar.
     */
    const emailPengelola = "pengelola@contoh.invalid";
    const sebelumnya = process.env.SUPER_ADMIN_EMAILS;
    process.env.SUPER_ADMIN_EMAILS = emailPengelola;
    try {
      expect(apakahSuperAdmin(emailPengelola)).toBe(true);
      await expect(
        auth.api.signUpEmail({ body: { email: emailPengelola, password: SANDI, name: "Pengelola Palsu" } }),
      ).rejects.toThrow(/sign up is not enabled/i);
      expect(await dbPemilik.select().from(user)).toHaveLength(0);
    } finally {
      if (sebelumnya === undefined) delete process.env.SUPER_ADMIN_EMAILS;
      else process.env.SUPER_ADMIN_EMAILS = sebelumnya;
    }
  });

  it("akun yang dibuat server bisa masuk dan kata sandinya berupa hash", async () => {
    const penggunaId = await buatAkunSandi(EMAIL, SANDI, "Guru Uji");

    const [barisAkun] = await dbPemilik.select().from(account).where(eq(account.providerId, "credential"));
    expect(barisAkun?.password).toBeTruthy();
    expect(barisAkun?.password).not.toBe(SANDI);
    expect(barisAkun?.password?.length).toBeGreaterThan(30);

    const masuk = await auth.api.signInEmail({ body: { email: EMAIL, password: SANDI } });
    expect(masuk.user.id).toBe(penggunaId);
    expect(masuk.token).toBeTruthy();
  });

  it("menolak kata sandi yang salah", async () => {
    await buatAkunSandi(EMAIL, SANDI);
    await expect(auth.api.signInEmail({ body: { email: EMAIL, password: "salah-sekali" } })).rejects.toThrow();
  });

  it("email yang sama tidak bisa punya dua akun", async () => {
    const pertama = await buatAkunSandi(EMAIL, SANDI, "Guru Uji");
    /* Kolom user.email unik: akun kembar ditolak basis data, bukan hanya oleh lapisan aplikasi. */
    await expect(buatAkunSandi(EMAIL, "sandi-lain-123", "Guru Lain")).rejects.toThrow();

    const semua = await dbPemilik.select().from(user);
    expect(semua).toHaveLength(1);
    expect(semua[0]?.id).toBe(pertama);
    expect(semua[0]?.name).toBe("Guru Uji");
  });

  it("masuk membuat sesi tersimpan dan sesi tanpa cookie dianggap tamu", async () => {
    const penggunaId = await buatAkunSandi(EMAIL, SANDI, "Guru Uji");
    const masuk = await auth.api.signInEmail({ body: { email: EMAIL, password: SANDI } });
    expect(masuk.token).toBeTruthy();

    /*
     * Sesi disimpan di tabel session dengan masa berlaku, terikat ke pengguna yang benar.
     * Alur cookie penuh (masuk lalu membuka halaman) diuji Playwright di e2e/masuk.spec.ts.
     */
    const sesi = await dbPemilik.select().from(session).where(eq(session.userId, penggunaId));
    expect(sesi).toHaveLength(1);
    expect(sesi[0]?.token).toBe(masuk.token);
    expect(sesi[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now());

    /* Tanpa cookie sesi, permintaan dianggap tamu. */
    expect(await auth.api.getSession({ headers: new Headers() })).toBeNull();
  });

  it("satu akun memegang dua peran di satu lembaga", async () => {
    const penggunaId = await buatAkunSandi(EMAIL, SANDI, "Ratna Sari");
    await dbPemilik.insert(organization).values({ id: "lembaga-a", name: "KB Tunas Melati", slug: "kb-tunas-melati" });
    await dbPemilik.insert(member).values({
      id: "anggota-1",
      organizationId: "lembaga-a",
      userId: penggunaId,
      role: "admin,kepala_satuan",
    });

    const [anggota] = await dbPemilik.select().from(member).where(eq(member.userId, penggunaId));
    expect(anggota?.role.split(",")).toEqual(["admin", "kepala_satuan"]);
  });
});
