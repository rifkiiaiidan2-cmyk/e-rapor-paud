import { describe, expect, it } from "vitest";
import { getTableColumns, getTableName } from "drizzle-orm";
import * as schema from "@/db/schema";
import { auth } from "@/server/auth";

/**
 * Menjaga tabel Better Auth di db/schema.ts tetap sama dengan yang diharapkan Better Auth.
 *
 * Tabel user, session, account, verification, organization, member, dan invitation ditulis
 * manual di db/schema.ts (bukan hasil generate). Kalau Better Auth menambah atau mengganti
 * nama kolom, tes ini gagal lebih dulu, sebelum galat muncul saat pengguna mencoba masuk.
 *
 * Perbandingan memakai getSchema(auth.options) milik Better Auth sendiri, jadi sumbernya
 * bukan salinan dokumen yang bisa basi.
 */
type TabelDrizzle = Record<string, unknown>;
const SEMUA_TABEL = schema as unknown as Record<string, TabelDrizzle>;

/** nama kolom DB (snake_case) per tabel, dari Drizzle */
function kolomDrizzle(tabel: TabelDrizzle): string[] {
  const kolom = getTableColumns(tabel as never) as Record<string, { name: string }>;
  return Object.values(kolom)
    .map((k) => k.name)
    .sort();
}

describe("skema Better Auth", () => {
  const diharapkan = getSchemaSafe();

  for (const [namaTabel, definisi] of Object.entries(diharapkan)) {
    it(`tabel "${namaTabel}" ada dengan kolom yang sama`, () => {
      const tabel = SEMUA_TABEL[namaTabel];
      expect(tabel, `tabel ${namaTabel} tidak ada di db/schema.ts`).toBeDefined();
      if (!tabel) return;

      expect(getTableName(tabel as never)).toBe(namaTabel);

      /*
       * Better Auth memakai camelCase di kode dan menganggap `id` kolom wajib yang tidak
       * dicantumkan di daftar fields, jadi `id` ditambahkan di sini. Di database, Drizzle
       * memakai snake_case.
       */
      const harapan = ["id", ...Object.keys(definisi.fields).map((k) => camelKeSnake(k))].sort();
      expect(kolomDrizzle(tabel)).toEqual(harapan);
    });
  }

  it("tidak ada tabel Better Auth yang terlewat", () => {
    const diharapkanNama = Object.keys(diharapkan).sort();
    const ada = ["user", "session", "account", "verification", "organization", "member", "invitation"];
    for (const nama of diharapkanNama) {
      expect(ada, `Better Auth memakai tabel ${nama} yang belum ditulis di db/schema.ts`).toContain(nama);
    }
  });
});

function camelKeSnake(kunci: string): string {
  return kunci.replace(/[A-Z]/g, (h) => `_${h.toLowerCase()}`);
}

/**
 * getSchema tersedia di better-auth/db. Dibungkus supaya kegagalan impor muncul sebagai
 * pesan tes yang jelas, bukan galat modul.
 */
function getSchemaSafe(): Record<string, { fields: Record<string, unknown> }> {
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  const { getSchema } = require("better-auth/db") as {
    getSchema: (config: unknown) => Record<string, { fields: Record<string, unknown> }>;
  };
  return getSchema(auth.options);
}
