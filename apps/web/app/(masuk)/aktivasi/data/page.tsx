"use client";

import { PenjagaToken } from "../penjaga-token";
import { FormDataPaud } from "./formulir";

/**
 * M6-1 Isian awal: data PAUD (langkah 1 dari 3, pola formulir DESIGN.md 7.9).
 * Kode token tidak dibawa di URL: PenjagaToken membacanya dari perangkat lalu memeriksanya
 * ulang ke server, supaya kuota yang tampil benar dan token yang sudah terpakai tidak bisa
 * diisi ulang.
 *
 * Halaman ini komponen klien karena PenjagaToken menerima fungsi penggambar dari sini; fungsi
 * tidak bisa dioper dari komponen server ke komponen klien.
 */
export default function HalamanDataPaud() {
  return (
    <div className="w-full max-w-xl">
      <PenjagaToken>
        {(token) => <FormDataPaud kode={token.kode} kuota={token.kuota} />}
      </PenjagaToken>
    </div>
  );
}
