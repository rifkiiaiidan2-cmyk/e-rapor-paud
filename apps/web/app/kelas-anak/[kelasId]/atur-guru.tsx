"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Users } from "lucide-react";
import { Dialog, DialogTutup } from "@/components/ui/Dialog";
import { BidangCentang } from "@/components/ui/Formulir";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";
import { bacaPeran } from "@/server/peran";
import type { KelasTampil } from "@/server/layanan/akademik";
import { aturWaliKelasAction, daftarAnggotaLembagaAction } from "@/server/actions/akademik";

/**
 * Dialog "Atur guru kelas" di A2 (butir tinjauan T-026).
 *
 * Bedanya dengan A5: A5 MENGUNDANG orang yang belum punya akun; dialog ini MENUGASKAN guru yang
 * sudah menjadi anggota lembaga. Tanpa dialog ini aturWaliKelasAction tidak bisa dipakai siapa
 * pun, sehingga kolom "Guru" di A1 tidak pernah terisi dan guru tidak melihat kelasnya di G1.
 *
 * Susunan: satu pilihan radio guru kelas (boleh dikosongkan), kotak centang guru pendamping,
 * lalu [Batal] [Tetapkan ... sebagai guru kelas]. Daftar anggotanya dibaca saat dialog dibuka,
 * jadi guru yang baru diundang langsung muncul setelah undangannya diterima.
 *
 * Satu orang hanya memegang SATU peran di kelas ini (butir tinjauan T-033): guru yang dipilih
 * sebagai guru kelas hilang dari daftar pendamping dan centangnya terlepas sendiri, jadi isian
 * yang dikirim ke server tidak memuat orang yang sama dua kali.
 */
