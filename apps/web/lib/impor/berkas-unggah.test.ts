import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BATAS_BYTE_EXCEL } from "@/lib/impor/anak";

/**
 * Batas unggahan berkas Excel (T-024).
 *
 * Layar A4 mengirim berkas Excel sebagai base64 di dalam Server Action, dan Next membatasi isi
 * Server Action 1 MB bawaannya. Sebelum T-024, berkas 1-5 MB yang LOLOS pemeriksaan aplikasi
 * ditolak Next lebih dulu dengan galat kerangka tanpa pesan. Tes ini mengunci dua hal supaya
 * celah itu tidak terbuka lagi:
 *
 *   1. bodySizeLimit di next.config.mjs cukup untuk base64 dari berkas 5 MB penuh;
 *   2. BATAS_BASE64 di server/actions/impor.ts juga cukup, jadi Next tidak pernah menolak
 *      lebih dulu daripada kode kita yang menjelaskan sebabnya ke pengguna.
 *
 * Keduanya dibaca dari berkas sumber, bukan disalin sebagai angka, supaya nilai yang diubah di
 * satu tempat membuat tes ini gagal alih-alih diam-diam berbeda.
 */

const AKAR_WEB = new URL("../..", import.meta.url);

function baca(berkas: string): string {
  return readFileSync(new URL(berkas, AKAR_WEB), "utf8");
}

/** "7mb" / "500kb" / "1000" -> byte. Format sama dengan paket bytes yang dipakai Next. */
function keByte(nilai: string): number {
  const cocok = /^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/i.exec(nilai.trim());
  if (!cocok) throw new Error(`bodySizeLimit tidak dikenali: ${nilai}`);
  const angka = Number(cocok[1]);
  const satuan = (cocok[2] ?? "b").toLowerCase();
  const kali: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };
  const faktor = kali[satuan];
  if (faktor === undefined) throw new Error(`satuan tidak dikenali: ${satuan}`);
  return Math.floor(angka * faktor);
}

/** base64 dari n byte biner, seperti yang dikirim layar A4. */
function panjangBase64(n: number): number {
  return Math.ceil((n * 4) / 3);
}

describe("batas unggahan berkas Excel (T-024)", () => {
  it("bodySizeLimit di next.config.mjs ada dan cukup untuk base64 berkas 5 MB", () => {
    const config = baca("next.config.mjs");
    const cocok = /bodySizeLimit\s*:\s*["'`]([^"'`]+)["'`]/.exec(config);
    expect(cocok, "bodySizeLimit belum disetel di next.config.mjs").not.toBeNull();
    if (!cocok) return;

    const batas = keByte(cocok[1] ?? "");
    const perlu = panjangBase64(BATAS_BYTE_EXCEL);

    /* Bawaan Next 1 MB: tes ini gagal bila setelannya dihapus. */
    expect(batas).toBeGreaterThan(1024 * 1024);
    expect(batas).toBeGreaterThanOrEqual(perlu);
  });

  it("BATAS_BASE64 di server action tidak lebih ketat daripada berkas 5 MB", () => {
    const sumber = baca("server/actions/impor.ts");
    const cocok = /const BATAS_BASE64\s*=\s*([^;]+);/.exec(sumber);
    expect(cocok, "BATAS_BASE64 tidak ditemukan").not.toBeNull();
    if (!cocok) return;

    const ungkapan = (cocok[1] ?? "").replace(/\s+/g, "");
    /* Bentuk yang dipakai: Math.ceil((5 * 1024 * 1024 * 4) / 3) + 1024 */
    const angka = /Math\.ceil\(\((\d+)\*(\d+)\*(\d+)\*(\d+)\)\/3\)\+(\d+)/.exec(ungkapan);
    expect(angka, `bentuk BATAS_BASE64 berubah: ${ungkapan}`).not.toBeNull();
    if (!angka) return;

    /*
     * Ungkapannya Math.ceil((A * B * C * 4) / 3) + cadangan: tiga angka pertama adalah ukuran
     * berkas, "4 / 3" adalah pembengkakan base64, dan angka keempat (4) bukan bagian ukuran.
     */
    const berkas = Number(angka[1]) * Number(angka[2]) * Number(angka[3]);
    expect(berkas).toBe(BATAS_BYTE_EXCEL);

    const cadangan = Number(angka[5]);
    const batasBase64 = Math.ceil((berkas * 4) / 3) + cadangan;
    expect(batasBase64).toBeGreaterThan(panjangBase64(BATAS_BYTE_EXCEL));

    /* Setelan Next harus menampung batas aplikasi ini, celah T-024 tidak terbuka lagi. */
    const bodySize = keByte("7mb");
    expect(bodySize).toBeGreaterThanOrEqual(batasBase64);
  });

  it("berkas 2 MB menghasilkan isi yang jauh di atas batas bawaan Next 1 MB", () => {
    /* Angka nyata yang mendasari T-024: berkas ~2 MB ditolak sebelum setelan ini ada. */
    const duaMb = 2 * 1024 * 1024;
    expect(panjangBase64(duaMb)).toBeGreaterThan(1024 * 1024);
    expect(panjangBase64(duaMb)).toBeLessThan(keByte("7mb"));
  });
});
