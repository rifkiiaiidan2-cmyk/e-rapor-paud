import { describe, expect, it } from "vitest";
import { kunciBidang, type PerubahanIsian } from "@/lib/semester/antrean-isian";
import { uraiAngka } from "@/lib/semester/angka";
import type { IsianHasil } from "@/server/layanan/isian-semester";
import {
  BIDANG_BADAN,
  BIDANG_HARI,
  SEMUA_BIDANG,
  adaTeksTakTerurai,
  hitungDataSemester,
  isianSesudahHasil,
  keadaanSaatGagal,
  keadaanTerberat,
  kunciMenunggu,
  kunciTumbuh,
  kunciUkuran,
  nilaiAwal,
  putuskanKetikan,
  teksInput,
  teksTampil,
  terapkanPembaruan,
  timpaIsianDenganAntrean,
  type KeadaanKirim,
  type NilaiIsian,
} from "./aturan-isian";

/**
 * Aturan isian data semester satu anak (Rancangan L06-1 misi 7). Tiga hal yang paling mudah salah
 * dan karena itu dijaga di sini: saringan anak (kunci "u:berat" sama untuk semua anak), teks yang
 * sedang diketik tidak boleh ditimpa, dan isian yang tidak berubah tidak boleh dikirim ulang.
 */

const ANAK = "enr-1";
const LAIN = "enr-2";
const t = (detik: number) => new Date(Date.UTC(2026, 11, 11, 8, 0, detik)).toISOString();

function nilai(over: Partial<NilaiIsian["ukuran"]> = {}, rating: NilaiIsian["rating"] = { b1: null, b2: null }): NilaiIsian {
  return {
    ukuran: { berat: null, tinggi: null, kepala: null, sakit: 0, izin: 0, tanpa_keterangan: 0, ...over },
    rating,
  };
}

function ukuran(over: Partial<Extract<PerubahanIsian, { jenis: "ukuran" }>> = {}): PerubahanIsian {
  return { jenis: "ukuran", classId: "k1", semesterId: "s1", enrollmentId: ANAK, bidang: "berat", nilai: 18.4, clientUpdatedAt: t(1), ...over };
}

function tumbuh(over: Partial<Extract<PerubahanIsian, { jenis: "tumbuh" }>> = {}): PerubahanIsian {
  return { jenis: "tumbuh", classId: "k1", semesterId: "s1", enrollmentId: ANAK, nodeId: "b1", rating: "B", clientUpdatedAt: t(1), ...over };
}

function jawabUkuran(over: Partial<Extract<IsianHasil, { jenis: "ukuran" }>> = {}): IsianHasil {
  return { jenis: "ukuran", enrollmentId: ANAK, bidang: "berat", status: "tersimpan", nilai: 18.4, alasan: null, ...over };
}

function jawabTumbuh(over: Partial<Extract<IsianHasil, { jenis: "tumbuh" }>> = {}): IsianHasil {
  return { jenis: "tumbuh", enrollmentId: ANAK, nodeId: "b1", status: "tersimpan", rating: "B", alasan: null, ...over };
}

function keadaan(over: Partial<KeadaanKirim> = {}): KeadaanKirim {
  return { antre: new Set(), fokus: null, tersimpan: nilai({ berat: 17 }, { b1: "C", b2: null }), ...over };
}

describe("daftar bidang dan kunci", () => {
  it("memuat enam bidang server, dibagi tiga ukuran badan dan tiga hari", () => {
    expect([...SEMUA_BIDANG].sort()).toEqual(["berat", "izin", "kepala", "sakit", "tanpa_keterangan", "tinggi"]);
    expect(BIDANG_BADAN).toEqual(["berat", "tinggi", "kepala"]);
    expect(BIDANG_HARI).toEqual(["sakit", "izin", "tanpa_keterangan"]);
  });

  it("kunci layar sama dengan kunci antrean (kalau berbeda, antrean dan layar saling tak mengenali)", () => {
    expect(kunciUkuran("tinggi")).toBe(kunciBidang(ukuran({ bidang: "tinggi" })));
    expect(kunciTumbuh("b9")).toBe(kunciBidang(tumbuh({ nodeId: "b9" })));
  });
});

describe("nilaiAwal", () => {
  it("menyalin ukuran dan memetakan butir ke penilaiannya", () => {
    const awal = nilaiAwal({
      ukuran: { berat: 18.4, tinggi: null, kepala: null, sakit: 2, izin: 0, tanpa_keterangan: 0 },
      butir: [
        { id: "b1", kode: "TK.1", judul: "Berat", rating: "B" },
        { id: "b2", kode: "TK.2", judul: "Tinggi", rating: null },
      ],
    });
    expect(awal.ukuran.berat).toBe(18.4);
    expect(awal.rating).toEqual({ b1: "B", b2: null });
  });
});

