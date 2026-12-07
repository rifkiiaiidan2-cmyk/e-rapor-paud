"use client";

import { createAuthClient } from "better-auth/react";
import { organizationClient } from "better-auth/client/plugins";

/**
 * Klien Better Auth untuk komponen browser: masuk, daftar, keluar, dan memilih lembaga aktif.
 * Data aplikasi tetap lewat server action (apps/web/server/actions). Klien ini TIDAK memeriksa
 * hak akses; itu tugas server (server/authorize.ts).
 */
export const authClient = createAuthClient({
  plugins: [organizationClient()],
});
