# Spesifikasi teknis

Tab ini melengkapi tab PRD untuk siapa pun yang membangun MVP, termasuk agen AI. Kerjakan sesuai urutan pembangunan di bagian terakhir, dan anggap satu langkah selesai hanya kalau tesnya lulus.

## Stack dan pustaka

Satu bahasa (TypeScript) dan satu database (PostgreSQL) untuk semua bagian, termasuk antrean cetak, supaya bisa dijalankan satu orang di satu server. Pakai versi stabil terbaru saat proyek dimulai dan kunci di lockfile.

| Lapisan | Pilihan | Alasan |
| --- | --- | --- |
| Bahasa | TypeScript mode strict, tanpa `any` | Satu bahasa untuk server, klien, dan worker |
| Kerangka web | Next.js App Router, React Server Components, Server Actions | Sesuai contoh PRD pemilik produk |
| Antarmuka | Tailwind CSS v4 dengan token dari tokens.css, ikon lucide-react, Radix UI untuk dialog, menu, dan popover | Komponen sendiri yang tetap aksesibel |
| Autentikasi | Better Auth dengan plugin organization (lembaga) dan two-factor (pengelola) | Sesuai contoh PRD, peran per lembaga sudah tersedia |
| Database | PostgreSQL 16 atau lebih baru, Drizzle ORM, migrasi drizzle-kit | Skema bertipe dan migrasi tercatat |
| Validasi | Zod di setiap server action dan route handler | Input selalu dicek di server |
| Antrean | pg-boss di PostgreSQL yang sama | Tidak perlu Redis |
| PDF | Playwright Chromium headless membuka halaman cetak HTML, digabung dengan pdf-lib | Tata letak cetak ditulis dengan HTML dan CSS |
| Berkas | Penyimpanan S3-compatible (MinIO di server yang sama atau penyedia di Indonesia), tautan bertanda tangan 5 menit | Pasfoto dan PDF tidak publik |
| Tanpa sinyal | Dexie (IndexedDB) untuk antrean isian, service worker untuk cache halaman | Ceklis tetap jalan saat sinyal putus |
| Excel | SheetJS dari distribusi resminya | Impor anak dan ekspor data |
| Gambar | sharp | Kompres pasfoto dan hapus metadata lokasi |
| Email | SMTP penyedia email transaksional | Undangan guru dan atur ulang kata sandi |
| Tes | Vitest, Playwright Test, pixelmatch untuk PDF, k6 untuk beban | Kriteria penerimaan jadi tes otomatis |
| Hosting | VPS di Indonesia (4 vCPU, 8 GB RAM untuk awal), Docker Compose berisi web, worker, postgres, minio, caddy | Murah, data di Indonesia |
| Pemantauan | Sentry, cek uptime, log JSON | Galat terlihat sebelum guru melapor |
| Paket | pnpm workspace | Satu repositori untuk web, worker, dan data kurikulum |

## Arsitektur

Dua proses Node berjalan di satu server: web (Next.js) dan worker cetak. Keduanya berbagi PostgreSQL, yang sekaligus menjadi antrean lewat pg-boss.

```mermaid
flowchart LR
    U[Guru, admin, kepala di HP atau laptop] -->|HTTPS| C[Caddy]
    O[Orang tua lewat tautan] -->|HTTPS| C
    C --> W[Web Next.js: halaman, server actions, route handler]
    W --> P[(PostgreSQL: data dan antrean pg-boss)]
    W --> S[(Penyimpanan berkas S3-compatible)]
    W --> M[Email transaksional]
    K[Worker cetak: Playwright Chromium] -->|ambil job| P
    K -->|buka rute cetak internal dengan token job| W
    K -->|simpan PDF| S
```

- Halaman cetak dirender oleh web di rute `/print/...` yang hanya bisa dibuka dengan token job bertanda tangan HMAC, bukan oleh pengguna.
- Worker berjalan sebagai proses terpisah dengan 2 job bersamaan per 4 vCPU dan memakai ulang satu browser Chromium.
- Klien menyimpan isian ceklis di IndexedDB lalu mengirimnya bertahap ke server action.

## Multi-lembaga dan hak akses

Setiap baris data milik satu lembaga dan setiap kueri difilter dengan `institution_id` dari sesi, tidak pernah dari input klien. Semua pemeriksaan lewat satu fungsi `authorize(ctx, aksi, sumber)` di server.

| Aksi | Pengelola | Admin | Kepala | Guru | Orang tua |
| --- | --- | --- | --- | --- | --- |
| Buat dan batalkan token, tambah kuota, pantau lembaga | Ya | Tidak | Tidak | Tidak | Tidak |
| Kelola template kurikulum dan bank narasi global | Ya | Tidak | Tidak | Tidak | Tidak |
| Kelola tahun ajaran, kelas, guru, anak | Tidak | Ya | Ya | Tidak | Tidak |
| Isi ceklis, data semester, narasi | Tidak | Tidak | Ya, semua kelas | Ya, kelas yang ditugaskan | Tidak |
| Ajukan rapor | Tidak | Tidak | Ya | Ya, kelas yang ditugaskan | Tidak |
| Setujui, kembalikan, buka kunci | Tidak | Tidak | Ya | Tidak | Tidak |
| Terbitkan dan cetak | Tidak | Ya | Ya | Tidak | Tidak |
| Kelola bank narasi lembaga | Tidak | Tidak | Ya | Tidak | Tidak |
| Melihat token dan sisa kuota lembaga sendiri | Tidak | Ya | Ya | Tidak | Tidak |
| Buat dan cabut tautan orang tua | Tidak | Ya | Ya | Ya, kelas yang ditugaskan | Tidak |
| Baca rapor terbit dan tulis refleksi | Tidak | Tidak | Tidak | Tidak | Ya, lewat tautan dan PIN |
| Baca log audit | Ya, semua | Tidak | Ya, lembaganya | Tidak | Tidak |