describe("teksInput", () => {
  it("tanpa titik ribuan, koma desimal, kosong untuk null", () => {
    expect(teksInput(null)).toBe("");
    expect(teksInput(0)).toBe("0");
    expect(teksInput(18)).toBe("18");
    expect(teksInput(18.4)).toBe("18,4");
    expect(teksInput(1080)).toBe("1080");
  });

  it("selalu terurai kembali ke angka yang sama (id-ID memberi '1.080' yang ditolak uraiAngka)", () => {
    for (const n of [0, 0.1, 7, 18.4, 108, 1080, 9999.9]) {
      const hasil = uraiAngka(teksInput(n));
      expect(hasil).toEqual({ ok: true, nilai: n });
    }
  });
});

describe("teksTampil", () => {
  it("ketikan guru menang sampai dirapikan; sesudahnya dari angkanya", () => {
    expect(teksTampil("18.", 17)).toBe("18.");
    expect(teksTampil("abc", 17)).toBe("abc");
    expect(teksTampil(undefined, 17.5)).toBe("17,5");
    expect(teksTampil(undefined, null)).toBe("");
  });
});

describe("putuskanKetikan", () => {
  it("teks terurai dan berbeda: dikirim", () => {
    expect(putuskanKetikan("berat", "18,4", null)).toEqual({ jenis: "kirim", nilai: 18.4 });
    expect(putuskanKetikan("berat", "18.4", 17)).toEqual({ jenis: "kirim", nilai: 18.4 });
  });

  it("teks terurai tetapi nilainya sama dengan yang diketahui: tidak dikirim (T-046: tanpa kirim ulang dengan cap baru)", () => {
    expect(putuskanKetikan("berat", "18,4", 18.4)).toEqual({ jenis: "sama" });
    expect(putuskanKetikan("berat", "18.40", 18.4).jenis).toBe("galat");
    expect(putuskanKetikan("tinggi", "", null)).toEqual({ jenis: "sama" });
  });

  it("dikosongkan: berat dikirim sebagai null, hari dikirim sebagai 0", () => {
    expect(putuskanKetikan("berat", "", 18.4)).toEqual({ jenis: "kirim", nilai: null });
    expect(putuskanKetikan("sakit", "", 3)).toEqual({ jenis: "kirim", nilai: 0 });
    expect(putuskanKetikan("sakit", "", 0)).toEqual({ jenis: "sama" });
  });

  it("hari memakai aturan bulat, ukuran memakai satu desimal", () => {
    expect(putuskanKetikan("sakit", "2,5", 0).jenis).toBe("galat");
    expect(putuskanKetikan("sakit", "2", 0)).toEqual({ jenis: "kirim", nilai: 2 });
    expect(putuskanKetikan("kepala", "48,5", null)).toEqual({ jenis: "kirim", nilai: 48.5 });
  });

  it("1080 cm terurai (peringatan rentang urusan lain); '1.080' dan 'abc' galat dengan pesan", () => {
    expect(putuskanKetikan("tinggi", "1080", 108)).toEqual({ jenis: "kirim", nilai: 1080 });
    const ribuan = putuskanKetikan("tinggi", "1.080", null);
    expect(ribuan.jenis).toBe("galat");
    const huruf = putuskanKetikan("berat", "abc", null);
    expect(huruf.jenis === "galat" && huruf.pesan.length > 0).toBe(true);
  });

  it("teks yang belum selesai ('18,') galat saat dinilai; layar hanya menilainya saat jeda atau fokus lepas", () => {
    expect(putuskanKetikan("berat", "18,", null).jenis).toBe("galat");
  });
});

describe("adaTeksTakTerurai", () => {
  it("true bila salah satu kolom tak terbaca, false untuk yang terbaca atau kosong", () => {
    expect(adaTeksTakTerurai({})).toBe(false);
    expect(adaTeksTakTerurai({ berat: "18,4", sakit: "" })).toBe(false);
    expect(adaTeksTakTerurai({ berat: "18,4", tinggi: "abc" })).toBe(true);
    expect(adaTeksTakTerurai({ sakit: "2,5" })).toBe(true);
  });
});

describe("kunciMenunggu", () => {
  it("hanya isian anak ini; berat anak lain tidak ikut", () => {
    const antre = [ukuran({ enrollmentId: LAIN, bidang: "berat" }), ukuran({ bidang: "tinggi", nilai: 108 }), tumbuh({ nodeId: "b2" })];
    expect([...kunciMenunggu(antre, ANAK)].sort()).toEqual(["t:b2", "u:tinggi"]);
  });
});

