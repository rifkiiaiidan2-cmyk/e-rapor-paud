# PRD e-Rapor PAUD

Dec 6, 2026 · @Radit

e-Rapor PAUD mengganti buku rapor tulis tangan dengan rapor yang diisi lewat klik di HP atau laptop, dicetak tiap semester, lalu disimpan di map yang dipakai sampai anak lulus PAUD. Sasaran pertama adalah 138 PAUD di Kota Cimahi lewat jaringan penjualan buku rapor yang sudah ada. Pilotnya 3–5 PAUD pada rapor semester genap, Juni 2027.

Kebutuhan produk ada di tab ini. Skema database, algoritma narasi, API, spesifikasi cetak, dan urutan pembangunan ada di tab Spesifikasi teknis.

## Keputusan

Keputusan inti sudah ditetapkan pemilik produk: isi rapor mengikuti buku yang sekarang dijual, wadahnya map, pasar pertamanya Kota Cimahi, dan akses aplikasi ikut di dalam pembelian map lewat token. Sisanya usulan yang boleh diubah sebelum pembangunan dimulai.

| Topik | Keputusan | Status |
| --- | --- | --- |
| Isi rapor | Sama dengan buku Laporan Asesmen Capaian Pembelajaran Murid: ceklis TP dengan KM/SM/K, narasi 3 elemen, kokurikuler 8 dimensi, tumbuh kembang K/C/B, data semester, refleksi orang tua | Disepakati |
| Wadah fisik | Satu map per anak, dipakai sampai 3 tahun. Tiap semester PAUD mencetak hasil rapor dan memasukkannya ke map | Disepakati |
| Hak atas isi buku | Susunan TP dan format buku milik lembaga sendiri dan boleh dipakai di aplikasi. Ibu pemilik produk adalah ketua HIMPAUDI Kota Cimahi. Izin tertulis singkat disiapkan untuk berkas tender | Disepakati |
| Akses aplikasi | PAUD yang membeli map mendapat satu token. Token berisi kuota anak sebanyak map yang dibeli. PAUD mengaktifkan token sendiri, lalu mengisi data lembaga dan akunnya | Disepakati |
| Pembayaran | Tidak ada pembayaran, tagihan, atau invoice di aplikasi. Map dibeli dari penjual di luar aplikasi. Hanya super admin yang membuat token dan menambah kuota | Disepakati |
| Sumber dana | Nota hanya menyebut map rapor; aplikasi disebut fasilitas gratis. Boleh tidaknya map dibeli dengan BOP komponen evaluasi menunggu konfirmasi tertulis Dinas Pendidikan Kota Cimahi | Perlu dicek |
| Pasar pertama | 138 PAUD di Kota Cimahi, lewat jaringan penjualan buku rapor yang sudah ada | Disepakati |
| Cara mengisi | Ceklis diisi per TP untuk satu kelas sekaligus. Narasi tersusun otomatis dari ceklis, guru tinggal mengganti kalimat | Usulan |
| Perangkat | Aplikasi web responsif untuk HP dan laptop. Tidak ada aplikasi Android di versi pertama | Usulan |
| Bank narasi | Disusun sendiri per TP dan tingkat bersama praktisi PAUD. AI hanya membantu membuat draf | Usulan |
| Pilot | 3–5 PAUD di Cimahi pada rapor semester genap, Juni 2027 | Usulan |
| Teknologi | Next.js, Better Auth, dan PostgreSQL, mengikuti contoh PRD pemilik produk. Detail di tab Spesifikasi teknis | Usulan |

## Latar dan masalah

Guru PAUD sekarang mengisi buku rapor dengan tangan. Per anak per semester ada lebih dari 100 TP yang dicentang dan 4 kotak narasi yang ditulis. Untuk kelas 15 anak, itu lebih dari 1.500 centang dan 60 paragraf setiap semester.

**Masalah yang diselesaikan**

- Menulis tangan lama dan mudah salah. Kesalahan dicoret atau ditutup tip-ex, dan halaman buku tidak bisa dicetak ulang.
- Narasi sering disalin antaranak, sehingga dua anak bisa menerima paragraf yang sama persis. Orang tua bisa menyadarinya saat membandingkan rapor.
- Ceklis dan narasi tidak terhubung. Guru menulis narasi dari ingatan, bukan dari TP yang sudah dicentang.
- Kerangka kurikulum berubah beberapa kali: 6 aspek K13, 3 elemen Kurikulum Merdeka, lalu 8 dimensi profil lulusan dan kokurikuler. Buku yang sudah dicetak tidak ikut berubah.
- Pesaing terdekat, Aplikasi Rapor PAUD Jateng, gratis dan memakai AI, tetapi hanya berjalan di laptop.

**Peralihan dari buku ke map**

