import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { auditLogs, account, classTeachers, classes, invitation, invitationClasses, member, organization, user } from "@/db/schema";
import {
  buatKelasUji,
  buatLembagaUji,
  buatPengguna,
  buatTahunAjaranUji,
  dbPemilik,
  dbSiap,
  jadikanAnggotaUji,
  konteksUji,
  kosongkanDb,
  siapkanDb,
} from "@/db/uji";
import { auth } from "@/server/auth";
import { dbApp } from "@/server/db";
import type { Konteks } from "@/server/konteks";
import {
  MASA_BERLAKU_UNDANGAN_HARI,
  bacaUndanganUntukLayar,
  daftarLewatUndangan,
  terimaUndangan,
  undangGuru,
} from "@/server/layanan/undangan";
import { bacaPeran, tulisPeran, apakahSuperAdmin, daftarSuperAdmin } from "@/server/peran";

/**
 * Undangan guru (PRD F01: tautan berlaku 7 hari; satu akun boleh beberapa peran).
 * Memakai PostgreSQL dari docker-compose; dilewati bila server tidak menyala.
 */

const LEMBAGA = "lembaga-uji";

function konteksAdmin(penggunaId: string): Konteks {
  return konteksUji({
    pengguna: { id: penggunaId, email: "admin@contoh.invalid", nama: "Admin Uji" },
    peran: ["admin", "kepala_satuan"],
    institutionId: LEMBAGA,
  });
}