describe("timpaIsianDenganAntrean", () => {
  const saring = { classId: "k1", semesterId: "s1", enrollmentId: ANAK };

  it("isian anak ini menimpa nilai server, termasuk dikosongkan (null)", () => {
    const hasil = timpaIsianDenganAntrean(nilai({ berat: 17, tinggi: 100 }), [ukuran({ nilai: 18.4 }), ukuran({ bidang: "tinggi", nilai: null }), tumbuh({ rating: "K" })], saring);
    expect(hasil.ukuran.berat).toBe(18.4);
    expect(hasil.ukuran.tinggi).toBeNull();
    expect(hasil.rating.b1).toBe("K");
  });

  it("GIGIT: antrean berisi berat ANAK LAIN, layar anak ini tidak berubah", () => {
    const awal = nilai({ berat: 17 }, { b1: "C", b2: null });
    const hasil = timpaIsianDenganAntrean(awal, [ukuran({ enrollmentId: LAIN, nilai: 99 }), tumbuh({ enrollmentId: LAIN, rating: "K" })], saring);
    expect(hasil).toEqual(awal);
  });

  it("kelas atau semester lain diabaikan", () => {
    const awal = nilai({ berat: 17 });
    expect(timpaIsianDenganAntrean(awal, [ukuran({ classId: "k2", nilai: 99 }), ukuran({ semesterId: "s2", nilai: 98 })], saring)).toEqual(awal);
  });

  it("kunci yang sudah diubah guru di layar ini dilewati", () => {
    const hasil = timpaIsianDenganAntrean(nilai({ berat: 20, tinggi: 100 }), [ukuran({ nilai: 18.4 }), ukuran({ bidang: "tinggi", nilai: 108 })], {
      ...saring,
      lewati: new Set(["u:berat"]),
    });
    expect(hasil.ukuran.berat).toBe(20);
    expect(hasil.ukuran.tinggi).toBe(108);
  });

  it("tidak mengubah nilai awal yang diberikan", () => {
    const awal = nilai({ berat: 17 });
    timpaIsianDenganAntrean(awal, [ukuran({ nilai: 18.4 })], saring);
    expect(awal.ukuran.berat).toBe(17);
  });
});

describe("terapkanPembaruan", () => {
  it("hanya mengganti yang disebut", () => {
    const hasil = terapkanPembaruan(nilai({ berat: 17, tinggi: 100 }, { b1: "C", b2: "K" }), { ukuran: { berat: null }, rating: { b1: "B" } });
    expect(hasil.ukuran).toMatchObject({ berat: null, tinggi: 100 });
    expect(hasil.rating).toEqual({ b1: "B", b2: "K" });
  });
});