- Peran disimpan di tabel `member` milik Better Auth per lembaga. Satu pengguna boleh punya lebih dari satu peran.
- Penugasan guru ke kelas disimpan di `class_teachers`.
- Super admin (pengelola platform) adalah daftar pengguna khusus di variabel lingkungan, bukan peran lembaga. Aktivasi token adalah alur publik tanpa sesi: token diperiksa, lalu lembaga, akun pertama, dan peran kepala satuan serta admin dibuat dalam satu transaksi.
- Row Level Security di PostgreSQL menyusul di P1 sebagai lapisan kedua.

## Skema database

Skema di bawah adalah acuan untuk skema Drizzle. Tabel `user`, `session`, `account`, `verification`, `organization`, `member`, dan `invitation` dibuat oleh Better Auth. Lembaga = `organization`, jadi `institution_id` bertipe `text` mengikuti id Better Auth. Uang disimpan sebagai rupiah bulat (`integer`), waktu sebagai `timestamptz`.

```sql
-- Profil lembaga (1:1 dengan organization Better Auth)
create table institution_profiles (
  institution_id text primary key references organization(id),
  npsn text, program text not null check (program in ('KB','TK','TPA','SPS','POS PAUD')),
  address_street text, address_village text, address_district text,
  address_city text not null default 'Kota Cimahi', address_province text not null default 'Jawa Barat',
  phone text, head_name text,
  paper_size text not null default 'A4' check (paper_size in ('A4','F4')),
  duplex boolean not null default false,
  reflection_deadline_days smallint not null default 7,
  created_at timestamptz not null default now()
);

-- Template kurikulum global berversi
create table curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,            -- mis. 'buku-lacp-paud-2025'
  name text not null, source_note text, published_at timestamptz
);
create table curriculum_nodes (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references curriculum_versions(id),
  parent_id uuid references curriculum_nodes(id),
  kind text not null check (kind in ('element','outcome','subelement','objective','dimension','growth_item')),
  code text not null,                   -- '1', 'A', 'I', '1'
  title text not null,
  sort_order integer not null,
  unique (version_id, parent_id, code)
);

-- Tahun ajaran, semester, kelas
create table academic_years (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  name text not null,                   -- '2026/2027'
  starts_on date not null, ends_on date not null,
  curriculum_version_id uuid not null references curriculum_versions(id),
  unique (institution_id, name)
);
create table semesters (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  academic_year_id uuid not null references academic_years(id),
  number smallint not null check (number in (1,2)),
  starts_on date not null, ends_on date not null,
  unique (academic_year_id, number)
);
create table classes (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  academic_year_id uuid not null references academic_years(id),
  name text not null,                   -- 'Kelompok B'
  age_group text not null check (age_group in ('2-3','3-4','4-5','5-6')),
  unique (academic_year_id, name)
);
create table class_teachers (
  class_id uuid not null references classes(id) on delete cascade,
  user_id text not null references "user"(id),
  primary key (class_id, user_id)
);
create table class_semester_settings (
  class_id uuid not null references classes(id) on delete cascade,
  semester_id uuid not null references semesters(id),
  cocurricular_activity text,           -- mis. 'Pasar Mini'
  primary key (class_id, semester_id)
);

-- Anak dan keikutsertaan per tahun ajaran
create table students (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  full_name text not null, nickname text not null,
  nisn text, nis text, birth_place text, birth_date date not null,
  sex text not null check (sex in ('L','P')), religion text, child_order smallint,
  admitted_age_group text check (admitted_age_group in ('2-3','3-4','4-5','5-6')), admitted_on date,
  father_name text, father_job text, mother_name text, mother_job text,
  guardian_name text, guardian_job text, phone text,
  address_street text, address_village text, address_district text, address_city text, address_province text,
  photo_key text,                       -- kunci berkas, bukan URL
  created_at timestamptz not null default now(), deleted_at timestamptz
);
create table enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  student_id uuid not null references students(id),
  class_id uuid not null references classes(id),
  academic_year_id uuid not null references academic_years(id),
  status text not null default 'aktif' check (status in ('aktif','keluar','lulus')),
  unique (student_id, academic_year_id)
);

-- Ceklis TP dan dimensi kokurikuler: KM, SM, K
create table checklist_entries (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  enrollment_id uuid not null references enrollments(id),
  semester_id uuid not null references semesters(id),
  node_id uuid not null references curriculum_nodes(id),  -- kind objective atau dimension
  level text not null check (level in ('KM','SM','K')),
  client_updated_at timestamptz not null,
  updated_by text not null references "user"(id),
  updated_at timestamptz not null default now(),
  unique (enrollment_id, semester_id, node_id)
);
-- Tumbuh kembang: K, C, B
create table growth_ratings (
  enrollment_id uuid not null references enrollments(id),
  semester_id uuid not null references semesters(id),
  node_id uuid not null references curriculum_nodes(id),  -- kind growth_item
  institution_id text not null references organization(id),
  rating text not null check (rating in ('K','C','B')),
  updated_by text not null references "user"(id), updated_at timestamptz not null default now(),
  primary key (enrollment_id, semester_id, node_id)
);
create table semester_records (
  enrollment_id uuid not null references enrollments(id),
  semester_id uuid not null references semesters(id),
  institution_id text not null references organization(id),
  weight_kg numeric(4,1), height_cm numeric(4,1), head_cm numeric(4,1),
  sick_days smallint not null default 0, permit_days smallint not null default 0, absent_days smallint not null default 0,
  updated_by text not null references "user"(id), updated_at timestamptz not null default now(),
  primary key (enrollment_id, semester_id)
);

-- Bank narasi: institution_id kosong = global
create table narrative_bank (
  id uuid primary key default gen_random_uuid(),
  institution_id text references organization(id),
  node_id uuid not null references curriculum_nodes(id),  -- kind subelement atau dimension
  level text not null check (level in ('KM','SM','K')),
  part text not null check (part in ('capaian','dikembangkan','saran')),
  text text not null check (char_length(text) <= 300),   -- boleh memuat {panggilan}
  is_active boolean not null default true,
  reviewed_by text references "user"(id), reviewed_at timestamptz,
  created_by text not null references "user"(id), created_at timestamptz not null default now()
);
create index on narrative_bank (node_id, level, part) where is_active;

-- Rapor per anak per semester
create table reports (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  enrollment_id uuid not null references enrollments(id),
  semester_id uuid not null references semesters(id),
  status text not null default 'draf' check (status in ('draf','diajukan','dikembalikan','disetujui','terbit')),
  return_note text,
  submitted_by text references "user"(id), submitted_at timestamptz,
  reviewed_by text references "user"(id), reviewed_at timestamptz,
  published_by text references "user"(id), published_at timestamptz,
  unique (enrollment_id, semester_id)
);
create table report_sections (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  report_id uuid not null references reports(id) on delete cascade,
  section text not null check (section in ('elemen_1','elemen_2','elemen_3','kokurikuler')),
  normalized_hash text,                 -- untuk anti-kembar, lihat algoritma
  composed_at timestamptz,
  unique (report_id, section)
);
create table report_sentences (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  report_section_id uuid not null references report_sections(id) on delete cascade,
  position smallint not null,
  part text not null check (part in ('pembuka','capaian','dikembangkan','saran')),
  source_node_id uuid references curriculum_nodes(id),
  level text check (level in ('KM','SM','K')),
  bank_id uuid references narrative_bank(id),
  text text not null,                   -- nama panggilan sudah terisi
  edited boolean not null default false,
  needs_review boolean not null default false,
  unique (report_section_id, position)
);
create table parent_reflections (
  report_id uuid primary key references reports(id),
  institution_id text not null references organization(id),
  text text not null check (char_length(text) <= 500),
  submitted_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table share_links (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  report_id uuid not null references reports(id),
  token_hash text unique not null,      -- SHA-256 dari token
  expires_at timestamptz not null, revoked_at timestamptz,
  failed_attempts smallint not null default 0, locked_until timestamptz,
  created_by text not null references "user"(id), created_at timestamptz not null default now(),
  last_opened_at timestamptz
);

-- Cetak
create table print_jobs (
  id uuid primary key default gen_random_uuid(),
  institution_id text not null references organization(id),
  pages text not null check (pages in ('awal','semester','halaman7','lengkap')),
  scope text not null check (scope in ('anak','kelas')),
  class_id uuid references classes(id), enrollment_id uuid references enrollments(id),
  semester_id uuid references semesters(id),
  draft boolean not null default false, -- tanda air DRAF
  status text not null default 'antre' check (status in ('antre','proses','selesai','gagal')),
  file_key text, page_count integer, error text,
  requested_by text not null references "user"(id),
  created_at timestamptz not null default now(), finished_at timestamptz
);

-- Token akses dan kuota anak (dibuat super admin; tidak ada pembayaran di aplikasi)
create table access_tokens (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,            -- 12 karakter huruf besar tanpa tanda hubung, alfabet tanpa O 0 I 1
  intended_for text,                    -- nama calon PAUD, boleh kosong
  quota integer not null check (quota > 0),  -- jumlah awal; tambahan dicatat di quota_changes
  status text not null default 'baru' check (status in ('baru','aktif','batal')),
  institution_id text unique references organization(id),  -- terisi saat diaktifkan: satu token satu lembaga
  created_by text not null references "user"(id), created_at timestamptz not null default now(),
  activated_at timestamptz, cancelled_at timestamptz
);
create table quota_changes (
  id uuid primary key default gen_random_uuid(),
  token_id uuid not null references access_tokens(id),
  delta integer not null check (delta > 0),  -- PAUD membeli map lagi
  note text,
  created_by text not null references "user"(id), created_at timestamptz not null default now()
);
-- Kuota total = access_tokens.quota + sum(quota_changes.delta).
-- Kuota terpakai = jumlah students lembaga dengan deleted_at is null (anak lulus atau keluar tetap dihitung;
-- hapus karena salah input mengembalikan kuota). Cek kuota di transaksi yang sama dengan insert students.

-- Log audit
create table audit_logs (
  id bigint generated always as identity primary key,
  institution_id text references organization(id),
  actor_user_id text references "user"(id),
  actor_kind text not null check (actor_kind in ('pengguna','orang_tua','sistem')),
  action text not null,                 -- mis. 'report.approve', 'report.unlock', 'share.pin_failed'
  entity text not null, entity_id text,
  data jsonb not null default '{}',
  ip inet, created_at timestamptz not null default now()
);
create index on audit_logs (institution_id, created_at desc);
```

