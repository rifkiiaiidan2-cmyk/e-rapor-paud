/**
 * Semua teks antarmuka dan pesan galat berbahasa Indonesia, satu tempat (AGENTS.md aturan 10,
 * DESIGN.md bagian 9). Halaman dan server action mengambil teks dari sini, tidak menulis
 * kalimat sendiri.
 *
 * Aturan penulisan: kalimat aktif, galat menyebut sebab dan cara memperbaikinya,
 * tombol menyebut hasilnya. Huruf kapital hanya di awal kalimat.
 */
export const TEKS = {
  galat: {
    belumMasuk: "Anda belum masuk. Masuk dulu untuk melanjutkan.",
    tanpaLembaga: "Sesi ini belum terhubung ke lembaga mana pun. Pilih lembaga lalu coba lagi.",
    lembagaLain: "Data ini milik lembaga lain. Hanya data lembaga Anda yang bisa dibuka.",
    bukanPengelola: "Hanya pengelola platform yang boleh melakukan ini.",
    peranTidakBerhak: "Peran Anda tidak berhak melakukan ini di lembaga ini.",
    tanpaKelas: "Kelas belum dipilih. Buka kelas yang Anda ampu lalu coba lagi.",
    bukanKelasAnda: "Kelas ini bukan kelas yang ditugaskan kepada Anda.",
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
} as const;
