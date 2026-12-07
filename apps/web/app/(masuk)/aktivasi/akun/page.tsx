"use client";

import { PenjagaToken } from "../penjaga-token";
import { FormAkun } from "./formulir";

/**
 * M6-2 Isian awal: akun admin (langkah 2 dari 3). Kode token dibaca dari perangkat lewat
 * PenjagaToken dan diperiksa ulang ke server, supaya layar ini tidak terbuka untuk token yang
 * sudah terpakai atau dibatalkan. Isian lembaga dari M6-1 ikut dioper sebagai prop.
 *
 * Halaman ini komponen klien karena PenjagaToken menerima fungsi penggambar dari sini; fungsi
 * tidak bisa dioper dari komponen server ke komponen klien.
 */
export default function HalamanAkun() {
  return (
    <div className="w-full max-w-sm">
      <PenjagaToken>{(token) => <FormAkun data={token.data} />}</PenjagaToken>
    </div>
  );
}
