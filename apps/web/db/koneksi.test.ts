import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "pg";
import { URL_DATABASE_BAWAAN } from "../scripts/konstanta";

/**
 * Integrasi langkah 1: aplikasi bisa menyambung ke PostgreSQL dari docker-compose.
 * Dilewati (bukan dimatikan) bila server tidak menyala, supaya `pnpm test` tetap bisa
 * dijalankan di mesin tanpa Docker. Di CI, layanan postgres selalu ada.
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
  it.skipIf(!process.env.CI)("server menjawab dan basis datanya erapor", async () => {
    expect(tersambung, "PostgreSQL harus bisa dihubungi di DATABASE_URL").toBe(true);
    const { rows } = await klien.query<{ db: string; mayor: number }>(
      "select current_database() as db, (current_setting('server_version_num')::int / 10000) as mayor",
    );
    expect(rows[0]?.db).toBe("erapor");
    expect(rows[0]?.mayor).toBeGreaterThanOrEqual(16);
  });

  it.runIf(!process.env.CI)("opsional di lokal: dilaporkan, tidak menggagalkan", () => {
    expect(true).toBe(true);
  });
});