- Setiap kueri lewat helper yang otomatis menambah `where institution_id = $sesi`.
- Hapus anak memakai `deleted_at`. Data tidak dihapus permanen selama lembaga masih aktif.
- Indeks tambahan dibuat untuk kolom kunci asing yang sering difilter, misalnya `checklist_entries (semester_id, node_id)`.

## Data template kurikulum

Isi buku dimasukkan sebagai satu berkas JSON per versi di `packages/curriculum/`, divalidasi skema Zod, lalu diimpor ke `curriculum_nodes`. Contoh di bawah memuat teks persis dari halaman 5 buku. Sisanya disalin dengan aturan yang sama.

```json
{
  "code": "buku-lacp-paud-2025",
  "name": "Laporan Asesmen Capaian Pembelajaran Murid PAUD",
  "elements": [
    {
      "code": "1",
      "title": "Nilai Agama dan Budi Pekerti",
      "outcomes": [
        {
          "code": "A",
          "title": "Murid percaya kepada Tuhan Yang Maha Esa, sebagai pencipta dirinya, makhluk lain dan alam, serta mulai mengenal dan mempraktikkan ajaran pokok sesuai dengan agama dan kepercayaannya",
          "subelements": [
            {
              "code": "I",
              "title": "Mengenal Ajaran Agama/Kepercayaan yang Dianut",
              "objectives": [
                "Murid mulai senang mendengar cerita sederhana tentang Allah Sang Maha Pencipta",
                "Murid mengenal nama Tuhannya sesuai dengan agama yang dianutnya",
                "Murid dapat menyebutkan nama Tuhannya dan agama yang dipeluknya",
                "Murid dapat mengenal ciptaan Tuhan",
                "Murid dapat menyebut ciptaan Tuhan",
                "Murid mengenal simbol yang berkaitan dengan agama yang dianut",
                "Murid membedakan kegiatan ibadah sesuai dengan agama yang dianutnya",
                "Murid menerapkan nilai-nilai ajaran agama dalam kehidupan sehari-hari"
              ]
            },
            {
              "code": "II",
              "title": "Mempraktikkan Ajaran Pokok Sesuai Agama/Kepercayaan",
              "objectives": [
                "Murid mulai mengenal kegiatan ibadah menurut agama yang dianutnya",
                "Murid dapat menyebutkan kegiatan ibadah menurut agama dan kepercayaannya",
                "Murid mulai dapat meniru mengucapkan doa sehari-hari",
                "Murid meniru praktik ibadah sederhana sesuai agama/kepercayaannya",
                "Murid mempraktikkan kegiatan ibadah sesuai agama/kepercayaannya dengan bimbingan"
              ]
            }
          ]
        }
      ]
    }
  ],
  "dimensions": ["Keimanan dan Ketakwaan terhadap Tuhan YME", "Kewargaan", "Penalaran Kritis", "Kreativitas", "Kolaborasi", "Kemandirian", "Kesehatan", "Komunikasi"],
  "growthItems": ["Perkembangan Fisik", "Penglihatan", "Pendengaran", "Kesehatan", "Kebersihan", "Kerapian", "Keamanan"]
}
```

