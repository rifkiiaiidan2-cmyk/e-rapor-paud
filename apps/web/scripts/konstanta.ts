/** Konstanta yang dipakai skrip Node (.mjs) dan tes. Tanpa impor Node, aman untuk kedua sisi. */
export const URL_DATABASE_BAWAAN = "postgres://erapor:erapor@localhost:5432/erapor";

/**
 * Dua peran aplikasi (Rancangan L04-1, migrasi 0006). Nilai bawaan hanya untuk lokal/CI;
 * di server produksi keduanya datang dari .env dan kata sandinya sungguhan.
 *   erapor_app       tunduk RLS, dipakai proses web untuk lembaga.
 *   erapor_platform  BYPASSRLS, dipakai pengelola platform dan aktivasi token.
 */
export const URL_DATABASE_APP_BAWAAN = "postgres://erapor_app:erapor_app@localhost:5432/erapor";
export const URL_DATABASE_PLATFORM_BAWAAN = "postgres://erapor_platform:erapor_platform@localhost:5432/erapor";
