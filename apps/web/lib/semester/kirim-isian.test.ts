// tujuan: apps/web/lib/semester/kirim-isian.test.ts
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { bukaAntreanIsian, type PerubahanIsian } from "@/lib/semester/antrean-isian";
import { kelompokkanIsian, keInputServer, kirimSemuaIsian, type PengirimServer } from "@/lib/semester/kirim-isian";
import type { InputSimpanIsianSemester, IsianHasil } from "@/server/layanan/isian-semester";

/**
 * Rancangan L06-1 misi 6: pengiriman antrean isian semester ke server. Penghubung ke server
 * disuntikkan, jadi seluruh aturan diuji dengan fungsi palsu dan antrean memori/IndexedDB palsu.
 */

let urut = 0;
const dbBaru = () => `uji-kirim-isian-${Date.now()}-${urut++}`;
const t = (detik: number) => new Date(Date.UTC(2026, 11, 11, 8, 0, detik)).toISOString();

function ukuran(over: Partial<Extract<PerubahanIsian, { jenis: "ukuran" }>> = {}): PerubahanIsian {
  return { jenis: "ukuran", classId: "k1", semesterId: "s1", enrollmentId: "e1", bidang: "berat", nilai: 18.4, clientUpdatedAt: t(1), ...over };
}

function tumbuh(over: Partial<Extract<PerubahanIsian, { jenis: "tumbuh" }>> = {}): PerubahanIsian {
  return { jenis: "tumbuh", classId: "k1", semesterId: "s1", enrollmentId: "e1", nodeId: "b1", rating: "B", clientUpdatedAt: t(1), ...over };
}

/** Jawaban server yang menerima semuanya dan mengembalikan isian apa adanya. */
function jawabTerima(input: InputSimpanIsianSemester): { ok: true; data: { isian: IsianHasil[] } } {
  return {
    ok: true,
    data: {
      isian: input.isian.map((c): IsianHasil =>
        c.jenis === "ukuran"
          ? { jenis: "ukuran", enrollmentId: c.enrollmentId, bidang: c.bidang, status: "tersimpan", nilai: c.nilai, alasan: null }
          : { jenis: "tumbuh", enrollmentId: c.enrollmentId, nodeId: c.nodeId, status: "tersimpan", rating: c.rating, alasan: null },
      ),
    },
  };
}

const bukaMemori = (pemilik = "guru-a|lembaga-1") => bukaAntreanIsian(pemilik, { namaDb: dbBaru(), paksaMemori: true });

describe("kelompokkanIsian", () => {
  it("satu kelompok per kelas dan semester, dibatasi per permintaan, urutan dipertahankan", () => {
    const daftar = [
      ukuran({ enrollmentId: "e1", clientUpdatedAt: t(1) }),
      ukuran({ enrollmentId: "e2", classId: "k2", clientUpdatedAt: t(2) }),
      ukuran({ enrollmentId: "e3", clientUpdatedAt: t(3) }),
      ukuran({ enrollmentId: "e4", clientUpdatedAt: t(4) }),
      ukuran({ enrollmentId: "e5", semesterId: "s2", clientUpdatedAt: t(5) }),
    ];
    const hasil = kelompokkanIsian(daftar, 2);
    expect(hasil.map((k) => [k.classId, k.semesterId, k.isian.map((p) => p.enrollmentId)])).toEqual([
      ["k1", "s1", ["e1", "e3"]],
      ["k1", "s1", ["e4"]],
      ["k2", "s1", ["e2"]],
      ["k1", "s2", ["e5"]],
    ]);
  });

  it("batas kurang dari 1 dibaca 1", () => {
    expect(kelompokkanIsian([ukuran(), ukuran({ enrollmentId: "e2" })], 0)).toHaveLength(2);
  });
});

