/**
 * Impor data anak dari Excel (PRD F03, langkah 4, langkah layar A4 dan A4-P).
 *
 * Berkas ini adalah SATU-SATUNYA tempat bentuk berkas impor ditentukan: nama kolom templat,
 * nama kolom pengganti yang diterima, dan aturan validasi per baris. Templat yang diunduh
 * (buatTemplatImporAnak) dan pembacanya (bacaBerkasImporAnak) memakai daftar kolom yang sama,
 * jadi templat dan pembaca tidak bisa berbeda diam-diam.
 *
 * Semua berkas dibaca DI MEMORI. Belum ada MinIO (keputusan STATUS.md 2026-12-07), jadi tidak
 * ada berkas unggahan yang disimpan ke disk atau objek penyimpanan; setelah barisnya dibaca,
 * isi berkas dibuang bersama Buffer-nya.
 *
 * Batas ukuran 5 MB dan pemeriksaan "dari isi berkas, bukan ekstensinya" mengikuti PRD bagian
 * Keamanan. Format yang diterima hanya .xlsx / .xlsm; berkas .xls lama, .csv, dan .ods ditolak
 * dengan pesan yang menyebut cara memperbaikinya.
 */
import { utils, read as bacaXlsx, write as tulisXlsx, type WorkBook } from "xlsx";
import { BATAS, POLA_NISN } from "@/lib/batas";
import { hariIni as hariIniWib } from "@/lib/tanggal";
import { TEKS } from "@/messages/id";

/* ------------------------------------------------------------------ *
 * Batas yang dipakai layanan dan diperiksa di sini
 * ------------------------------------------------------------------ */

/** PRD Keamanan: unggahan Excel paling besar 5 MB. */
export const BATAS_BYTE_EXCEL = 5 * 1024 * 1024;

/** PRD layar A4: "Satu baris satu anak, sampai 200 baris". */
export const BATAS_BARIS_IMPOR = 200;

/* ------------------------------------------------------------------ *
 * Kontrak kolom: dipakai templat, pembaca, dan layar pratinjau
 * ------------------------------------------------------------------ */

export type KunciKolomImpor =
  | "fullName"
  | "nickname"
  | "nisn"
  | "nis"
  | "birthPlace"
  | "birthDate"
  | "sex"
  | "religion"
  | "childOrder"
  | "admittedAgeGroup"
  | "admittedOn"
  | "fatherName"
  | "fatherJob"
  | "motherName"
  | "motherJob"
  | "guardianName"
  | "guardianJob"
  | "phone"
  | "addressStreet"
  | "addressVillage"
  | "addressDistrict"
  | "addressCity"
  | "addressProvince";

export interface KolomImpor {
  kunci: KunciKolomImpor;
  /** judul kolom di templat, persis seperti yang diunduh admin */
  judul: string;
  /** nama lain yang tetap diterima; dibandingkan setelah huruf kecil dan spasi dirapatkan */
  alias: readonly string[];
  wajib: boolean;
  /** isi kolom bantuan di baris pertama templat */
  bantuan: string;
  /** contoh isi di baris kedua templat */
  contoh: string;
}

/**
 * Urutan kolom templat mengikuti halaman 3 buku (identitas murid) supaya admin menyalin dari buku
 * induk tanpa mencari. Kelas TIDAK menjadi kolom berkas: kelas dipilih di layar A4 sebelum berkas
 * diunggah (layar acuan A4), dan satu impor menulis ke SATU kelas.
 */