- Salin ejaan apa adanya, termasuk huruf kapital dan garis miring. Nomor TP dibuat dari urutan di array.
- Sub-elemen II di contoh masih berlanjut di halaman 6 buku dan harus dilengkapi saat transkripsi.
- Validator menolak kode ganda, sub-elemen tanpa TP, dan judul kosong, lalu mencetak jumlah TP per elemen untuk dicocokkan dengan buku.
- Susunan TP boleh dipakai karena buku milik lembaga. Transkripsi seluruh TP dari scan 29 halaman diselesaikan sebelum langkah 3.

## Algoritma penyusunan narasi dan anti-kembar

Narasi satu elemen disusun dari tingkat sub-elemen, bukan dari TP satu per satu. Hasilnya 2–4 kalimat, maksimal 700 karakter, dan selalu sama setiap kali disusun ulang dari data yang sama.

**Langkah menyusun satu elemen**

1. Hitung tingkat tiap sub-elemen dari TP-nya yang sudah diisi: modus KM/SM/K. Kalau seri, ambil tingkat yang lebih rendah (KM < SM < K). Sub-elemen yang TP terisinya kurang dari 50% dilewati.
2. Kalimat capaian: ambil sampai 2 sub-elemen bertingkat K, urut dari proporsi K tertinggi lalu urutan buku. Kalau tidak ada K, ambil dari sub-elemen bertingkat SM.
3. Kalimat dikembangkan: ambil 1 sub-elemen bertingkat KM dengan proporsi KM tertinggi. Kalau tidak ada KM, ambil sub-elemen SM dengan proporsi K terendah.
4. Kalimat saran: 1 kalimat dari sub-elemen yang sama dengan kalimat dikembangkan.
5. Pilih varian bank untuk setiap kombinasi (sub-elemen, tingkat, bagian): yang paling jarang dipakai di kelas dan semester yang sama, tidak menghitung anak ini. Kalau seri, urutkan dengan hash SHA-256 dari `enrollment_id + bank_id` supaya pilihan stabil.
6. Ganti `{panggilan}` dengan nama panggilan anak. Urutan kalimat: capaian, dikembangkan, saran.
7. Kalau lebih dari 700 karakter, buang kalimat capaian kedua.
8. Simpan ke `report_sentences` dengan `bank_id`, `part`, `source_node_id`, `level`, dan `edited = false`.

