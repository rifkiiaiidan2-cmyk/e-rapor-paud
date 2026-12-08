import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronRight, UserRound } from "lucide-react";
import { Kerangka, KepalaLaptop } from "@/components/ui/Kerangka";
import { Kosong, TabelData } from "@/components/ui/Formulir";
import { KartuLembut } from "@/components/ui/KartuLembut";
import { KepalaHP, Remah } from "@/components/ui/Navigasi";
import { TautanTombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { authorize } from "@/server/authorize";
import { bacaKelasUntukLayar, daftarTahunAjaran } from "@/server/layanan/akademik";
import { daftarAnakKelas, type AnakTampil } from "@/server/layanan/anak";
import { bacaNamaLembaga } from "@/server/layanan/lembaga";
import { NAMA_PERAN } from "@/server/peran";
import { konteksSesi } from "@/server/sesi";
import { menuPeran } from "@/lib/menu";
import { semesterBerjalan } from "@/lib/semester";
import { TEKS } from "@/messages/id";
import { DialogAturGuru } from "./atur-guru";
import { DialogUndangGuru } from "./undang";

/**
 * A2 Detail kelas (resep DESIGN.md 7.8): kepala kelas + tombol kanan (Impor dari Excel, Tambah
 * anak), kartu wali kelas dengan tombol Undang guru pendamping, lalu daftar anak.
 *
 * Wali kelas dibaca dari kelas.wali, yang diisi layanan dari kolom class_teachers.role, BUKAN dari
 * urutan baris (butir tinjauan T-020). Guru pendamping disebut jumlahnya di keterangan kartu.
 *
 * "Ubah" per anak (dan barisnya sendiri di HP) menuju A3, identitas murid
 * (/kelas-anak/<kelasId>/anak/<anakId>), yang sekarang sudah ada.
 */
export default async function HalamanDetailKelas({ params }: { params: Promise<{ kelasId: string }> }) {
  const ctx = await konteksSesi();
  const pengguna = ctx.pengguna;
  if (!pengguna) redirect("/masuk");

  /* Admin lembaga dan kepala satuan saja; guru kembali ke berandanya (menu Kelas saya). */
  if (authorize(ctx, "kelas.kelola")) redirect("/");

  const { kelasId } = await params;
  const lembaga = await bacaNamaLembaga(ctx);
  if (!lembaga.ok) redirect("/");

  const kelas = await bacaKelasUntukLayar(ctx, { classId: kelasId });
  /* Kelas lembaga lain atau id yang tidak ada: halaman tidak ditemukan, bukan layar kosong. */
  if (!kelas.ok) notFound();

  const anak = await daftarAnakKelas(ctx, { classId: kelasId });
  const daftarAnak = anak.ok ? anak.data : [];

  /* Kaki menu samping menyebut semester berjalan dari tahun ajaran kelas ini. */
  const tahun = await daftarTahunAjaran(ctx);
  const semester = tahun.ok ? semesterBerjalan(tahun.data) : null;

  const menu = menuPeran(ctx.peran, "/kelas-anak");
  const jabatan = ctx.peran.includes("kepala_satuan") ? NAMA_PERAN.kepala_satuan : NAMA_PERAN.admin;
  const usia = TEKS.kelasAnak.kelompokUsia(...(kelas.data.ageGroup.split("-") as [string, string]));
  const pendamping = kelas.data.guru.filter((g) => g.peran === "pendamping");
  const sub = kelas.data.wali
    ? TEKS.detailKelas.sub(usia, kelas.data.jumlahAnak, kelas.data.wali.nama)
    : TEKS.detailKelas.subTanpaGuru(usia, kelas.data.jumlahAnak);

  return (
    <Kerangka
      lembaga={lembaga.data.nama}
      menu={menu.laptop}
      menuHP={menu.hp}
      semester={semester?.label ?? TEKS.beranda.semesterBelumDiatur}
      pengguna={pengguna.nama}
      jabatan={jabatan}
    >
      <KepalaHP judul={kelas.data.nama} sub={sub} kembaliKe="/kelas-anak" labelKembali={TEKS.detailKelas.remahKelasAnak} />

      <div className="hidden lg:block">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-garis bg-kertas px-7 py-3.5">
          <Remah
            item={[
              { href: "/kelas-anak", label: TEKS.detailKelas.remahKelasAnak },
              { label: kelas.data.nama },
            ]}
          />
          <div className="ml-auto flex flex-wrap gap-2.5">
            {/*
              Impor dari Excel (A4) sudah ada sejak laporan 022: tombol ini menuju /impor, yang
              meminta admin memilih kelasnya sendiri di layar itu. "Tambah anak" (satu per satu)
              belum punya layar, jadi tombolnya tetap nonaktif dengan alasan di catatan bawah
              daftar (DESIGN.md 8: sebut apa yang bisa dilakukan).
            */}
            <TautanTombol href="/impor" ragam="kedua">
              {TEKS.detailKelas.tombolImpor}
            </TautanTombol>
            <span
              aria-disabled="true"
              className="inline-flex min-h-sentuh cursor-not-allowed items-center justify-center rounded-sedang bg-pita px-4 font-semibold text-putih opacity-45"
            >
              {TEKS.detailKelas.tombolTambahAnak}
            </span>
          </div>
        </div>
        <KepalaLaptop judul={kelas.data.nama} sub={sub} />
      </div>

      {/* pt-4 di laptop: kepala KepalaLaptop tidak memberi jarak bawah sendiri. */}
      <div className="flex flex-col gap-4 px-4 pb-8 pt-3 lg:px-7 lg:pt-4">
        {/* Kartu wali kelas (KartuLembut). Tombol Undang guru pendamping membuka dialog A5. */}
        <KartuLembut
          ikon={<UserRound aria-hidden="true" className="size-5" />}
          judul={
            kelas.data.wali ? `${TEKS.detailKelas.guruKelas}: ${kelas.data.wali.nama}` : TEKS.detailKelas.belumAdaWali
          }
          keterangan={
            kelas.data.wali
              ? [
                  kelas.data.wali.email,
                  pendamping.length > 0
                    ? TEKS.detailKelas.guruPendamping(pendamping.length)
                    : TEKS.detailKelas.belumAdaPendamping,
                ].join(" · ")
              : undefined
          }
          kanan={
            <div className="flex flex-wrap gap-2.5">
              {/* T-026: menugaskan guru yang sudah menjadi anggota lembaga. */}
              <DialogAturGuru kelas={kelas.data} />
              <DialogUndangGuru kelasId={kelas.data.id} namaKelas={kelas.data.nama} waliTerisi={kelas.data.wali !== null} />
            </div>
          }
        />

        {daftarAnak.length === 0 ? (
          /*
            Keadaan kosong wajib punya satu aksi (DESIGN.md 8). Tautannya ke A4 dan bukan tombol
            utama: tombol utama layar ini ada di kepala laptop (Tambah anak), dan satu layar hanya
            boleh punya satu. Di HP, inilah satu-satunya jalan ke layar impor — menu HP admin
            memang tidak memuat Impor (DESIGN.md 6).
          */
          <Kosong
            judul={TEKS.detailKelas.anakKosong}
            keterangan={TEKS.detailKelas.anakKosongKet}
            aksi={
              <TautanTombol href="/impor" ragam="kedua">
                {TEKS.detailKelas.tombolImpor}
              </TautanTombol>
            }
          />
        ) : (
          <>
            <div className="hidden lg:block">
              <TabelData judul={kelas.data.nama} kolom={Object.values(TEKS.detailKelas.kolom)}>
                {daftarAnak.map((a) => {
                  const kurang = identitasKurang(a);
                  return (
                    <tr key={a.id} className="hover:bg-latar">
                      <td className="font-semibold">{a.fullName}</td>
                      <td>{a.nickname ?? "-"}</td>
                      <td className="angka">{tanggal(a.birthDate)}</td>
                      <td>{namaOrangTua(a)}</td>
                      <td className={kurang ? "text-perhatian" : "text-tinta-redup"}>
                        {kurang ?? TEKS.detailKelas.identitasLengkap}
                      </td>
                      <td>
                        <Link
                          href={`/kelas-anak/${kelas.data.id}/anak/${a.id}`}
                          aria-label={TEKS.detailKelas.ubahNama(a.fullName)}
                          className="inline-flex min-h-sentuh items-center text-pita underline underline-offset-4"
                        >
                          {TEKS.detailKelas.tombolUbah}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </TabelData>
            </div>

            <ul className="border-t border-garis bg-kertas lg:hidden">
              {daftarAnak.map((a) => {
                const kurang = identitasKurang(a);
                return (
                  <li key={a.id} className="border-b border-garis-muda last:border-b-0">
                    {/*
                      Di HP, barisnya sendiri tautan ke A3: layar identitas juga bisa dibuka dari HP,
                      hanya tata letaknya yang disederhanakan (DESIGN.md 8).
                    */}
                    <Link
                      href={`/kelas-anak/${kelas.data.id}/anak/${a.id}`}
                      aria-label={TEKS.detailKelas.ubahNama(a.fullName)}
                      className="flex min-h-sentuh items-center gap-3 px-4 py-3 hover:bg-latar"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{a.fullName}</span>
                        <span className="block text-kecil text-tinta-redup">
                          {a.nickname ?? a.fullName} · {tanggal(a.birthDate)}
                        </span>
                        {kurang && <span className="block text-kecil text-perhatian">{kurang}</span>}
                      </span>
                      <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-garis-kontrol" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <Catatan ragam="info">{TEKS.detailKelas.catatanIdentitas}</Catatan>
        <p className="text-kecil text-tinta-redup lg:hidden">{TEKS.detailKelas.hpCatatan}</p>
        {/*
          Tautan balik di dalam kontainer ber-px, jadi tidak menempel ke menu samping di laptop.
          Remah roti di kepala laptop tetap ada; ini untuk HP dan untuk membaca sampai bawah.
        */}
        <Link href="/kelas-anak" className="text-kecil text-pita underline underline-offset-4">
          {TEKS.detailKelas.kembaliKeKelasAnak}
        </Link>
      </div>
    </Kerangka>
  );
}

/** Tanggal lahir panjang, mis. "12 Maret 2021". */
function tanggal(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** Nama orang tua yang tampil di kolom "Orang tua": ibu, ayah, lalu wali. */
function namaOrangTua(a: AnakTampil): string {
  if (a.motherName) return a.motherName;
  if (a.fatherName) return a.fatherName;
  if (a.guardianName) return a.guardianName;
  return "-";
}

/**
 * Identitas yang belum lengkap (keterangan kolom Identitas di A2). Dikembalikan null bila lengkap.
 * Yang diperiksa hanya bagian yang benar-benar tercetak di halaman 3: pasfoto dan NISN.
 */
function identitasKurang(a: AnakTampil): string | null {
  if (!a.photoKey) return TEKS.detailKelas.identitasKurang(TEKS.detailKelas.pasfoto);
  if (!a.nisn) return TEKS.detailKelas.identitasKurang("NISN");
  return null;
}