Pemilik produk sudah menjual buku rapor ke PAUD di Cimahi. Buku akan diganti map:

1. Saat anak masuk, PAUD mencetak halaman awal (sampul, identitas murid, petunjuk) dan memasukkannya ke map.
2. Setiap akhir semester, PAUD mencetak hasil rapor anak dan menambahkannya ke map.
3. Map yang sama dipakai sampai anak lulus PAUD, paling lama sekitar 3 tahun.

Dengan begitu guru tidak menulis tangan lagi. Isi rapor bisa diperbaiki dan dicetak ulang sebelum diserahkan, dan data semester sebelumnya tetap tersimpan.

## Tujuan dan ukuran keberhasilan

Versi pertama berhasil kalau guru di PAUD pilot menyelesaikan rapor semester genap Juni 2027 tanpa menulis tangan, dan semua halaman masuk ke map. Target tahun pertama: 30 dari 138 PAUD di Cimahi membeli map dan mengaktifkan token sebelum rapor semester ganjil Desember 2027.

**Tujuan versi pertama**

- Guru mengisi ceklis TP, data semester, dan narasi hanya dengan klik, dari HP atau laptop.
- Narasi tersusun dari hasil ceklis dan tidak ada dua anak sekelas yang menerima paragraf sama persis.
- PAUD mencetak satu paket rapor per anak atau per kelas, siap dimasukkan ke map.
- Orang tua membaca rapor lewat tautan dan menulis refleksi yang ikut tercetak.

**Tidak dikerjakan di versi pertama**

- Aplikasi Android atau iOS. Versi pertama berupa web yang nyaman di HP 360 px.
- Integrasi dengan Dapodik atau aplikasi kementerian.
- Payment gateway, QRIS, atau virtual account.
- Narasi yang ditulis AI langsung ke rapor anak. AI hanya dipakai pengelola untuk menyusun draf bank narasi.
- Rapor jenjang SD.
- Foto dokumentasi kegiatan di rapor.

**Ukuran keberhasilan**

| Ukuran | Target | Cara mengukur |
| --- | --- | --- |
| Waktu menyelesaikan rapor satu kelas 15 anak per semester | Turun minimal 50% dari cara tulis tangan | Catat waktu tulis tangan di 2 PAUD sebelum pilot, lalu bandingkan dengan log aplikasi |
| Halaman rapor yang masih ditulis tangan | 0, kecuali tanda tangan dan refleksi yang tidak diisi lewat tautan | Periksa map PAUD pilot |
| Paragraf sama persis yang diserahkan dalam satu kelas | 0 | Aturan anti-kembar menahan pengajuan |
| Guru yang selesai tanpa bantuan setelah pelatihan 1 jam | Minimal 80% | Log aplikasi dan survei singkat |
| Kalimat dari bank yang diganti atau diedit guru | Maksimal 30% | Log perubahan kalimat, untuk memperbaiki bank |
| Waktu membuat PDF satu kelas 15 anak | Maksimal 60 detik | Log antrean cetak |
| PAUD pilot yang membeli map untuk tahun ajaran berikutnya | Minimal 3 dari 5 | Konfirmasi tertulis setelah pilot |
| PAUD di Cimahi dengan token aktif pada rapor ganjil 2027/2028 | 30 dari 138 | Daftar token di dasbor super admin |

## Pengguna dan peran

Ada lima peran. Di PAUD kecil satu orang sering merangkap, misalnya kepala satuan yang juga guru dan admin, jadi satu akun boleh memegang beberapa peran di satu lembaga.

| Peran | Siapa | Yang bisa dilakukan | Perangkat utama |
| --- | --- | --- | --- |
| Super admin (pengelola platform) | Pemilik produk saja | Membuat token dan menambah kuota, memantau PAUD, mengelola template kurikulum dan bank narasi global, membaca log audit | Laptop |
| Admin lembaga | Operator PAUD; akun pertama dibuat saat aktivasi token | Mengelola data lembaga, tahun ajaran, kelas, guru, dan anak; impor Excel; melihat sisa kuota; cetak per kelas | Laptop |
| Kepala satuan | Kepala PAUD | Membaca, menyetujui, atau mengembalikan rapor; mengelola bank narasi lembaga; semua hak admin lembaga | Laptop atau HP |
| Guru kelas | Guru kelompok | Mengisi ceklis, data semester, dan narasi untuk kelas yang ditugaskan saja; mengajukan rapor | HP, kadang laptop |
| Orang tua atau wali | Tanpa akun | Membuka rapor lewat tautan dan PIN, mengunduh PDF, menulis refleksi orang tua | HP |

## Model bisnis

Pendapatan datang dari penjualan map rapor lewat jaringan penjual buku yang sudah ada. Akses aplikasi ikut di dalam pembelian map: tidak ada langganan, tagihan, atau pembayaran di aplikasi.