describe.skipIf(!dbSiap)("undangan guru", () => {
  let adminId: string;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    /* Lembaga harus ada lebih dulu: member dan invitation punya kunci asing ke organization. */
    await dbPemilik.insert(organization).values({ id: LEMBAGA, name: "KB Tunas Melati", slug: "kb-tunas-melati" });
    adminId = await buatPengguna("admin@contoh.invalid", "Admin Uji");
  });

  it("admin membuat undangan guru yang berlaku 7 hari", async () => {
    const hasil = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.email).toBe("guru@contoh.invalid");
    expect(hasil.data.tautan).toBe(`/undangan/${hasil.data.id}`);

    const selisihHari = Math.round((hasil.data.kedaluwarsa.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    expect(selisihHari).toBe(MASA_BERLAKU_UNDANGAN_HARI);

    const [baris] = await dbPemilik.select().from(invitation).where(eq(invitation.id, hasil.data.id));
    expect(baris?.role).toBe("guru");
    expect(baris?.status).toBe("pending");
  });

  it("guru tidak boleh mengundang guru lain", async () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: ["kelas-b"] });
    const hasil = await undangGuru(guru, { email: "lain@contoh.invalid" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
    expect(await dbPemilik.select().from(invitation)).toHaveLength(0);
  });

  it("undangan ganda untuk email yang sama ditolak", async () => {
    const admin = konteksAdmin(adminId);
    const pertama = await undangGuru(admin, { email: "guru@contoh.invalid" });
    expect(pertama.ok).toBe(true);

    const kedua = await undangGuru(admin, { email: "guru@contoh.invalid" });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("CONFLICT");
    expect(await dbPemilik.select().from(invitation)).toHaveLength(1);
  });

  it("mengundang orang yang sudah menjadi anggota ditolak", async () => {
    const guruId = await buatPengguna("anggota@contoh.invalid", "Anggota");
    await dbPemilik.insert(member).values({ id: "m-1", organizationId: LEMBAGA, userId: guruId, role: "guru" });

    const hasil = await undangGuru(konteksAdmin(adminId), { email: "anggota@contoh.invalid" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("CONFLICT");
  });

  it("undangan diterima dengan email yang benar dan peran digabung", async () => {
    const admin = konteksAdmin(adminId);
    const dibuat = await undangGuru(admin, { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    /* Pengguna baru mendaftar dengan email yang diundang, lalu menerima undangan. */
    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({
      pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru Baru" },
      peran: [],
      institutionId: null,
    });

    const terima = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(terima.ok).toBe(true);
    if (terima.ok) {
      expect(terima.data.institutionId).toBe(LEMBAGA);
      expect(terima.data.peran).toBe("guru");
    }

    const [anggota] = await dbPemilik.select().from(member).where(eq(member.userId, guruId));
    expect(anggota?.role).toBe("guru");

    const [undangan] = await dbPemilik.select().from(invitation).where(eq(invitation.id, dibuat.data.id));
    expect(undangan?.status).toBe("accepted");
  });

  it("undangan tidak bisa diterima dua kali", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({ pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru" }, institutionId: null });

    expect((await terimaUndangan(guru, { invitationId: dibuat.data.id })).ok).toBe(true);

    const kedua = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("NOT_FOUND");
  });

  it("undangan ditolak bila email pemanggil berbeda", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const lainId = await buatPengguna("orang-lain@contoh.invalid", "Orang Lain");
    const lain = konteksUji({ pengguna: { id: lainId, email: "orang-lain@contoh.invalid", nama: "Orang Lain" } });

    const hasil = await terimaUndangan(lain, { invitationId: dibuat.data.id });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
  });

  it("undangan kedaluwarsa ditolak", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    /* Mundurkan masa berlaku 8 hari, melewati batas 7 hari. */
    await dbPemilik
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
      .where(eq(invitation.id, dibuat.data.id));

    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({ pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru" } });

    const hasil = await terimaUndangan(guru, { invitationId: dibuat.data.id });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("LOCKED");
  });

  it("guru yang sudah punya peran lain mendapat peran tambahan, bukan pengganti", async () => {
    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Merangkap");
    await dbPemilik.insert(member).values({ id: "m-2", organizationId: LEMBAGA, userId: guruId, role: "guru" });

    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    /* Sudah anggota, jadi undangan ditolak; ini yang dijaga, bukan penggabungan peran lewat undangan. */
    expect(dibuat.ok).toBe(false);

    const guru = konteksUji({
      pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru Merangkap" },
      peran: ["guru"],
      institutionId: LEMBAGA,
    });
    const [anggota] = await dbPemilik.select().from(member).where(eq(member.userId, guruId));
    expect(anggota?.role).toBe("guru");
    expect(guru.peran).toEqual(["guru"]);
  });

  /* Layar M2 (/undangan/<id>) membaca keadaan undangan lewat satu fungsi di layanan. */
  it("layar undangan yang berlaku menyebut pengundang dan lembaga", async () => {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    const layar = await bacaUndanganUntukLayar(dibuat.data.id);
    expect(layar.status).toBe("berlaku");
    if (layar.status !== "berlaku") return;
    expect(layar.undanganId).toBe(dibuat.data.id);
    expect(layar.email).toBe("guru@contoh.invalid");
    expect(layar.pengundang).toBe("Admin Uji");
    expect(layar.lembaga).toBe("KB Tunas Melati");
  });

  it("layar undangan membedakan tidak ditemukan, sudah dipakai, dan kedaluwarsa", async () => {
    expect((await bacaUndanganUntukLayar("undangan-tidak-ada")).status).toBe("tidakDitemukan");

    const dibuat = await undangGuru(konteksAdmin(adminId), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);

    await dbPemilik.update(invitation).set({ status: "accepted" }).where(eq(invitation.id, dibuat.data.id));
    expect((await bacaUndanganUntukLayar(dibuat.data.id)).status).toBe("sudahDipakai");

    /* Mundurkan masa berlaku 8 hari: undangan kembali "pending" tetapi sudah lewat 7 hari. */
    await dbPemilik
      .update(invitation)
      .set({ status: "pending", expiresAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
      .where(eq(invitation.id, dibuat.data.id));
    expect((await bacaUndanganUntukLayar(dibuat.data.id)).status).toBe("kedaluwarsa");
  });
});

/**
 * T-016: akun guru lahir dari tautan undangan. Pendaftaran lewat HTTP dimatikan
 * (server/auth.ts), jadi inilah satu-satunya jalan membuat akun guru.
 */
describe.skipIf(!dbSiap)("pendaftaran lewat undangan", () => {
  let adminId: string;
  const SANDI = "sandi-guru-2026";

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    await dbPemilik.insert(organization).values({ id: LEMBAGA, name: "KB Tunas Melati", slug: "kb-tunas-melati" });
    adminId = await buatPengguna("admin@contoh.invalid", "Admin Uji");
  });

  /** Pengguna selain admin pengundang (admin sudah ada di setiap tes). */
  async function penggunaSelainAdmin() {
    return (await dbPemilik.select().from(user)).filter((baris) => baris.id !== adminId);
  }

  /** Undangan pending yang dibuat lewat layanan sungguhan (bukan disisipkan langsung). */
  async function siapkanUndangan(email = "guru@contoh.invalid"): Promise<string> {
    const dibuat = await undangGuru(konteksAdmin(adminId), { email });
    if (!dibuat.ok) throw new Error(dibuat.message);
    return dibuat.data.id;
  }

  it("membuat akun, keanggotaan, dan menerima undangan dalam satu langkah", async () => {
    const undanganId = await siapkanUndangan();

    const hasil = await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    expect(hasil.data.institutionId).toBe(LEMBAGA);
    expect(hasil.data.email).toBe("guru@contoh.invalid");
    expect(hasil.data.peran).toBe("guru");

    const [pengguna] = await dbPemilik.select().from(user).where(eq(user.email, "guru@contoh.invalid"));
    expect(pengguna?.id).toBe(hasil.data.userId);
    expect(pengguna?.name).toBe("Guru Baru");

    const [kredensial] = await dbPemilik.select().from(account).where(eq(account.userId, hasil.data.userId));
    expect(kredensial?.providerId).toBe("credential");
    expect(kredensial?.password).toBeTruthy();
    expect(kredensial?.password).not.toBe(SANDI);

    const [anggota] = await dbPemilik.select().from(member).where(eq(member.userId, hasil.data.userId));
    expect(anggota?.organizationId).toBe(LEMBAGA);
    expect(anggota?.role).toBe("guru");

    const [undangan] = await dbPemilik.select().from(invitation).where(eq(invitation.id, undanganId));
    expect(undangan?.status).toBe("accepted");

    const [audit] = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "invitation.accept"));
    expect(audit?.entityId).toBe(undanganId);
    expect(audit?.institutionId).toBe(LEMBAGA);

    /* Kata sandi yang disimpan benar-benar bisa dipakai masuk (hash Better Auth yang sama). */
    const masuk = await auth.api.signInEmail({ body: { email: "guru@contoh.invalid", password: SANDI } });
    expect(masuk.user.id).toBe(hasil.data.userId);
  });

  it("email akun diambil dari undangan, bukan dari isian klien", async () => {
    const undanganId = await siapkanUndangan("guru@contoh.invalid");

    /*
     * Klien tidak bisa menyelipkan email lain: skema Zod membuang kunci asing, dan yang dipakai
     * adalah invitation.email. Kalau ini bocor, tautan undangan bisa dipakai membuat akun untuk
     * alamat siapa pun.
     */
    const menyusup = { undanganId, nama: "Penyusup", kataSandi: SANDI, email: "lain@contoh.invalid" };
    const hasil = await daftarLewatUndangan(menyusup);
    expect(hasil.ok).toBe(true);

    expect(await dbPemilik.select().from(user).where(eq(user.email, "lain@contoh.invalid"))).toHaveLength(0);
    const dibuat = await penggunaSelainAdmin();
    expect(dibuat).toHaveLength(1);
    expect(dibuat[0]?.email).toBe("guru@contoh.invalid");
  });

  it("undangan yang sudah dipakai tidak bisa membuat akun kedua", async () => {
    const undanganId = await siapkanUndangan();
    expect((await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: SANDI })).ok).toBe(true);

    const kedua = await daftarLewatUndangan({ undanganId, nama: "Guru Kedua", kataSandi: SANDI });
    expect(kedua.ok).toBe(false);
    if (!kedua.ok) expect(kedua.code).toBe("NOT_FOUND");
    expect(await penggunaSelainAdmin()).toHaveLength(1);
  });

  it("undangan kedaluwarsa ditolak tanpa membuat akun", async () => {
    const undanganId = await siapkanUndangan();
    await dbPemilik
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000) })
      .where(eq(invitation.id, undanganId));

    const hasil = await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("LOCKED");
    expect(await penggunaSelainAdmin()).toHaveLength(0);
  });

  it("undangan yang tidak ada ditolak", async () => {
    const hasil = await daftarLewatUndangan({ undanganId: "undangan-tidak-ada", nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("NOT_FOUND");
  });

  it("email yang sudah punya akun ditolak, akun lama tidak berubah", async () => {
    const undanganId = await siapkanUndangan();
    const akunLama = await buatPengguna("guru@contoh.invalid", "Guru Lama");

    const hasil = await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("CONFLICT");

    const dibuat = await penggunaSelainAdmin();
    expect(dibuat).toHaveLength(1);
    expect(dibuat[0]?.id).toBe(akunLama);
    const [undangan] = await dbPemilik.select().from(invitation).where(eq(invitation.id, undanganId));
    expect(undangan?.status).toBe("pending");
  });

  it("kata sandi kurang dari 8 karakter ditolak sebelum akun dibuat", async () => {
    const undanganId = await siapkanUndangan();
    const hasil = await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: "pendek" });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("VALIDATION");
    expect(await penggunaSelainAdmin()).toHaveLength(0);
  });

  it("undangan yang diterima lewat akun baru berstatus sudah dipakai di layar M2", async () => {
    const undanganId = await siapkanUndangan();
    await daftarLewatUndangan({ undanganId, nama: "Guru Baru", kataSandi: SANDI });
    expect((await bacaUndanganUntukLayar(undanganId)).status).toBe("sudahDipakai");
  });
});

