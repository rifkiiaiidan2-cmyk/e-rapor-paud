import { auditLogs } from "@/db/schema";
import type { BasisData, PangkalanData } from "./db";

/**
 * Log audit (PRD bagian "Log audit wajib"). Setiap aksi di daftar itu WAJIB memanggil ini
 * di transaksi yang sama dengan perubahan datanya, supaya log dan data tidak pernah berbeda.
 *
 * actor_kind: "pengguna" (staf lembaga atau pengelola), "orang_tua" (lewat tautan), "sistem" (worker/otomatis).
 */
export type AksiAudit =
  | "report.submit"
  | "report.return"
  | "report.approve"
  | "report.publish"
  | "report.unlock"
  | "checklist.bulk_fill"
  | "sentence.edit"
  | "share.create"
  | "share.revoke"
  | "share.pin_failed"
  | "share.locked"
  | "share.open"
  | "token.create"
  | "token.cancel"
  | "token.activate"
  | "token.failed"
  | "quota.add"
  | "student.delete"
  /*
   * Impor anak dari Excel (langkah 4). PRD bagian "Log audit wajib" tidak menyebutnya, tetapi
   * satu impor menambah puluhan anak sekaligus dan ikut memakai kuota, jadi dicatat dengan
   * alasan yang sama seperti student.delete: perubahan jumlah anak harus bisa ditelusuri.
   */
  | "student.import"
  | "curriculum.import"
  /* T-016: akun guru lahir dari tautan undangan, bukan dari pendaftaran bebas. */
  | "invitation.accept"
  /*
   * Pengaturan lembaga (A7): nama, NPSN, program, alamat, telepon, dan setelan cetak. PRD bagian
   * "Log audit wajib" tidak menyebutnya, tetapi nama lembaga dan kepala satuan tercetak di rapor,
   * jadi perubahannya harus bisa ditelusuri seperti perubahan data lain.
   */
  | "institution.update"
  /*
   * Perpindahan semester aktif tahun ajaran (A1, Rancangan L05-2). PRD bagian "Log audit wajib"
   * tidak menyebutnya, tetapi satu tombol ini mengubah semester yang dibuka SEMUA guru di lembaga,
   * jadi siapa memindahkannya dan dari semester mana harus bisa ditelusuri.
   */
  | "academic_year.set_active_semester"
  /*
   * "Isi yang kosong dengan SM" di G3 dan urungkannya (Rancangan L05-6 keputusan 3 dan 7). Selnya
   * tersimpan lewat jalur klik biasa; baris audit ini mencatat bahwa isian massal itu terjadi,
   * seperti yang diminta Spesifikasi teknis bagian Ceklis.
   */
  | "checklist.fill_empty_sm"
  | "checklist.undo_fill_empty_sm";

export interface EntriAudit {
  institutionId?: string | null;
  actorUserId?: string | null;
  actorKind: "pengguna" | "orang_tua" | "sistem";
  action: AksiAudit;
  entity: string;
  entityId?: string | null;
  data?: Record<string, unknown>;
  ip?: string | null;
}

/** Menulis satu baris audit_logs. `db` boleh berupa transaksi agar ikut rollback. */
export async function catatAudit(db: PangkalanData, entri: EntriAudit): Promise<void> {
  /*
   * Transaksi dan klien biasa memakai API insert yang sama; tipe Drizzle untuk keduanya
   * berbeda hanya pada generik relasi, jadi disamakan di sini sekali, bukan di setiap pemanggil.
   */
  const penulis = db as BasisData;
  await penulis.insert(auditLogs).values({
    institutionId: entri.institutionId ?? null,
    actorUserId: entri.actorUserId ?? null,
    actorKind: entri.actorKind,
    action: entri.action,
    entity: entri.entity,
    entityId: entri.entityId ?? null,
    data: entri.data ?? {},
    ip: entri.ip ?? null,
  });
}