Bank minimum per sub-elemen: 3 kalimat capaian untuk K, 2 capaian untuk SM, 2 dikembangkan dan 2 saran untuk KM, serta 1 dikembangkan dan 1 saran untuk SM sebagai cadangan langkah 3. Kalimat capaian diawali "Ananda {panggilan}", kalimat dikembangkan diawali "Ananda", kalimat saran diawali "Ayah/Bunda" atau "Di rumah, Ayah/Bunda".

**Kokurikuler** memakai 8 dimensi sebagai pengganti sub-elemen, dengan tingkat langsung dari isian dimensi. Paragraf diawali kalimat pembuka "Ananda {panggilan} mengikuti kegiatan kokurikuler {kegiatan}." dari `class_semester_settings`.

**Saat ceklis berubah**, kalimat dengan `edited = false` disusun ulang. Kalimat yang sudah diedit guru tetap dipakai kalau sub-elemen dan bagiannya masih terpilih. Kalau tidak, kalimat itu diberi `needs_review = true` dan guru memilih: pertahankan atau ganti.

**Anti-kembar**

```ts
function normalize(text: string, nickname: string): string {
  return text
    .toLocaleLowerCase('id-ID')
    .replaceAll(nickname.toLocaleLowerCase('id-ID'), ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Sorensen-Dice pada bigram kata, 0..1
function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const w = s.split(' ');
    const out = new Map<string, number>();
    for (let i = 0; i < w.length - 1; i++) {
      const g = w[i] + ' ' + w[i + 1];
      out.set(g, (out.get(g) ?? 0) + 1);
    }
    return out;
  };
  const A = grams(a), B = grams(b);
  let shared = 0, total = 0;
  for (const [g, n] of A) { shared += Math.min(n, B.get(g) ?? 0); total += n; }
  for (const n of B.values()) total += n;
  return total === 0 ? (a === b ? 1 : 0) : (2 * shared) / total;
}
```

- `normalized_hash` = SHA-256 dari `normalize(paragraf, panggilan)`, diperbarui setiap kali kalimat berubah.
- Sama persis: hash sama dengan bagian yang sama milik anak lain di kelas dan semester yang sama. Pengajuan anak ini ditolak dan kedua anak ditandai.
- Mirip: `similarity` 0,90 atau lebih. Hanya peringatan.
- Pemeriksaan wajib dijalankan di server saat mengajukan. Di klien boleh dijalankan juga untuk tampilan langsung.

## Ceklis: simpan otomatis, tanpa sinyal, papan ketik

Satu sel ceklis = (anak, semester, TP) dengan nilai KM, SM, K, atau kosong. Setiap klik langsung tampil di layar, ditulis ke antrean di perangkat, lalu dikirim ke server bertahap.

1. Klik atau tombol menulis `{enrollmentId, nodeId, level, clientUpdatedAt}` ke tabel antrean Dexie.
2. Antrean dikirim 600 ms setelah klik terakhir, atau saat perangkat kembali online, maksimal 200 sel per permintaan.
3. Server melakukan upsert hanya kalau `client_updated_at` baru lebih besar dari yang tersimpan. Jadi kalau dua guru mengubah sel yang sama, perubahan terakhir yang menang.
4. Server menolak sel milik rapor yang statusnya bukan draf atau dikembalikan. Penolakan dikembalikan per sel dan ditampilkan ke guru.
5. Penanda di bilah atas: Tersimpan, Menyimpan, atau Menunggu sinyal (jumlah perubahan).

**Papan ketik di tabel laptop (L2)**

| Tombol | Aksi |
| --- | --- |
| 1, 2, 3 | Isi KM, SM, atau K, lalu pindah ke anak berikutnya di baris yang sama |
| 0 atau Backspace | Kosongkan sel |
| Panah | Pindah sel |
| Enter | Pindah ke TP berikutnya, kembali ke anak pertama |
| Tab dan Shift+Tab | Pindah ke anak berikutnya atau sebelumnya |

**HP (G2)**: satu TP per layar dengan tiga tombol tingkat per anak. Tombol Isi yang kosong dengan SM meminta konfirmasi dan tercatat di log audit.

## API dan server actions

Antarmuka memakai Server Actions. Route handler hanya untuk berkas, cetak, dan halaman orang tua. Semua input divalidasi Zod dan semua aksi memanggil `authorize` lebih dulu.

