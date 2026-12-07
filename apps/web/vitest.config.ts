import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Tes unit dan integrasi (Vitest). Berkas tes berakhiran .test.ts
 * (Playwright memakai .spec.ts di folder e2e/).
 * `pnpm test:unit` menjalankan ini; tes yang butuh PostgreSQL dilewati bila server tidak menyala.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**", "e2e/**"],
    reporters: ["default"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
