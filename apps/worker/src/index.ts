/**
 * Worker e-Rapor PAUD: konsumen pg-boss untuk antrean cetak rapor.
 *
 * KERANGKA KOSONG (langkah 1). Isinya dibangun pada langkah 9 (cetak halaman 1-7, antrean,
 * unduhan): konsumsi job pg-boss, buka halaman cetak dengan Playwright Chromium, gabung PDF
 * dengan pdf-lib, simpan ke MinIO. Sampai saat itu proses ini hanya menunggu.
 *
 * Menjalankan: pnpm --filter @erapor/worker dev
 */
function tunggu(): Promise<never> {
  return new Promise(() => {
    process.on("SIGINT", () => process.exit(0));
    process.on("SIGTERM", () => process.exit(0));
  });
}

async function utama(): Promise<void> {
  console.log("Worker e-Rapor PAUD: kerangka kosong, belum ada antrean yang diproses (lihat langkah 9).");
  await tunggu();
}

await utama();
