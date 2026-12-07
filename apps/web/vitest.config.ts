import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Tes unit dan integrasi (Vitest). Berkas tes berakhiran .test.ts
 * (Playwright memakai .spec.ts di folder e2e/).
 *
 * `pnpm test:unit` menjalankan ini. Tes yang butuh PostgreSQL dilewati bila server tidak menyala.
 *
 * fileParallelism dimatikan: tes integrasi memakai SATU basis data yang sama (erapor) dan
 * mengosongkan tabelnya di setiap beforeEach. Bila berkas tes berjalan bersamaan, keduanya
 * saling menghapus data dan hasilnya gagal secara acak. Berkas tes berjalan berurutan,
 * tes di dalam satu berkas tetap berurutan.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    reporters: ["default"],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
