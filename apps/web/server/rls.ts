import { sql } from "drizzle-orm";
import { TEKS } from "@/messages/id";
import { db as dbBawaan, type BasisData, type Transaksi } from "./db";
import { galat, lempar } from "./galat";

/**
 * Pembantu RLS PostgreSQL (Rancangan L04-1, migrasi 0006).
 *
 * Kebijakan RLS di tabel berlembaga berbunyi
 *   institution_id = nullif(current_setting('app.lembaga', true), '')
 * sehingga kueri dari peran erapor_app hanya melihat baris lembaga yang sedang dipasang di
 * konteks. Tanpa konteks, hasilnya kosong (gagal tertutup), bukan semua baris.
 *
 * Kenapa konteks dipasang LOKAL TRANSAKSI (argumen ketiga set_config = true), bukan SET tingkat
 * sesi: koneksi pool dipakai bergantian oleh banyak permintaan. Konteks tingkat sesi akan tertinggal
 * di koneksi itu dan terbawa ke permintaan lembaga lain. Dengan is_local = true nilainya hilang
 * begitu transaksi selesai (commit atau rollback).
 *
 * Transaksi bersarang di dalam `fn` (db.transaction lagi) menjadi SAVEPOINT pada transaksi yang
 * sama, jadi konteksnya tetap terbawa; yang TIDAK membawa konteks adalah transaksi baru di koneksi
 * lain (mis. koneksi platform), dan itu memang harus dipilih sadar-sadar.
 */
export async function denganLembaga<T>(
  institutionId: string,
  fn: (tx: Transaksi) => Promise<T>,
  db: BasisData = dbBawaan,
): Promise<T> {
  /* Ditolak sebelum menyentuh basis data: lembaga kosong berarti bug pemanggil, bukan kueri kosong. */
  if (typeof institutionId !== "string" || institutionId.trim() === "") {
    lempar(galat("FORBIDDEN", TEKS.galat.tanpaLembaga));
  }

  return db.transaction(async (tx) => {
    /* Nilai lembaga lewat parameter, tidak pernah dirangkai ke dalam SQL (tanpa sql.raw). */
    await tx.execute(sql`select set_config('app.lembaga', ${institutionId}, true)`);
    return fn(tx);
  });
}
