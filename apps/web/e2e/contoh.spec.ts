import { expect, test } from "@playwright/test";

/**
 * Langkah 1: dua layar acuan kit desain tampil di lebar HP (375) dan laptop (1280),
 * tanpa gulir menyamping di level halaman, memakai judul, kerangka, dan navigasi yang benar.
 * Proyek Playwright menentukan lebar: "hp-375" atau "laptop-1280".
 */
const LAYAR = [
  { nama: "Isi rapor satu anak (G2)", rute: "/contoh/isi-rapor", judul: "Zahra Aulia" },
  { nama: "Kelas saya (G1)", rute: "/contoh/kelas", judul: "Kelompok B" },
];

const LEBAR = { hp: 375, laptop: 1280 } as const;

for (const layar of LAYAR) {
  test(`${layar.nama} tampil rapi`, async ({ page }, info) => {
    const lebar = info.project.name.startsWith("hp") ? LEBAR.hp : LEBAR.laptop;
    await page.setViewportSize({ width: lebar, height: lebar === LEBAR.hp ? 812 : 800 });

    await page.goto(layar.rute);
    await expect(page).toHaveTitle("e-Rapor PAUD");
    await expect(page.locator("html")).toHaveAttribute("lang", "id");

    // Satu <h1> terlihat, isinya nama layar.
    const h1 = page.locator("h1:visible");
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(layar.judul);

    // Menu: NavSamping di laptop, NavBawah di HP (Kerangka kit desain).
    const menu = page.locator("nav[aria-label='Menu utama']:visible");
    await expect(menu).toHaveCount(1);
    await expect(menu).toContainText("Kelas saya");
    if (lebar === LEBAR.laptop) await expect(menu).toContainText("Sri Wahyuni, S.Pd.");

    // Tailwind jalan: latar halaman dari token (bg-latar), bukan putih bawaan peramban.
    const latar = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(latar).toBe("rgb(242, 244, 247)");

    // Tidak ada gulir menyamping di level halaman.
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(scrollWidth, `halaman melebar ${scrollWidth}px pada lebar ${innerWidth}px`).toBeLessThanOrEqual(innerWidth + 1);
  });
}
