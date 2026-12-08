import { expect, type Page } from "@playwright/test";

/**
 * Penanda layar G3 sudah dihidupkan React (lihat app/kelas/[kelasId]/ceklis/[tpId]/layar.tsx).
 * Dipakai semua spec ceklis: tanpa menunggu ini, pilihan dan tombol yang diketuk sesudah muat
 * ulang bisa diketuk sebelum penangan React-nya terpasang, dan tes gagal acak.
 */
export async function tungguCeklisHidup(page: Page) {
  await page.locator('[data-ceklis-hidup="ya"]').waitFor({ state: "attached", timeout: 30_000 });
}

/**
 * Menekan "TP berikutnya"/"Selesai" dan memastikan pindahnya benar-benar terjadi.
 *
 * Penekanan diulang (toPass) karena satu penekanan bisa hilang: tombol yang diketuk tepat sesudah
 * layar dihidupkan React kadang tidak sampai ke penangan aksinya, dan itu terlihat juga pada tes
 * lain (mis. tautan undangan di e2e/akun.spec.ts). Tesnya sendiri tetap menguji hasil yang sama:
 * sesudah tombol ini ditekan, layar harus berpindah ke TP yang dituju.
 */
export async function tekanPindahTp(page: Page, nama: "TP berikutnya" | "Selesai", tujuan: RegExp) {
  const tombol = page
    .getByRole("button", { name: nama, exact: true })
    .and(page.locator(nama === "TP berikutnya" ? '[data-ke-tp="berikutnya"]' : '[data-ke-tp="selesai"]'));

  /*
   * Satu penekanan, lalu tunggu perpindahannya dengan sabar (20 detik): server dev menyusun rute
   * dan menjalankan server action saat itu juga, dan dengan delapan pekerja tes berjalan
   * bersamaan giliran itu bisa lama. Penekanan TIDAK diulang cepat-cepat: menekan lagi saat
   * perpindahan masih berjalan justru membatalkan perpindahan yang sedang berlangsung.
   * Percobaan kedua hanya dilakukan bila percobaan pertama benar-benar habis waktunya.
   */
  for (let percobaan = 0; percobaan < 2; percobaan++) {
    await tombol.click();
    try {
      await expect(page).toHaveURL(tujuan, { timeout: 20_000 });
      return;
    } catch (galat) {
      if (percobaan === 1) throw galat;
    }
  }
}
