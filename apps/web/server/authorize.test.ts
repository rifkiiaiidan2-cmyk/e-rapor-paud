import { describe, expect, it } from "vitest";
import { aksiYangBoleh, authorize, type Aksi } from "@/server/authorize";
import type { Konteks } from "@/server/konteks";
import type { PeranLembaga } from "@/server/peran";
import { konteksUji } from "@/db/uji";

/**
 * TES MATRIKS HAK AKSES (syarat selesai langkah 2: "Tes matriks hak akses lulus").
 *
 * Sumber kebenaran: tabel peran di docs/prd/Spesifikasi-teknis.md bagian
 * "Multi-lembaga dan hak akses". Setiap peran diuji terhadap SEMUA aksi, dan hasilnya
 * dibandingkan dengan daftar yang diharapkan, sehingga penambahan aksi baru tanpa
 * memperbarui matriks akan menggagalkan tes ini.
 */

const SEMUA_AKSI: Aksi[] = [
  "token.kelola",
  "token.lihat",
  "kuota.tambah",
  "kurikulum.kelola",
  "bank.global",
  "lembaga.kelola",
  "tahunAjaran.kelola",
  "tahunAjaran.baca",
  "kelas.kelola",
  "kelas.baca",
  "anak.kelola",
  "anak.baca",
  "undangan.buat",
  "ceklis.isi",
  "semester.isi",
  "narasi.isi",
  "rapor.ajukan",
  "rapor.setujui",
  "rapor.terbitkan",
  "bank.lembaga",
  "tautan.kelola",
  "log.audit",
  "rapor.baca_orangtua",
];

const LEMBAGA = "lembaga-a";
const KELAS = "kelas-b";

interface Kasus {
  nama: string;
  ctx: Konteks;
  boleh: Aksi[];
}

const KASUS: Kasus[] = [
  {
    nama: "tamu (belum masuk)",
    ctx: { pengguna: null, peran: [], superAdmin: false, institutionId: null, kelasGuru: [] },
    boleh: [],
  },
  {
    nama: "pengelola platform (super admin)",
    ctx: konteksUji({ superAdmin: true, peran: [], institutionId: null }),
    boleh: ["token.kelola", "kuota.tambah", "kurikulum.kelola", "bank.global", "log.audit"],
  },
  {
    nama: "admin lembaga",
    ctx: konteksUji({ peran: ["admin"], institutionId: LEMBAGA }),
    boleh: [
      "lembaga.kelola",
      "tahunAjaran.kelola",
      "tahunAjaran.baca",
      "kelas.kelola",
      "kelas.baca",
      "anak.kelola",
      "anak.baca",
      "undangan.buat",
      "token.lihat",
      "rapor.terbitkan",
      "tautan.kelola",
    ],
  },
  {
    nama: "kepala satuan",
    ctx: konteksUji({ peran: ["kepala_satuan"], institutionId: LEMBAGA }),
    boleh: [
      "lembaga.kelola",
      "tahunAjaran.kelola",
      "tahunAjaran.baca",
      "kelas.kelola",
      "kelas.baca",
      "anak.kelola",
      "anak.baca",
      "undangan.buat",
      "token.lihat",
      "rapor.terbitkan",
      "rapor.setujui",
      "bank.lembaga",
      "log.audit",
      "ceklis.isi",
      "semester.isi",
      "narasi.isi",
      "rapor.ajukan",
      "tautan.kelola",
    ],
  },
  {
    nama: "guru dengan kelas yang ditugaskan",
    ctx: konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: [KELAS] }),
    /* Guru membaca kelas dan anak kelasnya sendiri (layar G5), tetapi tidak mengelolanya. */
    boleh: [
      "tahunAjaran.baca",
      "kelas.baca",
      "anak.baca",
      "ceklis.isi",
      "semester.isi",
      "narasi.isi",
      "rapor.ajukan",
      "tautan.kelola",
    ],
  },
  {
    nama: "guru tanpa penugasan kelas",
    /*
     * Membaca tahun ajaran, kelas, dan anak tetap boleh (daftar kelas guru kosong, bukan dilarang;
     * penyaringan per kelas ada di wajibKelasTerlihat). Mengisi ceklis tetap ditolak.
     */
    ctx: konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: [] }),
    boleh: ["tahunAjaran.baca", "kelas.baca", "anak.baca"],
  },
  {
    nama: "akun pertama: admin + kepala satuan (satu akun dua peran)",
    ctx: konteksUji({ peran: ["admin", "kepala_satuan"], institutionId: LEMBAGA }),
    boleh: [
      "lembaga.kelola",
      "tahunAjaran.kelola",
      "tahunAjaran.baca",
      "kelas.kelola",
      "kelas.baca",
      "anak.kelola",
      "anak.baca",
      "undangan.buat",
      "token.lihat",
      "rapor.terbitkan",
      "rapor.setujui",
      "bank.lembaga",
      "log.audit",
      "ceklis.isi",
      "semester.isi",
      "narasi.isi",
      "rapor.ajukan",
      "tautan.kelola",
    ],
  },
  {
    nama: "guru di lembaga tanpa sesi lembaga",
    ctx: konteksUji({ peran: ["guru"], institutionId: null, kelasGuru: [KELAS] }),
    boleh: [],
  },
];