| Produk | Kapan dibeli | Harga | Catatan |
| --- | --- | --- | --- |
| Map rapor dan token | Sekali per anak saat masuk, dipakai sampai anak lulus (sekitar 3 tahun) | Setara harga buku rapor sekarang, ditetapkan penjual | Aplikasi tidak menaikkan harga map |
| Jasa cetak | Per anak per semester, opsional | Dari biaya kertas, tinta, dan antar | Untuk PAUD tanpa printer, dibayar di luar aplikasi |

**Cara kerja token**

1. PAUD membeli map dari penjual. Super admin membuat satu token untuk PAUD itu dengan kuota anak sebanyak map yang dibeli. Token diberikan bersama map dalam bentuk kartu.
2. PAUD membuka situs, memasukkan token, mengisi data lembaga, dan membuat akun pertama yang memegang peran kepala satuan dan admin.
3. Setiap anak yang didaftarkan memakai satu kuota sampai anak lulus. Anak yang lulus tidak mengembalikan kuota. Anak yang dihapus karena salah input mengembalikan kuota.
4. Saat PAUD membeli map lagi, super admin menambah kuota di token yang sama. PAUD tidak memasukkan token baru.
5. Kuota habis hanya menahan penambahan anak baru. Rapor anak yang sudah terdaftar tetap bisa diisi, dicetak, dan dikirim ke orang tua.

**Sumber dana dan aturan BOSP**

Permendikdasmen 8/2026 Pasal 66 ayat (1) huruf e melarang dana BOSP dipakai untuk menyewa aplikasi pendataan. Karena aplikasi ikut di dalam map, posisi produk dijaga dengan aturan berikut:

- Harga map setara buku rapor sekarang; aplikasi tidak menaikkan harga.
- Nota dan kwitansi penjual hanya menyebut map rapor. Aplikasi disebut fasilitas pendukung gratis, tanpa harga.
- Tidak ada biaya lanjutan untuk aplikasi.
- Usulan: map tetap bisa dipakai tanpa aplikasi, dengan lembar isian kosong untuk ditulis tangan.
- Pembelian dari iuran orang tua atau kas yayasan tidak terikat aturan BOSP. Boleh tidaknya map dibeli dari BOP komponen evaluasi ditanyakan tertulis ke Dinas Pendidikan Kota Cimahi sebelum dijual luas.

**Hitungan kasar pasar Cimahi**

Dengan asumsi rata-rata 25 anak per PAUD (belum dicek), 138 PAUD berisi sekitar 3.450 anak, artinya sekitar 3.450 map dan kuota token untuk satu angkatan.

**Kanal penjualan**

1. PAUD yang selama ini membeli buku rapor dari jaringan penjualan yang sudah ada.
2. Demonstrasi di forum guru PAUD tingkat kecamatan, misalnya HIMPAUDI dan IGTKI.
3. PAUD pilot sebagai rujukan untuk PAUD tetangga.
4. Kunjungan menjelang musim rapor, yaitu Mei–Juni dan November–Desember.

## Isi rapor dan map

Isi rapor mengikuti buku Laporan Asesmen Capaian Pembelajaran Murid PAUD yang sekarang dijual. Tiga halaman awal dicetak sekali saat anak masuk, dan empat jenis halaman dicetak setiap semester.

**Skala**

- Ceklis TP dan kokurikuler 8 dimensi: KM = Kadang Muncul, SM = Sering Muncul, K = Konsisten.
- Evaluasi tumbuh kembang: K = Kurang, C = Cukup, B = Baik.

**Struktur kurikulum**

Setiap TP berada di bawah empat tingkat: elemen, capaian berhuruf, sub-elemen romawi, lalu TP bernomor. Contoh: Elemen Nilai Agama dan Budi Pekerti → A. Murid percaya kepada Tuhan Yang Maha Esa… → I. Mengenal Ajaran Agama/Kepercayaan yang Dianut → 1. Murid mulai senang mendengar cerita sederhana tentang Allah Sang Maha Pencipta.

- Elemen 1, Nilai Agama dan Budi Pekerti: A percaya kepada Tuhan, B menghargai diri sendiri (kebersihan, kesehatan, keselamatan), C menghargai sesama, D menghargai alam.
- Elemen 2, Jati Diri: A identitas diri, B kebiasaan di lingkungan, C emosi dan hubungan sosial, D peran sebagai warga, E fungsi gerak.
- Elemen 3, Dasar-dasar Literasi, Matematika, Sains, Teknologi, Rekayasa, dan Seni: komunikasi dan literasi, matematika, sains, teknologi dan rekayasa, serta seni.
- Kokurikuler: 8 dimensi profil lulusan, yaitu keimanan dan ketakwaan terhadap Tuhan YME, kewargaan, penalaran kritis, kreativitas, kolaborasi, kemandirian, kesehatan, komunikasi.
- Tumbuh kembang: perkembangan fisik, penglihatan, pendengaran, kesehatan, kebersihan, kerapian, keamanan.

