import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * ESLint e-Rapor PAUD (flat config).
 * Aturan wajib PRD: TypeScript strict, tanpa `any` dan tanpa `@ts-ignore`.
 * Aturan tampilan dijaga scripts/cek-desain.mjs, bukan ESLint.
 */
const konfigurasi = [
  { ignores: [".next/**", "node_modules/**", "db/migrations/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["**/*.mjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
];

export default konfigurasi;
