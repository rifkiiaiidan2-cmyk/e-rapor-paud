import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";

/**
 * .env tinggal di AKAR repo (docs/kerja/LINGKUNGAN.md), sedangkan Next hanya membaca .env*
 * di folder aplikasinya (apps/web). Berkas ini memuat .env akar supaya `pnpm dev`,
 * `pnpm build`, dan server yang dinyalakan Playwright mendapat DATABASE_URL,
 * BETTER_AUTH_SECRET, dan SUPER_ADMIN_EMAILS tanpa menyalin berkas ke apps/web (T-015).
 *
 * @next/env hanya terbit sebagai CommonJS yang dibundel ncc, jadi named import gagal di ESM
 * ("does not provide an export named 'loadEnvConfig'"): fungsinya diambil dari default import.
 *
 * Urutan pemuatan: Next memuat apps/web/.env* sebelum berkas ini dijalankan
 * (node_modules/next/dist/server/config.js memanggil loadEnvConfig(dir) lebih dulu), lalu
 * pemanggilan di bawah mengganti isi process.env dengan nilai .env akar. Jadi SATU sumber:
 * akar repo. Berkas apps/web/.env sudah dihapus. Di CI tidak ada .env akar, sehingga nilainya
 * datang dari env job (lihat .github/workflows/ci.yml) dan tidak ada yang ditimpa.
 *
 * Argumen keempat (forceReload) WAJIB true: tanpa itu loadEnvConfig mengembalikan hasil
 * pemanggilan Next yang pertama (folder apps/web) dan .env akar tidak pernah dibaca.
 */
const { loadEnvConfig } = nextEnv;
const AKAR_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
loadEnvConfig(AKAR_REPO, process.env.NODE_ENV !== "production", console, true);

/**
 * Batas isi Server Action (T-024). Bawaannya 1 MB, sedangkan layar A4 menerima berkas Excel
 * sampai 5 MB (BATAS_BYTE_EXCEL di lib/impor/anak.ts). Berkas itu dikirim sebagai base64 di
 * dalam JSON, jadi isinya membengkak 4/3: 5 MB menjadi ~6,68 MB (BATAS_BASE64 di
 * server/actions/impor.ts). Tanpa setelan ini, berkas 1-5 MB yang LOLOS pemeriksaan server
 * sudah ditolak Next lebih dulu dengan galat kerangka tanpa pesan, sebelum kode kita sempat
 * menjelaskan sebabnya. 7 MB memberi ruang untuk selubung JSON; batas sebenarnya tetap
 * diperiksa di uraiBerkas (layer aplikasi), sehingga Next hanya jaring pengaman terakhir.
 *
 * serverActions masuk di bawah experimental sesuai dokumentasi Next 16 yang terpasang
 * (node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverActions.md).
 */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "7mb",
    },
  },
};

export default nextConfig;
