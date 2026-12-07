#!/usr/bin/env node
/**
 * Pembaca .env untuk skrip Node di apps/web (tanpa pustaka tambahan).
 * Dibaca dari .env di AKAR repo (satu sumber, sama dengan yang dimuat next.config.mjs), lalu
 * apps/web/.env.local bila ada (yang terakhir menang).
 * Variabel yang sudah ada di lingkungan proses TIDAK ditimpa (CI memakai env langsung).
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { URL_DATABASE_BAWAAN } from "./konstanta.ts";

/** apps/web (berkas ini ada di apps/web/scripts). */
const APLIKASI = dirname(dirname(fileURLToPath(import.meta.url)));
const AKAR_REPO = dirname(dirname(APLIKASI));

export function muatEnv() {
  for (const berkas of [join(AKAR_REPO, ".env"), join(APLIKASI, ".env.local")]) {
    if (!existsSync(berkas)) continue;
    for (const baris of readFileSync(berkas, "utf8").split(/\r?\n/)) {
      const bersih = baris.trim();
      if (!bersih || bersih.startsWith("#")) continue;
      const pisah = bersih.indexOf("=");
      if (pisah < 1) continue;
      const kunci = bersih.slice(0, pisah).trim();
      let nilai = bersih.slice(pisah + 1).trim();
      if (/^".*"$/.test(nilai) || /^'.*'$/.test(nilai)) nilai = nilai.slice(1, -1);
      if (process.env[kunci] === undefined) process.env[kunci] = nilai;
    }
  }
}

export { URL_DATABASE_BAWAAN };
