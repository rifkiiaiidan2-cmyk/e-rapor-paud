import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { TEKS } from "@/messages/id";

/**
 * Bidang formulir. Label selalu terlihat di atas (tidak pernah placeholder saja),
 * bantuan di bawah label, galat di bawah bidang dan tersambung lewat aria-describedby.
 * Validasi saat bidang ditinggalkan (onBlur), bukan setiap ketikan.
 */
/** Kelas kotak kontrol kit; diekspor supaya komponen bidang lain (BidangTanggal) tampil identik. */
export const KOTAK_KONTROL =
  "min-h-sentuh w-full rounded-sedang border border-garis-kontrol bg-kertas px-3 text-isi-hp text-tinta lg:text-isi " +
  "aria-invalid:border-bahaya aria-invalid:border-2 disabled:bg-latar disabled:text-tinta-redup read-only:bg-latar";

/**
 * Bingkai label + bantuan + galat untuk satu bidang. Diekspor untuk komponen bidang lain di kit
 * (mis. BidangTanggal), supaya label, tanda wajib, dan letak galatnya selalu sama.
 */
/** Sisa karakter baru ditampilkan bila sudah sedekat ini dengan batas (DESIGN.md 7.9). */
export const SISA_KARAKTER_MULAI = 20;

/**
 * Penghitung sisa HANYA untuk bidang yang benar-benar panjang (butir tinjauan T-034a).
 *
 * T-031 meminta penghitung muncul saat sisa < 20 karakter, tetapi pada bidang pendek (NISN 10,
 * NPSN 20, nama tahun ajaran 20) angka itu menyala terus dan bertabrakan dengan bantuannya
 * sendiri: A3 menulis "Sisa 10 karakter." di bawah NISN yang bantuannya "10 angka". Jadi
 * penghitung dibatasi pada batas panjang 120 ke atas — di situlah pengguna benar-benar bisa
 * kehilangan isi yang sudah diketik.
 */
export const SISA_KARAKTER_MIN_BATAS = 120;

/**
 * Bingkai label + bantuan + galat untuk satu bidang. Diekspor untuk komponen bidang lain di kit
 * (mis. BidangTanggal), supaya label, tanda wajib, dan letak galatnya selalu sama.
 *
 * `sisa` diisi oleh Bidang/BidangPanjang dari `maxLength` dan nilai terkini. Penghitung sisa
 * karakter hanya muncul saat sisa < SISA_KARAKTER_MULAI: sebelum itu ia cuma derau yang
 * mengalihkan mata dari label. Angkanya ikut aria-describedby bidang supaya pembaca layar
 * juga mendengarnya (DESIGN.md: status tidak boleh disampaikan lewat warna saja).
 */
export function BingkaiBidang({ id, label, wajib, bantuan, galat, sisa, children }: { id: string; label: string; wajib?: boolean; bantuan?: string; galat?: string; /** sisa karakter bila bidang punya batas panjang; null = tanpa batas */ sisa?: number | null; children: ReactNode }) {
  const tampilkanSisa = sisa !== null && sisa !== undefined && sisa < SISA_KARAKTER_MULAI;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
        {wajib && <span className="text-bahaya"> *<span className="sr-only"> wajib</span></span>}
      </label>
      {bantuan && <p id={`${id}-bantuan`} className="text-kecil text-tinta-redup">{bantuan}</p>}
      {children}
      {tampilkanSisa && (
        <p id={`${id}-sisa`} className="text-kecil text-tinta-redup">
          {sisa === 0 ? TEKS.umum.batasKarakterHabis : TEKS.umum.sisaKarakter(sisa ?? 0)}
        </p>
      )}
      {galat && <p id={`${id}-galat`} role="alert" className="text-kecil font-semibold text-bahaya">{galat}</p>}
    </div>
  );
}

function terangkan(id: string, bantuan?: string, galat?: string, tampilkanSisa?: boolean) {
  return [bantuan && `${id}-bantuan`, tampilkanSisa && `${id}-sisa`, galat && `${id}-galat`].filter(Boolean).join(" ") || undefined;
}

/**
 * Sisa karakter dari nilai terkini sebuah bidang ber-`maxLength`.
 * null = bidang ini tidak menampilkan penghitung, karena tanpa batas atau batasnya pendek
 * (SISA_KARAKTER_MIN_BATAS, butir tinjauan T-034a).
 */
function hitungSisa(nilai: unknown, maks?: number): number | null {
  if (maks === undefined || maks < SISA_KARAKTER_MIN_BATAS) return null;
  return maks - String(nilai ?? "").length;
}

export interface BidangProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  bantuan?: string;
  /** pesan galat: sebut sebabnya dan cara memperbaikinya, mis. "Isi tinggi badan dalam cm, mis. 108" */
  galat?: string;
  /** satuan di kanan LUAR kotak, mis. "cm" atau "kg" */
  satuan?: string;
  /**
   * Kontrol kecil DI DALAM kotak isian di sisi kanan, mis. tombol tampilkan kata sandi
   * (lihat BidangSandi). Lebar kotak tetap sama dengan bidang lain; teks yang diketik
   * menyisakan 48px di kanan supaya tidak tertutup kontrol ini.
   */
  aksi?: ReactNode;
}