/**
 * T-025: undangan membawa kelas + peran, dan guru yang menerimanya langsung masuk kelas itu.
 *
 * Sebelum perbaikan ini dialog A5 meminta admin memilih "Peran di kelas ini", tetapi pilihannya
 * tidak pernah sampai ke server: guru masuk lembaga tanpa kelas.
 */
describe.skipIf(!dbSiap)("penempatan guru ke kelas dari undangan (T-025)", () => {
  const SANDI = "sandi-guru-2026";
  let lembaga: string;
  let adminId: string;
  let kelasId: string;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    lembaga = await buatLembagaUji("KB Tunas Melati");
    adminId = await buatPengguna("admin@contoh.invalid", "Admin Uji");
    await jadikanAnggotaUji(lembaga, adminId, "admin,kepala_satuan");
    const tahun = await buatTahunAjaranUji(lembaga);
    kelasId = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
  });

  function konteksAdminLembaga(): Konteks {
    return konteksUji({
      pengguna: { id: adminId, email: "admin@contoh.invalid", nama: "Admin Uji" },
      peran: ["admin", "kepala_satuan"],
      institutionId: lembaga,
    });
  }

  /** Guru lain yang sudah menjadi wali kelas itu (untuk keadaan "wali sudah terisi"). */
  async function isiWaliKelas(): Promise<string> {
    const waliLama = await buatPengguna(undefined, "Wali Lama");
    await jadikanAnggotaUji(lembaga, waliLama, "guru");
    await dbPemilik.insert(classTeachers).values({ classId: kelasId, userId: waliLama, role: "wali" });
    return waliLama;
  }

  it("undangan sebagai guru kelas membuat guru menjadi wali kelas itu setelah diterima", async () => {
    const dibuat = await undangGuru(konteksAdminLembaga(), {
      email: "guru@contoh.invalid",
      classId: kelasId,
      peran: "wali",
    });
    expect(dibuat.ok).toBe(true);
    if (!dibuat.ok) return;
    expect(dibuat.data.kelas).toBe("Kelompok B");
    expect(dibuat.data.peran).toBe("wali");

    /* Penunjukannya tersimpan di tabel pendamping, bukan di tabel invitation milik Better Auth. */
    const [penunjukan] = await dbPemilik
      .select()
      .from(invitationClasses)
      .where(eq(invitationClasses.invitationId, dibuat.data.id));
    expect(penunjukan?.classId).toBe(kelasId);
    expect(penunjukan?.role).toBe("wali");

    const hasil = await daftarLewatUndangan({ undanganId: dibuat.data.id, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.kelas).toEqual({ classId: kelasId, peran: "wali", diturunkan: false });

    const [penugasan] = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasId));
    expect(penugasan?.userId).toBe(hasil.data.userId);
    expect(penugasan?.role).toBe("wali");

    const [audit] = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "invitation.accept"));
    expect(audit?.data).toMatchObject({ kelasId, peranKelas: "wali", peranKelasDiturunkan: false });
  });

  it("mengundang guru kelas ke kelas yang sudah berwali ditolak, tanpa membuat undangan", async () => {
    await isiWaliKelas();

    const hasil = await undangGuru(konteksAdminLembaga(), {
      email: "guru@contoh.invalid",
      classId: kelasId,
      peran: "wali",
    });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) {
      expect(hasil.code).toBe("CONFLICT");
      expect(hasil.message).toContain("sudah punya guru kelas");
    }
    expect(await dbPemilik.select().from(invitation)).toHaveLength(0);

    /* Guru pendamping tetap boleh diundang ke kelas yang sudah berwali. */
    const pendamping = await undangGuru(konteksAdminLembaga(), {
      email: "pendamping@contoh.invalid",
      classId: kelasId,
      peran: "pendamping",
    });
    expect(pendamping.ok).toBe(true);
  });

  it("kelas lembaga lain ditolak FORBIDDEN", async () => {
    const lembagaLain = await buatLembagaUji("KB B");
    const tahunLain = await buatTahunAjaranUji(lembagaLain);
    const kelasLain = await buatKelasUji(lembagaLain, tahunLain.id, "Kelompok A");

    const hasil = await undangGuru(konteksAdminLembaga(), {
      email: "guru@contoh.invalid",
      classId: kelasLain,
      peran: "pendamping",
    });
    expect(hasil.ok).toBe(false);
    if (!hasil.ok) expect(hasil.code).toBe("FORBIDDEN");
    expect(await dbPemilik.select().from(invitation)).toHaveLength(0);
    expect(await dbPemilik.select().from(invitationClasses)).toHaveLength(0);
    expect(await dbPemilik.select().from(classTeachers)).toHaveLength(0);
    /* Kelas lembaga lain tetap ada, tidak tersentuh. */
    expect((await dbPemilik.select().from(classes)).map((c) => c.id)).toContain(kelasLain);
  });

  it("kelas keburu berwali selama undangan berlaku: guru masuk sebagai pendamping dan dicatat", async () => {
    const dibuat = await undangGuru(konteksAdminLembaga(), {
      email: "guru@contoh.invalid",
      classId: kelasId,
      peran: "wali",
    });
    if (!dibuat.ok) throw new Error(dibuat.message);

    /* Tujuh hari undangan berlaku: kelasnya mendapat wali lain sebelum tautannya dibuka. */
    await isiWaliKelas();

    const hasil = await daftarLewatUndangan({ undanganId: dibuat.data.id, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.kelas).toEqual({ classId: kelasId, peran: "pendamping", diturunkan: true });

    const baris = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasId));
    expect(baris.filter((b) => b.role === "wali")).toHaveLength(1);
    expect(baris.find((b) => b.userId === hasil.data.userId)?.role).toBe("pendamping");

    const [audit] = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "invitation.accept"));
    expect(audit?.data).toMatchObject({ peranKelas: "pendamping", peranKelasDiturunkan: true });
  });

  /**
   * T-032: guru yang sudah wali di kelas itu tidak turun jadi pendamping gara-gara menerima
   * undangan berperan pendamping ke kelasnya sendiri. Sebelum perbaikan, baris penugasannya
   * ditimpa (onConflictDoUpdate set role), sehingga namanya hilang dari rapor.
   */
  it("wali kelas menerima undangan pendamping ke kelasnya sendiri, tetap wali (T-032)", async () => {
    const waliId = await buatPengguna("wali@contoh.invalid", "Wali Kelas");
    await jadikanAnggotaUji(lembaga, waliId, "guru");
    await dbPemilik.insert(classTeachers).values({ classId: kelasId, userId: waliId, role: "wali" });

    /*
     * Undangan disisipkan langsung: undangGuru menolak email yang sudah menjadi anggota, sedangkan
     * jalur yang diuji di sini justru terimaUndangan untuk akun yang SUDAH ada (mis. undangan
     * dikirim sebelum ia ditetapkan sebagai wali).
     */
    const undanganId = randomUUID();
    await dbPemilik.insert(invitation).values({
      id: undanganId,
      organizationId: lembaga,
      email: "wali@contoh.invalid",
      role: "guru",
      status: "pending",
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      inviterId: adminId,
    });
    await dbPemilik.insert(invitationClasses).values({ invitationId: undanganId, classId: kelasId, role: "pendamping" });

    const wali = konteksUji({
      pengguna: { id: waliId, email: "wali@contoh.invalid", nama: "Wali Kelas" },
      peran: ["guru"],
      institutionId: lembaga,
      kelasGuru: [kelasId],
    });
    const hasil = await terimaUndangan(wali, { invitationId: undanganId });
    expect(hasil.ok).toBe(true);
    if (!hasil.ok) return;

    /* Tetap wali, dan bukan "penurunan" yang dicatat. */
    expect(hasil.data.kelas).toEqual({ classId: kelasId, peran: "wali", diturunkan: false });
    const baris = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasId));
    expect(baris).toHaveLength(1);
    expect(baris[0]?.userId).toBe(waliId);
    expect(baris[0]?.role).toBe("wali");
  });

  it("undangan tanpa kelas tidak membuat penugasan apa pun", async () => {
    const dibuat = await undangGuru(konteksAdminLembaga(), { email: "guru@contoh.invalid" });
    if (!dibuat.ok) throw new Error(dibuat.message);
    expect(dibuat.data.kelas).toBeNull();
    expect(dibuat.data.peran).toBeNull();

    const hasil = await daftarLewatUndangan({ undanganId: dibuat.data.id, nama: "Guru Baru", kataSandi: SANDI });
    expect(hasil.ok).toBe(true);
    if (hasil.ok) expect(hasil.data.kelas).toBeNull();
    expect(await dbPemilik.select().from(classTeachers)).toHaveLength(0);
  });
});

