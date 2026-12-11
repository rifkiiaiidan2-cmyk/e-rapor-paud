// tujuan: apps/web/lib/semester/antrean-isian.test.ts
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { bukaAntreanIsian, kunciBidang, type PerubahanIsian } from "@/lib/semester/antrean-isian";

/**
 * Rancangan L06-1 misi 5: antrean isian data semester di perangkat (IndexedDB lewat Dexie), dengan
 * cadangan di memori. Aturan inti sama dengan antrean ceklis: perubahan TERBARU per isian menang,
 * dan isian yang diubah lagi sesudah dikirim tidak ikut terhapus ketika kiriman lamanya berhasil.
 * Beda dari ceklis: satuannya satu BIDANG atau satu BUTIR, jadi isian anak yang sama tidak saling
 * menimpa.
 */

let urut = 0;
const dbBaru = () => `uji-isian-${Date.now()}-${urut++}`;
const t = (detik: number) => new Date(Date.UTC(2026, 11, 11, 8, 0, detik)).toISOString();

function ukuran(over: Partial<Extract<PerubahanIsian, { jenis: "ukuran" }>> = {}): PerubahanIsian {
  return { jenis: "ukuran", classId: "k1", semesterId: "s1", enrollmentId: "e1", bidang: "berat", nilai: 18.4, clientUpdatedAt: t(1), ...over };
}

function tumbuh(over: Partial<Extract<PerubahanIsian, { jenis: "tumbuh" }>> = {}): PerubahanIsian {
  return { jenis: "tumbuh", classId: "k1", semesterId: "s1", enrollmentId: "e1", nodeId: "b1", rating: "B", clientUpdatedAt: t(1), ...over };
}

describe("kunciBidang", () => {
  it("ukuran dan tumbuh kembang memakai awalan berbeda sehingga tidak bisa bertabrakan", () => {
    expect(kunciBidang(ukuran({ bidang: "tinggi" }))).toBe("u:tinggi");
    expect(kunciBidang(tumbuh({ nodeId: "tinggi" }))).toBe("t:tinggi");
  });
});