Teks semua TP disalin persis dari buku ke data template sebelum MVP dibangun.

**Halaman di map**

| No | Halaman | Isi | Dicetak |
| --- | --- | --- | --- |
| 1 | Sampul | Nama PAUD, program, NPSN, alamat lengkap, nama murid, No Induk/NISN | Sekali saat anak masuk |
| 2 | Petunjuk | Petunjuk penggunaan, keterangan KM/SM/K dan K/C/B, tabel penjelasan 8 dimensi | Sekali saat anak masuk |
| 3 | Identitas murid | Nama lengkap dan panggilan, NISN/NIS, tempat dan tanggal lahir, jenis kelamin, agama, anak ke-, kelompok umur saat diterima, tanggal masuk, nama dan pekerjaan orang tua atau wali, telepon, alamat, pasfoto 3×4, tanda tangan kepala satuan | Sekali, dicetak ulang kalau data berubah |
| 4 | Ceklis TP | Tabel per elemen dengan kolom KM/SM/K untuk semester I dan II. Kepala halaman: nama, tahun pembelajaran, fase, kelompok usia, tinggi, berat | Setiap semester |
| 5 | Kokurikuler dan tumbuh kembang | Tabel 8 dimensi KM/SM/K dan 7 butir K/C/B, semester I dan II | Setiap semester |
| 6 | Narasi semester | Semester dan tahun ajaran, nama, kelompok, satu kotak narasi per elemen | Setiap semester |
| 7 | Data semester | Narasi kokurikuler, berat, tinggi, lingkar kepala, ketidakhadiran, tempat dan tanggal, tanda tangan kepala satuan dan guru kelas, refleksi orang tua | Setiap semester |

**Aturan cetak per semester**

- Semester I: cetak halaman 4–7. Kolom semester I terisi, kolom semester II kosong.
- Semester II: cetak ulang halaman 4 dan 5 dengan kedua kolom terisi, lalu ganti versi semester I di map. Halaman 6 dan 7 semester I tetap disimpan, halaman 6 dan 7 semester II ditambahkan.
- Tahun ajaran berikutnya, saat anak naik kelompok: halaman 4–7 tahun ajaran baru ditambahkan. Halaman 1–3 tidak dicetak ulang kecuali datanya berubah.
- Setiap halaman punya kaki halaman berisi nama anak, kelompok, tahun ajaran, semester, dan nomor halaman, supaya urutan di map tidak tertukar.

## Fitur dan kriteria penerimaan

Sembilan belas fitur P0 wajib ada sebelum pilot Juni 2027. Fitur P1 menyusul sebelum tahun ajaran 2027/2028, P2 setelahnya. Setiap kriteria penerimaan harus bisa diuji sebagai skenario otomatis.