| Nama | Jenis | Peran | Input | Hasil |
| --- | --- | --- | --- | --- |
| `getChecklistMatrix` | action | guru, kepala | classId, semesterId, subelementId | TP, anak, isi sel |
| `saveChecklistCells` | action | guru, kepala | semesterId, maksimal 200 sel | sel tersimpan, sel ditolak beserta alasan |
| `saveSemesterRecord` | action | guru, kepala | enrollmentId, semesterId, berat, tinggi, lingkar kepala, ketidakhadiran | data dan peringatan rentang |
| `saveGrowthRatings` | action | guru, kepala | enrollmentId, semesterId, 7 nilai K/C/B | data |
| `setCocurricularActivity` | action | guru, kepala | classId, semesterId, nama kegiatan | data |
| `composeReport` | action | guru, kepala | reportId, bagian (opsional) | bagian dan kalimat |
| `listVariants` | action | guru, kepala | sentenceId | varian dengan jumlah pemakaian di kelas |
| `replaceSentence` | action | guru, kepala | sentenceId, bankId | kalimat |
| `editSentence` | action | guru, kepala | sentenceId, teks maksimal 300 karakter | kalimat dengan `edited = true` |
| `checkDuplicates` | action | guru, kepala | classId, semesterId | pasangan sama persis dan mirip |
| `submitReports` | action | guru, kepala | daftar reportId | yang terajukan dan yang ditolak beserta alasan |
| `reviewReport` | action | kepala | reportId, setujui atau kembalikan, catatan | rapor |
| `publishReports` | action | admin, kepala | daftar reportId | rapor |
| `unlockReport` | action | kepala | reportId, alasan | rapor berstatus draf |
| `createShareLink` | action | admin, kepala, guru | reportId | URL dan teks WhatsApp |
| `revokeShareLink` | action | admin, kepala | shareLinkId | ok |
| `importStudents` | action | admin, kepala | berkas .xlsx | jumlah dibuat dan galat per baris |
| checkToken | action publik | tanpa sesi | kode token | berlaku atau tidak, kuota; tanpa menyebut lembaga lain |
| activateToken | action publik | tanpa sesi | kode token, data lembaga, persetujuan pemrosesan data, akun pertama | lembaga dan sesi masuk |
| createToken | action | super admin | kuota, untuk PAUD (opsional) | kode utuh |
| cancelToken | action | super admin | tokenId (hanya status baru) | ok |
| addQuota | action | super admin | institutionId, jumlah, catatan | kuota total dan terpakai |
| `importCurriculum` | action | pengelola | berkas JSON | versi template |
| `upsertBankSentence` | action | pengelola (global), kepala (lembaga) | node, tingkat, bagian, teks | kalimat |
| `POST /api/print-jobs` | route | admin, kepala | jenis halaman, anak atau kelas, semester, draf | jobId |
| `GET /api/print-jobs/:id` | route | admin, kepala |  | status dan URL unduhan bertanda tangan |
| `GET /print/:jobId/:part` | route internal | worker dengan token HMAC |  | HTML siap cetak |
| `GET /r/:token` | route publik | orang tua |  | formulir PIN atau rapor |
| `POST /r/:token/pin` | route publik | orang tua | PIN 6 angka | cookie 30 menit atau galat dan sisa percobaan |
| `POST /r/:token/refleksi` | route publik | orang tua dengan cookie | teks maksimal 500 karakter | ok |

Bentuk galat selalu `{ ok: false, code, message, fields? }`. `message` berbahasa Indonesia dan bisa langsung ditampilkan. `code` salah satu dari `FORBIDDEN`, `VALIDATION`, `NOT_FOUND`, `LOCKED`, `DUPLICATE_PARAGRAPH`, `QUOTA_EXCEEDED, TOKEN_INVALID, TOKEN_USED`, `CONFLICT`.

## Spesifikasi cetak PDF

Setiap halaman rapor adalah rute HTML dengan CSS cetak. Worker membukanya dengan Playwright dan menyimpan hasilnya sebagai PDF. Tata letak mengikuti gambar C1–C7 di docs/desain/layar/7 Cetak A4 dan tabel Halaman di map pada tab PRD.

**Halaman dan ukuran**

```css
@page { size: A4; margin: 15mm 15mm 15mm 25mm; }       /* kiri 25 mm untuk lubang map */
@page :left { margin: 15mm 25mm 15mm 15mm; }           /* hanya bila cetak bolak-balik */
body { font: 11pt/17pt 'Source Serif 4', serif; color: #000; }
.label { font: 600 10pt/14pt 'Source Sans 3', sans-serif; }
thead { display: table-header-group; }                 /* kepala tabel ceklis berulang */
tr, .kotak-narasi { break-inside: avoid; }
```

- Ukuran F4 (215 × 330 mm) memakai susunan yang sama bila dipilih di pengaturan lembaga.
- Font Source Sans 3 dan Source Serif 4 (lisensi OFL) disimpan sebagai woff2 di repositori, tidak dimuat dari CDN, supaya hasil cetak selalu sama.
- Kotak narasi tingginya minimal 52 mm dan bertambah kalau teks lebih panjang. Teks tidak pernah dipotong.
- Kaki halaman: nama anak, kelompok, tahun ajaran, semester, dan nomor halaman, misalnya "Kirana Putri, Kelompok B, 2026/2027 semester 2, halaman 3".
- Pratinjau sebelum terbit diberi tanda air "DRAF" diagonal dengan opasitas 15%.
- Hanya pita sub-elemen yang berwarna (abu-abu muda). Selebihnya hitam putih.

**Jenis job**

| Job | Halaman | Lingkup |
| --- | --- | --- |
| `awal` | 1–3: sampul, petunjuk, identitas | Per anak atau per kelas |
| `semester` | 4–6: ceklis, kokurikuler dan tumbuh kembang, narasi | Per anak atau per kelas |
| `halaman7` | 7: data semester, tanda tangan, refleksi | Per anak atau per kelas |
| `lengkap` | 1–7 | Per anak |

- Job kelas: satu PDF per anak dibuat berurutan, lalu digabung dengan pdf-lib dan diurutkan menurut nama anak.
- Berkas disimpan di `institutions/{institutionId}/print/{jobId}.pdf` dan diunduh lewat tautan bertanda tangan 5 menit.
- Target: 1 anak di bawah 5 detik, 15 anak di bawah 60 detik dengan 2 job bersamaan.
- Uji regresi visual: setiap jenis halaman dirender dari data uji ke PNG, lalu dibandingkan dengan gambar acuan. Perbedaan di atas 0,1% piksel membuat tes gagal.

## Sistem desain

Arah visual "Lembar Resmi": navy untuk kerangka, satu biru (pita) untuk aksi, kertas putih untuk isi rapor, dan ceklis berkolom KM/SM/K seperti buku. Aturan lengkap, resep tiap layar, dan larangan ada di `docs/desain/DESIGN.md`. Kode jadi ada di kit desain: `apps/web/app/tokens.css`, `apps/web/components/ui/`, dan `scripts/cek-desain.mjs`. Kalau bagian ini berbeda dengan DESIGN.md, DESIGN.md yang dipakai.