describe("keInputServer", () => {
  it("memetakan ukuran dan tumbuh kembang ke bentuk masukan server tanpa kolom antrean", () => {
    const input = keInputServer({
      classId: "k1",
      semesterId: "s1",
      isian: [ukuran({ bidang: "tinggi", nilai: 108, clientUpdatedAt: t(2) }), tumbuh({ nodeId: "b2", rating: null, clientUpdatedAt: t(3) })],
    });
    expect(input).toEqual({
      classId: "k1",
      semesterId: "s1",
      isian: [
        { jenis: "ukuran", enrollmentId: "e1", bidang: "tinggi", nilai: 108, clientUpdatedAt: t(2) },
        { jenis: "tumbuh", enrollmentId: "e1", nodeId: "b2", rating: null, clientUpdatedAt: t(3) },
      ],
    });
  });
});

describe("kirimSemuaIsian", () => {
  it("mengirim semuanya, mengosongkan antrean, dan melaporkan jawaban per kelompok", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran());
    await antrean.simpan(tumbuh({ clientUpdatedAt: t(2) }));
    await antrean.simpan(ukuran({ classId: "k2", enrollmentId: "e9", clientUpdatedAt: t(3) }));
    const dikirim: InputSimpanIsianSemester[] = [];
    const kirim: PengirimServer = (input) => {
      dikirim.push(input);
      return Promise.resolve(jawabTerima(input));
    };
    const ringkas = await kirimSemuaIsian(antrean, kirim);
    expect(dikirim.map((i) => [i.classId, i.isian.length])).toEqual([["k1", 2], ["k2", 1]]);
    expect(ringkas.gagal).toBeNull();
    expect(ringkas.sisa).toBe(0);
    expect(ringkas.terkirim).toHaveLength(2);
    expect(await antrean.hitung()).toBe(0);
  });

  it("jaringan putus: isian tetap di antrean, gagal 'luring', kelompok lain tetap dicoba", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran({ classId: "k1", clientUpdatedAt: t(1) }));
    await antrean.simpan(ukuran({ classId: "k2", enrollmentId: "e2", clientUpdatedAt: t(2) }));
    let panggilan = 0;
    const kirim: PengirimServer = (input) => {
      panggilan += 1;
      if (input.classId === "k1") return Promise.reject(new Error("jaringan putus"));
      return Promise.resolve(jawabTerima(input));
    };
    const ringkas = await kirimSemuaIsian(antrean, kirim);
    expect(panggilan).toBe(2);
    expect(ringkas.gagal).toBe("luring");
    expect(ringkas.terkirim.map((h) => h.kelompok.classId)).toEqual(["k2"]);
    expect(ringkas.sisa).toBe(1);
    expect((await antrean.ambil()).map((p) => p.classId)).toEqual(["k1"]);
  });

  it("server menolak seluruhnya (ok:false): isian tidak dihapus dan gagal 'gagal'", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran());
    const kirim: PengirimServer = () => Promise.resolve({ ok: false, code: "FORBIDDEN", message: "ditolak" });
    const ringkas = await kirimSemuaIsian(antrean, kirim);
    expect(ringkas.gagal).toBe("gagal");
    expect(ringkas.terkirim).toEqual([]);
    expect(await antrean.hitung()).toBe(1);
  });

  it("isian yang ditolak server per isian adalah jawaban final dan ikut terhapus", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran({ enrollmentId: "e-keluar" }));
    const kirim: PengirimServer = (input) =>
      Promise.resolve({
        ok: true,
        data: {
          isian: input.isian.map((c): IsianHasil => ({
            jenis: "ukuran",
            enrollmentId: c.enrollmentId,
            bidang: "berat",
            status: "ditolak",
            nilai: null,
            alasan: "anak_tidak_aktif",
          })),
        },
      });
    const ringkas = await kirimSemuaIsian(antrean, kirim);
    expect(ringkas.gagal).toBeNull();
    expect(ringkas.terkirim[0]?.jawaban[0]?.status).toBe("ditolak");
    expect(await antrean.hitung()).toBe(0);
  });

  it("isian yang diubah lagi selama kiriman berjalan tidak ikut terhapus", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran({ nilai: 18, clientUpdatedAt: t(1) }));
    const kirim: PengirimServer = async (input) => {
      /* Guru mengetik nilai baru saat kiriman lama masih di jalan. */
      await antrean.simpan(ukuran({ nilai: 19, clientUpdatedAt: t(5) }));
      return jawabTerima(input);
    };
    const ringkas = await kirimSemuaIsian(antrean, kirim);
    expect(ringkas.gagal).toBeNull();
    expect(ringkas.sisa).toBe(1);
    expect(await antrean.ambil()).toEqual([ukuran({ nilai: 19, clientUpdatedAt: t(5) })]);
  });

  it("dua pemicu serentak tidak mengirim isian yang sama dua kali", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran());
    let panggilan = 0;
    const kirim: PengirimServer = async (input) => {
      panggilan += 1;
      await new Promise((selesai) => setTimeout(selesai, 20));
      return jawabTerima(input);
    };
    const [a, b] = await Promise.all([kirimSemuaIsian(antrean, kirim), kirimSemuaIsian(antrean, kirim)]);
    expect(panggilan).toBe(1);
    expect(a.terkirim).toHaveLength(1);
    expect(b.terkirim).toHaveLength(0);
    expect(await antrean.hitung()).toBe(0);
  });

  it("memecah antrean di atas batas menjadi beberapa permintaan; sisanya tetap menunggu kiriman berikutnya", async () => {
    const antrean = await bukaMemori();
    for (let i = 0; i < 5; i += 1) await antrean.simpan(ukuran({ enrollmentId: `e${i}`, clientUpdatedAt: t(i) }));
    const ukuranKiriman: number[] = [];
    const kirim: PengirimServer = (input) => {
      ukuranKiriman.push(input.isian.length);
      return Promise.resolve(jawabTerima(input));
    };
    const pertama = await kirimSemuaIsian(antrean, kirim, {}, { batas: 2 });
    expect(ukuranKiriman).toEqual([2]);
    expect(pertama.sisa).toBe(3);
    const kedua = await kirimSemuaIsian(antrean, kirim, {}, { batas: 2 });
    expect(ukuranKiriman).toEqual([2, 2]);
    expect(kedua.sisa).toBe(1);
  });

  it("bolehLanjut false menghentikan sebelum kelompok berikutnya, sesudahKelompok dipanggil per kelompok", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran({ classId: "k1", clientUpdatedAt: t(1) }));
    await antrean.simpan(ukuran({ classId: "k2", enrollmentId: "e2", clientUpdatedAt: t(2) }));
    const dilaporkan: string[] = [];
    let lanjut = true;
    const kirim: PengirimServer = (input) => Promise.resolve(jawabTerima(input));
    const ringkas = await kirimSemuaIsian(antrean, kirim, {}, {
      bolehLanjut: () => lanjut,
      sesudahKelompok: (h) => {
        dilaporkan.push(h.kelompok.classId);
        lanjut = false;
      },
    });
    expect(dilaporkan).toEqual(["k1"]);
    expect(ringkas.sisa).toBe(1);
  });

  it("penyaring membatasi yang dikirim ke satu kelas dan semester", async () => {
    const antrean = await bukaMemori();
    await antrean.simpan(ukuran({ classId: "k1", clientUpdatedAt: t(1) }));
    await antrean.simpan(ukuran({ classId: "k2", enrollmentId: "e2", clientUpdatedAt: t(2) }));
    const kelas: string[] = [];
    const kirim: PengirimServer = (input) => {
      kelas.push(input.classId);
      return Promise.resolve(jawabTerima(input));
    };
    const ringkas = await kirimSemuaIsian(antrean, kirim, { classId: "k1", semesterId: "s1" });
    expect(kelas).toEqual(["k1"]);
    expect(ringkas.sisa).toBe(0);
    expect(await antrean.hitung()).toBe(1);
  });
});
