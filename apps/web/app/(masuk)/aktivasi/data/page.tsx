import { redirect } from "next/navigation";
import { cekToken } from "@/server/layanan/token";
import { FormDataPaud } from "./formulir";

/**
 * M6-1 Isian awal: data PAUD (langkah 1 dari 3, pola formulir DESIGN.md 7.9).
 * Token diperiksa lagi di server sebelum formulir dibuka, supaya kuota yang tampil benar
 * dan token yang sudah terpakai tidak bisa diisi ulang.
 */
export default async function HalamanDataPaud({ searchParams }: { searchParams: Promise<{ kode?: string }> }) {
  const { kode } = await searchParams;
  if (!kode) redirect("/aktivasi");

  const jawab = await cekToken({ kode });
  if (!jawab.ok || !jawab.data.berlaku) redirect("/aktivasi");

  return (
    <div className="w-full max-w-xl">
      <FormDataPaud kode={kode.trim()} kuota={jawab.data.kuota ?? 0} />
    </div>
  );
}
