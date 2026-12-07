import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { URL_DATABASE_BAWAAN } from "../scripts/konstanta";

/**
 * Integrasi langkah 1: aplikasi bisa menyambung ke PostgreSQL dari docker-compose.
 *
 * Butir tinjauan T-008: syarat "dilewati" ditentukan dari HASIL SAMBUNGAN, bukan dari
 * process.env.CI. Sebelumnya berkas ini memakai it.skipIf(!process.env.CI), sehingga di lokal
 * tes ini SELALU dilewati walaupun PostgreSQL menyala (pnpm periksa mencetak "1 dilewati").
 *
 * Sekarang, sama seperti e2e/masuk.spec.ts: sambungan dicoba di beforeAll, tes hanya dilewati
 * bila sambungan GAGAL, dan alasannya ditulis di pesan skip. Di CI tidak ada pelewatan:
 * layanan postgres selalu ada, jadi sambungan gagal berarti tes ini GAGAL.
 */
const url = process.env.DATABASE_URL ?? URL_DATABASE_BAWAAN;
const klien = new Client({ connectionString: url, connectionTimeoutMillis: 3000 });
let tersambung = false;

beforeAll(async () => {
  try {
    await klien.connect();
    tersambung = true;
  } catch {
    tersambung = false;
  }
});

afterAll(async () => {
  if (tersambung) await klien.end();
});

describe("koneksi PostgreSQL", () => {
  it("server menjawab dan basis datanya erapor", async (ctx) => {
    const alasan = `PostgreSQL tidak bisa dihubungi di ${url}; tes koneksi dilewati. Nyalakan layanan postgres (docker compose up -d) lalu jalankan ulang.`;
    if (!tersambung) {
      if (process.env.CI) throw new Error(`${alasan} Di CI tes ini wajib berjalan, bukan dilewati.`);
      ctx.skip(alasan);
    }

    const { rows } = await klien.query<{ db: string; mayor: number }>(
      "select current_database() as db, (current_setting('server_version_num')::int / 10000) as mayor",
    );
    expect(rows[0]?.db).toBe("erapor");
    expect(rows[0]?.mayor).toBeGreaterThanOrEqual(16);
  });
});