describe("matriks hak akses per peran", () => {
  for (const kasus of KASUS) {
    it(`${kasus.nama}: tepat ${kasus.boleh.length} aksi boleh`, () => {
      const boleh = SEMUA_AKSI.filter((a) => authorize(kasus.ctx, a, { classId: KELAS }) === null);
      expect(boleh.sort()).toEqual([...kasus.boleh].sort());
    });
  }

  it("setiap aksi ada di matriks, tidak ada yang tercecer", () => {
    /* Penjaga: kalau aksi baru ditambahkan tanpa dimasukkan ke SEMUA_AKSI, tes ini gagal. */
    const terdaftar = new Set(SEMUA_AKSI);
    for (const kasus of KASUS) {
      for (const aksi of aksiYangBoleh(kasus.ctx)) {
        expect(terdaftar.has(aksi), `aksi ${aksi} tidak ada di SEMUA_AKSI`).toBe(true);
      }
    }
    expect(SEMUA_AKSI.length).toBe(23);
  });
});

describe("aturan tambahan di luar daftar peran", () => {
  const guru = konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: [KELAS] });
  const kepala = konteksUji({ peran: ["kepala_satuan"], institutionId: LEMBAGA });

  it("guru ditolak untuk kelas lain, diterima untuk kelasnya", () => {
    expect(authorize(guru, "ceklis.isi", { classId: KELAS })).toBeNull();
    const tolak = authorize(guru, "ceklis.isi", { classId: "kelas-lain" });
    expect(tolak?.code).toBe("FORBIDDEN");
    expect(tolak?.message).toContain("bukan kelas yang ditugaskan");
  });

  it("guru ditolak bila kelas tidak disebut", () => {
    expect(authorize(guru, "ceklis.isi")?.code).toBe("FORBIDDEN");
  });

  it("kepala satuan menjangkau semua kelas tanpa menyebut kelas", () => {
    expect(authorize(kepala, "ceklis.isi")).toBeNull();
    expect(authorize(kepala, "ceklis.isi", { classId: "kelas-mana-saja" })).toBeNull();
  });

  it("admin lembaga tidak boleh mengisi ceklis (bukan perannya)", () => {
    const admin = konteksUji({ peran: ["admin"], institutionId: LEMBAGA });
    expect(authorize(admin, "ceklis.isi", { classId: KELAS })?.code).toBe("FORBIDDEN");
  });

  it("data lembaga lain ditolak walau perannya benar", () => {
    const tolak = authorize(kepala, "lembaga.kelola", { institutionId: "lembaga-lain" });
    expect(tolak?.code).toBe("FORBIDDEN");
    expect(tolak?.message).toContain("lembaga lain");
  });

  it("tanpa lembaga di sesi, aksi lembaga ditolak", () => {
    const tanpa = konteksUji({ peran: ["admin"], institutionId: null });
    expect(authorize(tanpa, "lembaga.kelola")?.code).toBe("FORBIDDEN");
  });

  it("super admin tidak mendapat aksi lembaga biasa", () => {
    const superAdmin = konteksUji({ superAdmin: true, peran: [], institutionId: LEMBAGA });
    expect(authorize(superAdmin, "lembaga.kelola")?.code).toBe("FORBIDDEN");
    expect(authorize(superAdmin, "rapor.setujui")?.code).toBe("FORBIDDEN");
  });

  it("aksi orang tua ditolak untuk semua sesi staf", () => {
    for (const kasus of KASUS) {
      expect(authorize(kasus.ctx, "rapor.baca_orangtua")?.code).toBe("FORBIDDEN");
    }
  });

  it("tahun ajaran, kelas, dan anak hanya boleh dikelola admin dan kepala satuan", () => {
    const guru = konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: [KELAS] });
    const admin = konteksUji({ peran: ["admin"], institutionId: LEMBAGA });
    const superAdmin = konteksUji({ superAdmin: true, peran: [], institutionId: LEMBAGA });

    for (const aksi of ["tahunAjaran.kelola", "kelas.kelola", "anak.kelola"] as const) {
      expect(authorize(guru, aksi)?.code).toBe("FORBIDDEN");
      expect(authorize(superAdmin, aksi)?.code).toBe("FORBIDDEN");
      expect(authorize(admin, aksi)).toBeNull();
    }
  });

  it("membaca kelas dan anak boleh untuk semua peran lembaga, penyaringan kelasnya di scoped", () => {
    /*
     * authorize hanya memeriksa PERAN untuk baca kelas/anak. Penyaringan per kelas diuji di
     * scoped.test.ts (wajibKelasTerlihat) dan anak.test.ts, karena hanya tabel classes yang bisa
     * membuktikan kepemilikan kelas.
     */
    const guru = konteksUji({ peran: ["guru"], institutionId: LEMBAGA, kelasGuru: [KELAS] });
    expect(authorize(guru, "anak.baca")).toBeNull();
    expect(authorize(guru, "kelas.baca")).toBeNull();
    expect(authorize(konteksUji({ peran: [], institutionId: null }), "anak.baca")?.code).toBe("FORBIDDEN");
  });

  it("peran tidak dikenal diabaikan, bukan diberi hak", () => {
    const asing = konteksUji({ peran: ["owner" as PeranLembaga], institutionId: LEMBAGA });
    expect(authorize(asing, "lembaga.kelola")?.code).toBe("FORBIDDEN");
  });
});