| ID | Fitur | Prioritas | Kriteria penerimaan |
| --- | --- | --- | --- |
| F01 | Akun dan peran | P0 pilot | PAUD baru mengaktifkan token lalu membuat akun pertama (kepala satuan dan admin). Masuk dengan email dan kata sandi. Guru diundang lewat tautan yang berlaku 7 hari. Satu akun boleh punya beberapa peran di satu lembaga, dan guru hanya melihat kelas yang ditugaskan. Semua hak akses dicek di server |
| F02 | Lembaga, tahun ajaran, kelas, anak | P0 pilot | Admin membuat tahun ajaran dengan 2 semester, kelas dengan kelompok usia, dan menugaskan guru. Impor 30 anak dari Excel selesai kurang dari 1 menit, baris bermasalah ditandai tanpa membatalkan impor |
| F03 | Identitas murid | P0 pilot | Semua butir identitas buku bisa diisi, termasuk pasfoto JPG atau PNG sampai 2 MB yang dikompres jadi maksimal 300 KB. Wajib: nama lengkap, panggilan, tanggal lahir, jenis kelamin, kelas |
| F04 | Template kurikulum | P0 pilot | Pengelola mengimpor pohon elemen, capaian, sub-elemen, dan TP dari berkas JSON. Template berversi, satu versi per lembaga per tahun ajaran. Mengubah template tidak mengubah rapor yang sudah terbit |
| F05 | Ceklis kelas | P0 pilot | Guru mengisi KM, SM, atau K per TP untuk semua anak sekaligus. HP: satu TP per layar. Laptop: tabel TP × anak dengan tombol 1, 2, 3, panah, dan Backspace. Tersimpan otomatis kurang dari 1 detik dan tetap bisa diisi saat sinyal putus |
| F06 | Ceklis per anak | P0 pilot | Semua TP satu anak bisa dilihat dan diubah, dengan persentase terisi per elemen |
| F07 | Kokurikuler | P0 pilot | Guru mengisi nama kegiatan kokurikuler per kelas dan KM, SM, atau K untuk 8 dimensi per anak. Narasi kokurikuler tersusun dari isian itu |
| F08 | Data semester | P0 pilot | Berat (kg, 1 desimal), tinggi (cm), lingkar kepala (cm), sakit, izin, tanpa keterangan (hari), dan 7 butir tumbuh kembang K, C, atau B. Angka di luar rentang wajar memberi peringatan, tidak memblokir |
| F09 | Narasi otomatis | P0 pilot | Paragraf per elemen dan kokurikuler tersusun dari ceklis dengan algoritma di tab Spesifikasi teknis, maksimal 700 karakter per kotak. Saat ceklis berubah, paragraf disusun ulang kecuali kalimat yang sudah diedit guru |
| F10 | Ganti dan edit kalimat | P0 pilot | Mengetuk kalimat membuka varian untuk sub-elemen, tingkat, dan bagian yang sama, urut dari yang paling jarang dipakai di kelas. Guru boleh mengetik sendiri. Penanda {panggilan} terisi otomatis |
| F11 | Anti-kembar | P0 pilot | Paragraf yang sama persis dengan anak lain di kelas dan semester yang sama, setelah nama panggilan dihapus, menahan pengajuan. Kemiripan 90% atau lebih memberi peringatan tanpa menahan |
| F12 | Bank narasi global | P0 pilot | Pengelola mengelola kalimat per sub-elemen, tingkat, dan bagian. Sebelum pilot, setiap sub-elemen punya 3 kalimat capaian untuk K, 2 untuk SM, 2 kalimat dikembangkan untuk KM, dan 2 saran |
| F13 | Pengajuan dan persetujuan | P0 pilot | Status rapor anak: draf, diajukan, disetujui, terbit, atau dikembalikan dengan catatan wajib. Rapor terbit terkunci. Hanya kepala satuan yang bisa membuka kunci, dan itu tercatat di log |
| F14 | Cetak PDF untuk map | P0 pilot | Paket semester per anak dan per kelas dalam satu PDF berurutan, plus halaman awal per anak. Ukuran A4 dengan margin kiri 25 mm. Satu kelas 15 anak selesai dalam 60 detik. Pratinjau sebelum terbit diberi tanda air Draf |
| F15 | Tautan orang tua | P0 pilot | Token acak dengan PIN tanggal lahir anak (DDMMYY), berlaku 30 hari, bisa dicabut. Lima kali PIN salah mengunci 15 menit. Tombol kirim lewat WhatsApp membuka pesan siap kirim |
| F16 | Refleksi orang tua | P0 pilot | Orang tua menulis maksimal 500 karakter dan bisa mengubahnya sampai PAUD mencetak final. Isinya tercetak di halaman 7. Kalau kosong, kotak berisi garis untuk tulisan tangan |
| F17 | Token dan kuota anak | P0 pilot | Super admin membuat token 12 karakter dengan kuota anak, membatalkan token yang belum dipakai, dan menambah kuota. Token hanya bisa diaktifkan sekali, oleh satu PAUD. Menambah atau mengimpor anak ditolak bila melebihi sisa kuota, dengan pesan yang menyebut sisa kuota. Kuota habis tidak mengunci rapor anak yang sudah terdaftar |
| F18 | Dasbor super admin | P0 pilot | Daftar PAUD aktif dengan pemakaian kuota dan kemajuan rapor, daftar token beserta keadaannya (belum diaktifkan, dipakai, dibatalkan), dan PAUD yang kuotanya habis |
| F19 | Log audit | P0 pilot | Mencatat siapa, kapan, dan apa untuk perubahan status rapor, perubahan setelah diajukan, buka kunci, pembuatan dan aktivasi token, penambahan kuota, dan akses tautan orang tua |
| F20 | Bank narasi lembaga | P1 sebelum berbayar | Lembaga menambah kalimat yang hanya terlihat oleh lembaga itu, termasuk kalimat khas agama tertentu |
| F21 | Naik kelompok | P1 sebelum berbayar | Admin memindahkan anak ke kelas tahun ajaran berikutnya dengan satu aksi massal. Data lama tetap tersimpan dan halaman 1–3 tidak perlu dicetak ulang |
| F22 | Ekspor data lembaga | P1 sebelum berbayar | Excel data anak dan ceklis, serta ZIP berisi semua PDF satu semester |
| F23 | Bantuan AI untuk bank narasi | P2 nanti | Pengelola membuat draf kalimat dari teks sub-elemen. Draf wajib ditinjau praktisi PAUD sebelum masuk bank |

## Alur kerja per semester

