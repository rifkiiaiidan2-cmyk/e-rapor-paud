import { galat, lempar, type Galat } from "./galat";
import type { Konteks } from "./konteks";
import type { PeranLembaga } from "./peran";
import { TEKS } from "@/messages/id";

/**
 * Satu fungsi pemeriksa hak akses untuk SELURUH server action (PRD bagian Multi-lembaga).
 * Dipanggil paling awal, sebelum kueri apa pun. Klien tidak dipercaya: peran, lembaga,
 * dan penugasan kelas selalu berasal dari sesi (Konteks), bukan dari input.
 *
 * Isi tabel mengikuti matriks peran di PRD (bagian "Multi-lembaga dan hak akses").
 * Lingkup:
 *   "semua"    lintas lembaga, praktis hanya pengelola platform
 *   "lembaga"  butuh institutionId di sesi; semua kelas dalam lembaga itu
 *   "kelas"    kepala satuan dan admin untuk semua kelas; guru hanya kelas yang ditugaskan
 */
export type Aksi =
  | "token.kelola"
  | "token.lihat"
  | "kuota.tambah"
  | "kurikulum.kelola"
  | "bank.global"
  | "lembaga.kelola"
  | "undangan.buat"
  | "ceklis.isi"
  | "semester.isi"
  | "narasi.isi"
  | "rapor.ajukan"
  | "rapor.setujui"
  | "rapor.terbitkan"
  | "bank.lembaga"
  | "tautan.kelola"
  | "log.audit"
  | "rapor.baca_orangtua";

interface Aturan {
  /** peran lembaga yang boleh; kosong = hanya pengelola platform */
  peran: readonly PeranLembaga[];
  lingkup: "lembaga" | "kelas" | "semua";
  /** pengelola platform (super admin) juga boleh, walau bukan peran lembaga */
  pengelola?: boolean;
  /** hanya untuk halaman orang tua lewat tautan + PIN, bukan sesi staf */
  orangTua?: boolean;
}

const ATURAN: Record<Aksi, Aturan> = {
  /* Pengelola platform (super admin) saja */
  "token.kelola": { peran: [], lingkup: "semua" },
  "kuota.tambah": { peran: [], lingkup: "semua" },
  "kurikulum.kelola": { peran: [], lingkup: "semua" },
  "bank.global": { peran: [], lingkup: "semua" },

  /* Admin lembaga dan kepala satuan */
  "lembaga.kelola": { peran: ["admin", "kepala_satuan"], lingkup: "lembaga" },
  "undangan.buat": { peran: ["admin", "kepala_satuan"], lingkup: "lembaga" },
  "token.lihat": { peran: ["admin", "kepala_satuan"], lingkup: "lembaga" },
  "rapor.terbitkan": { peran: ["admin", "kepala_satuan"], lingkup: "lembaga" },

  /* Kepala satuan saja */
  "rapor.setujui": { peran: ["kepala_satuan"], lingkup: "lembaga" },
  "bank.lembaga": { peran: ["kepala_satuan"], lingkup: "lembaga" },

  /* Log audit: kepala satuan untuk lembaganya, pengelola platform untuk semua */
  "log.audit": { peran: ["kepala_satuan"], lingkup: "lembaga", pengelola: true },

  /* Kepala satuan (semua kelas) dan guru (kelas yang ditugaskan) */
  "ceklis.isi": { peran: ["kepala_satuan", "guru"], lingkup: "kelas" },
  "semester.isi": { peran: ["kepala_satuan", "guru"], lingkup: "kelas" },
  "narasi.isi": { peran: ["kepala_satuan", "guru"], lingkup: "kelas" },
  "rapor.ajukan": { peran: ["kepala_satuan", "guru"], lingkup: "kelas" },
  "tautan.kelola": { peran: ["admin", "kepala_satuan", "guru"], lingkup: "kelas" },

  /* Orang tua: tanpa akun, lewat tautan /r/[token] + PIN (langkah 10) */
  "rapor.baca_orangtua": { peran: [], lingkup: "semua", orangTua: true },
};

export interface Sumber {
  /** wajib untuk aksi berlingkup kelas bila pemanggil hanya guru */
  classId?: string;
  /** lembaga milik data yang disentuh; harus sama dengan lembaga di sesi */
  institutionId?: string;
}

/**
 * Memeriksa hak akses. Mengembalikan null bila boleh, atau Galat FORBIDDEN berisi
 * pesan bahasa Indonesia yang boleh langsung ditampilkan.
 */
export function authorize(ctx: Konteks, aksi: Aksi, sumber: Sumber = {}): Galat | null {
  const aturan = ATURAN[aksi];

  /* Halaman orang tua memakai PIN di route /r, bukan sesi staf. */
  if (aturan.orangTua) return galat("FORBIDDEN", TEKS.galat.khususOrangTua);

  if (!ctx.pengguna) return galat("FORBIDDEN", TEKS.galat.belumMasuk);

  /* Pengelola platform: aksi khususnya, atau aksi yang memang lintas lembaga. */
  if (ctx.superAdmin) {
    if (aturan.pengelola) return null;
    if (aturan.lingkup === "semua" && aturan.peran.length === 0) return null;
  }

  /* Sisa aksi selalu milik satu lembaga. */
  if (aturan.lingkup !== "semua") {
    if (!ctx.institutionId) return galat("FORBIDDEN", TEKS.galat.tanpaLembaga);
    if (sumber.institutionId && sumber.institutionId !== ctx.institutionId) {
      return galat("FORBIDDEN", TEKS.galat.lembagaLain);
    }
  }

  if (aturan.peran.length === 0) return galat("FORBIDDEN", TEKS.galat.bukanPengelola);

  const peranCocok = ctx.peran.filter((p) => aturan.peran.includes(p));
  if (peranCocok.length === 0) return galat("FORBIDDEN", TEKS.galat.peranTidakBerhak);

  /*
   * Lingkup kelas: admin dan kepala satuan menjangkau semua kelas lembaga,
   * guru hanya kelas yang ditugaskan (PRD F01).
   */
  if (aturan.lingkup === "kelas") {
    const menjangkauSemuaKelas = peranCocok.some((p) => p === "kepala_satuan" || p === "admin");
    if (!menjangkauSemuaKelas) {
      const kelas = sumber.classId;
      if (!kelas) return galat("FORBIDDEN", TEKS.galat.tanpaKelas);
      if (!ctx.kelasGuru.includes(kelas)) return galat("FORBIDDEN", TEKS.galat.bukanKelasAnda);
    }
  }

  return null;
}

/** Versi yang melempar GalatAksi, untuk dipakai di dalam layanan. */
export function wajibBoleh(ctx: Konteks, aksi: Aksi, sumber: Sumber = {}): void {
  const hasil = authorize(ctx, aksi, sumber);
  if (hasil) lempar(hasil);
}

/**
 * Daftar aksi yang boleh dipanggil peran ini, untuk menyusun menu dan untuk tes matriks.
 * Aksi berlingkup kelas diperiksa dengan kelas pertama yang ditugaskan, karena guru
 * tanpa penugasan memang tidak boleh mengisi kelas mana pun.
 */
export function aksiYangBoleh(ctx: Konteks): Aksi[] {
  const sumber: Sumber = ctx.kelasGuru[0] ? { classId: ctx.kelasGuru[0] } : {};
  return (Object.keys(ATURAN) as Aksi[]).filter((a) => authorize(ctx, a, sumber) === null);
}
