// tujuan: apps/web/lib/ceklis/antrean-perangkat.test.ts
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { bukaAntrean, type PerubahanPerangkat } from "@/lib/ceklis/antrean-perangkat";

/**
 * Rancangan L05-4 misi 1: antrean ceklis di perangkat (IndexedDB lewat Dexie), dengan cadangan
 * di memori bila IndexedDB tidak tersedia. Aturan inti sama dengan T-045: perubahan TERBARU
 * (clientUpdatedAt terbesar) selalu menang, dan sel yang diubah lagi sesudah dikirim tidak ikut
 * terhapus ketika kiriman lamanya berhasil.
 */

let urut = 0;
const dbBaru = () => `uji-antrean-${Date.now()}-${urut++}`;
const t = (detik: number) => new Date(Date.UTC(2026, 11, 9, 8, 0, detik)).toISOString();

function sel(over: Partial<PerubahanPerangkat> = {}): PerubahanPerangkat {
  return { classId: "k1", semesterId: "s1", enrollmentId: "e1", nodeId: "n1", level: "SM", clientUpdatedAt: t(1), ...over };
}

describe.each([
  ["perangkat", false],
  ["memori", true],
] as const)("antrean ceklis (%s)", (jenis, paksaMemori) => {
  const buka = (namaDb: string, pemilik = "guru-a|lembaga-1") => bukaAntrean(pemilik, { namaDb, paksaMemori });

  it("melaporkan jenis penyimpanannya", async () => {
    const a = await buka(dbBaru());
    expect(a.jenis).toBe(jenis);
  });

  it("menyimpan perubahan lalu mengambilnya kembali", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel());
    expect(await a.ambil()).toEqual([sel()]);
    expect(await a.hitung()).toBe(1);
  });

  it("perubahan lebih baru menimpa yang lama; yang lebih lama tidak menimpa yang baru", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel({ level: "SM", clientUpdatedAt: t(10) }));
    await a.simpan(sel({ level: "K", clientUpdatedAt: t(20) }));
    await a.simpan(sel({ level: "KM", clientUpdatedAt: t(15) }));
    expect(await a.ambil()).toEqual([sel({ level: "K", clientUpdatedAt: t(20) })]);
  });

  it("mengosongkan sel (level null) juga disimpan sebagai perubahan", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel({ level: "K", clientUpdatedAt: t(1) }));
    await a.simpan(sel({ level: null, clientUpdatedAt: t(2) }));
    expect(await a.ambil()).toEqual([sel({ level: null, clientUpdatedAt: t(2) })]);
  });

  it("hapusTerkirim hanya menghapus perubahan yang persis terkirim, bukan yang diubah lagi sesudahnya", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel({ enrollmentId: "e1", level: "SM", clientUpdatedAt: t(1) }));
    await a.simpan(sel({ enrollmentId: "e2", level: "K", clientUpdatedAt: t(1) }));
    const terkirim = await a.ambil();
    await a.simpan(sel({ enrollmentId: "e1", level: "K", clientUpdatedAt: t(5) }));
    await a.hapusTerkirim(terkirim);
    expect(await a.ambil()).toEqual([sel({ enrollmentId: "e1", level: "K", clientUpdatedAt: t(5) })]);
  });

  it("hapusTerkirim tidak menghapus perubahan lain yang waktunya sama tetapi nilainya berbeda (T-046)", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel({ level: "SM", clientUpdatedAt: t(1) }));
    const terkirim = await a.ambil();
    /* Klik kedua pada milidetik yang sama: waktunya sama, nilainya berbeda. */
    await a.simpan(sel({ level: "K", clientUpdatedAt: t(1) }));
    await a.hapusTerkirim(terkirim);
    expect(await a.ambil()).toEqual([sel({ level: "K", clientUpdatedAt: t(1) })]);
  });

  it("menyaring per kelas dan semester, urut clientUpdatedAt, dengan batas jumlah", async () => {
    const a = await buka(dbBaru());
    await a.simpan(sel({ nodeId: "n3", clientUpdatedAt: t(3) }));
    await a.simpan(sel({ nodeId: "n1", clientUpdatedAt: t(1) }));
    await a.simpan(sel({ nodeId: "n2", clientUpdatedAt: t(2) }));
    await a.simpan(sel({ classId: "k2", nodeId: "n9", clientUpdatedAt: t(0) }));
    await a.simpan(sel({ semesterId: "s2", nodeId: "n8", clientUpdatedAt: t(0) }));
    const kelas1 = await a.ambil({ classId: "k1", semesterId: "s1" });
    expect(kelas1.map((p) => p.nodeId)).toEqual(["n1", "n2", "n3"]);
    expect((await a.ambil({ classId: "k1", semesterId: "s1" }, 2)).map((p) => p.nodeId)).toEqual(["n1", "n2"]);
    expect(await a.hitung()).toBe(5);
  });

  it("antrean guru lain di perangkat yang sama tidak terlihat", async () => {
    const namaDb = dbBaru();
    const a = await buka(namaDb, "guru-a|lembaga-1");
    const b = await buka(namaDb, "guru-b|lembaga-1");
    await a.simpan(sel());
    expect(await b.ambil()).toEqual([]);
    expect(await b.hitung()).toBe(0);
  });
});

describe("antrean ceklis di perangkat bertahan saat halaman dibuka ulang", () => {
  it("isi antrean masih ada sesudah antrean dibuka lagi dengan nama basis data yang sama", async () => {
    const namaDb = dbBaru();
    const pertama = await bukaAntrean("guru-a|lembaga-1", { namaDb });
    await pertama.simpan(sel({ level: "K" }));
    const kedua = await bukaAntrean("guru-a|lembaga-1", { namaDb });
    expect(await kedua.ambil()).toEqual([sel({ level: "K" })]);
  });
});