Satu semester berjalan dalam tujuh langkah, dari pembukaan semester sampai rapor masuk map. Langkah 2 boleh dicicil sepanjang semester, sisanya terjadi di 3–4 minggu terakhir.

1. Admin membuka semester: mengecek kelas, guru, dan anak.
2. Guru mengisi ceklis TP per kelas dan kokurikuler (F05, F07).
3. Guru mengisi data semester: pertumbuhan, ketidakhadiran, tumbuh kembang (F08).
4. Sistem menyusun narasi, lalu guru membaca dan mengganti kalimat yang kurang pas (F09, F10).
5. Guru mengecek kelas dan mengajukan. Paragraf yang sama persis harus diganti dulu (F11, F13).
6. Kepala satuan menyetujui atau mengembalikan dengan catatan. Rapor yang disetujui diterbitkan (F13).
7. Admin mengirim tautan ke orang tua dan mencetak halaman 4–6 per kelas. Setelah batas refleksi, 7 hari secara bawaan, halaman 7 dicetak dengan refleksi orang tua atau kotak kosong bergaris (F14–F16).

**Status rapor anak**

```mermaid
stateDiagram-v2
    [*] --> Draf
    Draf --> Diajukan: guru mengajukan, tidak ada paragraf kembar
    Diajukan --> Dikembalikan: kepala satuan, catatan wajib
    Dikembalikan --> Diajukan: guru memperbaiki lalu mengajukan lagi
    Diajukan --> Disetujui: kepala satuan menyetujui
    Disetujui --> Terbit: admin atau kepala menerbitkan
    Terbit --> Draf: kepala satuan membuka kunci, alasan wajib, tercatat di log
```

Ceklis dan data semester bisa diubah hanya saat status Draf atau Dikembalikan. Pengajuan bisa per anak atau sekaligus untuk semua anak yang siap di satu kelas.

**Urutan pesan antara pengguna dan sistem**

```mermaid
sequenceDiagram
    actor G as Guru
    actor K as Kepala satuan
    actor A as Admin lembaga
    actor O as Orang tua
    participant W as Aplikasi web (Next.js)
    participant S as Server dan database
    participant Q as Antrean cetak PDF
    G->>W: isi ceklis per TP dengan 1, 2, 3
    W->>S: simpan sel ceklis (autosave, batch)
    G->>W: buka narasi anak
    W->>S: minta susun narasi
    S-->>W: paragraf dan varian kalimat
    G->>W: ajukan rapor kelas
    W->>S: cek anti-kembar
    alt ada paragraf sama persis
        S-->>W: tolak, tunjukkan pasangan anak
    else lolos
        S-->>K: rapor menunggu persetujuan
    end
    K->>S: setujui atau kembalikan dengan catatan
    A->>S: terbitkan rapor kelas
    S->>Q: buat PDF halaman 4-6 per kelas
    Q-->>A: PDF siap diunduh
    A->>O: kirim tautan lewat WhatsApp
    O->>S: buka tautan, isi PIN, tulis refleksi
    A->>S: cetak halaman 7 setelah batas refleksi
    S->>Q: buat PDF halaman 7
```

## Layar

Semua layar sudah digambar dalam arah "Lembar Resmi" (7 Desember 2026): 73 layar di berkas FigCraft milik pemilik produk. Gambar tiap layar ada di repositori, `docs/desain/layar/`, dan daftar lengkapnya di `docs/desain/layar/INDEKS.md`. Aturan tampilan, token, dan resep tiap layar ada di `docs/desain/DESIGN.md`. Kalau gambar dan DESIGN.md berbeda, DESIGN.md yang dipakai.

| Kode | Kelompok | Peran | Layar utama |
| --- | --- | --- | --- |
| M | Masuk dan aktivasi | PAUD baru, semua pengguna | M0 aktivasi token, M6 isian awal PAUD (3 langkah), M1 masuk, M2 undangan guru, M3 lupa kata sandi, M4 pilih peran, M5 verifikasi dua langkah |
| G | Guru | Guru kelas | G1 kelas saya, G2 isi rapor satu anak (ceklis, ganti kalimat, kokurikuler, data semester), G3 ceklis per TP, G4 cek dan ajukan, G5 data anak, G6 akun |
| K | Kepala satuan | Kepala satuan | K1 persetujuan, K2 cetak dan terbitkan, K3 tautan orang tua, K4 bank narasi lembaga, K6 log, K7 buka kunci |
| A | Admin lembaga | Admin, kepala satuan | A1 kelas dan anak, A2 detail kelas, A3 identitas murid, A4 impor Excel, A5 undang guru, A6 tahun ajaran, A7 pengaturan dan kuota, A8 naik kelompok |
| O | Orang tua | Orang tua | O1 PIN, O1-G PIN salah dan terkunci, O1-X tautan tidak berlaku, O2 dan O3 baca rapor dan refleksi |
| P | Super admin | Pemilik produk | P1 lembaga, P1-K tambah kuota, P2 token, P2-B token baru, P3 template kurikulum, P4 bank narasi global, P5 log audit |
| C | Cetak A4 | Admin, kepala satuan | C1 sampai C7 halaman map, C6-D pratinjau bertanda air, C7-K refleksi kosong bergaris |
| X | Keadaan | Semua | X1 kosong, X2 memuat, X3 gagal simpan, X4 akses ditolak, X5 kuota habis |

