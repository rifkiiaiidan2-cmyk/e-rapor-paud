import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/server/auth";

/**
 * Route handler Better Auth (masuk, keluar, lupa kata sandi, endpoint plugin organization).
 * Hanya ini yang perlu berupa route handler; aksi aplikasi memakai Server Actions.
 * Layar yang memakainya (M1 masuk, M2 undangan, M3 lupa kata sandi) dibangun pada tugas 003.
 */
export const { GET, POST, PATCH, PUT, DELETE } = toNextJsHandler(auth);