export function DialogAturGuru({ kelas }: { kelas: KelasTampil }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [memuatDaftar, setMemuatDaftar] = useState(false);
  const [memuat, setMemuat] = useState(false);
  const [anggota, setAnggota] = useState<{ userId: string; nama: string; email: string }[] | null>(null);
  const [wali, setWali] = useState<string>(kelas.wali?.userId ?? "");
  const [pendamping, setPendamping] = useState<string[]>(
    kelas.guru.filter((g) => g.peran === "pendamping").map((g) => g.userId),
  );
  const [galat, setGalat] = useState<{ umum?: string; wali?: string }>({});
  const [berhasil, setBerhasil] = useState<string | null>(null);

  /** Membuka dialog: isian dikembalikan ke penugasan yang berlaku, lalu daftar guru dibaca. */
  async function ubahBuka(nilai: boolean) {
    setBuka(nilai);
    if (!nilai) return;
    setWali(kelas.wali?.userId ?? "");
    setPendamping(kelas.guru.filter((g) => g.peran === "pendamping").map((g) => g.userId));
    setGalat({});
    setBerhasil(null);
    setMemuatDaftar(true);
    const hasil = await daftarAnggotaLembagaAction();
    setMemuatDaftar(false);
    if (!hasil.ok) {
      setAnggota([]);
      setGalat({ umum: hasil.message || TEKS.aturGuru.galat.daftarGagal });
      return;
    }
    /* Hanya anggota berperan guru yang bisa ditugaskan ke kelas (peran boleh berkoma). */
    setAnggota(
      hasil.data
        .filter((a) => bacaPeran(a.peran).includes("guru"))
        .map((a) => ({ userId: a.userId, nama: a.nama, email: a.email })),
    );
  }

  function alihkanPendamping(userId: string, dicentang: boolean) {
    setPendamping((lama) => (dicentang ? [...new Set([...lama, userId])] : lama.filter((id) => id !== userId)));
  }

  /**
   * Memilih guru kelas. Centang pendamping orang itu IKUT TERLEPAS (butir tinjauan T-033):
   * satu orang tidak boleh guru kelas sekaligus pendamping. Tanpa ini centangnya tetap tersimpan
   * di isian dan dikirim ke server, yang diam-diam membuangnya — layar dan data jadi berbeda.
   */
  function pilihWali(userId: string) {
    setWali(userId);
    if (userId) setPendamping((lama) => lama.filter((id) => id !== userId));
  }

  async function simpan() {
    setGalat({});
    setMemuat(true);
    const hasil = await aturWaliKelasAction({
      classId: kelas.id,
      waliUserId: wali || null,
      pendampingUserIds: pendamping,
    });
    setMemuat(false);
    if (!hasil.ok) {
      /* Galat penugasan menyebut bidangnya (waliKelas); sisanya jadi catatan bahaya. */
      setGalat({ wali: hasil.fields?.waliKelas, umum: hasil.fields?.waliKelas ? undefined : hasil.message });
      return;
    }
    const namaWali = hasil.data.wali?.nama ?? null;
    setBerhasil(namaWali ? TEKS.aturGuru.berhasil(namaWali) : TEKS.aturGuru.tersimpanTanpaWali);
    /* Kartu wali kelas dan kolom Guru di A1 membaca data segar dari server. */
    router.refresh();
  }

  const namaTerpilih = anggota?.find((a) => a.userId === wali)?.nama ?? null;
  const tanpaGuru = anggota !== null && anggota.length === 0;

  return (
    <Dialog
      buka={buka}
      onBukaBerubah={ubahBuka}
      judul={TEKS.aturGuru.judul(kelas.nama)}
      keterangan={TEKS.aturGuru.keterangan}
      pemicu={
        <Tombol>
          <Users aria-hidden="true" className="size-4" />
          {TEKS.detailKelas.tombolAturGuru}
        </Tombol>
      }
      kaki={
        berhasil ? (
          <Tombol type="button" ragam="utama" onClick={() => setBuka(false)}>
            {TEKS.undangGuru.tutup}
          </Tombol>
        ) : (
          <>
            <DialogTutup label={TEKS.buatKelas.tombolBatal} />
            <Tombol type="button" ragam="utama" onClick={simpan} memuat={memuat} disabled={tanpaGuru}>
              {TEKS.aturGuru.tombolSimpan(namaTerpilih)}
            </Tombol>
          </>
        )
      }
    >
      {berhasil ? (
        <Catatan ragam="berhasil">{berhasil}</Catatan>
      ) : memuatDaftar ? (
        <p className="text-tinta-redup">{TEKS.aturGuru.memuat}</p>
      ) : tanpaGuru ? (
        <Catatan ragam="perhatian">{TEKS.aturGuru.kosong}</Catatan>
      ) : (
        <div className="flex flex-col gap-4">
          {galat.umum && <Catatan ragam="bahaya">{galat.umum}</Catatan>}
          <fieldset className="flex flex-col gap-2">
            <legend className="font-semibold">{TEKS.aturGuru.labelWali}</legend>
            <p className="text-kecil text-tinta-redup">{TEKS.aturGuru.bantuanWali}</p>
            <BidangCentang
              type="radio"
              name="wali"
              label={TEKS.aturGuru.tanpaWali}
              checked={wali === ""}
              onChange={() => pilihWali("")}
            />
            {(anggota ?? []).map((a) => (
              <BidangCentang
                key={a.userId}
                type="radio"
                name="wali"
                label={a.nama}
                bantuan={a.email}
                checked={wali === a.userId}
                onChange={() => pilihWali(a.userId)}
              />
            ))}
            {galat.wali && (
              <p role="alert" className="text-kecil font-semibold text-bahaya">
                {galat.wali}
              </p>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="font-semibold">{TEKS.aturGuru.labelPendamping}</legend>
            <p className="text-kecil text-tinta-redup">{TEKS.aturGuru.bantuanPendamping}</p>
            {/* Guru kelas tidak bisa pendamping sekaligus, jadi ia tidak didaftar di sini (T-033). */}
            {wali !== "" && <p className="text-kecil text-tinta-redup">{TEKS.aturGuru.waliBukanPendamping}</p>}
            {(anggota ?? [])
              .filter((a) => a.userId !== wali)
              .map((a) => (
                <BidangCentang
                  key={a.userId}
                  label={a.nama}
                  bantuan={a.email}
                  checked={pendamping.includes(a.userId)}
                  onChange={(p) => alihkanPendamping(a.userId, p.target.checked)}
                />
              ))}
          </fieldset>
        </div>
      )}
    </Dialog>
  );
}