| Lapisan | Isi |
| --- | --- |
| Token | Tailwind v4 `@theme` di `tokens.css`. Palet, ukuran huruf, radius, dan bayangan bawaan Tailwind dimatikan |
| Warna inti | tinta #1A2433, map #0F2340, pita #1F5FAF (satu-satunya warna aksi), latar #F2F4F7, kertas #FFFFFF, garis-kontrol #7D8797 |
| Warna makna | berhasil #1E7A4C, perhatian #A15C00, bahaya #B42318, stempel #5B3FA6 (disetujui), stabilo #FFE45E (paragraf mirip) |
| Huruf | Source Sans 3 untuk antarmuka, Source Serif 4 hanya untuk isi rapor, dari paket @fontsource-variable |
| Ikon | lucide-react, garis 2 |
| Komponen | Kerangka, Navigasi, Tombol, TandaStatus, TabBagian, Ceklis, KertasRapor, Umpan, Kelas, Formulir |
| Titik patah | Satu, 1024px: di bawahnya tata letak HP, di atasnya laptop |
| Pemeriksa | `pnpm cek:desain` menolak hex, nilai arbitrer, palet bawaan, dan emoji. Wajib lolos sebelum commit |

Semua pasangan warna sudah diukur: teks minimal 4,5:1, kontrol minimal 3:1. Acuan visual: gambar semua layar di docs/desain/layar/ (dari FigCraft), menggantikan kanvas "Pilihan Desain e-Rapor" baris 1, serta layar contoh `app/(contoh)/contoh/isi-rapor` dan `app/(contoh)/contoh/kelas`.

## Keamanan, log, dan operasional

Semua aturan keamanan dicek di server dan diuji otomatis. Klien dianggap tidak bisa dipercaya.

**Keamanan**

- Kata sandi minimal 8 karakter, di-hash oleh Better Auth. Masuk dibatasi 5 kali gagal per 10 menit per email dan IP.
- Verifikasi dua langkah wajib untuk pengelola platform.
- Header keamanan: CSP dengan nonce, `X-Frame-Options: DENY`, HSTS. Halaman `/r/...` memakai `X-Robots-Tag: noindex`.
- Unggahan diperiksa dari isi berkas, bukan ekstensinya. Gambar dikodekan ulang dengan sharp untuk membuang metadata lokasi. Ukuran maksimal 2 MB untuk foto dan 5 MB untuk Excel. Aktivasi token dibatasi 10 percobaan per jam per IP.
- Token tautan orang tua: 32 byte acak, base64url. Yang disimpan hanya SHA-256-nya. PIN = tanggal lahir DDMMYY. Lima kali salah mengunci 15 menit. Sesi orang tua berupa cookie 30 menit untuk satu rapor saja.
- Rute cetak internal hanya menerima token HMAC dari job yang sedang berjalan.

**Log audit wajib**

`report.submit`, `report.return`, `report.approve`, `report.publish`, `report.unlock`, `checklist.bulk_fill`, `sentence.edit`, `share.create`, `share.revoke`, `share.pin_failed`, `share.locked`, `share.open`, `token.create, token.cancel, token.activate, token.failed, quota.add`, `student.delete`, `curriculum.import`.

**Operasional**

- Docker Compose berisi caddy, web, worker, postgres, dan minio di VPS Indonesia. Migrasi dijalankan otomatis saat rilis.
- Rilis dan perawatan di luar pukul 18.00–23.00, saat guru biasanya mengisi rapor.
- Cadangan `pg_dump` harian dan salinan bucket berkas ke lokasi kedua di Indonesia, disimpan 30 hari. Uji pemulihan setiap bulan.
- Peringatan otomatis untuk galat baru di Sentry, server tidak bisa dihubungi, disk di atas 80%, dan antrean cetak lebih dari 20 job.
- Tiga lingkungan: lokal, staging dengan data palsu, dan produksi. Data anak asli tidak pernah dipakai di lokal atau staging.

## Pengujian

Setiap kriteria penerimaan di tab PRD menjadi minimal satu tes otomatis. Tes berjalan di CI untuk setiap perubahan.

| Jenis | Alat | Yang diuji |
| --- | --- | --- |
| Unit | Vitest | Tingkat sub-elemen dan aturan seri, pemilihan varian yang stabil, batas 700 karakter, narasi kokurikuler, `normalize` dan `similarity`, batas kuota saat tambah dan impor anak, token sekali pakai, kunci PIN |
| Integrasi | Vitest dengan PostgreSQL di Docker | Setiap server action menolak peran yang salah dan lembaga lain (matriks hak akses), upsert ceklis dengan konflik waktu, alur status rapor |
| Ujung ke ujung | Playwright Test | Guru mengisi ceklis tanpa sinyal lalu tersinkron; narasi tersusun; paragraf kembar menahan pengajuan; kepala menyetujui; admin mencetak kelas; orang tua salah PIN 5 kali lalu terkunci; refleksi tercetak di halaman 7 |
| Visual PDF | Playwright dan pixelmatch | Halaman 1–7 dibandingkan dengan gambar acuan |
| Beban | k6 | 300 guru menyimpan ceklis bersamaan, 50 PDF kelas per jam |

Data uji dibuat oleh generator dengan nama Indonesia fiktif dan tanggal lahir acak antara 2019 dan 2023.

