"use client";

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { BarisCeklisAnak, ButirCeklisAnakHP, KOLOM_ANAK, NAMA_TINGKAT, TINGKAT, type Tingkat } from "@/components/ui/Ceklis";
import { BidangPilih, Kosong } from "@/components/ui/Formulir";
import { KepalaLaptop } from "@/components/ui/Kerangka";
import { Remah } from "@/components/ui/Navigasi";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan, StatusSimpan } from "@/components/ui/Umpan";
import { cn } from "@/lib/cn";
import { TEKS } from "@/messages/id";
import { usePengirimCeklis } from "../pengirim";

/**
 * Layar G3 Ceklis per TP (DESIGN.md 7.3, Rancangan L05-3): satu TP untuk SELURUH kelas, seperti
 * mengisi absen. Tidak ada tombol Simpan: setiap klik langsung tampil lalu dikirim sendiri
 * (pengirim.ts). Laptop = tabel nama anak x KM/SM/K dengan papan ketik; HP = satu anak satu segmen.
 *
 * Layar ini KLIEN karena nilai sel berubah tanpa memuat ulang halaman. Semua data awal datang
 * dari halaman server (layanan di server/layanan/ceklis.ts); layar tidak membaca basis data.
 *
 * Pilihan TP dan semester mengganti URL (bukan menyimpan state), jadi tautannya bisa dibagikan
 * dan tombol kembali peramban bekerja seperti biasa. Sebelum berpindah, perubahan yang belum
 * terkirim dikirim dulu supaya klik terakhir tidak hilang.
 */

export interface OpsiPilih {
  nilai: string;
  label: string;
}

export interface PropsLayarCeklis {
  classId: string;
  semesterId: string;
  tpId: string;
  namaKelas: string;
  /** teks TP: judul kepala layar di laptop, h2 di HP */
  judulTp: string;
  /** sub kepala laptop: elemen · sub-elemen · TP i dari n */
  sub: string;
  terisi: number;
  jumlahAnak: number;
  anak: { enrollmentId: string; nama: string; panggilan: string }[];
  /** nilai tersimpan saat halaman dibuka; kunci "enrollmentId|nodeId" */
  awal: Record<string, Tingkat | null>;
  /** pemilik antrean di perangkat: `${userId}|${institutionId}` dari sesi */
  pemilik: string;
  semesterPilihan: OpsiPilih[];
  tpPilihan: OpsiPilih[];
  tautan: { sebelumnya: string | null; berikutnya: string | null; selesai: string };
}

/**
 * Tombol angka papan ketik laptop: 1 = KM, 2 = SM, 3 = K (Rancangan L05-3 keputusan 7).
 * Nilainya urutan tingkat di TINGKAT, bukan nilai ceklisnya, supaya urutan kolom dan tombol
 * tidak bisa berbeda diam-diam.
 */
const TOMBOL_TINGKAT: Record<string, number> = { "1": 0, "2": 1, "3": 2 };

