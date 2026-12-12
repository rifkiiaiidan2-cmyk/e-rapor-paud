// tujuan: apps/web/server/penjaga-koneksi.test.ts
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Penjaga mesin untuk RLS (pelajaran tinjauan [026]): koneksi yang melewati RLS hanya boleh muncul
 * di daftar izin. Memindai KODE (komentar dibuang) di apps/web/server, app, dan lib; berkas *.test.ts
 * tidak dihitung. Menambah berkas ke daftar izin = keputusan peninjau, bukan agent.
 */
const AKAR = fileURLToPath(new URL("..", import.meta.url));
const FOLDER = ["server", "app", "lib"];

const IZIN_DB_PLATFORM = ["server/db.ts", "server/layanan/kurikulum.ts", "server/layanan/token.ts"];
const IZIN_URL_PEMILIK = ["server/db.ts"];

function semuaBerkas(folder: string): string[] {
  const hasil: string[] = [];
  for (const nama of readdirSync(folder)) {
    const jalur = join(folder, nama);
    if (statSync(jalur).isDirectory()) {
      if (nama === "node_modules" || nama.startsWith(".")) continue;
      hasil.push(...semuaBerkas(jalur));
    } else if (/\.(ts|tsx)$/.test(nama) && !/\.test\.tsx?$/.test(nama)) {
      hasil.push(jalur);
    }
  }
  return hasil;
}

function tanpaKomentar(kode: string): string {
  return kode.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

function berkasYangMemuat(pola: RegExp): string[] {
  return FOLDER.flatMap((f) => semuaBerkas(join(AKAR, f)))
    .filter((jalur) => pola.test(tanpaKomentar(readFileSync(jalur, "utf8"))))
    .map((jalur) => relative(AKAR, jalur).replaceAll("\\", "/"))
    .sort();
}

describe("penjaga koneksi basis data", () => {
  it("dbPlatform (BYPASSRLS) hanya dipakai di daftar izin", () => {
    expect(berkasYangMemuat(/\bdbPlatform\b/)).toEqual(IZIN_DB_PLATFORM);
  });

  it("koneksi pemilik tidak dipakai kode web: dbPemilik tidak ada, URL_DATABASE hanya dideklarasikan di db.ts", () => {
    expect(berkasYangMemuat(/\bdbPemilik\b/)).toEqual([]);
    expect(berkasYangMemuat(/\bURL_DATABASE\b/)).toEqual(IZIN_URL_PEMILIK);
  });
});