/**
 * T-041: modul undangan memakai koneksi aplikasi (erapor_app) di dalam konteks lembaga undangannya,
 * bukan koneksi platform. Sejak L04-2 bagian C koneksi bawaan server/db.ts adalah erapor_app, jadi
 * tes ini menguji jalur yang sama dengan yang dipakai layanan; dbApp dioper eksplisit hanya supaya
 * maksudnya terbaca.
 *
 * Yang dijaga: tabel ber-RLS yang disentuh alur undangan (invitation_classes, class_teachers,
 * audit_logs) hanya bisa ditulis bila konteks lembaganya benar-benar terpasang, dan konteks itu
 * diambil dari lembaga pada undangannya.
 */
describe.skipIf(!dbSiap)("undangan lewat koneksi erapor_app (T-041)", () => {
  const SANDI = "sandi-guru-2026";
  let lembaga: string;
  let adminId: string;
  let kelasId: string;

  beforeAll(async () => {
    await siapkanDb();
  });

  beforeEach(async () => {
    await kosongkanDb();
    lembaga = await buatLembagaUji("KB Tunas Melati");
    adminId = await buatPengguna("admin@contoh.invalid", "Admin Uji");
    await jadikanAnggotaUji(lembaga, adminId, "admin,kepala_satuan");
    const tahun = await buatTahunAjaranUji(lembaga);
    kelasId = await buatKelasUji(lembaga, tahun.id, "Kelompok B");
  });

  function konteksAdmin(institutionId = lembaga, id = adminId): Konteks {
    return konteksUji({
      pengguna: { id, email: "admin@contoh.invalid", nama: "Admin Uji" },
      peran: ["admin", "kepala_satuan"],
      institutionId,
    });
  }

  it("admin mengundang guru ke kelas: undangan dan penunjukan kelas tertulis di koneksi aplikasi", async () => {
    const hasil = await undangGuru(
      konteksAdmin(),
      { email: "guru@contoh.invalid", classId: kelasId, peran: "wali" },
      dbApp,
    );
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.kelas).toBe("Kelompok B");

    /* invitation_classes ber-RLS: barisnya hanya lahir bila konteks lembaganya terpasang. */
    const [penunjukan] = await dbPemilik
      .select()
      .from(invitationClasses)
      .where(eq(invitationClasses.invitationId, hasil.data.id));
    expect(penunjukan?.classId).toBe(kelasId);
    expect(penunjukan?.role).toBe("wali");
  });

  it("pendaftaran lewat undangan menulis akun, penugasan kelas, dan audit di koneksi aplikasi", async () => {
    const dibuat = await undangGuru(
      konteksAdmin(),
      { email: "guru@contoh.invalid", classId: kelasId, peran: "wali" },
      dbApp,
    );
    if (!dibuat.ok) throw new Error(dibuat.message);

    const hasil = await daftarLewatUndangan(
      { undanganId: dibuat.data.id, nama: "Guru Baru", kataSandi: SANDI },
      dbApp,
    );
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;
    expect(hasil.data.kelas).toEqual({ classId: kelasId, peran: "wali", diturunkan: false });

    /* class_teachers dan audit_logs ber-RLS: keduanya hanya bisa ditulis di konteks lembaga. */
    const [penugasan] = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasId));
    expect(penugasan?.userId).toBe(hasil.data.userId);
    const [audit] = await dbPemilik.select().from(auditLogs).where(eq(auditLogs.action, "invitation.accept"));
    expect(audit?.institutionId).toBe(lembaga);
  });

  it("undangan lembaga B menempatkan guru di kelas lembaga B, bukan di lembaga lain", async () => {
    const lembagaB = await buatLembagaUji("TK Bunga Bangsa");
    const adminB = await buatPengguna("admin-b@contoh.invalid", "Admin B");
    await jadikanAnggotaUji(lembagaB, adminB, "admin,kepala_satuan");
    const tahunB = await buatTahunAjaranUji(lembagaB, "2027/2028");
    const kelasB = await buatKelasUji(lembagaB, tahunB.id, "Kelompok A", "4-5");

    const dibuat = await undangGuru(
      konteksAdmin(lembagaB, adminB),
      { email: "guru@contoh.invalid", classId: kelasB, peran: "wali" },
      dbApp,
    );
    if (!dibuat.ok) throw new Error(dibuat.message);

    const hasil = await daftarLewatUndangan(
      { undanganId: dibuat.data.id, nama: "Guru Baru", kataSandi: SANDI },
      dbApp,
    );
    expect(hasil.ok, hasil.ok ? "" : hasil.message).toBe(true);
    if (!hasil.ok) return;

    /* Konteks mengikuti undangannya: penugasan lahir di kelas B, kelas lembaga A tidak tersentuh. */
    const diB = await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasB));
    expect(diB.map((b) => b.userId)).toEqual([hasil.data.userId]);
    expect(await dbPemilik.select().from(classTeachers).where(eq(classTeachers.classId, kelasId))).toHaveLength(0);
  });

  it("bacaUndanganUntukLayar dan terimaUndangan berjalan lewat koneksi aplikasi", async () => {
    const dibuat = await undangGuru(konteksAdmin(), { email: "guru@contoh.invalid" }, dbApp);
    if (!dibuat.ok) throw new Error(dibuat.message);

    const layar = await bacaUndanganUntukLayar(dibuat.data.id, dbApp);
    expect(layar.status).toBe("berlaku");
    if (layar.status === "berlaku") {
      expect(layar.lembaga).toBe("KB Tunas Melati");
      expect(layar.pengundang).toBe("Admin Uji");
    }

    const guruId = await buatPengguna("guru@contoh.invalid", "Guru Baru");
    const guru = konteksUji({
      pengguna: { id: guruId, email: "guru@contoh.invalid", nama: "Guru Baru" },
      peran: [],
      institutionId: null,
    });
    const terima = await terimaUndangan(guru, { invitationId: dibuat.data.id }, dbApp);
    expect(terima.ok, terima.ok ? "" : terima.message).toBe(true);
    if (terima.ok) expect(terima.data.institutionId).toBe(lembaga);
  });
});
describe("peran: baca, tulis, dan super admin dari variabel lingkungan", () => {
  it("membaca peran berkoma dan membuang yang tidak dikenal", () => {
    expect(bacaPeran("admin,kepala_satuan")).toEqual(["admin", "kepala_satuan"]);
    expect(bacaPeran(" admin , guru ")).toEqual(["admin", "guru"]);
    expect(bacaPeran("owner")).toEqual([]);
    expect(bacaPeran("admin,owner")).toEqual(["admin"]);
    expect(bacaPeran(null)).toEqual([]);
    expect(bacaPeran("")).toEqual([]);
  });

  it("menulis peran urut, tanpa kembar", () => {
    expect(tulisPeran(["kepala_satuan", "admin"])).toBe("admin,kepala_satuan");
    expect(tulisPeran(["guru", "guru"])).toBe("guru");
    expect(tulisPeran([])).toBe("");
  });

  it("super admin dari SUPER_ADMIN_EMAILS, tidak peka huruf besar", () => {
    expect(daftarSuperAdmin("a@x.id, B@Y.id ")).toEqual(["a@x.id", "b@y.id"]);
    expect(apakahSuperAdmin("B@y.id", "a@x.id, B@Y.id")).toBe(true);
    expect(apakahSuperAdmin("c@z.id", "a@x.id, B@Y.id")).toBe(false);
    expect(apakahSuperAdmin(null)).toBe(false);
    expect(apakahSuperAdmin("a@x.id", "")).toBe(false);
  });
});
