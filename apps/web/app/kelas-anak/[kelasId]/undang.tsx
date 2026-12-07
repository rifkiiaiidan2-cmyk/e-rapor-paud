"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Copy, Mail } from "lucide-react";
import { Dialog, DialogTutup } from "@/components/ui/Dialog";
import { Bidang } from "@/components/ui/Formulir";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { TEKS } from "@/messages/id";
import type { HasilUndangan } from "@/server/layanan/undangan";
import { undangGuruAction } from "@/server/actions/undangan";

/**
 * A5 Undang guru (dialog Radix di atas A2), sesuai gambar A5:
 * Email guru (wajib) → Nama guru (boleh kosong) → Peran di kelas ini (dua pilihan),
 * lalu [Batal] [Kirim undangan].
 *
 * Alur server sesudah undangan dibuat:
 * 1. undangGuruAction membuat undangan 7 hari dan mengembalikan tautannya (email belum aktif,
 *    lihat catatan di dalam dialog: tautan disalin dan dikirim sendiri).
 * 2. Bila guru itu sudah anggota lembaga, undangan tidak dibuat (CONFLICT). Undangan yang baru
 *    dibuat menunjuk akun BARU, jadi penugasan wali/pendamping baru berlaku setelah guru menerima
 *    undangannya. Sampai langkah itu ada, dialog hanya mengirim undangan; penugasan wali kelas
 *    diatur aturWaliKelas (waliUserId + pendampingUserIds) begitu guru sudah menjadi anggota.
 *
 * Peran "Guru kelas" hanya ditampilkan sebagai pilihan saat kelas belum punya wali: satu kelas
 * tepat satu wali (T-020), jadi pilihan itu dinonaktifkan bila wali sudah ada.
 */