export function Bidang({ label, bantuan, galat, satuan, aksi, required, className, id: idLuar, maxLength, value, ...rest }: BidangProps) {
  const idBawaan = useId();
  const id = idLuar ?? idBawaan;
  const sisa = hitungSisa(value, maxLength);
  return (
    <BingkaiBidang id={id} label={label} wajib={required} bantuan={bantuan} galat={galat} sisa={sisa}>
      <div className="flex items-center gap-2">
        <div className="relative w-full">
          <input
            id={id}
            required={required}
            maxLength={maxLength}
            value={value}
            aria-invalid={galat ? true : undefined}
            aria-describedby={terangkan(id, bantuan, galat, sisa !== null)}
            className={cn(KOTAK_KONTROL, aksi ? "pr-12" : undefined, className)}
            {...rest}
          />
          {aksi && <div className="absolute inset-y-0 right-0 flex items-center pr-1">{aksi}</div>}
        </div>
        {satuan && <span className="shrink-0 text-tinta-redup">{satuan}</span>}
      </div>
    </BingkaiBidang>
  );
}

export interface BidangPilihProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  bantuan?: string;
  galat?: string;
  pilihan: { nilai: string; label: string }[];
}

export function BidangPilih({ label, bantuan, galat, pilihan, required, className, id: idLuar, ...rest }: BidangPilihProps) {
  const idBawaan = useId();
  const id = idLuar ?? idBawaan;
  return (
    <BingkaiBidang id={id} label={label} wajib={required} bantuan={bantuan} galat={galat}>
      <select
        id={id}
        required={required}
        aria-invalid={galat ? true : undefined}
        aria-describedby={terangkan(id, bantuan, galat)}
        className={cn(KOTAK_KONTROL, className)}
        {...rest}
      >
        {pilihan.map((p) => (
          <option key={p.nilai} value={p.nilai}>{p.label}</option>
        ))}
      </select>
    </BingkaiBidang>
  );
}


export interface BidangPanjangProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  bantuan?: string;
  galat?: string;
}

/**
 * Bidang isian beberapa baris: alamat lengkap lembaga, catatan kepala sekolah, refleksi orang tua.
 * Aturan label dan galat sama dengan Bidang; tingginya mengikuti rows (bawaan 3 baris).
 */
export function BidangPanjang({ label, bantuan, galat, required, className, id: idLuar, rows = 3, maxLength, value, ...rest }: BidangPanjangProps) {
  const idBawaan = useId();
  const id = idLuar ?? idBawaan;
  const sisa = hitungSisa(value, maxLength);
  return (
    <BingkaiBidang id={id} label={label} wajib={required} bantuan={bantuan} galat={galat} sisa={sisa}>
      <textarea
        id={id}
        rows={rows}
        required={required}
        maxLength={maxLength}
        value={value}
        aria-invalid={galat ? true : undefined}
        aria-describedby={terangkan(id, bantuan, galat, sisa !== null)}
        className={cn(KOTAK_KONTROL, "py-2", className)}
        {...rest}
      />
    </BingkaiBidang>
  );
}

export interface BidangCentangProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  bantuan?: string;
  galat?: string;
}

/**
 * Satu kotak centang dengan label di kanannya (persetujuan pemrosesan data, pilihan ganda).
 * BUKAN untuk KM/SM/K: pilihan tingkat selalu radio (DESIGN.md bagian 10).
 */
export function BidangCentang({ label, bantuan, galat, required, className, id: idLuar, ...rest }: BidangCentangProps) {
  const idBawaan = useId();
  const id = idLuar ?? idBawaan;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex min-h-sentuh items-center gap-2.5">
        <input
          id={id}
          type="checkbox"
          required={required}
          aria-invalid={galat ? true : undefined}
          aria-describedby={terangkan(id, bantuan, galat)}
          className={cn("size-5 shrink-0 accent-map", className)}
          {...rest}
        />
        <span className="font-semibold">
          {label}
          {required && <span className="text-bahaya"> *<span className="sr-only"> wajib</span></span>}
        </span>
      </label>
      {bantuan && <p id={`${id}-bantuan`} className="text-kecil text-tinta-redup">{bantuan}</p>}
      {galat && <p id={`${id}-galat`} role="alert" className="text-kecil font-semibold text-bahaya">{galat}</p>}
    </div>
  );
}

/** Kelompok bidang dengan judul, mis. "Ukuran badan" berisi berat, tinggi, lingkar kepala. */
export function KelompokBidang({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 rounded-sedang border border-garis bg-kertas p-4 lg:p-5">
      <legend className="px-1 text-judul-kecil font-semibold text-map">{judul}</legend>
      {children}
    </fieldset>
  );
}

/**
 * Tabel data admin (daftar anak, token, lembaga, log). Kepala abu, bukan navy:
 * kepala navy khusus tabel ceklis supaya ceklis terasa seperti buku.
 * Di HP tabel digulir menyamping di dalam kotaknya, halaman tidak ikut melebar.
 */
export function TabelData({ judul, kolom, children }: { judul: string; kolom: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-sedang border border-garis bg-kertas">
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">{judul}</caption>
        <thead>
          <tr className="border-b border-garis bg-latar text-kecil text-tinta-redup">
            {kolom.map((k) => (
              <th key={k} scope="col" className="whitespace-nowrap px-4 py-2.5 font-semibold">{k}</th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-garis-muda [&>tr:last-child]:border-b-0 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
      </table>
    </div>
  );
}

/** Keadaan kosong: sebut apa yang belum ada dan beri satu aksi. */
export function Kosong({ judul, keterangan, aksi }: { judul: string; keterangan: string; aksi?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 rounded-sedang border border-dashed border-garis-kontrol bg-kertas px-5 py-6">
      <p className="font-semibold">{judul}</p>
      <p className="text-tinta-redup">{keterangan}</p>
      {aksi}
    </div>
  );
}