describe("isianSesudahHasil", () => {
  it("tersimpan: nilai server dicatat tetapi layar TIDAK ditulis ulang (ketikan '18.4' tidak jadi '18,4')", () => {
    const hasil = isianSesudahHasil([jawabUkuran({ nilai: 18.4 }), jawabTumbuh({ rating: "B" })], ANAK, keadaan());
    expect(hasil.layar).toEqual({ ukuran: {}, rating: {} });
    expect(hasil.tersimpan.ukuran.berat).toBe(18.4);
    expect(hasil.tersimpan.rating.b1).toBe("B");
    expect(hasil.ditolak).toEqual([]);
  });

  it("usang: layar memakai nilai server dan nilai itu dicatat", () => {
    const hasil = isianSesudahHasil([jawabUkuran({ status: "usang", nilai: 21 }), jawabTumbuh({ status: "usang", rating: "K" })], ANAK, keadaan());
    expect(hasil.layar).toEqual({ ukuran: { berat: 21 }, rating: { b1: "K" } });
    expect(hasil.tersimpan.ukuran.berat).toBe(21);
  });

  it("ditolak: layar kembali ke nilai terakhir yang tersimpan, alasan dicatat, nilai tersimpan tidak berubah", () => {
    const hasil = isianSesudahHasil(
      [jawabUkuran({ status: "ditolak", nilai: null, alasan: "anak_tidak_aktif" }), jawabTumbuh({ status: "ditolak", rating: null, alasan: "butir_tidak_dikenal" })],
      ANAK,
      keadaan(),
    );
    expect(hasil.layar).toEqual({ ukuran: { berat: 17 }, rating: { b1: "C" } });
    expect(hasil.ditolak).toEqual([
      { enrollmentId: ANAK, kunci: "u:berat", alasan: "anak_tidak_aktif" },
      { enrollmentId: ANAK, kunci: "t:b1", alasan: "butir_tidak_dikenal" },
    ]);
    expect(hasil.tersimpan.ukuran.berat).toBe(17);
  });

  it("isian yang masih menunggu di antrean tidak ditimpa (klik terakhir guru menang), tetapi tersimpan tetap diperbarui", () => {
    const hasil = isianSesudahHasil([jawabUkuran({ status: "usang", nilai: 21 }), jawabTumbuh({ status: "ditolak", rating: null, alasan: "nilai_tidak_sah" })], ANAK, keadaan({ antre: new Set(["u:berat", "t:b1"]) }));
    expect(hasil.layar).toEqual({ ukuran: {}, rating: {} });
    expect(hasil.tersimpan.ukuran.berat).toBe(21);
    expect(hasil.ditunda).toEqual([]);
  });

  it("bidang yang sedang difokus ditunda, bukan dibuang dan bukan ditimpa", () => {
    const hasil = isianSesudahHasil([jawabUkuran({ status: "usang", nilai: 21 })], ANAK, keadaan({ fokus: "u:berat" }));
    expect(hasil.layar.ukuran).toEqual({});
    expect(hasil.ditunda).toEqual(["u:berat"]);
    /* Nilai server tetap dicatat supaya bisa dipasang saat fokus lepas. */
    expect(hasil.tersimpan.ukuran.berat).toBe(21);
  });

  it("fokus pada bidang LAIN tidak menunda bidang ini", () => {
    const hasil = isianSesudahHasil([jawabUkuran({ status: "usang", nilai: 21 })], ANAK, keadaan({ fokus: "u:tinggi" }));
    expect(hasil.layar.ukuran).toEqual({ berat: 21 });
    expect(hasil.ditunda).toEqual([]);
  });

  it("GIGIT: jawaban untuk anak LAIN dalam kiriman yang sama diabaikan sepenuhnya", () => {
    const awal = keadaan();
    const hasil = isianSesudahHasil(
      [jawabUkuran({ enrollmentId: LAIN, status: "usang", nilai: 99 }), jawabUkuran({ enrollmentId: LAIN, status: "ditolak", nilai: null, alasan: "anak_tidak_aktif" })],
      ANAK,
      awal,
    );
    expect(hasil.layar).toEqual({ ukuran: {}, rating: {} });
    expect(hasil.ditolak).toEqual([]);
    expect(hasil.tersimpan).toEqual(awal.tersimpan);
  });

  it("tidak mengubah keadaan masukan", () => {
    const awal = keadaan();
    isianSesudahHasil([jawabUkuran({ status: "usang", nilai: 21 })], ANAK, awal);
    expect(awal.tersimpan.ukuran.berat).toBe(17);
  });
});

describe("hitungDataSemester", () => {
  it("tiga ukuran badan ditambah butir yang dinilai; ketidakhadiran tidak dihitung", () => {
    const butir = ["b1", "b2", "b3"];
    expect(hitungDataSemester(nilai({}, { b1: null, b2: null, b3: null }), butir)).toEqual({ terisi: 0, total: 6 });
    expect(hitungDataSemester(nilai({ berat: 18, tinggi: 108, kepala: 50 }, { b1: "B", b2: "C", b3: null }), butir)).toEqual({ terisi: 5, total: 6 });
    expect(hitungDataSemester(nilai({ sakit: 5, izin: 3 }, { b1: null, b2: null, b3: null }), butir)).toEqual({ terisi: 0, total: 6 });
  });

  it("butir yang belum ada di nilai dihitung kosong; contoh gambar G2-D: 9 dari 10", () => {
    const tujuh = ["a", "b", "c", "d", "e", "f", "g"];
    const rating = { a: "B", b: "B", c: "B", d: "C", e: "B", f: "C" } as NilaiIsian["rating"];
    expect(hitungDataSemester(nilai({ berat: 18.4, tinggi: 1080, kepala: 50 }, rating), tujuh)).toEqual({ terisi: 9, total: 10 });
  });
});

describe("keadaanSaatGagal", () => {
  it("luring hanya jujur pada antrean perangkat", () => {
    expect(keadaanSaatGagal("perangkat", "luring")).toBe("luring");
    expect(keadaanSaatGagal("memori", "luring")).toBe("gagal");
    expect(keadaanSaatGagal("perangkat", "gagal")).toBe("gagal");
  });
});

describe("keadaanTerberat", () => {
  it("urutan gagal > luring > menyimpan > tersimpan, tanpa masukan = tersimpan", () => {
    expect(keadaanTerberat()).toBe("tersimpan");
    expect(keadaanTerberat("tersimpan", "menyimpan")).toBe("menyimpan");
    expect(keadaanTerberat("menyimpan", "luring", "tersimpan")).toBe("luring");
    expect(keadaanTerberat("luring", "gagal")).toBe("gagal");
    expect(keadaanTerberat("gagal", "tersimpan")).toBe("gagal");
  });
});