export function DialogUndangGuru({
  kelasId,
  namaKelas,
  waliTerisi,
}: {
  kelasId: string;
  namaKelas: string;
  waliTerisi: boolean;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [email, setEmail] = useState("");
  const [nama, setNama] = useState("");
  const [peran, setPeran] = useState<"wali" | "pendamping">(waliTerisi ? "pendamping" : "wali");
  const [galat, setGalat] = useState<{ email?: string; umum?: string }>({});
  const [memuat, setMemuat] = useState(false);
  const [selesai, setSelesai] = useState<HasilUndangan | null>(null);
  const [tersalin, setTersalin] = useState(false);

  function bukaUlang() {
    setBuka(false);
    /* Dialog dikosongkan sesudah ditutup supaya undangan berikutnya tidak mewarisi isian lama. */
    setEmail("");
    setNama("");
    setPeran(waliTerisi ? "pendamping" : "wali");
    setGalat({});
    setSelesai(null);
    setTersalin(false);
  }

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    const isiEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(isiEmail)) {
      setGalat({ email: TEKS.undangGuru.galat.emailKosong });
      return;
    }
    setGalat({});
    setMemuat(true);
    const hasil = await undangGuruAction({ email: isiEmail, nama: nama.trim() || undefined });
    setMemuat(false);

    if (!hasil.ok) {
      /* Galat per bidang (Zod) masuk ke bidang email; sisanya jadi catatan bahaya. */
      setGalat({ email: hasil.fields?.email, umum: hasil.fields?.email ? undefined : hasil.message });
      return;
    }
    setSelesai(hasil.data);
    /* Daftar anggota lembaga berubah: segarkan supaya pilihan wali berikutnya sudah memuat guru ini. */
    router.refresh();
  }

  async function salin() {
    if (!selesai) return;
    try {
      await navigator.clipboard.writeText(selesai.tautan);
      setTersalin(true);
    } catch {
      /* Peramban menolak clipboard (bukan HTTPS): tautan tetap tampil dan bisa disalin manual. */
      setTersalin(false);
    }
  }

  return (
    <Dialog
      buka={buka}
      onBukaBerubah={(nilai) => (nilai ? setBuka(true) : bukaUlang())}
      judul={TEKS.undangGuru.judul(namaKelas)}
      keterangan={TEKS.undangGuru.keterangan}
      pemicu={
        <Tombol>
          <Mail aria-hidden="true" className="size-4" />
          {TEKS.detailKelas.tombolUndang}
        </Tombol>
      }
      kaki={
        selesai ? (
          <Tombol type="button" ragam="utama" onClick={bukaUlang}>
            {TEKS.undangGuru.tutup}
          </Tombol>
        ) : (
          <>
            <DialogTutup label={TEKS.undangGuru.tombolBatal} />
            <Tombol type="submit" form={`form-undang-${kelasId}`} ragam="utama" memuat={memuat}>
              {TEKS.undangGuru.tombolKirim}
            </Tombol>
          </>
        )
      }
    >
      {selesai ? (
        <div className="flex flex-col gap-3">
          <Catatan ragam="berhasil">{TEKS.undangGuru.berhasil(selesai.email)}</Catatan>
          <div className="flex flex-col gap-1">
            <p className="font-semibold">{TEKS.undangGuru.labelTautan}</p>
            <p className="break-all rounded-sedang border border-garis-kontrol bg-latar px-3 py-2 text-kecil">{selesai.tautan}</p>
          </div>
          <Tombol type="button" onClick={salin}>
            <Copy aria-hidden="true" className="size-4" />
            {tersalin ? TEKS.undangGuru.tersalin : TEKS.undangGuru.tombolSalin}
          </Tombol>
          <p role="status" aria-live="polite" className="text-kecil text-tinta-redup">
            {TEKS.undangGuru.catatanEmail}
          </p>
        </div>
      ) : (
        <form id={`form-undang-${kelasId}`} onSubmit={kirim} className="flex flex-col gap-4" noValidate>
          {galat.umum && <Catatan ragam="bahaya">{galat.umum}</Catatan>}
          <Bidang
            label={TEKS.undangGuru.labelEmail}
            required
            type="email"
            bantuan={TEKS.undangGuru.bantuanEmail}
            value={email}
            onChange={(p) => setEmail(p.target.value)}
            galat={galat.email}
            autoComplete="email"
          />
          <Bidang
            label={TEKS.undangGuru.labelNama}
            bantuan={TEKS.undangGuru.bantuanNama}
            value={nama}
            onChange={(p) => setNama(p.target.value)}
            autoComplete="name"
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="font-semibold">{TEKS.undangGuru.labelPeran}</legend>
            {/* Dua kolom tetap: lebar panel dialog (maks 32rem), bukan lebar jendela. */}
            <div className="grid grid-cols-2 gap-2">
              {([
                { nilai: "wali" as const, label: TEKS.undangGuru.peranWali },
                { nilai: "pendamping" as const, label: TEKS.undangGuru.peranPendamping },
              ]).map((p) => {
                const mati = p.nilai === "wali" && waliTerisi;
                return (
                  <label
                    key={p.nilai}
                    className={
                      "flex min-h-sentuh items-center gap-2.5 rounded-sedang border px-3 font-semibold " +
                      (peran === p.nilai ? "border-map bg-pita-muda" : "border-garis-kontrol bg-kertas") +
                      (mati ? " cursor-not-allowed opacity-45" : "")
                    }
                  >
                    <input
                      type="radio"
                      name="peran"
                      value={p.nilai}
                      checked={peran === p.nilai}
                      disabled={mati}
                      onChange={() => setPeran(p.nilai)}
                      className="size-5 shrink-0 accent-map"
                    />
                    {p.label}
                  </label>
                );
              })}
            </div>
            <p className="text-kecil text-tinta-redup">{TEKS.undangGuru.bantuanPeran}</p>
          </fieldset>
          <p className="text-kecil text-tinta-redup">{TEKS.undangGuru.catatanEmail}</p>
        </form>
      )}
    </Dialog>
  );
}