export function LayarCeklis({
  classId,
  semesterId,
  tpId,
  namaKelas,
  judulTp,
  sub,
  terisi,
  jumlahAnak,
  anak,
  awal,
  pemilik,
  semesterPilihan,
  tpPilihan,
  tautan,
}: PropsLayarCeklis) {
  const router = useRouter();
  const { nilai, ubah, keadaan, ditolak, selesaikan, jenis } = usePengirimCeklis({ classId, semesterId, awal, pemilik });

  /**
   * Penanda "layar sudah hidup" untuk tes ujung ke ujung. Halaman ini dirender server lebih dulu,
   * lalu dihidupkan React; pilihan dan tombol yang diketuk SEBELUM itu tidak sampai ke penangan
   * React-nya, sehingga tes bisa gagal acak saat delapan pekerja berjalan bersamaan. Atribut ini
   * baru muncul setelah komponen berjalan di peramban, jadi tes punya titik tunggu yang jelas.
   *
   * Isinya ref, bukan state: menyalakan state di dalam effect memicu render ulang yang tidak
   * dibutuhkan layar, dan aturan react-hooks/set-state-in-effect melarangnya. Tidak tampil di
   * layar dan tidak dibaca pembaca layar.
   */
  const penanda = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (penanda.current) penanda.current.dataset.ceklisHidup = "ya";
  }, []);

  /* Baris anak di tabel laptop, untuk memindahkan fokus papan ketik. */
  const barisRef = useRef<(HTMLDivElement | null)[]>([]);
  /** Baris yang sedang difokus, disorot bg-pita-muda seperti gambar G3. */
  const [barisFokus, setBarisFokus] = useState<number | null>(null);

  const indeksBaris = (sasaran: EventTarget | null): number => {
    if (!(sasaran instanceof Node)) return -1;
    return barisRef.current.findIndex((el) => el?.contains(sasaran) ?? false);
  };

  /** Radio tingkat ke-`tingkat` di satu baris; null bila barisnya tidak ada (ujung tabel). */
  const radioBaris = (baris: number, tingkat: number): HTMLInputElement | null => {
    const el = barisRef.current[baris];
    if (!el) return null;
    const semua = el.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    return semua[tingkat] ?? semua[0] ?? null;
  };

  /** Urutan tingkat dari radio yang sedang difokus; 0 (KM) bila fokus bukan di radio. */
  const indeksTingkat = (sasaran: EventTarget | null): number => {
    if (!(sasaran instanceof HTMLInputElement)) return 0;
    return Math.max(0, TINGKAT.indexOf(sasaran.value as Tingkat));
  };

  /**
   * Papan ketik laptop (rancangan keputusan 7), hanya berlaku selama fokus di dalam tabel:
   * 1/2/3 mengisi KM/SM/K lalu pindah ke anak berikutnya, 0 atau Backspace mengosongkan, panah
   * atas/bawah pindah anak. Panah atas/bawah di-preventDefault karena radio asli memakainya untuk
   * berpindah NILAI, sedangkan di layar ini yang berpindah adalah ANAKNYA. Panah kiri/kanan
   * dibiarkan seperti bawaan radio.
   */
  const papanKetik = (e: KeyboardEvent<HTMLDivElement>) => {
    const baris = indeksBaris(e.target);
    const ini = anak[baris];
    if (!ini) return;

    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      const tujuan = e.key === "ArrowUp" ? baris - 1 : baris + 1;
      if (tujuan < 0 || tujuan >= anak.length) return;
      radioBaris(tujuan, indeksTingkat(e.target))?.focus();
      return;
    }

    if (e.key === "0" || e.key === "Backspace") {
      e.preventDefault();
      ubah(ini.enrollmentId, tpId, null);
      return;
    }

    const urutan = TOMBOL_TINGKAT[e.key];
    const tingkat = urutan === undefined ? undefined : TINGKAT[urutan];
    if (tingkat === undefined || urutan === undefined) return;
    e.preventDefault();
    ubah(ini.enrollmentId, tpId, tingkat);
    /* Fokus pindah ke anak berikutnya supaya guru bisa mengetik terus seperti mengisi absen. */
    radioBaris(baris + 1, urutan)?.focus();
  };

  const sorotBaris = (e: FocusEvent<HTMLDivElement>) => setBarisFokus(indeksBaris(e.target));
  const lepasSorot = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setBarisFokus(null);
  };

  /**
   * Kirim dulu yang tertunda, baru berpindah: klik terakhir tidak boleh hilang.
   *
   * Bila MASIH ada yang tertunda sesudah selesaikan() (jaringan putus atau server menolak),
   * layar TIDAK berpindah (T-045c): antrean hanya ada di memori, jadi berpindah TP atau semester
   * membuang isian guru tanpa jejak. Keadaan "gagal" sudah tampil di StatusSimpan, dan pengirim
   * memasang peringatan sebelum halaman ditutup selama antrean masih berisi.
   *
   * Pindah dari PILIHAN (select) memakai router.replace, bukan push: pilihan memang langsung
   * diterapkan, dan pada select di peramban sungguhan perubahan pilihan sesudah navigasi push
   * berjalan bersamaan dengan hidrasi halaman baru bisa memicu galat React
   * "Hydration failed ... tree hydrated but some attributes of the server rendered HTML didn't
   * match" sehingga halaman tidak ikut berganti. replace juga menjaga riwayat tetap bersih:
   * menekan kembali sesudah memilih semester tidak membuka pilihan yang barusan ditinggalkan.
   */
  const pindah = async (href: string, cara: "push" | "replace" = "push") => {
    /*
     * Penanda "sedang pindah" dicopot dulu. Pengiriman yang tertunda memicu render, dan render
     * ulang memanggil effect penanda di atas lagi; selama penanda masih terpasang, tes ujung ke
     * ujung akan menunggu pindahnya selesai padahal yang sebenarnya tinggal menunggu kiriman.
     * Dicopot di sini supaya penanda hanya berarti "layar baru sudah hidup".
     */
    if (penanda.current) delete penanda.current.dataset.ceklisHidup;
    const beres = await selesaikan();
    if (!beres) {
      if (penanda.current) penanda.current.dataset.ceklisHidup = "ya";
      return;
    }
    if (cara === "replace") router.replace(href);
    else router.push(href);
  };

  const namaAnak = (enrollmentId: string) => anak.find((a) => a.enrollmentId === enrollmentId)?.nama ?? "-";

  /*
   * Pilihan semester dipanggil sebagai fungsi, bukan disimpan sebagai satu elemen: elemen yang
   * sama dirender dua kali (laptop dan HP) akan memakai useId yang sama, jadi id labelnya kembar.
   */
  const pilihanSemester = () => (
    <BidangPilih
      label={TEKS.ceklisPerTp.labelSemester}
      pilihan={semesterPilihan}
      value={semesterId}
      onChange={(e) => void pindah(`/kelas/${classId}/ceklis/${tpId}?semester=${e.target.value}`, "replace")}
    />
  );

  return (
    <>
      {/* Kepala laptop: remah + StatusSimpan sebaris, lalu judul TP dan sub-judulnya. */}
      <div className="hidden lg:block">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-garis bg-kertas px-7 py-3.5">
          <Remah
            item={[
              { href: `/kelas/${classId}/ceklis`, label: namaKelas },
              { label: TEKS.ceklisPerTp.remah },
            ]}
          />
          <div className="ml-auto">
            <StatusSimpan keadaan={keadaan} />
          </div>
        </div>
        <KepalaLaptop judul={judulTp} sub={sub} />
      </div>

      <div
        ref={penanda}
        data-ceklis-hidup="belum"
        className="flex flex-col gap-4 px-4 pb-8 pt-3 lg:px-7 lg:pt-4"
      >
        {/*
         * Antrean memori (Rancangan L05-4 keputusan 5): penyimpanan di HP tidak tersedia, jadi isian
         * hanya hidup selama halaman terbuka. Guru harus tahu itu SEBELUM sinyalnya putus.
         */}
        {jenis === "memori" && <Catatan ragam="perhatian">{TEKS.ceklisPerTp.penyimpananMemori}</Catatan>}

        {/* Sel yang ditolak server: siapa anaknya dan kenapa, bukan hanya warna. */}
        {ditolak.map((d) => (
          <Catatan key={d.enrollmentId} ragam="bahaya">
            {TEKS.ceklisPerTp.ditolak(namaAnak(d.enrollmentId), TEKS.ceklisPerTp.alasan[d.alasan] ?? d.alasan)}
          </Catatan>
        ))}

        {/* Laptop: dua pilihan sebaris, seperti gambar G3 (tempat "Kegiatan kokurikuler kelas"). */}
        <div className="hidden gap-4 lg:grid lg:grid-cols-2">
          <BidangPilih
            label={TEKS.ceklisPerTp.labelTp}
            pilihan={tpPilihan}
            value={tpId}
            onChange={(e) => void pindah(`/kelas/${classId}/ceklis/${e.target.value}?semester=${semesterId}`)}
          />
          {pilihanSemester()}
        </div>

        {/* HP: judul TP, hitungan terisi, StatusSimpan, lalu pilihan semester di atas daftar. */}
        <div className="flex flex-col gap-3 lg:hidden">
          <div>
            <h2 className="text-judul-hp font-bold text-map">{judulTp}</h2>
            <p className="text-kecil text-tinta-redup">{TEKS.ceklisPerTp.terisi(terisi, jumlahAnak)}</p>
          </div>
          <StatusSimpan keadaan={keadaan} />
          {pilihanSemester()}
        </div>

        {anak.length === 0 ? (
          <Kosong judul={TEKS.ceklisPerTp.anakKosong} keterangan={TEKS.ceklisPerTp.anakKosongKet} />
        ) : (
          <>
            <div className="hidden lg:block" onKeyDown={papanKetik} onFocusCapture={sorotBaris} onBlurCapture={lepasSorot}>
              <section aria-label={judulTp} className="overflow-hidden rounded-sedang border border-garis bg-kertas">
                <div className={cn(KOLOM_ANAK, "bg-map py-2 text-keterangan font-semibold text-putih")} aria-hidden="true">
                  <span>{TEKS.ceklisPerTp.kolom.anak}</span>
                  {TINGKAT.map((t) => (
                    <span key={t} className="text-center" title={NAMA_TINGKAT[t]}>
                      {TEKS.ceklisPerTp.kolom[t]}
                    </span>
                  ))}
                </div>
                {anak.map((a, i) => (
                  <div
                    key={a.enrollmentId}
                    ref={(el) => {
                      barisRef.current[i] = el;
                    }}
                  >
                    <BarisCeklisAnak
                      nama={a.nama}
                      /*
                       * Nama grup diberi akhiran "laptop"/"hp": kedua tata letak hidup bersamaan di
                       * DOM (yang satu disembunyikan CSS), dan radio bergrup nama sama hanya boleh
                       * punya SATU yang terpilih. Tanpa akhiran, baris HP yang dirender belakangan
                       * mematikan pilihan di baris laptop, sehingga laptop tampak tidak tersimpan.
                       */
                      name={`${a.enrollmentId}-${tpId}-laptop`}
                      nilai={nilai(a.enrollmentId, tpId)}
                      onPilih={(t) => ubah(a.enrollmentId, tpId, t)}
                      sorot={barisFokus === i}
                    />
                  </div>
                ))}
              </section>
              <p className="mt-2 text-keterangan text-tinta-redup">{TEKS.ceklisPerTp.bantuanPapanKetik}</p>
            </div>

            <div className="border-t border-garis bg-kertas lg:hidden">
              {anak.map((a) => (
                <ButirCeklisAnakHP
                  key={a.enrollmentId}
                  nama={a.panggilan || a.nama}
                  name={`${a.enrollmentId}-${tpId}-hp`}
                  nilai={nilai(a.enrollmentId, tpId)}
                  onPilih={(t) => ubah(a.enrollmentId, tpId, t)}
                />
              ))}
            </div>
          </>
        )}

        {/* Bilah bawah: TP sebelumnya (nonaktif di TP pertama), lalu TP berikutnya atau Selesai. */}
        <div className="flex gap-2.5 pt-1 lg:justify-end">
          <Tombol
            ragam="kedua"
            ukuran="hp"
            className="flex-1 lg:flex-none"
            disabled={!tautan.sebelumnya}
            onClick={() => tautan.sebelumnya && void pindah(tautan.sebelumnya)}
          >
            {TEKS.ceklisPerTp.tombolSebelumnya}
          </Tombol>
          <Tombol
            ragam="utama"
            ukuran="hp"
            className="flex-1 lg:flex-none"
            onClick={() => void pindah(tautan.berikutnya ?? tautan.selesai)}
            data-ke-tp={tautan.berikutnya ? "berikutnya" : "selesai"}
          >
            {tautan.berikutnya ? TEKS.ceklisPerTp.tombolBerikutnya : TEKS.ceklisPerTp.tombolSelesai}
          </Tombol>
        </div>
      </div>
    </>
  );
}
