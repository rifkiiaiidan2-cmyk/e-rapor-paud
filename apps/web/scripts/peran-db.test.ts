// tujuan: tes unit scripts/peran-db.ts (Rancangan L04-1)
import { describe, expect, it } from "vitest";
import { Client, Pool } from "pg";
import { dbSiap } from "@/db/uji";
import { URL_DATABASE, URL_DATABASE_APP, URL_DATABASE_PLATFORM } from "@/server/db";
import { aturSandiPeran } from "@/scripts/peran-db";

/**
 * Kata sandi peran dibaca dari URL di variabel lingkungan, lalu dipasang dengan escapeLiteral dari
 * pg. Dua hal yang mudah salah dan diuji di sini: URL dengan pengguna yang bukan nama perannya harus
 * ditolak dengan pesan yang menyebut variabelnya, dan kata sandi bertanda kutip tunggal harus tetap
 * bisa dipakai masuk (bukti bahwa escaping-nya benar).
 *
 * Tes yang menyentuh basis data memakai klien pemilik (DATABASE_URL) dan mengembalikan kata sandi
 * bawaan di blok finally, supaya tes lain yang memakai erapor_app/erapor_platform tidak terganggu.
 * vitest.config.ts mematikan fileParallelism, jadi berkas tes berjalan berurutan.
 */

/** Mengganti kata sandi pada URL, dengan pengguna tetap. */
function urlDenganSandi(url: string, sandi: string): string {
  const urai = new URL(url);
  urai.password = sandi;
  return urai.toString();
}

describe("aturSandiPeran: URL yang salah ditolak sebelum menyentuh basis data", () => {
  it("pengguna URL bukan nama perannya ditolak dengan pesan yang menyebut variabelnya", async () => {
    /* Pool, bukan Client: tidak ada koneksi yang dibuka, dan Pool.end() tidak menunggu apa pun. */
    const klien = new Pool({ connectionString: URL_DATABASE, max: 1 });
    try {
      await expect(
        aturSandiPeran(klien, "postgres://erapor:palsu@localhost:5432/erapor", URL_DATABASE_PLATFORM),
      ).rejects.toThrow(/DATABASE_URL_APP/);
      await expect(
        aturSandiPeran(klien, URL_DATABASE_APP, "postgres://erapor:palsu@localhost:5432/erapor"),
      ).rejects.toThrow(/DATABASE_URL_PLATFORM/);
      await expect(aturSandiPeran(klien, URL_DATABASE_APP, "bukan-url")).rejects.toThrow(
        /DATABASE_URL_PLATFORM/,
      );
      await expect(
        aturSandiPeran(klien, urlDenganSandi(URL_DATABASE_APP, ""), URL_DATABASE_PLATFORM),
      ).rejects.toThrow(/kata sandi/);
    } finally {
      await klien.end();
    }
  });
});

describe.skipIf(!dbSiap)("aturSandiPeran: kata sandi bertanda kutip tunggal", () => {
  it("kata sandi berisi ' dipasang utuh dan bisa dipakai masuk, lalu dikembalikan", async () => {
    const sandi = "uji'sandi'dua";
    const urlBersandi = urlDenganSandi(URL_DATABASE_APP, sandi);
    const klien = new Client({ connectionString: URL_DATABASE });
    await klien.connect();
    try {
      await aturSandiPeran(klien, urlBersandi, URL_DATABASE_PLATFORM);

      /* Bukti escaping: masuk dengan kata sandi bertanda kutip harus berhasil. */
      const uji = new Client({ connectionString: urlBersandi });
      await uji.connect();
      try {
        const hasil = await uji.query<{ siapa: string }>("select current_user as siapa");
        expect(hasil.rows[0]?.siapa).toBe("erapor_app");
      } finally {
        await uji.end();
      }
    } finally {
      /* Kembalikan kata sandi bawaan apa pun hasilnya, supaya tes lain tidak ikut gagal. */
      await aturSandiPeran(klien, URL_DATABASE_APP, URL_DATABASE_PLATFORM);
      await klien.end();
    }
  });
});