describe.each([
  ["perangkat", false],
  ["memori", true],
] as const)("antrean isian semester (%s)", (jenis, paksaMemori) => {
  const buka = (namaDb: string, pemilik = "guru-a|lembaga-1") => bukaAntreanIsian(pemilik, { namaDb, paksaMemori });

  it("melaporkan jenis penyimpanannya", async () => {
    expect((await buka(dbBaru())).jenis).toBe(jenis);
  });

  it("menyimpan ukuran dan tumbuh kembang lalu mengambilnya kembali tanpa kolom tambahan", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran());
    await a.simpan(tumbuh({ clientUpdatedAt: t(2) }));
    expect(await a.ambil()).toEqual([ukuran(), tumbuh({ clientUpdatedAt: t(2) })]);
    expect(await a.hitung()).toBe(2);
  });

  it("bidang BERBEDA pada anak yang sama tidak saling menimpa", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ bidang: "berat", nilai: 18, clientUpdatedAt: t(20) }));
    await a.simpan(ukuran({ bidang: "tinggi", nilai: 108, clientUpdatedAt: t(10) }));
    await a.simpan(tumbuh({ nodeId: "b1", rating: "C", clientUpdatedAt: t(5) }));
    await a.simpan(tumbuh({ nodeId: "b2", rating: "K", clientUpdatedAt: t(6) }));
    expect(await a.hitung()).toBe(4);
  });

  it("isian yang sama: lebih baru menimpa yang lama; yang lebih lama tidak menimpa yang baru", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ nilai: 18, clientUpdatedAt: t(10) }));
    await a.simpan(ukuran({ nilai: 19, clientUpdatedAt: t(20) }));
    await a.simpan(ukuran({ nilai: 17, clientUpdatedAt: t(15) }));
    expect(await a.ambil()).toEqual([ukuran({ nilai: 19, clientUpdatedAt: t(20) })]);

    await a.simpan(tumbuh({ rating: "B", clientUpdatedAt: t(10) }));
    await a.simpan(tumbuh({ rating: "K", clientUpdatedAt: t(5) }));
    const sisa = await a.ambil();
    expect(sisa.find((p) => p.jenis === "tumbuh")).toEqual(tumbuh({ rating: "B", clientUpdatedAt: t(10) }));
  });

  it("mengosongkan (null) juga disimpan sebagai perubahan", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ nilai: 18, clientUpdatedAt: t(1) }));
    await a.simpan(ukuran({ nilai: null, clientUpdatedAt: t(2) }));
    await a.simpan(tumbuh({ rating: "B", clientUpdatedAt: t(1) }));
    await a.simpan(tumbuh({ rating: null, clientUpdatedAt: t(2) }));
    /* Waktunya sama, jadi urutan antar-jenis tidak diperiksa: hanya isinya. */
    const isi = await a.ambil();
    expect(isi).toHaveLength(2);
    expect(isi).toEqual(expect.arrayContaining([ukuran({ nilai: null, clientUpdatedAt: t(2) }), tumbuh({ rating: null, clientUpdatedAt: t(2) })]));
  });

  it("hapusTerkirim hanya menghapus yang persis terkirim, bukan yang diubah lagi sesudahnya", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ enrollmentId: "e1", nilai: 18, clientUpdatedAt: t(1) }));
    await a.simpan(tumbuh({ enrollmentId: "e2", rating: "C", clientUpdatedAt: t(1) }));
    const terkirim = await a.ambil();
    await a.simpan(ukuran({ enrollmentId: "e1", nilai: 19, clientUpdatedAt: t(5) }));
    await a.hapusTerkirim(terkirim);
    expect(await a.ambil()).toEqual([ukuran({ enrollmentId: "e1", nilai: 19, clientUpdatedAt: t(5) })]);
  });

  it("hapusTerkirim tidak menghapus isian yang waktunya sama tetapi nilainya berbeda (padanan T-046)", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ nilai: 18, clientUpdatedAt: t(1) }));
    await a.simpan(tumbuh({ rating: "B", clientUpdatedAt: t(1) }));
    const terkirim = await a.ambil();
    /* Ketikan kedua pada milidetik yang sama: waktunya sama, nilainya berbeda. */
    await a.simpan(ukuran({ nilai: 19, clientUpdatedAt: t(1) }));
    await a.simpan(tumbuh({ rating: "K", clientUpdatedAt: t(1) }));
    await a.hapusTerkirim(terkirim);
    const sisa = await a.ambil();
    expect(sisa).toHaveLength(2);
    expect(sisa).toEqual(expect.arrayContaining([ukuran({ nilai: 19, clientUpdatedAt: t(1) }), tumbuh({ rating: "K", clientUpdatedAt: t(1) })]));
  });

  it("ukuran dan tumbuh kembang dengan kunci bertabrakan nama tidak saling menghapus", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ clientUpdatedAt: t(1) }));
    await a.simpan(tumbuh({ nodeId: "berat", clientUpdatedAt: t(1) }));
    await a.hapusTerkirim([ukuran({ clientUpdatedAt: t(1) })]);
    expect(await a.ambil()).toEqual([tumbuh({ nodeId: "berat", clientUpdatedAt: t(1) })]);
  });

  it("ambil diurutkan menurut waktu naik, bisa disaring per kelas dan semester, dan bisa dibatasi", async () => {
    const a = await buka(dbBaru());
    await a.simpan(ukuran({ enrollmentId: "e3", clientUpdatedAt: t(30) }));
    await a.simpan(ukuran({ enrollmentId: "e1", clientUpdatedAt: t(10) }));
    await a.simpan(ukuran({ enrollmentId: "e2", classId: "k2", clientUpdatedAt: t(20) }));
    await a.simpan(ukuran({ enrollmentId: "e4", semesterId: "s2", clientUpdatedAt: t(40) }));
    expect((await a.ambil()).map((p) => p.enrollmentId)).toEqual(["e1", "e2", "e3", "e4"]);
    expect((await a.ambil({ classId: "k1" })).map((p) => p.enrollmentId)).toEqual(["e1", "e3", "e4"]);
    expect((await a.ambil({ classId: "k1", semesterId: "s1" })).map((p) => p.enrollmentId)).toEqual(["e1", "e3"]);
    expect((await a.ambil({}, 2)).map((p) => p.enrollmentId)).toEqual(["e1", "e2"]);
  });

  it("antrean dipisah per pemilik; membuka lagi dengan nama yang sama melihat isian yang sama", async () => {
    const nama = dbBaru();
    const guruA = await buka(nama, "guru-a|lembaga-1");
    const guruB = await buka(nama, "guru-b|lembaga-1");
    await guruA.simpan(ukuran());
    expect(await guruB.ambil()).toEqual([]);
    expect(await guruB.hitung()).toBe(0);
    const guruALagi = await buka(nama, "guru-a|lembaga-1");
    expect(await guruALagi.ambil()).toEqual([ukuran()]);
  });
});

describe("antrean isian semester: penyimpanan perangkat", () => {
  it("terpisah dari antrean ceklis: memakai basis data erapor-semester, bukan erapor-ceklis", async () => {
    const a = await bukaAntreanIsian("guru-a|lembaga-1");
    expect(a.jenis).toBe("perangkat");
    const nama = (await indexedDB.databases()).map((d) => d.name);
    expect(nama).toContain("erapor-semester");
    expect(nama).not.toContain("erapor-ceklis");
  });
});
