import { defineConfig, devices } from "@playwright/test";

/**
 * Tes ujung ke ujung (Playwright).  pnpm test:e2e   (atau: pnpm exec playwright test)
 * Server dev dinyalakan otomatis bila http://localhost:3000 belum menjawab.
 * Hanya Chromium (docs/kerja/LINGKUNGAN.md). Dua lebar yang diuji: HP 375 dan laptop 1280.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  /*
   * Dev server Turbopack menyusun rute saat pertama kali diminta, jadi permintaan pertama ke
   * /masuk atau /pilih-peran bisa lebih lambat dari 5 detik bawaan Playwright ketika delapan
   * pekerja meminta rute berbeda sekaligus. Ditemukan saat periksa dingin tanpa server yang
   * sudah menyala (T-015); tes yang sama juga gagal di commit sebelum perubahan itu, jadi ini
   * bukan tes baru. Batas 15 detik hanya melonggarkan waktu tunggu, bukan melewati tes.
   */
  expect: { timeout: 15_000 },
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "hp-375",
      use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } },
      /* e2e/kurikulum.spec.ts menguji perilaku server (impor, penolakan berkas, pengalihan
         peran), bukan tata letak, dan memakai satu akun pengelola yang hanya boleh ada satu.
         Dijalankan sekali saja, di proyek laptop. */
      testIgnore: /kurikulum\.spec\.ts/,
    },
    { name: "laptop-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: "pnpm dev",
    url: "http://localhost:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