export const KOLOM_IMPOR: readonly KolomImpor[] = [
  {
    kunci: "fullName",
    judul: "Nama lengkap",
    alias: ["nama", "nama lengkap", "nama anak"],
    wajib: true,
    bantuan: "Wajib. Nama lengkap anak sesuai buku induk.",
    contoh: "Naura Zahira",
  },
  {
    kunci: "nickname",
    judul: "Nama panggilan",
    alias: ["panggilan", "nama panggilan"],
    wajib: true,
    bantuan: "Wajib. Dipakai di narasi rapor.",
    contoh: "Naura",
  },
  {
    kunci: "birthDate",
    judul: "Tanggal lahir",
    alias: ["tgl lahir", "tanggal lahir"],
    wajib: true,
    bantuan: "Wajib. Bentuk YYYY-MM-DD, hari/bulan/tahun, atau sel bertipe tanggal.",
    contoh: "2021-04-12",
  },
  {
    kunci: "sex",
    judul: "Jenis kelamin",
    alias: ["jk", "jenis kelamin", "l/p"],
    wajib: true,
    bantuan: "Wajib. L atau P (boleh ditulis Laki-laki / Perempuan).",
    contoh: "P",
  },
  {
    kunci: "nisn",
    judul: "NISN",
    alias: ["nisn"],
    wajib: false,
    bantuan: "Boleh kosong. NISN tepat 10 angka.",
    contoh: "0091234567",
  },
  {
    kunci: "nis",
    judul: "NIS lokal",
    alias: ["nis", "nis lokal", "nomor induk"],
    wajib: false,
    bantuan: "Boleh kosong. Nomor induk dari sekolah.",
    contoh: "2026-014",
  },
  {
    kunci: "birthPlace",
    judul: "Tempat lahir",
    alias: ["tempat lahir"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Cimahi",
  },
  {
    kunci: "religion",
    judul: "Agama",
    alias: ["agama"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Islam",
  },
  {
    kunci: "childOrder",
    judul: "Anak ke-",
    alias: ["anak ke", "anak ke-", "urutan anak"],
    wajib: false,
    bantuan: "Boleh kosong. Bilangan bulat 1 sampai 20.",
    contoh: "2",
  },
  {
    kunci: "admittedAgeGroup",
    judul: "Kelompok usia masuk",
    alias: ["kelompok usia", "kelompok usia masuk"],
    wajib: false,
    bantuan: "Boleh kosong. Salah satu: 2-3, 3-4, 4-5, 5-6.",
    contoh: "4-5",
  },
  {
    kunci: "admittedOn",
    judul: "Tanggal masuk",
    alias: ["tgl masuk", "tanggal masuk"],
    wajib: false,
    bantuan: "Boleh kosong. Bentuk tanggal sama dengan tanggal lahir.",
    contoh: "2026-07-15",
  },
  {
    kunci: "fatherName",
    judul: "Nama ayah",
    alias: ["ayah", "nama ayah"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Asep Saepudin",
  },
  {
    kunci: "fatherJob",
    judul: "Pekerjaan ayah",
    alias: ["pekerjaan ayah"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Karyawan swasta",
  },
  {
    kunci: "motherName",
    judul: "Nama ibu",
    alias: ["ibu", "nama ibu"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Rina Marlina",
  },
  {
    kunci: "motherJob",
    judul: "Pekerjaan ibu",
    alias: ["pekerjaan ibu"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Ibu rumah tangga",
  },
  {
    kunci: "guardianName",
    judul: "Nama wali",
    alias: ["wali", "nama wali"],
    wajib: false,
    bantuan: "Boleh kosong. Isi bila anak diasuh wali.",
    contoh: "",
  },
  {
    kunci: "guardianJob",
    judul: "Pekerjaan wali",
    alias: ["pekerjaan wali"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "",
  },
  {
    kunci: "phone",
    judul: "Telepon",
    alias: ["no hp", "nomor hp", "telepon", "telepon/hp"],
    wajib: false,
    bantuan: "Boleh kosong. Angka, spasi, tanda hubung, dan tanda tambah.",
    contoh: "0812-3456-7890",
  },
  {
    kunci: "addressStreet",
    judul: "Alamat jalan",
    alias: ["alamat", "jalan", "alamat jalan"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Jl. Melati 12",
  },
  {
    kunci: "addressVillage",
    judul: "Kelurahan/desa",
    alias: ["kelurahan", "desa", "kelurahan/desa"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Cibabat",
  },
  {
    kunci: "addressDistrict",
    judul: "Kecamatan",
    alias: ["kecamatan"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Cimahi Utara",
  },
  {
    kunci: "addressCity",
    judul: "Kota/kabupaten",
    alias: ["kota", "kabupaten", "kota/kabupaten"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Cimahi",
  },
  {
    kunci: "addressProvince",
    judul: "Provinsi",
    alias: ["provinsi"],
    wajib: false,
    bantuan: "Boleh kosong.",
    contoh: "Jawa Barat",
  },
];

/** Judul kolom yang wajib ada di setiap berkas impor. */
export const KOLOM_WAJIB: readonly string[] = KOLOM_IMPOR.filter((k) => k.wajib).map((k) => k.judul);

/** Merapatkan judul kolom: huruf kecil, spasi berlebih dibuang, garis bawah jadi spasi. */
export function rapatkanJudul(nilai: string): string {
  return nilai
    .toLocaleLowerCase("id-ID")
    .replaceAll("_", " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Peta judul/alias -> kunci. Alias yang bertabrakan dengan judul kolom lain diabaikan. */
function petaKolom(): Map<string, KunciKolomImpor> {
  const peta = new Map<string, KunciKolomImpor>();
  for (const k of KOLOM_IMPOR) peta.set(rapatkanJudul(k.judul), k.kunci);
  for (const k of KOLOM_IMPOR) {
    for (const a of k.alias) {
      const rapat = rapatkanJudul(a);
      if (!peta.has(rapat)) peta.set(rapat, k.kunci);
    }
  }
  return peta;
}

const PETA_KOLOM = petaKolom();

/* ------------------------------------------------------------------ *
 * Templat yang bisa diunduh (layar A4)
 * ------------------------------------------------------------------ */

/**
 * Templat .xlsx berisi:
 *   baris 1  judul kolom (yang dibaca pembaca impor)
 *   baris 2  keterangan isi kolom
 *   baris 3  contoh satu anak
 *
 * Admin TIDAK perlu menghapus baris 2 dan 3. Pembaca impor mengenali dan melewati baris
 * keterangan dan baris contoh dari isinya (lihat bacaBerkasImporAnak), jadi berkas yang langsung
 * diisi mulai baris keempat tetap terbaca benar.
 */
export function buatTemplatImporAnak(): Uint8Array {
  const judul = KOLOM_IMPOR.map((k) => (k.wajib ? `${k.judul} *` : k.judul));
  const bantuan = KOLOM_IMPOR.map((k) => k.bantuan);
  const contoh = KOLOM_IMPOR.map((k) => k.contoh);
  const lembar = utils.aoa_to_sheet([judul, bantuan, contoh]);

  /* Lebar kolom mengikuti panjang isi terpanjang, dibatasi 18 sampai 42 karakter. */
  lembar["!cols"] = judul.map((h, i) => {
    const isi = [h, bantuan[i] ?? "", contoh[i] ?? ""];
    const lebar = Math.max(...isi.map((s) => s.length));
    return { wch: Math.min(42, Math.max(18, lebar + 2)) };
  });

  const buku: WorkBook = {
    SheetNames: ["Data anak"],
    Sheets: { "Data anak": lembar },
  };
  const keluaran = tulisXlsx(buku, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  return new Uint8Array(keluaran);
}

/* ------------------------------------------------------------------ *
 * Pembacaan berkas di memori
 * ------------------------------------------------------------------ */

/** Galat berkas yang membatalkan SELURUH impor (bukan per baris). */
export class GalatBerkasImpor extends Error {
  readonly pesan: string;

  constructor(pesan: string) {
    super(pesan);
    this.name = "GalatBerkasImpor";
    this.pesan = pesan;
  }
}

/** Satu alasan baris ditolak. `kolom` kosong bila masalahnya bukan di satu kolom. */
export interface GalatBaris {
  kolom: KunciKolomImpor | null;
  pesan: string;
}

/** Isi satu baris setelah dibaca; semua nilai teks sudah dirapikan, kosong = null. */
export interface BarisImpor {
  /** nomor baris di berkas Excel (1 = baris paling atas), dipakai layar pratinjau */
  baris: number;
  fullName: string | null;
  nickname: string | null;
  nisn: string | null;
  nis: string | null;
  birthPlace: string | null;
  birthDate: string | null;
  sex: "L" | "P" | null;
  religion: string | null;
  childOrder: number | null;
  admittedAgeGroup: "2-3" | "3-4" | "4-5" | "5-6" | null;
  admittedOn: string | null;
  fatherName: string | null;
  fatherJob: string | null;
  motherName: string | null;
  motherJob: string | null;
  guardianName: string | null;
  guardianJob: string | null;
  phone: string | null;
  addressStreet: string | null;
  addressVillage: string | null;
  addressDistrict: string | null;
  addressCity: string | null;
  addressProvince: string | null;
  /** galat yang membuat baris ini dilewati saat menyimpan; kosong = siap */
  galat: GalatBaris[];
}

export interface BerkasImporTerbaca {
  /** baris data yang terbaca (baris kosong tidak ikut) */
  baris: BarisImpor[];
  /** judul kolom yang tidak dikenal berkas; dicatat untuk laporan, tidak membatalkan impor */
  kolomDiabaikan: string[];
  /** judul kolom wajib yang tidak ada di berkas; tidak kosong = seluruh berkas ditolak */
  kolomHilang: string[];
}

/* ------------------------------------------------------------------ *
 * Nilai sel -> teks dan tanggal
 * ------------------------------------------------------------------ */

/**
 * Sel jadi teks rapi. Angka bulat dicetak tanpa desimal (NISN 0091234567 yang diketik sebagai
 * angka muncul sebagai 91234567 → admin diminta mengetik NISN sebagai teks; lihat pesan di
 * validasiNisn). Hasil kosong = null.
 */
function selTeks(sel: unknown): string | null {
  if (sel === null || sel === undefined) return null;
  if (typeof sel === "string") {
    const rapi = sel.replace(/\s+/g, " ").trim();
    return rapi.length > 0 ? rapi : null;
  }
  if (typeof sel === "number") {
    if (!Number.isFinite(sel)) return null;
    return Number.isInteger(sel) ? String(sel) : String(sel).replace(".", ",");
  }
  if (typeof sel === "boolean") return sel ? "YA" : "TIDAK";
  if (sel instanceof Date) {
    if (Number.isNaN(sel.getTime())) return null;
    return sel.toISOString().slice(0, 10);
  }
  return null;
}

const POLA_TANGGAL_NUMERIK = /^(\d{1,4})[-/.](\d{1,2})[-/.](\d{1,4})$/;

/**
 * Mengubah isi sel tanggal jadi 'YYYY-MM-DD'.
 *
 * Bentuk yang diterima: sel bertipe tanggal Excel, 'YYYY-MM-DD', 'DD/MM/YYYY' (kebiasaan menulis
 * Indonesia), dan 'DD-MM-YYYY'. URUTAN HARI-BULAN DIPAKAI LEBIH DULU untuk bentuk berangka
 * pendek karena berkas asal Indonesia menulis 12/03/2021 sebagai 12 Maret 2021 — layar acuan
 * A4-P juga menampilkan 12/03/2021 sebagai 12/03/2021, bukan 3 Desember.
 * Tanggal yang tidak ada di kalender (31/02/2021) menghasilkan `sebab` 'bukanTanggal'.
 */
export function bacaTanggal(sel: unknown): { nilai: string | null; sebab: "kosong" | "bukanTanggal" | null } {
  if (sel === null || sel === undefined || sel === "") return { nilai: null, sebab: "kosong" };

  if (sel instanceof Date) {
    if (Number.isNaN(sel.getTime())) return { nilai: null, sebab: "bukanTanggal" };
    /* Sel tanggal Excel disimpan sebagai UTC tengah malam; ambil bagian UTC-nya. */
    return { nilai: sel.toISOString().slice(0, 10), sebab: null };
  }

  const teks = selTeks(sel);
  if (teks === null) return { nilai: null, sebab: "kosong" };

  const cocok = POLA_TANGGAL_NUMERIK.exec(teks);
  if (!cocok) return { nilai: null, sebab: "bukanTanggal" };
  const [, a, b, c] = cocok;
  if (a === undefined || b === undefined || c === undefined) return { nilai: null, sebab: "bukanTanggal" };

  let tahun: number;
  let bulan: number;
  let hari: number;
  if (a.length === 4) {
    /* YYYY-MM-DD */
    tahun = Number(a);
    bulan = Number(b);
    hari = Number(c);
  } else if (c.length === 4) {
    /* DD/MM/YYYY (urutan Indonesia) */
    hari = Number(a);
    bulan = Number(b);
    tahun = Number(c);
  } else {
    /* Tahun dua angka: 12/03/21 */
    hari = Number(a);
    bulan = Number(b);
    tahun = 2000 + Number(c);
  }
  if (!Number.isInteger(tahun) || !Number.isInteger(bulan) || !Number.isInteger(hari)) {
    return { nilai: null, sebab: "bukanTanggal" };
  }
  if (tahun < 1900 || tahun > 2200) return { nilai: null, sebab: "bukanTanggal" };

  const tanggal = new Date(Date.UTC(tahun, bulan - 1, hari));
  const sah =
    tanggal.getUTCFullYear() === tahun && tanggal.getUTCMonth() === bulan - 1 && tanggal.getUTCDate() === hari;
  if (!sah) return { nilai: null, sebab: "bukanTanggal" };
  return { nilai: tahun.toString().padStart(4, "0") + "-" + String(bulan).padStart(2, "0") + "-" + String(hari).padStart(2, "0"), sebab: null };
}

/** Jenis kelamin dari isi sel: L/P, Laki-laki/Perempuan, lelaki, wanita. */
export function bacaJenisKelamin(sel: unknown): "L" | "P" | null {
  const teks = selTeks(sel);
  if (teks === null) return null;
  const rapat = teks.toLocaleLowerCase("id-ID").replace(/[^a-z]/g, "");
  if (rapat === "l" || rapat === "lakilaki" || rapat === "lelaki" || rapat === "pria" || rapat === "m") return "L";
  if (rapat === "p" || rapat === "perempuan" || rapat === "wanita" || rapat === "f") return "P";
  return null;
}

/** Kelompok usia 2-3, 3-4, 4-5, 5-6; menerima 4-5, 4 - 5, 45, dan 4/5. */
export function bacaKelompokUsia(sel: unknown): "2-3" | "3-4" | "4-5" | "5-6" | null {
  const teks = selTeks(sel);
  if (teks === null) return null;
  const angka = teks.match(/(\d)\D*(\d)/);
  if (!angka) return null;
  const gabung = `${angka[1]}-${angka[2]}`;
  return gabung === "2-3" || gabung === "3-4" || gabung === "4-5" || gabung === "5-6"
    ? (gabung as "2-3" | "3-4" | "4-5" | "5-6")
    : null;
}

/** Bilangan bulat 1..20 dari sel teks atau angka. */
export function bacaAnakKe(sel: unknown): number | null {
  const teks = selTeks(sel);
  if (teks === null) return null;
  const angka = Number(teks.replace(",", "."));
  if (!Number.isInteger(angka) || angka < 1 || angka > 20) return null;
  return angka;
}

/** Pola telepon yang sama dengan SkemaTambahAnak (server/layanan/anak.ts). */
const POLA_TELEPON = /^[0-9 +()-]*$/;

/* ------------------------------------------------------------------ *
 * Validasi per baris
 * ------------------------------------------------------------------ */

/**
 * Memeriksa panjang isi kolom. Mengembalikan nilai apa adanya bila lolos, atau null bila kosong
 * ATAU terlalu panjang.
 *
 * `ditolak` membedakan keduanya: pemanggil hanya menambah pesan "wajib diisi" bila nilainya
 * memang kosong. Tanpa penanda ini satu sel yang kepanjangan dilaporkan dua kali ("terlalu
 * panjang" dan "wajib diisi") dan admin bingung mana yang harus diperbaiki.
 */
function periksaPanjang(
  nilai: string | null,
  kunci: KunciKolomImpor,
  maks: number,
  galat: GalatBaris[],
): { nilai: string | null; ditolak: boolean } {
  if (nilai === null) return { nilai: null, ditolak: false };
  if (nilai.length > maks) {
    galat.push({ kolom: kunci, pesan: TEKS.imporAnak.galat.terlaluPanjang(maks) });
    return { nilai: null, ditolak: true };
  }
  return { nilai, ditolak: false };
}

/**
 * Memeriksa satu baris berkas dan mengubahnya jadi BarisImpor.
 *
 * Aturan "wajib" dan batas panjang disalin dari SkemaTambahAnak (server/layanan/anak.ts) supaya
 * baris yang lolos impor pasti lolos isian manual layar A3. Bila salah satu berubah di satu
 * tempat, ubah juga di tempat lain; tes impor membandingkan keduanya lewat penyimpanan.
 *
 * Gelar dan tanggal lahir di masa depan ikut ditolak di sini (tanggal lahir semua anak PAUD harus
 * sudah lewat; anak yang lahir hari ini boleh diisi manual).
 */
export function validasiBaris(nilai: Record<KunciKolomImpor, unknown>, baris: number, hariIni: string): BarisImpor {
  const galat: GalatBaris[] = [];
  const G = TEKS.imporAnak.galat;
  /* Judul kolom untuk pesan "wajib diisi": admin memperbaikinya di Excel, jadi harus disebut. */
  const judul = (kunci: KunciKolomImpor) => KOLOM_IMPOR.find((k) => k.kunci === kunci)?.judul ?? kunci;

  const nama = periksaPanjang(selTeks(nilai.fullName), "fullName", 120, galat);
  const fullName = nama.nilai;
  if (fullName === null && !nama.ditolak) galat.push({ kolom: "fullName", pesan: G.wajibDi(judul("fullName")) });
  else if (fullName !== null && fullName.length < 2) galat.push({ kolom: "fullName", pesan: G.namaTerlaluPendek });

  const panggilan = periksaPanjang(selTeks(nilai.nickname), "nickname", 40, galat);
  const nickname = panggilan.nilai;
  if (nickname === null && !panggilan.ditolak) galat.push({ kolom: "nickname", pesan: G.wajibDi(judul("nickname")) });

  const tanggalLahir = bacaTanggal(nilai.birthDate);
  if (tanggalLahir.sebab === "kosong") galat.push({ kolom: "birthDate", pesan: G.wajibDi(judul("birthDate")) });
  else if (tanggalLahir.sebab === "bukanTanggal") galat.push({ kolom: "birthDate", pesan: G.tanggalTidakAda });
  else if (tanggalLahir.nilai !== null && tanggalLahir.nilai > hariIni) {
    galat.push({ kolom: "birthDate", pesan: TEKS.galat.tanggalLahirMasaDepan });
  }

  const sex = bacaJenisKelamin(nilai.sex);
  if (sex === null) {
    galat.push({ kolom: "sex", pesan: selTeks(nilai.sex) === null ? G.wajibDi(judul("sex")) : G.jenisKelamin });
  }

  const nisn = periksaPanjang(selTeks(nilai.nisn), "nisn", BATAS.nisn, galat).nilai;
  /*
   * NISN harus tepat 10 angka (butir tinjauan T-034b). Baris yang NISN-nya salah ditandai di
   * pratinjau, bukan baru ditolak saat menyimpan: admin memperbaikinya di Excel, bukan menebak.
   */
  if (nisn !== null && !POLA_NISN.test(nisn)) {
    const kehilanganNol = typeof nilai.nisn === "number" && /^\d+$/.test(nisn) && nisn.length < 10;
    galat.push({ kolom: "nisn", pesan: kehilanganNol ? G.nisnHilangNolDepan : TEKS.galat.nisnTidakSah });
  }
  const nis = periksaPanjang(selTeks(nilai.nis), "nis", 30, galat).nilai;
  const birthPlace = periksaPanjang(selTeks(nilai.birthPlace), "birthPlace", 80, galat).nilai;
  const religion = periksaPanjang(selTeks(nilai.religion), "religion", 40, galat).nilai;
  const fatherName = periksaPanjang(selTeks(nilai.fatherName), "fatherName", 120, galat).nilai;
  const fatherJob = periksaPanjang(selTeks(nilai.fatherJob), "fatherJob", 80, galat).nilai;
  const motherName = periksaPanjang(selTeks(nilai.motherName), "motherName", 120, galat).nilai;
  const motherJob = periksaPanjang(selTeks(nilai.motherJob), "motherJob", 80, galat).nilai;
  const guardianName = periksaPanjang(selTeks(nilai.guardianName), "guardianName", 120, galat).nilai;
  const guardianJob = periksaPanjang(selTeks(nilai.guardianJob), "guardianJob", 80, galat).nilai;
  const phone = periksaPanjang(selTeks(nilai.phone), "phone", 30, galat).nilai;
  if (phone !== null && !POLA_TELEPON.test(phone)) galat.push({ kolom: "phone", pesan: TEKS.galat.teleponTidakSah });
  const addressStreet = periksaPanjang(selTeks(nilai.addressStreet), "addressStreet", 200, galat).nilai;
  const addressVillage = periksaPanjang(selTeks(nilai.addressVillage), "addressVillage", 120, galat).nilai;
  const addressDistrict = periksaPanjang(selTeks(nilai.addressDistrict), "addressDistrict", 120, galat).nilai;
  const addressCity = periksaPanjang(selTeks(nilai.addressCity), "addressCity", 120, galat).nilai;
  const addressProvince = periksaPanjang(selTeks(nilai.addressProvince), "addressProvince", 120, galat).nilai;

  const usiaSel = selTeks(nilai.admittedAgeGroup);
  const admittedAgeGroup = bacaKelompokUsia(nilai.admittedAgeGroup);
  if (usiaSel !== null && admittedAgeGroup === null) {
    galat.push({ kolom: "admittedAgeGroup", pesan: G.kelompokUsia });
  }

  const masukSel = nilai.admittedOn;
  const masuk = bacaTanggal(masukSel);
  if (masuk.sebab === "bukanTanggal") galat.push({ kolom: "admittedOn", pesan: G.tanggalTidakAda });

  const keSel = selTeks(nilai.childOrder);
  const childOrder = bacaAnakKe(nilai.childOrder);
  if (keSel !== null && childOrder === null) galat.push({ kolom: "childOrder", pesan: TEKS.galat.anakKeTidakSah });

  return {
    baris,
    fullName,
    nickname,
    nisn,
    nis,
    birthPlace,
    birthDate: tanggalLahir.nilai,
    sex,
    religion,
    childOrder,
    admittedAgeGroup,
    admittedOn: masuk.nilai,
    fatherName,
    fatherJob,
    motherName,
    motherJob,
    guardianName,
    guardianJob,
    phone,
    addressStreet,
    addressVillage,
    addressDistrict,
    addressCity,
    addressProvince,
    galat,
  };
}

/* ------------------------------------------------------------------ *
 * Membaca berkas yang diunggah, di memori
 * ------------------------------------------------------------------ */

/** Empat byte pertama .xlsx/.xlsm/.docx/.zip: 50 4B 03 04 ("PK\u0003\u0004"). */
const TANDA_ZIP = [0x50, 0x4b, 0x03, 0x04];

/** Cek dari ISI berkas, bukan ekstensi (PRD Keamanan). */
function tampakZip(isi: Uint8Array): boolean {
  return TANDA_ZIP.every((b, i) => isi[i] === b);
}

/**
 * Membaca berkas Excel yang diunggah dan mengubah setiap barisnya menjadi BarisImpor yang sudah
 * divalidasi. Berkas tidak pernah ditulis ke disk.
 *
 * Yang membatalkan SELURUH impor (GalatBerkasImpor):
 *   - berkas lebih dari 5 MB, kosong, atau bukan .xlsx (tanda zip tidak ada)
 *   - kolom wajib (Nama lengkap, Nama panggilan, Tanggal lahir, Jenis kelamin) tidak ditemukan
 *   - lebih dari 200 baris data (PRD layar A4)
 *   - tidak ada satu baris data pun
 *
 * Baris yang isinya salah TIDAK membatalkan impor: baris itu dikembalikan dengan `galat` terisi
 * dan dilewati saat menyimpan (PRD F02: "baris bermasalah ditandai tanpa membatalkan impor").
 */
export function bacaBerkasImporAnak(
  isi: Uint8Array,
  opsi: { hariIni?: string; batasBaris?: number } = {},
): BerkasImporTerbaca {
  /* Bawaan = tanggal WIB (butir tinjauan T-037): tanggal lahir hari ini tidak boleh ditolak. */
  const hariIni = opsi.hariIni ?? hariIniWib();
  const batasBaris = opsi.batasBaris ?? BATAS_BARIS_IMPOR;
  const G = TEKS.imporAnak.galat;

  if (isi.length === 0) throw new GalatBerkasImpor(G.berkasKosong);
  if (isi.length > BATAS_BYTE_EXCEL) throw new GalatBerkasImpor(G.berkasKebesaran);
  if (!tampakZip(isi)) throw new GalatBerkasImpor(G.bukanXlsx);

  let buku: WorkBook;
  try {
    buku = bacaXlsx(isi, { type: "array", cellDates: true, cellText: false, cellNF: false });
  } catch {
    throw new GalatBerkasImpor(G.bukanXlsx);
  }

  const namaLembar = buku.SheetNames[0];
  const lembar = namaLembar === undefined ? undefined : buku.Sheets[namaLembar];
  if (!lembar) throw new GalatBerkasImpor(G.lembarKosong);

  /*
   * SheetJS: header 1 = baris pertama lembar, nilai kosong = "" bukan undefined, baris kosong
   * tetap muncul. Semua baris dibaca sebagai array supaya nomor baris Excel bisa dilaporkan.
   */
  const barisMentah = utils.sheet_to_json<unknown[]>(lembar, {
    header: 1,
    defval: "",
    blankrows: false,
    raw: true,
  });

  const kepala = barisMentah[0];
  if (!kepala) throw new GalatBerkasImpor(G.lembarKosong);

  /* Petakan indeks kolom -> kunci. Judul tanpa tanda bintang wajib ("Nama lengkap *"). */
  const posisi: Partial<Record<KunciKolomImpor, number>> = {};
  const kolomDiabaikan: string[] = [];
  kepala.forEach((sel, indeks) => {
    const judul = selTeks(sel);
    if (judul === null) return;
    const bersih = judul.replace(/\s*\*\s*$/, "");
    const kunci = PETA_KOLOM.get(rapatkanJudul(bersih));
    if (kunci === undefined) {
      kolomDiabaikan.push(judul);
      return;
    }
    /* Kolom pertama yang cocok menang; duplikat judul diabaikan. */
    if (posisi[kunci] === undefined) posisi[kunci] = indeks;
  });

  const kolomHilang = KOLOM_IMPOR.filter((k) => k.wajib && posisi[k.kunci] === undefined).map((k) => k.judul);
  if (kolomHilang.length > 0) return { baris: [], kolomDiabaikan, kolomHilang };

  /* Baris keterangan dan baris contoh dari templat dilewati, supaya templat yang langsung diisi
     di baris keempat tetap terbaca. Dikenali dari isi, bukan dari nomor baris: baris dianggap
     baris bantuan bila SEMUA sel yang cocok sama dengan teks bantuan templat. */
  const teksBantuan = new Map<number, string>();
  for (const k of KOLOM_IMPOR) {
    const indeks = posisi[k.kunci];
    if (indeks !== undefined) teksBantuan.set(indeks, rapatkanJudul(k.bantuan));
  }

  const dataMentah = barisMentah.slice(1);
  const terpilih: { nomorBaris: number; sel: unknown[] }[] = [];
  dataMentah.forEach((sel, i) => {
    const nomorBaris = i + 2; /* baris 1 = judul */
    const terisi = sel.some((v) => selTeks(v) !== null);
    if (!terisi) return;

    /* Baris keterangan templat: setiap sel berisi teks bantuan kolomnya. */
    const semuaBantuan =
      sel.length > 0 &&
      sel.every((v, indeks) => {
        const teks = selTeks(v);
        if (teks === null) return true;
        const bantuan = teksBantuan.get(indeks);
        return bantuan === undefined || rapatkanJudul(teks).startsWith(bantuan.slice(0, 24));
      });
    if (semuaBantuan) return;

    /* Baris contoh templat: nilainya sama dengan contoh di semua kolom wajib. */
    const semuaContoh = KOLOM_IMPOR.filter((k) => k.wajib).every((k) => {
      const indeks = posisi[k.kunci];
      if (indeks === undefined) return false;
      const teks = selTeks(sel[indeks]);
      return teks !== null && teks === k.contoh;
    });
    if (semuaContoh) return;

    terpilih.push({ nomorBaris, sel });
  });

  if (terpilih.length === 0) throw new GalatBerkasImpor(G.tanpaBarisData);
  if (terpilih.length > batasBaris) throw new GalatBerkasImpor(G.barisKelebihan(batasBaris, terpilih.length));

  const hasil = terpilih.map(({ nomorBaris, sel }) => {
    const nilai = {} as Record<KunciKolomImpor, unknown>;
    for (const k of KOLOM_IMPOR) {
      const indeks = posisi[k.kunci];
      nilai[k.kunci] = indeks === undefined ? null : (sel[indeks] ?? null);
    }
    return validasiBaris(nilai, nomorBaris, hariIni);
  });

  return { baris: hasil, kolomDiabaikan, kolomHilang: [] };
}

/**
 * Baris yang lolos validasi. Empat kolom wajib F03 dijamin terisi di sini, jadi lapisan
 * penyimpanan tidak perlu memeriksa null lagi dan tidak bisa lupa memeriksanya.
 */
export type BarisImporSiap = BarisImpor & {
  fullName: string;
  nickname: string;
  birthDate: string;
  sex: "L" | "P";
};

/**
 * Baris yang siap disimpan (tidak punya galat).
 *
 * Penyaringnya memeriksa ulang keempat kolom wajib, bukan hanya `galat.length === 0`: penjaga
 * yang sama menutup jalur bila validasiBaris suatu saat lupa menandai satu kolom wajib, dan
 * memberi TypeScript bukti bahwa nilainya tidak null.
 */
export function barisSiap(baris: readonly BarisImpor[]): BarisImporSiap[] {
  return baris.filter(
    (b): b is BarisImporSiap =>
      b.galat.length === 0 && b.fullName !== null && b.nickname !== null && b.birthDate !== null && b.sex !== null,
  );
}

/** Baris yang dilewati, lengkap dengan alasannya (untuk pratinjau dan laporan unduhan). */
export function barisBermasalah(baris: readonly BarisImpor[]): BarisImpor[] {
  return baris.filter((b) => b.galat.length > 0);
}