## Struktur proyek dan konvensi kode

Satu repositori pnpm berisi web, worker, dan data kurikulum. Nama di kode memakai bahasa Inggris sesuai skema database. Semua teks antarmuka berbahasa Indonesia dan dikumpulkan di satu berkas pesan.

```text
e-rapor-paud/
  AGENTS.md                        aturan untuk agen koding (dibaca otomatis OpenCode)
  apps/
    web/
      app/
        tokens.css                 token desain Tailwind v4
        (auth)/masuk, aktivasi, undangan/[token]
        (guru)/kelas/[classId]/ceklis, anak/[enrollmentId]/narasi, data-semester, cek
        (lembaga)/kelas, anak, impor, cetak, pengaturan, persetujuan, bank-narasi
        (pengelola)/lembaga, token, kurikulum, bank-narasi
        (contoh)/contoh/           layar acuan isi-rapor dan kelas, dihapus sebelum rilis
        r/[token]/                 halaman orang tua
        print/[jobId]/[part]/      halaman cetak internal
        api/print-jobs/
      server/
        auth.ts  authorize.ts  db.ts  scoped.ts
        actions/                   satu berkas per area: checklist, reports, students, tokens, bank
      lib/
        cn.ts
        narasi/                    compose.ts  duplicates.ts  normalize.ts
        tokens/  pin/
        offline/                   antrean Dexie dan sinkronisasi
      components/ui/               Kerangka, Navigasi, Tombol, TandaStatus, TabBagian, Ceklis, KertasRapor, Umpan, Kelas, Formulir
      messages/id.ts               semua teks antarmuka
      db/schema.ts  db/migrations/
    worker/                        konsumen pg-boss dan Playwright
  packages/
    curriculum/                    JSON kurikulum, skema Zod, skrip impor
  scripts/
    cek-desain.mjs                 pemeriksa konsistensi tampilan
  docs/
    desain/DESIGN.md               sistem desain dan resep layar
    desain/layar/                  gambar semua layar (FigCraft) dan INDEKS.md
    prd/                           ekspor dokumen ini
  docker-compose.yml
```

- ESLint dan Prettier wajib lulus. TypeScript strict, tanpa `any` dan tanpa `@ts-ignore`.
- Setiap server action berbentuk: validasi Zod, `authorize`, transaksi database, tulis log audit kalau termasuk daftar wajib, lalu kembalikan hasil atau galat berformat standar.
- Kueri selalu lewat `scoped(ctx)` yang menambahkan filter `institution_id`.
- Komit kecil dengan pesan berbentuk `feat:`, `fix:`, `test:`, atau `chore:`.

## Urutan pembangunan

Dua belas langkah, dikerjakan berurutan. Setiap langkah dianggap selesai hanya kalau syarat selesainya terpenuhi dan semua tes lama tetap lulus.

| No | Langkah | Fitur | Syarat selesai |
| --- | --- | --- | --- |
| 1 | Fondasi proyek: monorepo, Next.js, Drizzle, Docker Compose, CI |  | `pnpm test` dan lint lulus di CI, halaman kosong jalan di Docker |
| 2 | Masuk, `aktivasi token dan isian awal PAUD, peran, undangan guru, authorize, buat token (super admin, minimal)` | F01 | Tes matriks hak akses lulus untuk semua peran |
| 3 | Template kurikulum: skema JSON, validator, impor, halaman pengelola | F04 | Contoh di bagian Data template terimpor dan pohonnya tampil |
| 4 | Tahun ajaran, semester, kelas, guru, anak, identitas, impor Excel, batas kuota | F02, F03 | Impor 30 anak kurang dari 1 menit dengan baris salah ditandai |
| 5 | Ceklis kelas di HP dan laptop, simpan otomatis, antrean tanpa sinyal | F05, F06 | Tes ujung ke ujung tanpa sinyal lalu tersinkron lulus |
| 6 | Data semester, kokurikuler, tumbuh kembang | F07, F08 | Isian tersimpan dan peringatan rentang tampil |
| 7 | Bank narasi, penyusunan narasi, ganti dan edit kalimat | F09, F10, F12 | Semua tes unit algoritma lulus |
| 8 | Anti-kembar, pengajuan, persetujuan, status, log audit | F11, F13, F19 | Paragraf kembar menahan pengajuan di tes ujung ke ujung |
| 9 | Cetak halaman 1–7, antrean, unduhan | F14 | Gambar acuan disetujui pemilik produk, 15 anak di bawah 60 detik |
| 10 | Tautan orang tua, PIN, refleksi | F15, F16 | Kunci setelah 5 PIN salah dan refleksi tercetak di halaman 7 |
| 11 | Dasbor super admin: daftar token, tambah kuota, pantau lembaga | F17 | Token sekali pakai, batas kuota, dan tambah kuota lulus tes |
| 12 | Pengerasan keamanan, uji beban, staging pilot | F18 | Uji beban k6 lulus dan staging berisi data palsu siap didemokan |

**Aturan untuk agen yang membangun**

- Jangan menebak hal yang ada di daftar Pertanyaan terbuka di tab PRD. Tanyakan ke pemilik produk.
- Perubahan skema selalu lewat migrasi baru, tidak pernah mengedit migrasi lama.
- Setiap langkah menambah tes. Jangan menonaktifkan atau melewati tes yang gagal.
- Semua tampilan mengikuti docs/desain/DESIGN.md: pakai komponen di components/ui dan resep layar bagian 7, dan jalankan pnpm cek:desain sebelum commit.
- Jangan memakai data anak asli di lokal atau staging.
