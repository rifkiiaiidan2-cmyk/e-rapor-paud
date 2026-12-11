/**
 * Semua teks antarmuka dan pesan galat berbahasa Indonesia, satu tempat (AGENTS.md aturan 10,
 * DESIGN.md bagian 9). Halaman dan server action mengambil teks dari sini, tidak menulis
 * kalimat sendiri.
 *
 * Aturan penulisan: kalimat aktif, galat menyebut sebab dan cara memperbaikinya,
 * tombol menyebut hasilnya. Huruf kapital hanya di awal kalimat.
 */
export const TEKS = {
  /**
   * Teks bersama seluruh layar (bukan milik satu halaman). Penghitung sisa karakter dipakai
   * setiap bidang ber-batas panjang lewat components/ui/Formulir.tsx (T-031).
   */
  umum: {
    sisaKarakter: (sisa: number) => `Sisa ${sisa} karakter.`,
    batasKarakterHabis: "Batas panjang kolom ini sudah tercapai. Hapus beberapa karakter untuk menulis lagi.",
  },
  galat: {
    belumMasuk: "Anda belum masuk. Masuk dulu untuk melanjutkan.",
    tanpaLembaga: "Sesi ini belum terhubung ke lembaga mana pun. Pilih lembaga lalu coba lagi.",
    lembagaLain: "Data ini milik lembaga lain. Hanya data lembaga Anda yang bisa dibuka.",
    bukanPengelola: "Hanya pengelola platform yang boleh melakukan ini.",
    peranTidakBerhak: "Peran Anda tidak berhak melakukan ini di lembaga ini.",
    tanpaKelas: "Kelas belum dipilih. Buka kelas yang Anda ampu lalu coba lagi.",
    bukanKelasAnda: "Kelas ini bukan kelas yang ditugaskan kepada Anda.",
    bukanAnakKelasAnda: "Anak ini tidak ada di kelas yang ditugaskan kepada Anda.",
    bukanAnakLembagaIni: "Data anak ini tidak ada di lembaga Anda.",
    khususOrangTua: "Halaman ini hanya bisa dibuka orang tua lewat tautan dan PIN.",
    tokenKodeSalah: "Token tidak dikenali. Periksa kembali 12 karakter pada kartu token Anda.",
    tokenSudahDipakai: "Token ini sudah dipakai mengaktifkan lembaga lain. Setiap token hanya berlaku sekali.",
    tokenDibatalkan: "Token ini sudah dibatalkan. Hubungi penjual map untuk mendapat token baru.",
    tokenKosong: "Kode token wajib diisi 12 karakter.",
    kuotaTidakSah: "Kuota harus bilangan bulat lebih dari 0, sesuai jumlah map yang dibeli.",
    tokenTidakAda: "Token tidak ditemukan.",
    tokenBukanBaru: "Hanya token berstatus baru yang bisa dibatalkan.",
    kuotaTokenBelumAktif: "Kuota hanya bisa ditambah pada token yang sudah diaktifkan lembaga.",
    emailSudahDipakai: "Email ini sudah terdaftar. Masuk dengan email itu, atau pakai email lain.",
    undanganSudahAda: "Sudah ada undangan aktif untuk email ini di lembaga Anda.",
    undanganTidakAda: "Undangan tidak ditemukan atau sudah dipakai.",
    undanganKedaluwarsa: "Undangan ini sudah lewat 7 hari. Minta admin mengirim undangan baru.",
    /* Layar masuk dan aktivasi */
    kataSandiSalah: "Email atau kata sandi belum cocok. Periksa huruf besar-kecilnya lalu coba lagi.",
    kataSandiPendek: "Kata sandi paling sedikit 8 karakter.",
    emailBelumBenar: "Alamat email belum benar. Tulis seperti nama@sekolah.sch.id.",
    namaBelumBenar: "Nama paling sedikit 2 huruf.",
    setujuBelumDicentang: "Centang persetujuan pemrosesan data dulu sebelum melanjutkan.",
    serverTidakMenjawab: "Server tidak menjawab. Periksa sambungan internet lalu coba lagi.",
    sesiHabis: "Sesi Anda sudah berakhir. Masuk lagi untuk melanjutkan.",
    dataAktivasiHilang: "Isian data PAUD tidak ada di perangkat ini. Mulai lagi dari kode token.",
    undanganEmailLain: "Undangan ini untuk alamat email lain. Masuk dengan email yang diundang.",
    akunSudahAda: "Email ini sudah punya akun. Masuk dulu, lalu buka lagi tautan undangan ini.",
    masukOtomatisGagal: "Lembaga sudah aktif, tetapi masuk otomatis gagal. Masuk lewat halaman Masuk dengan email dan kata sandi yang baru dibuat.",
    terlaluSering: "Terlalu banyak percobaan masuk dari jaringan ini. Tunggu 10 menit lalu coba lagi.",
    /* Tahun ajaran, kelas, dan anak (langkah 4) */
    kelasLembagaLain: "Kelas ini tidak ada di lembaga Anda. Buka menu Kelas dan anak untuk memilih kelas Anda.",
    tahunAjaranGanda: (nama: string) => `Tahun ajaran ${nama} sudah ada di lembaga ini. Pakai nama lain, misalnya 2027/2028.`,
    tahunAjaranTidakAda: "Tahun ajaran tidak ditemukan di lembaga Anda.",
    semesterAktifTidakSah: "Semester harus Semester I atau Semester II.",
    tahunAjaranPunyaKelas: (nama: string) =>
      `Tahun ajaran ${nama} sudah punya kelas, jadi tidak bisa dihapus. Hapus kelasnya dulu bila memang salah buat.`,
    tanggalTahunAjaranSalah: "Tanggal selesai harus setelah tanggal mulai.",
    tanggalTidakSah: "Tanggal belum benar. Tulis dengan bentuk tahun-bulan-hari, misalnya 2019-08-17.",
    tanggalLahirMasaDepan: "Tanggal lahir tidak boleh setelah hari ini.",
    nisnPanjang: "NISN paling panjang 10 angka.",
    /* Butir tinjauan T-034b: NISN yang sah selalu 10 angka, tanpa huruf atau tanda hubung. */
    nisnTidakSah: "NISN harus 10 angka. Tulis angkanya saja, tanpa spasi atau tanda hubung.",
    /* Keputusan pemilik produk 2026-12-08 (A7): NPSN opsional, tetapi bila diisi tepat 8 angka. */
    npsnTidakSah: "NPSN harus 8 angka. Tulis angkanya saja, tanpa spasi atau tanda hubung.",
    anakKeTidakSah: "Anak ke- harus bilangan bulat 1 sampai 20.",
    teleponTidakSah: "Nomor telepon hanya boleh angka, spasi, tanda hubung, dan tanda tambah.",
    statusAnakTidakSah: "Keadaan anak hanya aktif, keluar, atau lulus.",
    versiKurikulumTidakAda: "Versi kurikulum tidak ditemukan. Pilih versi yang ada di daftar template kurikulum.",
    kelasGanda: (nama: string) => `Kelas ${nama} sudah ada di tahun ajaran ini. Pakai nama lain, misalnya Kelompok B 2.`,
    kelasTidakAda: "Kelas tidak ditemukan di tahun ajaran ini.",
    waliKelasBukanAnggota: "Guru yang dipilih bukan anggota lembaga ini. Undang guru itu dulu lewat menu Kelas dan anak.",
    waliKelasSudahAda: (kelas: string) =>
      `Kelas ${kelas} sudah punya guru kelas. Pilih "Guru pendamping" untuk guru ini, atau ganti guru kelasnya lewat tombol Atur guru kelas di kelas itu.`,
    anakTidakAda: "Data anak tidak ditemukan di lembaga Anda.",
    anakSudahDihapus: "Anak ini sudah dihapus sebelumnya. Muat ulang daftar anak.",
    raporSudahDicetak:
      "Rapor anak ini sudah pernah dicetak, jadi datanya tidak bisa dihapus. Tandai anak keluar atau lulus; kuotanya tetap terpakai.",
    /** Dipakai aksi tambah anak (satu anak) dan impor Excel (banyak baris). */
    kuotaPenuh: (sisa: number, diminta = 1) =>
      sisa <= 0
        ? "Kuota anak sudah habis, jadi anak baru belum bisa ditambahkan. Rapor anak yang sudah terdaftar tetap bisa diisi dan dicetak. Hubungi penjual map untuk menambah kuota."
        : `Sisa kuota ${sisa} anak, sedangkan ${diminta} anak ingin ditambahkan. Kurangi jumlahnya, atau hubungi penjual map untuk menambah kuota.`,
    kuotaBelumAktif: "Lembaga ini belum punya token aktif, jadi belum bisa menambah anak. Aktifkan token lebih dulu.",
    anakTidakDiKelas: "Anak ini tidak terdaftar di kelas itu pada tahun ajaran ini.",
    /* Ceklis TP (langkah 5, layar G1 sampai G3; Rancangan L05-1) */
    selCeklisKosong: "Belum ada sel ceklis yang dikirim. Pilih nilai KM, SM, atau K dulu.",
    selCeklisTerlaluBanyak: (batas: number) =>
      `Satu kiriman paling banyak ${batas} sel ceklis. Kirim ulang sisanya setelah ini.`,
    semesterBukanTahunAjaranKelas:
      "Semester itu bukan semester tahun ajaran kelas ini. Muat ulang layar lalu pilih semester yang benar.",
    semesterCeklisTidakAda: "Semester itu tidak ada di lembaga Anda. Muat ulang layar lalu coba lagi.",
    subelemenCeklisTidakAda:
      "Sub-elemen itu tidak ada di kurikulum tahun ajaran kelas ini. Muat ulang layar lalu coba lagi.",
    levelCeklisTidakSah: "Nilai ceklis hanya KM, SM, atau K.",
    bidangIsianTidakSah: "Bidang isian data semester tidak dikenal.",
    ratingTumbuhTidakSah: "Nilai tumbuh kembang hanya K, C, atau B.",
    butirTumbuhTidakAda: "Butir tumbuh kembang tidak dikenal.",
    isianSemesterKosong: "Belum ada isian data semester yang dikirim.",
    isianSemesterTerlaluBanyak: (batas: number) => `Terlalu banyak isian sekaligus. Paling banyak ${batas} per kirim.`,
    waktuCeklisTidakSah: "Waktu simpan ceklis belum benar. Muat ulang layar lalu coba lagi.",
  },
  token: {
    berhasilDibuat: "Token dibuat. Berikan kode ini kepada PAUD bersama map rapor.",
    berhasilDibatalkan: "Token dibatalkan dan tidak bisa diaktifkan lagi.",
    kuotaDitambah: "Kuota bertambah.",
    aktivasiBerhasil: "Lembaga aktif. Anda masuk sebagai admin lembaga dan kepala satuan.",
  },
  undangan: {
    berhasilDibuat: "Undangan dibuat dan berlaku 7 hari.",
    berhasilDiterima: "Anda bergabung sebagai guru di lembaga ini.",
  },
  /* Layar langkah 4: A1 Kelas dan anak, A6 Tahun ajaran baru, A2 Detail kelas, A5 Undang guru */
  kelasAnak: {
    judul: "Kelas dan anak",
    /*
     * Kalimat di bawah judul A1. Sejak Rancangan L05-2 semester DIPILIH admin, bukan dihitung dari
     * tanggal, jadi tanggal selesai semester tidak lagi disebut di sini: yang penting semester mana
     * yang dibuka, dan itu tampil di sebelah tombol Pindah semester.
     */
    sub: (tahunAjaran: string, semester: string) => `Tahun ajaran ${tahunAjaran}. ${semester} sedang berjalan.`,
    subTanpaTahun: "Belum ada tahun ajaran. Buat tahun ajaran dulu, lalu kelasnya.",
    labelTahunAjaran: "Tahun ajaran",
    tahunBerjalan: (nama: string) => `${nama} (berjalan)`,
    tombolTampilkanTahun: "Tampilkan tahun ajaran ini",
    kuotaJudul: "Kuota anak dari token",
    kuota: (terpakai: number, total: number, sisa: number) =>
      `${terpakai} dari ${total} anak terpakai · sisa ${sisa}`,
    kuotaPenuh: (total: number) =>
      `Kuota habis: ${total} dari ${total} anak terpakai. Hubungi penjual map untuk menambah kuota.`,
    kuotaBelumAktif: "Belum ada token aktif, jadi jumlah anak belum dihitung dari kuota.",
    jumlahAnakTersebar: (jumlah: number) => (jumlah === 1 ? "1 anak sudah masuk kelas." : `${jumlah} anak sudah masuk kelas.`),
    tombolTambahKelas: "Tambah kelas",
    tombolTahunAjaranBaru: "Tahun ajaran baru",
    tombolNaikKelompok: "Naik kelompok",
    /* Butir tinjauan T-044: kalimat lama menyebut impor belum selesai, padahal A4 sudah ada. */
    naikKelompokBelumSiap:
      "Naik kelompok tersedia sebelum tahun ajaran 2027/2028. Sampai itu, tambahkan anak ke kelas tahun ajaran baru satu per satu atau lewat impor.",
    kolom: { kelas: "Kelas", kelompokUsia: "Kelompok usia", guru: "Guru", anak: "Anak", kemajuan: "Kemajuan rapor" },
    kelompokUsia: (mulai: string, selesai: string) => `${mulai} sampai ${selesai} tahun`,
    anakRingkas: (jumlah: number, guru: string) => (jumlah === 1 ? `1 anak · ${guru}` : `${jumlah} anak · ${guru}`),
    anakRingkasTanpaGuru: (jumlah: number) =>
      jumlah === 0 ? "Belum ada guru dan anak" : jumlah === 1 ? "1 anak · belum ada guru" : `${jumlah} anak · belum ada guru`,
    belumAdaGuru: "Belum ada guru",
    belumAdaAnak: "Belum ada anak",
    /** Kolom Kemajuan rapor: tabel reports baru ada di langkah 5, jadi belum ada angkanya. */
    belumAdaRapor: "Belum ada rapor",
    /*
     * Tombol Pindah semester di A1 (Rancangan L05-2): admin dan kepala satuan memilih semester
     * yang dibuka semua guru. Semester PAUD tidak punya tanggal pasti, jadi pilihannya manual.
     */
    pindahSemester: {
      judul: (tahunAjaran: string) => `Pindah semester ${tahunAjaran}`,
      /** nama semester tanpa tahun ajaran, untuk kalimat konfirmasi */
      nama: (nomor: 1 | 2) => (nomor === 1 ? "Semester I" : "Semester II"),
      /** label tombol dan tombol utama dialog; menyebut tujuannya, bukan "Ubah" */
      label: (nomor: 1 | 2) => (nomor === 1 ? "Kembali ke Semester I" : "Pindah ke Semester II"),
      keterangan: (dari: string, ke: string, tahunAjaran: string) =>
        `Semua guru akan membuka ${ke} ${tahunAjaran} saat mengisi ceklis. Isian ${dari} tetap tersimpan dan masih bisa diubah.`,
      batal: "Batal",
      /** kaki layar A1: semester yang sedang dibuka, di sebelah tombol */
      keteranganSingkat: (semester: string) => `${semester} sedang dibuka di ceklis`,
    },
    kelasKosong: "Belum ada kelas di tahun ajaran ini",
    kelasKosongKet: "Buat kelas pertama, misalnya Kelompok A dan Kelompok B, beserta kelompok usianya.",
    hpCatatan:
      "Pengelolaan data berat (impor, tabel) dirancang untuk laptop; HP cukup untuk melihat dan menambah satu anak.",
    hpAnakRingkas: (tahunAjaran: string, jumlah: number) =>
      jumlah === 1 ? `${tahunAjaran} · 1 anak` : `${tahunAjaran} · ${jumlah} anak`,
  },
  buatKelas: {
    judul: (tahun: string) => `Buat kelas di ${tahun}`,
    keterangan: "Kelas dikelompokkan menurut usia. Satu anak satu kelas per tahun ajaran.",
    labelNama: "Nama kelas",
    bantuanNama: "Nama yang tampil di rapor dan di daftar anak, misalnya Kelompok A.",
    labelUsia: "Kelompok usia",
    tombolBatal: "Batal",
    tombolBuat: (nama: string) => (nama ? `Buat kelas ${nama}` : "Buat kelas ini"),
    galat: {
      namaKosong: "Isi nama kelas dulu, misalnya Kelompok A.",
    },
  },
  tahunAjaranBaru: {
    judul: "Tahun ajaran baru",
    sub: "Dua semester. Anak yang sudah terdaftar tidak memakai kuota lagi.",
    kelompokTahun: "Tahun ajaran",
    labelNama: "Nama",
    bantuanNama: "Tahun ajaran, misalnya 2027/2028.",
    kelompokSemesterI: "Semester I (Ganjil)",
    kelompokSemesterII: "Semester II (Genap)",
    kelompokKerangka: "Kerangka rapor",
    labelMulai: "Mulai",
    labelSelesai: "Selesai",
    labelTemplate: "Template kurikulum",
    bantuanTemplate: "Ditetapkan tim e-Rapor. Rapor yang sudah terbit tetap memakai versi lamanya.",
    tanpaTemplate: "Belum ada template kurikulum. Hubungi pengelola platform sebelum membuat tahun ajaran.",
    tombolBatal: "Batal",
    /** Selama nama belum diisi, tombolnya menyebut hasilnya tanpa mengulang judul layar. */
    tombolBuat: (nama: string) => (nama ? `Buat tahun ajaran ${nama}` : "Buat tahun ajaran ini"),
    berhasil: (nama: string) => `Tahun ajaran ${nama} dibuat beserta dua semesternya. Sekarang buat kelasnya.`,
    catatanSalin:
      "Setelah dibuat, kelasnya belum bisa disalin dari tahun sebelumnya. Buat tiap kelas di layar Kelas dan anak; pertanyaan penyalinan menyusul.",
    galat: {
      namaPendek: "Nama tahun ajaran paling sedikit 4 karakter, misalnya 2027/2028.",
      mulaiKosong: "Isi tanggal mulai semester ini.",
      selesaiKosong: "Isi tanggal selesai semester ini.",
      urutanSalah: "Tanggal selesai harus setelah tanggal mulai.",
      semesterTumpangTindih: "Semester I harus selesai sebelum Semester II mulai.",
      diLuarTahun: "Semester harus berada di dalam rentang tahun ajaran.",
    },
  },
  detailKelas: {
    remahKelasAnak: "Kelas dan anak",
    sub: (usia: string, jumlahAnak: number, guru: string) =>
      `${usia} · ${jumlahAnak === 1 ? "1 anak" : `${jumlahAnak} anak`} · guru ${guru}`,
    subTanpaGuru: (usia: string, jumlahAnak: number) =>
      `${usia} · ${jumlahAnak === 1 ? "1 anak" : `${jumlahAnak} anak`} · belum ada guru`,
    guruKelas: "Guru kelas",
    guruPendamping: (jumlah: number) => (jumlah === 1 ? "1 guru pendamping" : `${jumlah} guru pendamping`),
    belumAdaWali: "Belum ada wali kelas. Undang atau tugaskan guru lewat tombol di kanan.",
    belumAdaPendamping: "Belum ada guru pendamping.",
    pasfoto: "Pasfoto",
    tombolUbah: "Ubah",
    kembaliKeKelasAnak: "Kembali ke Kelas dan anak",
    tombolUndang: "Undang guru pendamping",
    /* T-026: menugaskan guru yang SUDAH anggota lembaga, tanpa lewat undangan. */
    tombolAturGuru: "Atur guru kelas",
    tombolImpor: "Impor dari Excel",
    tombolTambahAnak: "Tambah anak",
    kolom: {
      nama: "Nama lengkap",
      panggilan: "Panggilan",
      tanggalLahir: "Tanggal lahir",
      orangTua: "Orang tua",
      identitas: "Identitas",
      ubah: "Ubah",
    },
    identitasLengkap: "Lengkap",
    identitasKurang: (bagian: string) => `${bagian} belum ada`,
    ubahNama: (nama: string) => `Ubah data ${nama}`,
    anakKosong: "Belum ada anak di kelas ini",
    anakKosongKet: "Impor dari Excel atau tambah satu per satu. Setiap anak memakai satu kuota.",
    catatanIdentitas:
      "Identitas yang belum lengkap tidak menahan rapor, tetapi halaman 3 cetak akan kosong di bagian itu.",
    hpCatatan: "Menyiapkan berkas Excel lebih nyaman di laptop. Impor dari HP tetap bisa lewat tombol Impor di kelas ini.",
  },
  /* Layar A3 Identitas murid (resep DESIGN.md 7.9) */
  identitasAnak: {
    remahKelasAnak: "Kelas dan anak",
    /** sub kepala layar: kelas tempat layar ini dibuka dan tahun ajarannya */
    sub: (kelas: string, tahunAjaran: string) => `${kelas} · tahun ajaran ${tahunAjaran}`,
    kelompokIdentitas: "Identitas anak",
    kelompokKependudukan: "Data kependudukan",
    kelompokMasuk: "Masuk PAUD",
    kelompokOrangTua: "Orang tua dan wali",
    kelompokAlamat: "Alamat",
    kelompokPasfoto: "Pasfoto",
    labelNama: "Nama lengkap",
    bantuanNama: "Sesuai akta atau buku induk. Tercetak di halaman 3 rapor.",
    labelPanggilan: "Nama panggilan",
    bantuanPanggilan: "Dipakai di narasi rapor, misalnya Naura.",
    labelTanggalLahir: "Tanggal lahir",
    bantuanTanggalLahir: "Dipakai juga sebagai PIN awal tautan orang tua.",
    labelJenisKelamin: "Jenis kelamin",
    jenisLaki: "Laki-laki",
    jenisPerempuan: "Perempuan",
    labelNisn: "NISN",
    bantuanNisn: "10 angka. Kosongkan bila belum ada.",
    labelNis: "NIS lembaga",
    bantuanNis: "Nomor induk dari lembaga sendiri. Kosongkan bila tidak dipakai.",
    labelTempatLahir: "Tempat lahir",
    labelAgama: "Agama",
    labelAnakKe: "Anak ke-",
    bantuanAnakKe: "Urutan anak dalam keluarga, 1 sampai 20.",
    labelKelompokUsia: "Kelompok usia saat masuk",
    bantuanKelompokUsia: "Kelompok usia ketika pertama masuk, bukan kelasnya sekarang.",
    labelTanggalMasuk: "Tanggal masuk",
    labelNamaAyah: "Nama ayah",
    labelPekerjaanAyah: "Pekerjaan ayah",
    labelNamaIbu: "Nama ibu",
    labelPekerjaanIbu: "Pekerjaan ibu",
    labelNamaWali: "Nama wali",
    bantuanWali: "Diisi bila anak diasuh wali, bukan orang tua.",
    labelPekerjaanWali: "Pekerjaan wali",
    labelTelepon: "Nomor telepon",
    bantuanTelepon: "Nomor yang bisa dihubungi, misalnya 0812-3456-7890.",
    labelJalan: "Jalan dan nomor",
    labelKelurahan: "Kelurahan",
    labelKecamatan: "Kecamatan",
    labelKota: "Kota atau kabupaten",
    labelProvinsi: "Provinsi",
    catatanPasfoto:
      "Pasfoto menyusul: penyimpanan berkas ditunda, jadi belum bisa diunggah dari layar ini. Halaman 3 tetap tercetak dengan kotak pasfoto kosong.",
    catatanIdentitas:
      "Butir yang dikosongkan tidak tercetak di halaman 3 rapor. Identitas yang belum lengkap tidak menahan rapor.",
    tombolSimpan: (panggilan: string) => (panggilan ? `Simpan identitas ${panggilan}` : "Simpan identitas anak"),
    tombolBatal: "Batal",
    berhasil: (panggilan: string) => `Identitas ${panggilan} tersimpan.`,
    galat: {
      namaPendek: "Nama lengkap paling sedikit 2 huruf.",
      panggilanKosong: "Isi nama panggilan anak, misalnya Naura.",
      tanggalLahirKosong: "Isi tanggal lahir anak.",
      tanggalMasukSalah: "Tanggal masuk harus tanggal yang ada di kalender, misalnya 15/07/2026.",
      /** daftar galat di atas formulir; tiap butir menautkan bidangnya (DESIGN.md 7.9) */
      ringkas: (jumlah: number) => (jumlah === 1 ? "1 isian perlu diperbaiki:" : `${jumlah} isian perlu diperbaiki:`),
    },
  },
  /* Layar G3 Ceklis per TP (resep DESIGN.md 7.3, Rancangan L05-3) */
  ceklisPerTp: {
    remah: "Ceklis per TP",
    judulTanpaKelas: "Ceklis per TP",
    /**
     * Pengalih /kelas/ceklis untuk guru yang belum ditugaskan ke kelas mana pun. Nada kalimatnya
     * mengajak bertindak dan menyebut siapa yang bisa memperbaiki (DESIGN.md bagian 9).
     */
    tanpaKelas: "Anda belum ditugaskan ke kelas",
    tanpaKelasKet: "Minta admin menambahkan Anda di detail kelas.",
    /** judul kepala laptop: teks TP itu sendiri */
    labelTp: "Tujuan pembelajaran",
    /** kepala tabel laptop: kolom nama anak, lalu tiga tingkat (istilah tetap DESIGN.md 9) */
    kolom: { anak: "Anak", KM: "KM", SM: "SM", K: "K" },
    labelSemester: "Semester",
    /** label satu TP di pilihan datar: kode sub-elemen, kode TP, judul, lalu sisa yang kosong */
    pilihanTp: (kodeSub: string, kodeTp: string, judul: string, kosong: number) =>
      `${kodeSub} ${kodeTp}. ${judul}${kosong > 0 ? ` (${kosong} kosong)` : ""}`,
    /** judul TP dipotong supaya pilihan tidak melebar; 60 karakter seperti rancangan */
    potongJudul: (judul: string) => (judul.length > 60 ? `${judul.slice(0, 60)}…` : judul),
    /** sub kepala laptop: elemen · sub-elemen · TP i dari n */
    sub: (elemen: string, subelemen: string, posisi: number, total: number) =>
      `${elemen} · ${subelemen} · TP ${posisi} dari ${total}`,
    /** sub kepala HP: elemen · sub-elemen (nomor TP sudah jadi judulnya) */
    subHp: (elemen: string, subelemen: string) => `${elemen} · ${subelemen}`,
    posisi: (posisi: number, total: number) => `TP ${posisi} dari ${total}`,
    terisi: (terisi: number, jumlah: number) => `${terisi} dari ${jumlah} anak terisi`,
    tombolSebelumnya: "TP sebelumnya",
    tombolBerikutnya: "TP berikutnya",
    /** tombol utama di TP terakhir: menutup pengisian dan kembali ke pilihan TP */
    tombolSelesai: "Selesai",
    /**
     * Kurikulum tahun ajaran ini tanpa TP sama sekali (butir tinjauan T-052): versi kurikulum yang
     * belum diimpor isinya, atau impor yang gagal. Dipakai G3 DAN G2, jadi teksnya satu di sini
     * (G2 sudah memakai TEKS.ceklisPerTp untuk catatan antrean dan penolakan sel). Keadaan kosong
     * menyebut siapa yang bisa memperbaikinya, bukan halaman nyaris kosong.
     */
    kurikulumKosong: "Kurikulum tahun ajaran ini belum berisi TP",
    kurikulumKosongKet: "Hubungi admin lembaga.",
    semuaTerisi: "Semua TP semester ini sudah terisi untuk semua anak.",
    semuaTerisiKet: "Buka TP mana pun untuk memperbaiki isian. Isian bisa diubah sampai rapor diajukan.",
    bukaTpPertama: "Buka TP pertama",
    anakKosong: "Belum ada anak di kelas ini",
    anakKosongKet: "Ceklis diisi per anak. Minta admin menambahkan anak ke kelas ini lebih dulu.",
    /** Catatan bahaya saat satu sel ditolak server (anak keluar, TP bukan versi kelas ini) */
    ditolak: (nama: string, alasan: string) => `${nama} tidak tersimpan: ${alasan}`,
    alasan: {
      anak_tidak_aktif: "anaknya sudah keluar atau lulus, jadi ceklisnya tidak bisa diubah.",
      anak_bukan_kelas_ini: "anak itu bukan anggota kelas ini di tahun ajaran ini.",
      tp_tidak_dikenal: "TP ini bukan bagian kurikulum tahun ajaran kelas ini.",
    } as Record<string, string>,
    galatBaca: "Ceklis tidak bisa dibuka. Muat ulang halaman ini; bila tetap gagal, keluar lalu masuk lagi.",
    /**
     * Catatan perhatian di atas ceklis saat peramban tidak memberi penyimpanan di HP (mode privat,
     * penyimpanan diblokir). Isian tetap bisa diisi, tetapi hilang bila halaman ditutup.
     */
    penyimpananMemori: "Penyimpanan di HP tidak tersedia. Jangan tutup halaman saat sinyal putus.",
    /**
     * Catatan perhatian saat guru pindah ke halaman yang datanya belum ada di layar tanpa sinyal
     * (Rancangan L05-4 keputusan 8). Pindah TP di DALAM sub-elemen tidak perlu sinyal, jadi tidak
     * pernah memakainya. Kalimat "Isian sudah tersimpan di HP" hanya dipakai bila antreannya memang
     * di perangkat; pada antrean memori isiannya belum tentu selamat.
     */
    butuhSinyal: (tujuan: string, tersimpanDiHp: boolean) =>
      `Butuh sinyal untuk pindah ke ${tujuan}.${tersimpanDiHp ? " Isian sudah tersimpan di HP." : ""}`,
    /** tautan isi massal di bawah daftar (Rancangan L05-6 keputusan 3), n = anak yang masih kosong */
    isiKosongSM: (n: number) => `Isi yang kosong dengan SM (${n} anak)`,
    /** isi massal butuh sinyal karena tercatat di log audit (keputusan 7) */
    isiKosongButuhSinyal: "Butuh sinyal untuk mengisi yang kosong dengan SM. Isi satu per satu, atau coba lagi saat ada sinyal.",
    toastIsiKosong: (n: number) => `${n} anak diisi SM`,
    urungkan: "Urungkan",
    urungkanAlt: "Urungkan isian SM tadi",
    /** tujuan `butuhSinyal` untuk tiap jenis perpindahan yang memuat server */
    tujuanSubelemen: "sub-elemen berikutnya",
    tujuanSemester: "semester lain",
    tujuanPilihanTp: "pilihan TP",
    /**
     * Tujuan "kembali ke ceklis kelas" lewat tautan kembali (remah laptop, panah kembali KepalaHP).
     * Sejak T-053 tautan itu memakai jalur pindah yang sama dengan sub-elemen, jadi saat luring
     * guru membaca kalimat "Butuh sinyal untuk pindah ke ceklis kelas" alih-alih halaman galat.
     */
    tujuanCeklis: "ceklis kelas",
    /**
     * Teks bantuan papan ketik di bawah tabel laptop (Rancangan L05-3 keputusan 7). Panah
     * atas/bawah pindah TP sejak L05-5 misi 4 (sebelumnya pindah anak); kalimatnya ikut berubah
     * supaya tidak berbohong.
     */
    bantuanPapanKetik:
      "Papan ketik: 1 = KM, 2 = SM, 3 = K, panah atas/bawah pindah TP, Backspace menghapus.",
  },
  /* Layar G1 Kelas saya (resep DESIGN.md 7.1, Rancangan L05-6 misi 2) */
  kelasSaya: {
    judulTanpaKelas: "Kelas saya",
    /** sub kepala: semester yang dibuka; tanpa batas pengajuan (dibuang 8 Des, T-030) */
    sub: (semester: string) => `Rapor ${semester}`,
    lanjutCeklis: "Lanjut isi ceklis per TP",
    persenKelas: (n: number) => `${n}% kelas terisi`,
    grupBelum: "Belum selesai",
    ketAnak: (n: number) => `Ceklis ${n}%`,
    kelasLain: "Kelas lain",
    kelasKosong: "Belum ada anak di kelas ini",
    kelasKosongKet: "Minta admin memasukkan anak lewat menu Kelas dan anak.",
    galatBaca: "Kelas tidak bisa dibuka. Muat ulang halaman ini; bila tetap gagal, keluar lalu masuk lagi.",
  },
  /* Layar G2 Ceklis satu anak (resep DESIGN.md 7.2, Rancangan L05-5 misi 2) */
  ceklisAnak: {
    /** sub kepala layar: kelas · semester yang sedang dibuka */
    sub: (kelas: string, semester: string) => `${kelas} · ${semester}`,
    /** sub kepala HP: kelas, nomor anak di antara anak aktif, jumlahnya */
    subHp: (kelas: string, posisi: number, jumlah: number) => `${kelas}, anak ${posisi} dari ${jumlah}`,
    /**
     * Label chip tab elemen di HP (Rancangan L05-5 misi 3b). Judul elemen kurikulum terlalu panjang
     * untuk 375 px ("Dasar-dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni"), jadi
     * chip memakai nomor elemennya. Kurikulum adalah data: jangan memetakan judulnya ke nama pendek
     * buatan sendiri. Nama lengkap tetap terbaca di pita sub-elemen dan di tab laptop.
     */
    elemenPendek: (nomor: number) => `Elemen ${nomor}`,
    /** label tombol kembali di kepala HP dan remah */
    kembaliCeklis: "Kembali ke ceklis kelas",
    /** baris di atas kertas rapor: halaman rapor yang sedang dipratinjau */
    kertas: "Halaman 6, seperti yang dicetak",
    /**
     * Judul kertas rapor di kolom kanan. Sampai bank kalimat disetujui (langkah 7) kertas ini
     * berisi kemajuan ceklis, bukan narasi.
     */
    judulKertas: "Narasi semester",
    /** isi satu kotak elemen: berapa TP elemen itu yang sudah berisi, dihitung dari layar */
    kemajuan: (terisi: number, total: number) => `${terisi} dari ${total} TP terisi`,
    kemajuanKet: "Narasi tersusun otomatis setelah bank kalimat disetujui.",
    /**
     * Catatan untuk anak yang sudah keluar atau lulus (keputusan 6): isian lamanya tetap terbaca,
     * tetapi radio tidak bisa diklik dan pindah anak disembunyikan.
     */
    tidakAktif: "Ananda sudah tidak aktif di kelas ini. Ceklis hanya bisa dilihat.",
    lihatRapor: "Lihat rapor",
    anakBerikutnya: "Anak berikutnya",
    kembaliKeCeklis: "Kembali ke ceklis kelas",
    /**
     * Tujuan butuhSinyal saat guru pindah ke anak lain tanpa sinyal (Rancangan L05-5 misi 3a,
     * T-050). Nama anak tujuannya tidak dipakai: layar ini tidak mengenalnya.
     */
    tujuanAnakLain: "anak lain",
    /**
     * Tujuan `butuhSinyal` saat guru menekan tautan kembali ke ceklis kelas tanpa sinyal (T-053).
     * Alamatnya sudah ada di layar, jadi kalimatnya menyebut layar yang dituju, bukan "anak lain".
     */
    tujuanCeklis: "ceklis kelas",
    /** teks bantuan papan ketik di bawah tabel TP di laptop (sama dengan G3, Rancangan L05-5 misi 4) */
    bantuanPapanKetik:
      "Papan ketik: 1 = KM, 2 = SM, 3 = K, panah atas/bawah pindah TP, Backspace menghapus.",
  },
  aturGuru: {
    judul: (kelas: string) => `Atur guru ${kelas}`,
    keterangan: "Guru kelas tercetak namanya di rapor; guru pendamping hak isinya sama.",
    labelWali: "Guru kelas",
    bantuanWali: "Satu kelas satu guru kelas. Pilih satu dari anggota lembaga yang berperan guru.",
    labelPendamping: "Guru pendamping",
    bantuanPendamping: "Boleh lebih dari satu. Hak isinya sama dengan guru kelas.",
    waliBukanPendamping: "Guru kelas tidak muncul di daftar ini karena tidak bisa menjadi pendamping sekaligus.",
    memuat: "Membaca daftar guru…",
    kosong:
      "Belum ada anggota lembaga yang berperan guru. Undang guru dulu lewat tombol Undang guru pendamping, lalu atur di sini.",
    tanpaWali: "Belum ada guru kelas",
    tanpaPendamping: "Belum ada guru pendamping",
    tombolSimpan: (nama: string | null) => (nama ? `Tetapkan ${nama} sebagai guru kelas` : "Simpan penugasan guru"),
    berhasil: (nama: string) => `${nama} ditetapkan sebagai guru kelas.`,
    tersimpanTanpaWali: "Penugasan guru disimpan. Kelas ini belum punya guru kelas, jadi namanya belum tercetak di rapor.",
    galat: {
      daftarGagal: "Daftar guru gagal dibaca. Tutup dialog lalu buka lagi.",
    },
  },
  undangGuru: {
    judul: (kelas: string) => `Undang guru ke ${kelas}`,
    keterangan: "Tautan undangan berlaku 7 hari.",
    labelEmail: "Email guru",
    bantuanEmail: "Undangan dikirim ke alamat ini. Pakai email yang benar-benar dibuka guru.",
    labelNama: "Nama guru",
    bantuanNama: "Nama yang tercetak di rapor. Boleh dikosongkan; guru melengkapinya sendiri.",
    labelPeran: "Peran di kelas ini",
    peranWali: "Guru kelas",
    peranPendamping: "Guru pendamping",
    bantuanPeran: "Guru kelas namanya tercetak di rapor dan hanya satu per kelas. Guru pendamping hak isinya sama.",
    tombolBatal: "Batal",
    tombolKirim: "Kirim undangan",
    berhasil: (email: string, kelas?: string | null, peran?: "wali" | "pendamping" | null) =>
      kelas && peran
        ? `Undangan sebagai ${peran === "wali" ? "guru kelas" : "guru pendamping"} ${kelas} dikirim ke ${email}`
        : `Undangan dikirim ke ${email}`,
    berhasilKeterangan: "Kirim tautannya sendiri bila email belum masuk.",
    /* T-025: penempatan kelas baru berlaku sesudah guru menerima undangan. */
    berhasilKelas: (kelas: string) =>
      `Guru masuk ke ${kelas} begitu undangannya diterima. Bila kelas itu sudah punya guru kelas, ia masuk sebagai guru pendamping.`,
    labelTautan: "Tautan undangan",
    tombolSalin: "Salin tautan",
    tersalin: "Tautan disalin",
    tutup: "Tutup",
    galat: {
      emailKosong: "Isi email guru dulu, misalnya nama@sekolah.sch.id.",
    },
    catatanEmail:
      "Pengiriman email belum aktif di versi ini. Salin tautan di bawah dan kirim lewat WhatsApp atau pesan lain.",
  },
  masuk: {
    judul: "Masuk ke e-Rapor",
    labelEmail: "Email",
    labelSandi: "Kata sandi",
    tombolMasuk: "Masuk",
    lupaSandi: "Lupa kata sandi",
    baruPunyaToken: "PAUD baru dan punya token dari map?",
    tombolAktivasi: "Aktifkan PAUD dengan token",
    tampilkanSandi: "Tampilkan kata sandi",
    sembunyikanSandi: "Sembunyikan kata sandi",
  },
  aktivasi: {
    judul: "Aktifkan PAUD Anda",
    sub: "Token ada di kartu yang ikut bersama map rapor. Satu token untuk satu PAUD.",
    labelToken: "Token",
    bantuanToken: "12 huruf dan angka. Tanda hubung boleh diketik atau tidak.",
    tokenBerlaku: "Token berlaku",
    kuotaToken: (kuota: number) => `Kuota ${kuota} anak. Token ini belum pernah diaktifkan.`,
    memeriksaToken: "Memeriksa token…",
    tombolLanjut: "Lanjut isi data PAUD",
    sudahPunyaAkun: "Sudah punya akun? Masuk",
    /* M6-1 data PAUD */
    langkah1: "Langkah 1 dari 3",
    judulData: "Data PAUD",
    subData: (kode: string, kuota: number) =>
      `Token ${kode} kuota ${kuota} anak. Data ini tercetak di sampul map dan kepala rapor.`,
    kelompokIdentitas: "Identitas lembaga",
    labelNamaLembaga: "Nama lembaga",
    labelNpsn: "NPSN",
    bantuanNpsn: "8 angka. Kosongkan bila belum ada.",
    labelProgram: "Program",
    labelKecamatan: "Kecamatan",
    labelAlamat: "Alamat lengkap",
    bantuanAlamat: "Jalan, kelurahan, kecamatan, dan kode pos.",
    labelKepala: "Nama kepala satuan",
    kelompokPerjanjian: "Perjanjian pemrosesan data",
    isiPerjanjian: "Data anak adalah data pribadi. PAUD sebagai pengendali data, e-Rapor sebagai pemroses (UU 27/2022).",
    labelSetuju: "Saya menyetujui perjanjian pemrosesan data atas nama lembaga.",
    tombolLanjutAkun: "Lanjut buat akun",
    /* M6-2 akun */
    langkah2: "Langkah 2 dari 3",
    judulAkun: "Akun pengelola PAUD",
    subAkun: "Akun ini memegang peran kepala satuan dan admin. Guru diundang belakangan.",
    kelompokAkun: "Akun",
    labelNama: "Nama",
    bantuanNama: "Nama yang tampil di rapor dan log.",
    labelEmail: "Email",
    bantuanEmail: "Dipakai untuk masuk. Pakai email yang benar-benar dibuka.",
    labelSandi: "Kata sandi",
    bantuanSandi: "Paling sedikit 8 karakter.",
    tombolBuatAkun: "Buat akun dan aktifkan token",
  },
  menu: {
    kelasSaya: "Kelas saya",
    kelas: "Kelas",
    ceklisPerTp: "Ceklis per TP",
    ceklis: "Ceklis",
    cekDanAjukan: "Cek dan ajukan",
    ajukan: "Ajukan",
    dataAnak: "Data anak",
    akun: "Akun",
    persetujuan: "Persetujuan",
    kelasDanAnak: "Kelas dan anak",
    cetak: "Cetak",
    tautanOrangTua: "Tautan orang tua",
    tautan: "Tautan",
    bankNarasi: "Bank narasi",
    log: "Log",
    logAudit: "Log audit",
    pengaturan: "Pengaturan",
    impor: "Impor",
    lembaga: "Lembaga",
    token: "Token",
    kurikulum: "Kurikulum",
  },
  program: {
    KB: "Kelompok Bermain",
    TK: "Taman Kanak-kanak",
    TPA: "Taman Penitipan Anak",
    SPS: "Satuan PAUD Sejenis",
    "POS PAUD": "Pos PAUD",
  },
  beranda: {
    judul: (nama: string) => `Selamat datang, ${nama}`,
    /**
     * Butir tinjauan T-009: angkanya SISA kuota (bacaRingkasLembaga), jadi kalimatnya menyebut
     * sisa dan total sekaligus. Total 0 (token tanpa kuota) cukup disebut sekali.
     */
    sub: (lembaga: string, sisa: number, total: number) =>
      total <= 0
        ? `${lembaga} sudah aktif.`
        : `${lembaga} sudah aktif. Sisa kuota ${sisa} dari ${total} anak, berlaku sampai tiap anak lulus.`,
    subTanpaKuota: (lembaga: string) => `${lembaga} sudah aktif.`,
    judulLangkah: "Langkah 3 dari 3: siapkan kelas",
    dataPaudAkun: "Data PAUD dan akun",
    selesai: "Selesai",
    buatKelas: "Buat kelas",
    ketBuatKelas: "Misalnya Kelompok A dan Kelompok B, beserta kelompok usianya.",
    masukkanAnak: "Masukkan anak",
    ketMasukkanAnak: "Impor dari Excel atau tambah satu per satu. Setiap anak memakai satu kuota.",
    undangGuru: "Undang guru",
    ketUndangGuru: "Guru menerima tautan undangan yang berlaku 7 hari.",
    belumTersedia:
      "Mulai dari Buat kelas: tahun ajaran baru dan kelas pertamanya dibuat di sana. Anak dan guru ditambahkan dari dalam kelasnya.",
    judulGuru: "Belum ada kelas yang ditugaskan",
    ketGuru: "Admin lembaga menugaskan kelas kepada Anda lewat menu Kelas dan anak. Kelas yang sudah ditugaskan muncul di sini.",
    judulBelumAda: "Belum ada kelas yang ditugaskan",
    judulPengelola: "Akun pengelola platform",
    ketPengelola: "Dasbor pengelola platform dibangun pada langkah 11. Sampai itu, token dibuat lewat menu pengelola yang menyusul.",
    semesterBelumDiatur: "Semester belum diatur",
  },
  undanganLayar: {
    judul: "Buat kata sandi",
    sub: (pengundang: string, lembaga: string) =>
      `${pengundang} mengundang Anda sebagai guru di ${lembaga}.`,
    labelEmail: "Email",
    labelNama: "Nama",
    labelSandi: "Kata sandi baru",
    bantuanSandi: "Paling sedikit 8 karakter.",
    tombolBuat: "Buat akun dan masuk",
    tidakBerlaku: "Undangan tidak berlaku",
    tidakDitemukan: "Tautan undangan ini tidak ada di sistem. Minta admin lembaga mengirim undangan baru.",
    sudahDipakai: "Undangan ini sudah dipakai. Masuk dengan akun Anda.",
    kedaluwarsa: "Undangan ini sudah lewat 7 hari. Minta admin lembaga mengirim undangan baru.",
    keMasuk: "Masuk ke e-Rapor",
  },
  lupaSandi: {
    judul: "Atur ulang kata sandi",
    sub: "Tulis email akun Anda. Tautan atur ulang berlaku 1 jam.",
    labelEmail: "Email",
    tombolKirim: "Kirim ulang tautan",
    belumAktif:
      "Pengiriman email belum aktif di versi ini, jadi tautan atur ulang belum bisa dikirim. Minta admin lembaga mengatur ulang kata sandi Anda, atau hubungi pengelola platform.",
    kembaliMasuk: "Kembali ke halaman masuk",
  },
  pilihPeran: {
    judul: "Masuk sebagai",
    catatan: "Bisa diganti kapan saja dari menu Akun.",
    tanpaPilihan: "Akun ini belum terhubung ke lembaga mana pun. Minta admin lembaga mengirim undangan.",
    judulTanpaPilihan: "Belum ada lembaga",
  },
  kurikulum: {
    judul: "Template kurikulum",
    sub: "Pohon elemen, capaian, sub-elemen, dan TP. Berversi; rapor yang sudah terbit memakai versi lamanya.",
    tombolImpor: "Impor versi baru (JSON)",
    catatanImpor:
      "Impor JSON diperiksa dulu sebelum menjadi versi baru. Versi aktif tidak bisa diubah, hanya diganti.",
    labelBerkas: "Berkas JSON kurikulum",
    bantuanBerkas: "Satu berkas per versi, misalnya buku-lacp-paud-2025.json. Paling besar 1 MB.",
    pilihBerkas: "Pilih berkas JSON",
    hapusBerkas: "Hapus berkas",
    imporJudul: "Impor versi baru",
    tombolJalankanImpor: "Impor dan aktifkan versi baru",
    judulDaftar: "Daftar versi template kurikulum",
    pohonJudul: "Isi versi yang dibuka",
    pohonPetunjuk: "Buka satu elemen untuk melihat capaian, sub-elemen, dan TP di dalamnya.",
    versiInfo: (versi: number, tanggal: string) => `Versi ${versi}, diimpor ${tanggal}.`,
    /* satu baris ringkas daftar versi di HP (P3): "Versi 1 · 266 TP · 0 lembaga" */
    ringkasVersi: (versi: number, tp: number, dipakai: string) => `Versi ${versi} · ${tp} TP · ${dipakai}`,
    capaian: (kode: string, judul: string) => `Capaian ${kode}: ${judul}`,
    dimensiJudul: "Dimensi kokurikulum",
    butirJudul: "Butir tumbuh kembang",
    kolomTemplate: "Template",
    kolomVersi: "Versi",
    kolomTp: "TP",
    kolomDipakai: "Dipakai",
    kolomKeadaan: "Keadaan",
    keadaanAktif: "Aktif",
    keadaanArsip: "Arsip",
    dipakaiLembaga: (jumlah: number) => (jumlah === 1 ? "1 lembaga" : `${jumlah} lembaga`),
    belumAda: "Belum ada template kurikulum. Impor berkas JSON versi pertama.",
    tpPerElemen: (jumlah: number) => `${jumlah} TP`,
    berhasilDiimpor: (nama: string, versi: number, tp: number) =>
      `${nama} versi ${versi} terimpor: ${tp} TP. Versi ini sekarang aktif.`,
    ringkasImpor: (tp: number, subElemen: number, elemen: number) =>
      `${tp} TP pada ${subElemen} sub-elemen dan ${elemen} elemen.`,
    galat: {
      berkasKosong: "Berkas JSON masih kosong. Pilih berkas kurikulum lalu coba lagi.",
      berkasTerlaluBesar: "Berkas JSON paling besar 1 MB. Periksa apakah berkasnya benar.",
      berkasBukanJson: "Berkas ini bukan JSON yang sah. Periksa tanda kurung dan koma lalu coba lagi.",
      bentukSalah: "Bentuk berkas kurikulum belum sesuai. Ikuti bentuk contoh di docs/prd.",
      kodeKosong: "Kode wajib diisi.",
      kodeKepanjangan: "Kode paling panjang 20 karakter.",
      judulKosong: "Judul tidak boleh kosong. Salin apa adanya dari buku.",
      judulKepanjangan: "Judul paling panjang 500 karakter.",
      tpKosong: "TP tidak boleh kosong. Salin apa adanya dari buku.",
      subElemenTanpaTp: "Sub-elemen ini belum punya TP. Salin TP-nya dari buku.",
      kodeGanda: "Kode ini dipakai lebih dari sekali di tingkat yang sama.",
      judulGanda: "Nama ini muncul lebih dari sekali.",
      elemenKosong: "Berkas kurikulum belum memuat satu elemen pun.",
      dimensiKosong: "Daftar dimensi kokurikulum belum diisi.",
      butirKosong: "Daftar butir tumbuh kembang belum diisi.",
      versiSudahAda: "Kode template ini sudah pernah diimpor. Ubah kode di berkas untuk versi baru.",
      versiTidakAda: "Versi template tidak ditemukan.",
      belumAdaVersi: "Belum ada template kurikulum yang bisa dibuka.",
    },
  },
  imporAnak: {
    judul: "Impor anak dari Excel",
    langkahUnggah: "Langkah 1 dari 3: unggah berkas",
    langkahPeriksa: "Langkah 2 dari 3: periksa",
    /** sub kepala layar di langkah 2, menyebut berkas yang sedang diperiksa */
    langkahPeriksaBerkas: (namaBerkas: string) =>
      namaBerkas ? `Langkah 2 dari 3: periksa · ${namaBerkas}` : "Langkah 2 dari 3: periksa",
    langkahSelesai: "Langkah 3 dari 3: selesai",
    remahPeriksa: "Periksa",
    labelKelas: "Masukkan ke kelas",
    kelasBantuan: "Semua anak di berkas masuk ke kelas ini pada tahun ajaran kelas itu.",
    tanpaKelas: "Belum ada kelas. Buat kelas dulu di menu Kelas dan anak.",
    tanpaKelasKet:
      "Impor selalu menulis ke satu kelas, jadi kelasnya harus ada lebih dulu. Buat tahun ajaran dan kelasnya, lalu kembali ke halaman ini.",
    /* Butir tinjauan T-035a: kelas dari tahun ajaran yang sudah berakhir tidak ditawarkan. */
    tanpaKelasBerakhir: "Semua kelas ada di tahun ajaran yang sudah berakhir",
    tanpaKelasBerakhirKet:
      "Anak baru hanya bisa diimpor ke kelas di tahun ajaran yang belum berakhir, supaya anaknya langsung muncul di Kelas dan anak tahun berjalan. Buat kelas di tahun ajaran baru lebih dulu.",
    keKelasAnak: "Buka Kelas dan anak",
    tarikBerkas: "Tarik berkas Excel ke sini",
    bantuanBerkas: (batas: number) => `Format .xlsx sesuai templat. Satu baris satu anak, sampai ${batas} baris.`,
    pilihBerkas: "Pilih berkas Excel",
    hapusBerkas: "Hapus berkas",
    catatanTemplat: "Belum punya templat? Unduh templat, isi kolom yang bertanda wajib, lalu unggah lagi.",
    unduhTemplat: "Unduh templat",
    periksaBaris: (jumlah: number) => (jumlah === 1 ? "Periksa 1 baris" : `Periksa ${jumlah} baris`),
    /** tombol langkah 1: jumlah baris baru diketahui setelah berkasnya diperiksa */
    periksaBerkas: "Periksa berkas",
    berkasBelumDipilih: "Pilih berkas Excel dulu, lalu periksa.",
    /** pilihan kelas tujuan: "Kelompok B (14 anak)" */
    jumlahAnakPilihan: (jumlah: number) => (jumlah === 1 ? "1 anak" : `${jumlah} anak`),
    /** satu baris daftar pratinjau di HP: "Baris 7 · Bima Saputra" */
    barisKe: (baris: number) => `Baris ${baris}`,
    judulDaftar: "Baris berkas yang diperiksa",
    /** dipakai bila nama kelas tujuannya tidak lagi terbaca sesudah impor */
    kelasTujuan: "kelas tujuan",
    bukaKelas: (kelas: string) => `Buka ${kelas}`,
    /** baris siap yang tidak tertampung sisa kuota tidak dikirim; jumlahnya disebut apa adanya */
    sisaTertahan: (diimpor: number, siap: number) =>
      `${diimpor} dari ${siap} baris siap diimpor sekarang karena sisa kuota. Sisanya bisa diimpor setelah kuota bertambah.`,
    kembali: "Kembali",
    imporAnak: (jumlah: number) => (jumlah === 1 ? "Impor 1 anak" : `Impor ${jumlah} anak`),
    imporSelesai: (jumlah: number, kelas: string) =>
      jumlah === 1
        ? `1 anak diimpor ke ${kelas}. Buka kelas itu untuk melihatnya.`
        : `${jumlah} anak diimpor ke ${kelas}. Buka kelas itu untuk melihatnya.`,
    siapDiimpor: (siap: number, bermasalah: number) =>
      bermasalah === 0
        ? `${siap} baris siap diimpor.`
        : `${siap} baris siap diimpor. ${bermasalah} baris bermasalah dilewati; perbaiki di Excel lalu impor lagi, atau isi manual nanti.`,
    barisBermasalah: (jumlah: number) => (jumlah === 1 ? "1 baris bermasalah" : `${jumlah} baris bermasalah`),
    menampilkanSebagian: (tampil: number, total: number) =>
      `Menampilkan ${tampil} dari ${total} baris. Baris bermasalah ditampilkan lebih dulu.`,
    kolomDiabaikan: (kolom: string[]) =>
      `Kolom yang tidak dikenal dilewati: ${kolom.join(", ")}. Kolom lain tetap diimpor.`,
    kolom: {
      baris: "Baris",
      nama: "Nama lengkap",
      panggilan: "Panggilan",
      tanggalLahir: "Tanggal lahir",
      keadaan: "Keadaan",
    },
    keadaanSiap: "Siap",
    keadaanBermasalah: "Perlu diperbaiki",
    galat: {
      /**
       * Alasan baris bermasalah menyebut NAMA kolomnya (gambar A4-P menulis "Nama panggilan
       * kosong"): admin memperbaiki berkas di Excel, jadi ia harus tahu kolom mana yang salah.
       * Kalimat lama "Kolom ini wajib diisi." tidak menyebut kolomnya, jadi diganti.
       */
      wajibDi: (kolom: string) => `Kolom ${kolom} wajib diisi. Isi di Excel lalu periksa lagi.`,
      namaTerlaluPendek: "Nama paling sedikit 2 huruf.",
      tanggalTidakAda: "Tanggal ini tidak ada di kalender. Tulis hari/bulan/tahun yang benar.",
      jenisKelamin: "Jenis kelamin hanya L atau P. Tulis Laki-laki atau Perempuan.",
      kelompokUsia: "Kelompok usia hanya 2-3, 3-4, 4-5, atau 5-6.",
      terlaluPanjang: (maks: number) => `Isi kolom ini paling panjang ${maks} karakter.`,
      nisnHilangNolDepan:
        "NISN ini terbaca sebagai angka, jadi angka nol di depan hilang. Ubah format kolom NISN menjadi Teks di Excel.",
      berkasKosong: "Berkas kosong. Pilih berkas Excel yang berisi data anak.",
      berkasKebesaran: "Berkas Excel paling besar 5 MB. Periksa apakah berkasnya benar.",
      bukanXlsx: "Berkas ini bukan Excel .xlsx. Simpan ulang sebagai .xlsx lalu unggah lagi.",
      lembarKosong: "Berkas Excel ini tidak punya lembar yang bisa dibaca.",
      tanpaBarisData: "Belum ada baris data di berkas ini. Isi minimal satu anak di bawah judul kolom.",
      barisKelebihan: (batas: number, ada: number) =>
        `Berkas ini berisi ${ada} baris, sedangkan satu impor paling banyak ${batas} baris. Bagi menjadi beberapa berkas.`,
      kolomWajibHilang: (kolom: string[]) =>
        `Kolom wajib belum ada di berkas: ${kolom.join(", ")}. Unduh templat lalu salin judul kolomnya.`,
      kelasTidakDipilih: "Pilih kelas tujuan dulu sebelum memeriksa berkas.",
      /**
       * Butir tinjauan T-035a: kelas dari tahun ajaran yang sudah berakhir ditolak di layar DAN
       * di server (pratinjauImporAnak/simpanImporAnak), supaya anak tidak masuk ke tahun lalu.
       */
      tahunAjaranBerakhir: (nama: string) =>
        `Kelas ini ada di tahun ajaran ${nama} yang sudah berakhir, jadi anak baru tidak bisa diimpor ke sana. Pilih kelas di tahun ajaran yang belum berakhir.`,
      kuotaTidakCukup: (sisa: number, diminta: number) =>
        `Sisa kuota ${sisa} anak, sedangkan ${diminta} anak siap diimpor. Impor sebagian dengan memperbaiki berkas, atau hubungi penjual map untuk menambah kuota.`,
      tidakAdaYangSiap: "Tidak ada baris yang siap diimpor. Perbaiki baris bermasalah di Excel lalu unggah lagi.",
      pratinjauKedaluwarsa:
        "Pratinjau ini sudah tidak berlaku karena data berubah. Unggah berkasnya lagi untuk memeriksa ulang.",
    },
  },

  /* Layar A7 Pengaturan lembaga (resep DESIGN.md 7.9 + panel baca-saja) */
  pengaturan: {
    judul: "Pengaturan lembaga",
    sub: "Dipakai di sampul map, kepala rapor, dan hasil cetak",
    kelompokIdentitas: "Identitas lembaga",
    labelNama: "Nama lembaga",
    bantuanNama: "Tercetak di sampul map dan kepala rapor.",
    labelNpsn: "NPSN",
    bantuanNpsn: "8 angka. Kosongkan bila belum ada.",
    labelProgram: "Program",
    labelKepala: "Kepala satuan",
    bantuanKepala: "Namanya tercetak di rapor sebagai kepala satuan.",
    labelAlamatJalan: "Alamat lengkap",
    bantuanAlamatJalan: "Jalan dan nomor. Kelurahan dan kecamatan diisi di bidang di bawahnya.",
    labelKelurahan: "Kelurahan",
    labelKecamatan: "Kecamatan",
    labelKotaProvinsi: "Kota atau kabupaten dan provinsi",
    bantuanKotaProvinsi: "Berasal dari data aktivasi, jadi ditampilkan saja di layar ini.",
    labelTelepon: "Nomor telepon",
    bantuanTelepon: "Nomor yang bisa dihubungi, misalnya 0812-3456-7890.",
    kelompokCetak: "Cetak",
    labelUkuranKertas: "Ukuran kertas",
    labelCaraCetak: "Cara cetak",
    caraSatuSisi: "Satu sisi",
    caraBolakBalik: "Bolak-balik",
    bantuanCaraCetak: "Bolak-balik menghemat kertas: halaman ganjil dan genap tercetak pada satu lembar.",
    labelBatasRefleksi: "Batas refleksi orang tua",
    bantuanBatasRefleksi: "Halaman 7 dicetak setelah batas ini. Isi 1 sampai 30.",
    satuanBatasRefleksi: "hari setelah terbit",
    catatanCetak: "Perubahan ukuran kertas dan cara cetak berlaku untuk cetak berikutnya. Rapor yang sudah tercetak tidak berubah.",
    tokenJudul: "Token dan kuota",
    /** "Token TMLT… · aktif sejak 15 Juli 2025"; tanggal kosong bila token belum pernah diaktifkan */
    tokenBaris: (kode: string, aktifSejak: string | null) =>
      aktifSejak ? `Token ${kode} · aktif sejak ${aktifSejak}` : `Token ${kode}`,
    tokenBelumAktif: "Lembaga ini belum punya token aktif, jadi kuota anak belum bisa dihitung.",
    bantuanKuota:
      "Satu kuota = satu anak (satu map), berlaku sampai anak lulus. Kuota ditambah dengan membeli map ke penjual.",
    tombolHubungiPenjual: "Hubungi penjual map",
    /** pesan WhatsApp ke penjual: nama lembaga + kode token TERSAMAR, bukan kode utuh */
    pesanPenjual: (nama: string, kode: string) =>
      `Halo, saya admin ${nama}. Kode token kami ${kode}. Kami ingin menambah kuota anak.`,
    /** lembaga yang belum punya token aktif tidak menyebut kode apa pun */
    pesanPenjualTanpaKode: (nama: string) =>
      `Halo, saya admin ${nama}. Lembaga kami belum punya token aktif. Kami ingin membeli map rapor.`,
    kelompokPerjanjian: "Perjanjian pemrosesan data",
    disetujuiPada: (tanggal: string) => `Disetujui ${tanggal}`,
    perjanjianBelum: "Perjanjian pemrosesan data belum disetujui di lembaga ini.",
    tombolSimpan: "Simpan pengaturan",
    berhasil: "Pengaturan tersimpan. Cetak berikutnya memakai pengaturan baru.",
    galat: {
      namaPendek: "Nama lembaga paling sedikit 2 huruf.",
      batasRefleksiTidakSah: "Batas refleksi harus bilangan bulat 1 sampai 30 hari.",
      /** daftar galat di atas formulir; tiap butir menautkan bidangnya (DESIGN.md 7.9) */
      ringkas: (jumlah: number) => (jumlah === 1 ? "1 isian perlu diperbaiki:" : `${jumlah} isian perlu diperbaiki:`),
    },
  },

  duaLangkah: {
    judul: "Verifikasi dua langkah",
    sub: "Masukkan 6 angka dari aplikasi autentikator Anda.",
    labelKode: "Kode verifikasi",
    tombolVerifikasi: "Verifikasi",
    kodeCadangan: "Pakai kode cadangan",
    belumAktif:
      "Verifikasi dua langkah belum dinyalakan di server. Layar ini siap dipakai setelah plugin two-factor Better Auth dipasang pada langkah 12.",
    keMasuk: "Kembali ke halaman masuk",
  },
  /** Tab Kokurikuler di G2 (Rancangan L06-2 misi 3, gambar G2-K): delapan dimensi KM/SM/K per anak. */
  kokurikuler: {
    tab: "Kokurikuler",
    /** judul kolom kedua tabel laptop dan nama butir untuk pembaca layar ("Dimensi 3: ...") */
    kolom: "Dimensi",
    /** pita di atas daftar; jumlahnya dari kurikulum, bukan angka tertulis */
    pita: (jumlah: number) => `${jumlah} dimensi profil lulusan`,
    /** nama tabel untuk pembaca layar */
    judulTabel: "Dimensi profil lulusan",
    bantuanPapanKetik: "Papan ketik: 1 = KM, 2 = SM, 3 = K, panah atas/bawah pindah dimensi, Backspace menghapus.",
    /** kertas kanan dan lembar "Lihat rapor" HP: halaman 7 buku. Sampai langkah 7 isinya kemajuan, bukan narasi. */
    kertas: "Halaman 7, seperti yang dicetak",
    judulKertas: "Data semester",
    judulKotak: "Kokurikuler",
    kemajuan: (terisi: number, total: number) => `${terisi} dari ${total} dimensi terisi`,
    kemajuanKet: "Narasi kokurikuler tersusun otomatis setelah bank kalimat disetujui.",
  },
  /** Data semester G2-D (Rancangan L06-1): galat isian dan peringatan rentang wajar. */
  dataSemester: {
    galat: {
      bukanAngka: "Isi dengan angka, misalnya 18,4.",
      terlaluBanyakDesimal: "Satu angka di belakang koma saja, misalnya 18,4.",
      negatif: "Tidak boleh negatif.",
      terlaluBesar: (maks: string) => `Terlalu besar. Paling besar ${maks}.`,
      hariBukanBulat: "Isi dengan bilangan bulat, misalnya 2.",
      hariTerlaluBesar: (maks: number) => `Paling banyak ${maks} hari.`,
    },
    peringatan: {
      ukuran: (nilai: string, satuan: string, saran: string | null) =>
        `${nilai} ${satuan} di luar kewajaran. Periksa lagi${saran === null ? "" : `, misalnya ${saran}`}. Boleh tetap disimpan.`,
      hari: (nilai: string) => `${nilai} hari terlalu banyak untuk satu semester. Periksa lagi. Boleh tetap disimpan.`,
    },
    /** tab Data semester di G2 (Rancangan L06-1 misi 8) */
    tab: "Data semester",
    /** isian tiga kelompok, urut seperti gambar G2-D */
    ukuranJudul: "Ukuran badan",
    berat: "Berat badan",
    beratBantuan: "Satu angka di belakang koma",
    tinggi: "Tinggi badan",
    kepala: "Lingkar kepala",
    hadirJudul: "Ketidakhadiran",
    sakit: "Sakit",
    izin: "Izin",
    tanpaKeterangan: "Tanpa ket.",
    hadirKet: "Dalam hari.",
    tumbuhJudul: "Evaluasi tumbuh kembang",
    tumbuhKet: "K = Kurang, C = Cukup, B = Baik",
    /** huruf pada segmen penilaian tumbuh kembang, urut K, C, B */
    opsiTumbuh: { K: "K", C: "C", B: "B" },
    /** baris label di atas kertas halaman 7 (kolom kanan laptop dan lembar HP) */
    kertas: "Halaman 7, seperti yang dicetak",
    judulKertas: "Data semester",
    kosongRingkas: "belum diisi",
    ringkasHari: "Sakit / Izin / Tanpa keterangan",
    ringkasHariNilai: (sakit: string, izin: string, tanpa: string) => `${sakit} / ${izin} / ${tanpa} hari`,
    /** menahan pindah anak selama ada kolom yang tidak terbaca (syarat UI 4) */
    perbaikiIsian: "Perbaiki isian yang bertanda merah dulu, baru pindah ke anak lain.",
    tidakAktif: "Ananda sudah tidak aktif di kelas ini. Data semester hanya bisa dilihat.",
    ditolak: (nama: string, alasan: string) => `Data semester ${nama} tidak tersimpan: ${alasan}`,
    alasan: {
      anak_tidak_aktif: "anaknya sudah keluar atau lulus, jadi datanya tidak bisa diubah.",
      anak_bukan_kelas_ini: "anak itu bukan anggota kelas ini di tahun ajaran ini.",
      nilai_tidak_sah: "nilainya tidak sah. Periksa angka yang diisi.",
      butir_tidak_dikenal: "butir tumbuh kembang ini bukan bagian kurikulum kelas ini.",
    } as Record<string, string>,
  },
} as const;