/**
 * Batas panjang isian: SATU sumber untuk server (Zod) dan layar (maxLength).
 *
 * Permintaan pemilik produk 8 Des 2026 (butir tinjauan T-031): setiap kolom isian punya batas
 * panjang maksimal, dan pengguna sudah tertahan saat mengetik, bukan baru ditolak setelah menekan
 * simpan. Karena itu angka batas TIDAK boleh ditulis ulang di skema Zod atau di `maxLength`:
 * keduanya mengimpor objek ini. Kalau batas berubah, ubah di sini saja.
 *
 * ATURAN: nilai di sini SAMA PERSIS dengan batas Zod yang berlaku sebelum T-031. Butir T-031
 * melarang mengubah panjang kolom database, dan kolom-kolom ini memang `text` tanpa batas
 * (lihat db/schema.ts); batas di sini murni aturan masukan aplikasi.
 *
 * Penamaan mengikuti nama bidang di formulir (bahasa Indonesia), bukan nama kolom database.
 * Bila dua formulir memakai batas yang sama untuk hal yang sama (mis. nama orang tua dan wali),
 * tetap dibuat satu kunci yang jelas, dan kunci lain boleh menunjuk angka yang sama.
 */
export const BATAS = {
  /* ---------------------------------------------------------------- *
   * Anak dan identitasnya (PRD F03, layar A3)
   * ---------------------------------------------------------------- */
  /** nama lengkap anak */
  namaAnak: 120,
  /** nama panggilan; lebih pendek karena dipakai di judul kolom dan sapaan */
  panggilanAnak: 40,
  /**
   * NISN = tepat 10 angka (butir tinjauan T-034). Batas panjangnya sama dengan panjang NISN
   * yang sah, supaya layar berhenti menerima ketikan pada 10 karakter dan tidak ada angka
   * tambahan yang lolos ke server.
   */
  nisn: 10,
  /** NIS lokal lembaga */
  nis: 30,
  tempatLahir: 80,
  agama: 40,
  /** nama ayah, ibu, atau wali (satu angka, tiga bidang) */
  namaOrangTua: 120,
  /** pekerjaan ayah, ibu, atau wali */
  pekerjaanOrangTua: 80,
  alamatJalan: 200,
  kelurahan: 120,
  kecamatan: 120,
  kota: 120,
  provinsi: 120,
  telepon: 30,

  /* ---------------------------------------------------------------- *
   * Kelas dan tahun ajaran (layar A1, A2, A6)
   * ---------------------------------------------------------------- */
  namaKelas: 60,
  /** "2026/2027" */
  namaTahunAjaran: 20,

  /* ---------------------------------------------------------------- *
   * Lembaga (aktivasi M6, pengaturan A7)
   * ---------------------------------------------------------------- */
  namaLembaga: 120,
  namaKepala: 120,
  /**
   * NPSN = tepat 8 angka (keputusan pemilik produk 2026-12-08, butir A7). Sama seperti NISN,
   * batas panjangnya dibuat sama dengan panjang NPSN yang sah supaya layar berhenti menerima
   * ketikan pada 8 karakter. Sebelumnya 20 karena belum ada aturan bentuknya.
   */
  npsn: 8,
  /** batas refleksi orang tua, dalam hari sesudah rapor terbit (1 sampai 30) */
  batasRefleksi: 30,
  /**
   * Panjang ketikan bidang batas refleksi. Bidangnya memakai type="number", yang di peramban
   * mengabaikan maxLength, tetapi cek:desain (T-031) menuntut setiap Bidang punya batas panjang:
   * dua digit cukup untuk 1 sampai 30, jadi angka yang lebih panjang tidak pernah ditampilkan.
   */
  batasRefleksiDigit: 2,

  /* ---------------------------------------------------------------- *
   * Akun, undangan, dan token
   * ---------------------------------------------------------------- */
  /** batas praktis alamat email (RFC 5321: 254) */
  email: 254,
  /**
   * Kata sandi. Panjang minimum 8 diatur skemanya masing-masing; yang di sini hanya batas atas.
   * 200 adalah batas yang sudah berlaku di Zod sebelum T-031, sengaja jauh di atas 128 supaya
   * kata sandi hasil pengelola kata sandi (frase panjang) tidak ikut terpotong.
   */
  sandi: 200,
  /** kode token akses: 12 karakter + tanda hubung */
  kodeToken: 14,
  /** nama calon PAUD di token yang belum diaktifkan */
  calonLembaga: 120,
  /** catatan bebas pada perubahan kuota */
  catatan: 200,
  /** nama berkas unggahan (hanya ditampilkan) */
  namaBerkas: 255,
  /**
   * ID rujukan dari klien (UUID 36 karakter, atau id Better Auth). Dibatasi supaya string tak
   * terbatas tidak bisa dikirim ke query database.
   */
  id: 64,

  /* ---------------------------------------------------------------- *
   * Kumpulan baris
   * ---------------------------------------------------------------- */
  /** PRD layar A4: "Satu baris satu anak, sampai 200 baris" */
  barisImpor: 200,
  /**
   * Ceklis TP (Rancangan L05-1, layar G3): jumlah sel satu kiriman. Antrean tanpa sinyal
   * mengirim perubahan yang menumpuk, jadi batas ini menjaga satu permintaan tetap ringan;
   * lebih dari ini ditolak VALIDATION dan sisa sel dikirim pada kiriman berikutnya.
   */
  selCeklisPerKirim: 200,

  /* ---------------------------------------------------------------- *
   * Data semester (G2-D, Rancangan L06-1)
   * ---------------------------------------------------------------- */
  /** angka ukuran badan yang diketik: "9999,9" = 6 karakter, satu cadangan */
  angkaUkuran: 7,
  /** hari tidak hadir 0 sampai 366 = 3 angka */
  hari: 3,
} as const;

export type NamaBatas = keyof typeof BATAS;

/**
 * Bentuk NISN yang sah: tepat 10 angka. Dipakai bersama oleh skema Zod isian anak
 * (server/layanan/anak.ts), skema baris impor (server/layanan/impor.ts), pemeriksa baris
 * Excel (lib/impor/anak.ts), dan layar A3, supaya keempatnya tidak bisa berbeda diam-diam.
 *
 * Bidang NISN boleh dikosongkan (butir identitas halaman 3), jadi pemanggil memeriksa
 * "kosong ATAU cocok pola ini"; pola di sini hanya untuk isian yang terisi.
 */
export const POLA_NISN = /^\d{10}$/;

/**
 * Bentuk NPSN yang sah: tepat 8 angka. Sama seperti POLA_NISN: dipakai bersama oleh skema Zod
 * aktivasi M6 (server/layanan/token.ts), skema A7 (server/layanan/lembaga.ts), dan kedua layarnya,
 * supaya aturannya tidak bisa berbeda diam-diam.
 *
 * NPSN boleh dikosongkan (lembaga baru kadang belum punya), jadi pemanggil memeriksa
 * "kosong ATAU cocok pola ini"; pola di sini hanya untuk isian yang terisi.
 */
export const POLA_NPSN = /^\d{8}$/;
