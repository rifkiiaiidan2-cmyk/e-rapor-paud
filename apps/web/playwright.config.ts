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
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "hp-375", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 } } },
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
