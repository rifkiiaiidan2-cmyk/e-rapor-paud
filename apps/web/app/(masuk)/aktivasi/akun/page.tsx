import { redirect } from "next/navigation";
import { cekToken } from "@/server/layanan/token";
import { FormAkun } from "./formulir";

/**
 * M6-2 Isian awal: akun admin (langkah 2 dari 3). Token diperiksa lagi supaya layar ini tidak
 * terbuka untuk token yang sudah terpakai.
 */
export default async function HalamanAkun({ searchParams }: { searchParams: Promise<{ kode?: string }> }) {
  const { kode } = await searchParams;
  if (!kode) redirect("/aktivasi");

  const jawab = await cekToken({ kode });
  if (!jawab.ok || !jawab.data.berlaku) redirect("/aktivasi");

  return (
    <div className="w-full max-w-sm">
      <FormAkun kode={kode.trim()} />
    </div>
  );
}