## Kebutuhan non-fungsional

Data anak termasuk data pribadi yang bersifat spesifik menurut UU 27/2022 Pasal 4 ayat (2) huruf e, jadi keamanan dan privasi wajib ada sejak MVP. Lembaga berperan sebagai pengendali data, e-Rapor sebagai prosesor.

**Privasi dan keamanan**

- Lembaga menyetujui perjanjian pemrosesan data saat mengaktifkan token.
- Kegagalan pelindungan data dilaporkan ke lembaga paling lambat 24 jam setelah diketahui, supaya lembaga bisa memenuhi kewajiban 3 × 24 jam di Pasal 46.
- Server dan cadangan berada di Indonesia.
- Semua lalu lintas lewat HTTPS. Disk server terenkripsi. Pasfoto dan PDF hanya bisa diakses lewat tautan bertanda tangan yang berlaku 5 menit.
- Sesi masuk berlaku 30 hari dengan cookie httpOnly. Pengelola platform wajib memakai verifikasi dua langkah.
- Token tautan orang tua minimal 128 bit acak, halaman tautan tidak diindeks mesin pencari.
- Data lembaga disimpan selama masih ada anak dengan kuota aktif. Setelah itu, atau bila lembaga meminta berhenti, ekspor data tersedia 90 hari, lalu data dihapus kecuali lembaga meminta perpanjangan tertulis.
- Cadangan database harian disimpan 30 hari. Uji pemulihan dilakukan setiap bulan.

**Kinerja**

- Halaman guru tampil kurang dari 2 detik di HP kelas menengah dengan 4G.
- Menyimpan satu sel ceklis kurang dari 300 ms di server untuk 95% permintaan.
- PDF satu anak kurang dari 5 detik. PDF satu kelas 15 anak kurang dari 60 detik.
- Kapasitas musim rapor: 300 guru aktif bersamaan dan 50 PDF kelas per jam tanpa penurunan kinerja.

**Perangkat dan jaringan**

- Chrome Android dan Safari iOS dua versi terakhir pada layar 360 px. Chrome dan Edge di laptop.
- Sinyal putus tidak menghilangkan isian. Ceklis dan narasi disimpan di perangkat lalu dikirim saat online, dengan penanda Tersimpan atau Menunggu sinyal.
- JavaScript halaman pertama maksimal 250 KB setelah dikompres.

**Aksesibilitas dan bahasa**

- Target sentuh minimal 48 px, teks isi 15 px, kontras teks minimal 4,5:1, dan warna tidak pernah menjadi satu-satunya pembeda.
- Seluruh antarmuka berbahasa Indonesia. Tanggal ditulis 26 Juni 2027, uang ditulis Rp 7.500.

**Cetak**

- A4 210 × 297 mm. Margin kiri 25 mm untuk lubang map, margin lain 15 mm.
- Font ditanam di PDF. Hasil cetak hitam putih tetap terbaca.
- Ukuran F4 dan cetak bolak-balik menjadi pilihan di pengaturan lembaga.

## Rencana rilis

&#91;embedded content: rencana rilis · Desember 2026 sampai Desember 2027\]

MVP baru dibangun kalau gate 26 Februari 2027 lolos: minimal 3 PAUD setuju ikut pilot dan Dinas Pendidikan Kota Cimahi sudah menjawab soal BOSP untuk map dan cetak. Penjualan ke PAUD lain dimulai setelah pilot, dengan target 30 PAUD dengan token aktif saat rapor ganjil Desember 2027.

## Risiko dan mitigasi

Risiko terbesar bukan teknis: sumber dana PAUD yang terbatas. Konfirmasi Dinas harus didapat sebelum gate 26 Februari 2027. Hak atas susunan TP sudah aman karena buku milik lembaga.

