import type { ReactNode } from "react";
import { SinkronCeklis } from "@/components/sinkron/SinkronCeklis";
import { konteksSesi } from "@/server/sesi";

/**
 * Tata letak area guru (/kelas dan seluruh turunannya, Rancangan L05-4 misi 4).
 *
 * Satu-satunya tugasnya memasang SinkronCeklis: pengirim isian ceklis yang tertunda di perangkat,
 * bekerja dari halaman MANA PUN di area guru. Sebelumnya isian yang belum terkirim hanya dikirim
 * oleh layar G3, jadi guru yang meninggalkan G3 saat sinyal putus baru mendapat kiriman otomatis
 * ketika G3 dibuka lagi.
 *
 * Tampilannya tidak berubah: setiap halaman tetap menggambar Kerangkanya sendiri, dan SinkronCeklis
 * tidak merender apa pun (kaki menu dan StatusSimpan tidak boleh ditambah dari sini).
 *
 * SinkronCeklis sengaja dipasang SESUDAH children. React menjalankan effect anak lebih dulu, jadi
 * layar G3 membaca antrean — dan memulihkan isian yang belum terkirim ke layar — sebelum kiriman
 * dari tata letak mengambil kunci kiriman lalu mengosongkan antrean itu.
 */
export default async function LayoutKelas({ children }: { children: ReactNode }) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  const institutionId = ctx.institutionId;

  /** Pemilik antrean di perangkat: sama persis dengan yang dipakai layar G3 (keputusan 4). */
  const pemilik = pengguna !== null && institutionId !== null ? `${pengguna.id}|${institutionId}` : null;

  return (
    <>
      {children}
      {pemilik !== null && <SinkronCeklis pemilik={pemilik} />}
    </>
  );
}
