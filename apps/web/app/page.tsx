import Link from "next/link";

/**
 * Halaman sementara. Beranda guru sesungguhnya dibangun pada langkah berikutnya;
 * sampai itu ada, halaman ini hanya menautkan dua layar acuan kit desain.
 */
export default function Beranda() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
      <h1 className="text-judul font-bold text-map">e-Rapor PAUD</h1>
      <p className="text-tinta-redup">Layar acuan kit desain yang bisa dibuka sekarang:</p>
      <ul className="flex flex-col gap-2">
        <li>
          <Link href="/contoh/kelas" className="flex min-h-sentuh items-center rounded-sedang border border-garis bg-kertas px-3.5 font-semibold text-pita">
            Contoh Kelas saya
          </Link>
        </li>
        <li>
          <Link href="/contoh/isi-rapor" className="flex min-h-sentuh items-center rounded-sedang border border-garis bg-kertas px-3.5 font-semibold text-pita">
            Contoh Isi rapor satu anak
          </Link>
        </li>
      </ul>
    </main>
  );
}