| Risiko | Akibat | Mitigasi |
| --- | --- | --- |
| PAUD hanya punya dana BOSP, dan akses aplikasi di dalam map bisa dinilai sebagai sewa aplikasi | PAUD tidak membeli map | Harga map setara buku lama, nota hanya menyebut map, aplikasi gratis tanpa biaya lanjutan, konfirmasi tertulis Dinas sebelum dijual luas |
| Token bocor atau dibagikan ke PAUD lain | Kuota dipakai lembaga yang tidak membeli map | Token sekali pakai dan terikat ke satu lembaga, dibuat hanya oleh super admin, aktivasi dibatasi 10 percobaan per jam per IP, semua tercatat di log |
| Bank narasi terasa seperti templat | Guru banyak mengedit, orang tua kecewa | Ditinjau praktisi PAUD, varian per sub-elemen, log kalimat yang diedit untuk perbaikan tiap semester |
| Guru belum terbiasa memakai aplikasi | Rapor terlambat | Pelatihan 1 jam, video pendek per tugas, ceklis per kelas, pendampingan langsung saat pilot |
| Sinyal buruk di sekolah atau rumah guru | Isian hilang | Ceklis dan narasi disimpan di perangkat lalu disinkronkan |
| Kerangka kurikulum berubah lagi | Template lama tidak berlaku | Template berversi, rapor lama tetap memakai versi lamanya |
| Kebocoran data anak | Pelanggaran UU PDP, kepercayaan hilang | Kontrol akses di server, log audit, tautan bertanda tangan, uji keamanan sebelum pilot |
| Semua PAUD mencetak di minggu yang sama | Antrean PDF lambat | Antrean cetak dengan beberapa pekerja, cetak per kelas bisa dicicil, pemantauan antrean |
| PAUD tidak punya printer atau tinta | Rapor tidak tercetak | Jasa cetak dari tim penjual |
| Pesaing gratis di Jawa Tengah masuk ke Cimahi | Harga ditekan | Bersaing di HP, format map yang sama dengan buku lokal, cetak, dan dukungan tatap muka |

## Pertanyaan terbuka

Pertanyaan ke pemilik jaringan penjualan dan ke Dinas menentukan harga map dan boleh tidaknya map dibeli dengan dana BOP, jadi dijawab lebih dulu.

**Ke pemilik jaringan penjualan buku**

- [ ] Berapa harga buku rapor sekarang per anak, dan berapa harga map yang masih untung?
- [ ] Map seperti apa: A4 atau F4, ring 2 atau 4, sampul seperti apa, dan siapa pemasoknya?
- [ ] Berapa PAUD di Cimahi yang membeli buku tahun ini, dan rata-rata berapa anak per PAUD?
- [ ] Siapa yang mencetak: PAUD sendiri atau jasa cetak, dan berapa biaya per lembar?

**Ke Dinas Pendidikan Kota Cimahi atau penilik PAUD**

- [ ] Bolehkah pembelian map dan pencetakan rapor dibiayai komponen BOP PAUD evaluasi/asesmen?
- [ ] Bolehkah PAUD membeli map rapor dengan dana BOP komponen evaluasi bila aplikasi pengisiannya diberikan gratis?
- [ ] Apakah ada format rapor PAUD yang diwajibkan di Cimahi?

**Ke PAUD pilot**

- [ ] Dari mana PAUD biasanya membeli buku rapor: iuran orang tua, kas yayasan, atau BOP?
- [ ] Berapa lama guru menulis rapor satu kelas sekarang? Angka ini jadi pembanding.
- [ ] Apakah refleksi orang tua biasanya ditulis tangan lalu buku dikembalikan ke sekolah?
- [ ] Data identitas anak sekarang ada di mana: Excel, Dapodik, atau buku induk?

**Lainnya**

- [ ] Perlukah ukuran F4 sejak pilot, atau cukup A4?
- [ ] Setujukah dengan aturan cetak semester II yang mengganti halaman ceklis semester I di map?
- [ ] Perlukah lembar isian kosong untuk ditulis tangan, supaya map tetap bisa dipakai tanpa aplikasi?
- [ ] Benarkah tafsiran kuota ini: anak yang lulus tidak mengembalikan kuota, anak yang dihapus karena salah input mengembalikan kuota, dan pembelian map berikutnya menambah kuota di token yang sama?

## Sumber

- Buku Laporan Asesmen Capaian Pembelajaran Murid PAUD, scan 29 halaman dari pemilik produk, 6 Desember 2026. Sumber skala, struktur TP, dan isi halaman.
- [Permendikdasmen 8/2026 tentang Petunjuk Teknis Pengelolaan Dana BOSP](https://peraturan.bpk.go.id/Details/345734), Pasal 66 dan lampiran komponen BOP PAUD.
- [UU 27/2022 tentang Pelindungan Data Pribadi](https://peraturan.bpk.go.id/Details/229798), Pasal 4 dan Pasal 46.
- Artikel paud.id tentang Aplikasi Rapor PAUD Jateng, 20 Oktober 2026.
- Kit desain "Lembar Resmi" e-Rapor PAUD, 7 Desember 2026, folder `docs/desain/, termasuk gambar 73 layar dari FigCraft`.
