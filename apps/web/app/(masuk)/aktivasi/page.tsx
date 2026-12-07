import { FormAktivasi } from "./formulir";

/**
 * M0 Aktifkan PAUD dengan token (docs/desain/layar/1 Masuk dan aktivasi).
 * Pintu masuk PAUD baru: token diperiksa dulu, kuota ditampilkan, baru lanjut ke isian data.
 */
export default function HalamanAktivasi() {
  return (
    <div className="w-full max-w-sm">
      <FormAktivasi />
    </div>
  );
}
