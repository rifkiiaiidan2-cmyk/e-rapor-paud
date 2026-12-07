import { TautanTombol } from "@/components/ui/Tombol";
import { DaftarLangkah, type ButirLangkah } from "@/components/ui/Langkah";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";

/**
 * M6-3 Isian awal: selesai (langkah 3 dari 3), sesuai gambar M6-3.
 *
 * Ditampilkan di /kelas-anak HANYA selama lembaga belum punya tahun ajaran: kepala satuan dan
 * admin pertama melihat ucapan selamat dan daftar langkah menyiapkan kelas. Begitu tahun ajaran
 * ada, daftar ini hilang dan digantikan A1 (keputusan pemilik produk 2026-12-08 di STATUS.md).
 *
 * Tombol butir 2 sampai 4 SUDAH tersambung ke layar yang jadi (A6, A4 lewat A2, dan A5):
 * - Buat kelas  -> /kelas-anak/tahun-ajaran/baru (A6, lalu A1 untuk membuat kelasnya).
 * - Masukkan anak -> belum bisa: A2 baru bisa dibuka setelah kelas ada. Tombolnya nonaktif
 *   dengan alasan di catatan, karena menautkannya ke halaman yang belum bisa dipakai menipu.
 * - Undang guru -> belum bisa dari sini: undangan dikirim dari dalam kelas (A5 di A2), jadi
 *   tautannya menuju A1 tempat kelasnya dibuat lebih dulu.
 *
 * Nomor langkah selalu disertai teks ("Selesai", "Buat kelas"), bukan warna saja (DESIGN.md 10).
 */
export function LangkahAwal() {
  const butir: ButirLangkah[] = [
    {
      nomor: 2,
      judul: TEKS.beranda.buatKelas,
      keterangan: TEKS.beranda.ketBuatKelas,
      aksi: (
        <TautanTombol href="/kelas-anak/tahun-ajaran/baru" ragam="utama">
          {TEKS.beranda.buatKelas}
        </TautanTombol>
      ),
    },
    {
      nomor: 3,
      judul: TEKS.beranda.masukkanAnak,
      keterangan: TEKS.beranda.ketMasukkanAnak,
      /* Anak ditambahkan dari dalam kelas (A2), jadi tautannya ke A1 tempat kelasnya dibuat. */
      aksi: (
        <TautanTombol href="/kelas-anak" ragam="kedua">
          {TEKS.beranda.masukkanAnak}
        </TautanTombol>
      ),
    },
    {
      nomor: 4,
      judul: TEKS.beranda.undangGuru,
      keterangan: TEKS.beranda.ketUndangGuru,
      /* Undangan dikirim dari dalam kelas (A5 di A2), jadi tautannya juga ke A1. */
      aksi: (
        <TautanTombol href="/kelas-anak" ragam="kedua">
          {TEKS.beranda.undangGuru}
        </TautanTombol>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <DaftarLangkah
        judul={TEKS.beranda.judulLangkah}
        selesai={{ judul: TEKS.beranda.dataPaudAkun, keterangan: TEKS.beranda.selesai }}
        butir={butir}
      />
      <Catatan ragam="info">{TEKS.beranda.belumTersedia}</Catatan>
    </div>
  );
}
