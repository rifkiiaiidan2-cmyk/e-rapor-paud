"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bidang, BidangPanjang, BidangPilih, KelompokBidang } from "@/components/ui/Formulir";
import { BidangTanggal } from "@/components/ui/BidangTanggal";
import { Tombol } from "@/components/ui/Tombol";
import { Catatan } from "@/components/ui/Umpan";
import { BATAS, POLA_NISN } from "@/lib/batas";
import { hariIni } from "@/lib/tanggal";
import { TEKS } from "@/messages/id";
import type { AnakTampil } from "@/server/layanan/anak";
import { ubahAnakAction } from "@/server/actions/anak";

/**
 * Formulir A3 Identitas murid (DESIGN.md 7.9).
 *
 * Isian dikirim sekaligus dengan SATU tombol utama, bukan disimpan otomatis: butir identitas
 * saling melengkapi dan salah satunya wajib (nama lengkap, panggilan, tanggal lahir), jadi
 * menyimpan setengah jadi hanya akan menyisakan data yang tidak bisa dicetak. Alasannya sama
 * dengan A6 tahun ajaran (laporan 018), dan karena itu StatusSimpan tidak dipakai di sini.
 *
 * Yang dikirim hanya butir identitas. Kelas TIDAK ikut: pindah kelas bukan urusan layar ini, dan
 * skema ubah di server memang tidak menerima classId (server/layanan/anak.ts).
 *
 * Butir yang dikosongkan dikirim sebagai teks kosong dan disimpan sebagai null oleh layanan, jadi
 * butir yang tidak diketahui tidak menyimpan string kosong. Tanggal memakai BidangTanggal
 * (ketikan dd/mm/yyyy), bukan masukan tanggal bawaan.
 */
type Isian = {
  fullName: string;
  nickname: string;
  birthDate: string;
  sex: "L" | "P";
  nisn: string;
  nis: string;
  birthPlace: string;
  religion: string;
  childOrder: string;
  admittedAgeGroup: string;
  admittedOn: string;
  fatherName: string;
  fatherJob: string;
  motherName: string;
  motherJob: string;
  guardianName: string;
  guardianJob: string;
  phone: string;
  addressStreet: string;
  addressVillage: string;
  addressDistrict: string;
  addressCity: string;
  addressProvince: string;
};

/** Nama bidang (kunci Zod) untuk daftar galat di atas formulir. */
const LABEL_BIDANG: Record<string, string> = {
  fullName: TEKS.identitasAnak.labelNama,
  nickname: TEKS.identitasAnak.labelPanggilan,
  birthDate: TEKS.identitasAnak.labelTanggalLahir,
  sex: TEKS.identitasAnak.labelJenisKelamin,
  nisn: TEKS.identitasAnak.labelNisn,
  nis: TEKS.identitasAnak.labelNis,
  birthPlace: TEKS.identitasAnak.labelTempatLahir,
  religion: TEKS.identitasAnak.labelAgama,
  childOrder: TEKS.identitasAnak.labelAnakKe,
  admittedAgeGroup: TEKS.identitasAnak.labelKelompokUsia,
  admittedOn: TEKS.identitasAnak.labelTanggalMasuk,
  fatherName: TEKS.identitasAnak.labelNamaAyah,
  fatherJob: TEKS.identitasAnak.labelPekerjaanAyah,
  motherName: TEKS.identitasAnak.labelNamaIbu,
  motherJob: TEKS.identitasAnak.labelPekerjaanIbu,
  guardianName: TEKS.identitasAnak.labelNamaWali,
  guardianJob: TEKS.identitasAnak.labelPekerjaanWali,
  phone: TEKS.identitasAnak.labelTelepon,
  addressStreet: TEKS.identitasAnak.labelJalan,
  addressVillage: TEKS.identitasAnak.labelKelurahan,
  addressDistrict: TEKS.identitasAnak.labelKecamatan,
  addressCity: TEKS.identitasAnak.labelKota,
  addressProvince: TEKS.identitasAnak.labelProvinsi,
};

const KELOMPOK_USIA = ["2-3", "3-4", "4-5", "5-6"] as const;
type KelompokUsia = (typeof KELOMPOK_USIA)[number];

/** Nilai pemilih "Kelompok usia saat masuk" menjadi nilai yang diterima skema server. */
function keKelompokUsia(nilai: string): KelompokUsia | undefined {
  return KELOMPOK_USIA.find((k) => k === nilai);
}

function dariAnak(anak: AnakTampil): Isian {
  return {
    fullName: anak.fullName,
    nickname: anak.nickname,
    birthDate: anak.birthDate,
    sex: anak.sex,
    nisn: anak.nisn ?? "",
    nis: anak.nis ?? "",
    birthPlace: anak.birthPlace ?? "",
    religion: anak.religion ?? "",
    childOrder: anak.childOrder === null ? "" : String(anak.childOrder),
    admittedAgeGroup: anak.admittedAgeGroup ?? "",
    admittedOn: anak.admittedOn ?? "",
    fatherName: anak.fatherName ?? "",
    fatherJob: anak.fatherJob ?? "",
    motherName: anak.motherName ?? "",
    motherJob: anak.motherJob ?? "",
    guardianName: anak.guardianName ?? "",
    guardianJob: anak.guardianJob ?? "",
    phone: anak.phone ?? "",
    addressStreet: anak.addressStreet ?? "",
    addressVillage: anak.addressVillage ?? "",
    addressDistrict: anak.addressDistrict ?? "",
    addressCity: anak.addressCity ?? "",
    addressProvince: anak.addressProvince ?? "",
  };
}

export function FormIdentitas({
  anak,
  kembaliKe,
}: {
  anak: AnakTampil;
  /** rute kelas asal, untuk tombol Batal */
  kembaliKe: string;
}) {
  const router = useRouter();
  const [isi, setIsi] = useState<Isian>(() => dariAnak(anak));
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);

  function ubah<K extends keyof Isian>(kunci: K, nilai: Isian[K]) {
    setIsi((lama) => ({ ...lama, [kunci]: nilai }));
    /* Pesan galat bidang hilang begitu isinya diperbaiki. */
    setGalat((lama) => {
      if (!lama[kunci]) return lama;
      const sisa = { ...lama };
      delete sisa[kunci];
      return sisa;
    });
    setTersimpan(false);
  }

  /** Pemeriksaan yang bisa dilakukan tanpa server; sisanya ditolak Zod di layanan. */
  function periksa(): Record<string, string> {
    const temuan: Record<string, string> = {};
    if (isi.fullName.trim().length < 2) temuan.fullName = TEKS.identitasAnak.galat.namaPendek;
    if (isi.nickname.trim() === "") temuan.nickname = TEKS.identitasAnak.galat.panggilanKosong;
    if (isi.birthDate === "") {
      temuan.birthDate = TEKS.identitasAnak.galat.tanggalLahirKosong;
    } else if (isi.birthDate > hariIni()) {
      temuan.birthDate = TEKS.galat.tanggalLahirMasaDepan;
    }
    if (isi.childOrder !== "") {
      const urutan = Number(isi.childOrder);
      if (!Number.isInteger(urutan) || urutan < 1 || urutan > 20) temuan.childOrder = TEKS.galat.anakKeTidakSah;
    }
    if (isi.phone !== "" && !/^[0-9 +()-]*$/.test(isi.phone)) temuan.phone = TEKS.galat.teleponTidakSah;
    /* NISN tepat 10 angka, sama dengan POLA_NISN yang dipakai skema server (T-034b). */
    if (isi.nisn.trim() !== "" && !POLA_NISN.test(isi.nisn.trim())) temuan.nisn = TEKS.galat.nisnTidakSah;
    return temuan;
  }

  async function kirim(peristiwa: FormEvent<HTMLFormElement>) {
    peristiwa.preventDefault();
    setGalatServer(null);
    const temuan = periksa();
    setGalat(temuan);
    if (Object.keys(temuan).length > 0) return;

    setMemuat(true);
    const hasil = await ubahAnakAction({
      studentId: anak.id,
      fullName: isi.fullName.trim(),
      nickname: isi.nickname.trim(),
      birthDate: isi.birthDate,
      sex: isi.sex,
      nisn: isi.nisn.trim(),
      nis: isi.nis.trim(),
      birthPlace: isi.birthPlace.trim(),
      religion: isi.religion.trim(),
      /* Kosong = tidak dikirim; teks kosong di bidang lain disimpan sebagai null oleh layanan. */
      childOrder: isi.childOrder === "" ? undefined : Number(isi.childOrder),
      admittedAgeGroup: keKelompokUsia(isi.admittedAgeGroup),
      admittedOn: isi.admittedOn === "" ? undefined : isi.admittedOn,
      fatherName: isi.fatherName.trim(),
      fatherJob: isi.fatherJob.trim(),
      motherName: isi.motherName.trim(),
      motherJob: isi.motherJob.trim(),
      guardianName: isi.guardianName.trim(),
      guardianJob: isi.guardianJob.trim(),
      phone: isi.phone.trim(),
      addressStreet: isi.addressStreet.trim(),
      addressVillage: isi.addressVillage.trim(),
      addressDistrict: isi.addressDistrict.trim(),
      addressCity: isi.addressCity.trim(),
      addressProvince: isi.addressProvince.trim(),
    });
    setMemuat(false);

    if (!hasil.ok) {
      setGalatServer(hasil.message);
      if (hasil.fields) setGalat(hasil.fields);
      return;
    }

    setIsi(dariAnak(hasil.data));
    setGalat({});
    setTersimpan(true);
    /* Kepala layar dan daftar anak di A2 ikut berubah nama setelah disimpan. */
    router.refresh();
  }

  const kunciGalat = Object.keys(galat);
  const panggilan = isi.nickname.trim();

  return (
    <form onSubmit={kirim} className="flex max-w-3xl flex-col gap-4" noValidate>
      {kunciGalat.length > 0 && (
        <Catatan ragam="bahaya">
          <span className="block">{TEKS.identitasAnak.galat.ringkas(kunciGalat.length)}</span>
          <ul className="mt-1 flex flex-col gap-0.5">
            {kunciGalat.map((kunci) => (
              <li key={kunci}>
                <a href={`#bidang-${kunci}`} className="underline underline-offset-4">
                  {LABEL_BIDANG[kunci] ?? kunci}
                </a>
              </li>
            ))}
          </ul>
        </Catatan>
      )}
      {galatServer && <Catatan ragam="bahaya">{galatServer}</Catatan>}
      {tersimpan && <Catatan ragam="berhasil">{TEKS.identitasAnak.berhasil(panggilan || anak.nickname)}</Catatan>}

      <KelompokBidang judul={TEKS.identitasAnak.kelompokIdentitas}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Bidang
            id="bidang-fullName"
            label={TEKS.identitasAnak.labelNama}
            bantuan={TEKS.identitasAnak.bantuanNama}
            required
            maxLength={BATAS.namaAnak}
            value={isi.fullName}
            onChange={(p) => ubah("fullName", p.target.value)}
            galat={galat.fullName}
            autoComplete="off"
          />
          <Bidang
            id="bidang-nickname"
            label={TEKS.identitasAnak.labelPanggilan}
            bantuan={TEKS.identitasAnak.bantuanPanggilan}
            required
            maxLength={BATAS.panggilanAnak}
            value={isi.nickname}
            onChange={(p) => ubah("nickname", p.target.value)}
            galat={galat.nickname}
            autoComplete="off"
          />
          <BidangTanggal
            id="bidang-birthDate"
            label={TEKS.identitasAnak.labelTanggalLahir}
            bantuan={TEKS.identitasAnak.bantuanTanggalLahir}
            required
            nilai={isi.birthDate}
            onUbah={(iso) => ubah("birthDate", iso)}
            galat={galat.birthDate}
          />
          <BidangPilih
            id="bidang-sex"
            label={TEKS.identitasAnak.labelJenisKelamin}
            required
            value={isi.sex}
            onChange={(p) => ubah("sex", p.target.value === "P" ? "P" : "L")}
            galat={galat.sex}
            pilihan={[
              { nilai: "L", label: TEKS.identitasAnak.jenisLaki },
              { nilai: "P", label: TEKS.identitasAnak.jenisPerempuan },
            ]}
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.identitasAnak.kelompokKependudukan}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Bidang
            id="bidang-nisn"
            label={TEKS.identitasAnak.labelNisn}
            bantuan={TEKS.identitasAnak.bantuanNisn}
            maxLength={BATAS.nisn}
            value={isi.nisn}
            onChange={(p) => ubah("nisn", p.target.value)}
            galat={galat.nisn}
            inputMode="numeric"
            autoComplete="off"
          />
          <Bidang
            id="bidang-nis"
            label={TEKS.identitasAnak.labelNis}
            bantuan={TEKS.identitasAnak.bantuanNis}
            maxLength={BATAS.nis}
            value={isi.nis}
            onChange={(p) => ubah("nis", p.target.value)}
            galat={galat.nis}
            autoComplete="off"
          />
          <Bidang
            id="bidang-birthPlace"
            label={TEKS.identitasAnak.labelTempatLahir}
            maxLength={BATAS.tempatLahir}
            value={isi.birthPlace}
            onChange={(p) => ubah("birthPlace", p.target.value)}
            galat={galat.birthPlace}
            autoComplete="off"
          />
          <Bidang
            id="bidang-religion"
            label={TEKS.identitasAnak.labelAgama}
            maxLength={BATAS.agama}
            value={isi.religion}
            onChange={(p) => ubah("religion", p.target.value)}
            galat={galat.religion}
            autoComplete="off"
          />
          {/*
            "Anak ke-" memakai BidangPilih, bukan Bidang bertipe angka: nilainya bilangan bulat
            1 sampai 20 (skema Zod), jadi daftar pilihan lebih cepat diisi dan tidak memunculkan
            penghitung sisa karakter yang selalu menyala di bidang dua digit.
          */}
          <BidangPilih
            id="bidang-childOrder"
            label={TEKS.identitasAnak.labelAnakKe}
            bantuan={TEKS.identitasAnak.bantuanAnakKe}
            value={isi.childOrder}
            onChange={(p) => ubah("childOrder", p.target.value)}
            galat={galat.childOrder}
            pilihan={[
              { nilai: "", label: "Belum diisi" },
              ...Array.from({ length: 20 }, (_, i) => ({ nilai: String(i + 1), label: String(i + 1) })),
            ]}
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.identitasAnak.kelompokMasuk}>
        <div className="grid gap-4 lg:grid-cols-2">
          <BidangPilih
            id="bidang-admittedAgeGroup"
            label={TEKS.identitasAnak.labelKelompokUsia}
            bantuan={TEKS.identitasAnak.bantuanKelompokUsia}
            value={isi.admittedAgeGroup}
            onChange={(p) => ubah("admittedAgeGroup", p.target.value)}
            galat={galat.admittedAgeGroup}
            pilihan={[
              { nilai: "", label: "Belum diisi" },
              ...KELOMPOK_USIA.map((k) => ({
                nilai: k,
                label: TEKS.kelasAnak.kelompokUsia(...(k.split("-") as [string, string])),
              })),
            ]}
          />
          <BidangTanggal
            id="bidang-admittedOn"
            label={TEKS.identitasAnak.labelTanggalMasuk}
            nilai={isi.admittedOn}
            onUbah={(iso) => ubah("admittedOn", iso)}
            galat={galat.admittedOn}
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.identitasAnak.kelompokOrangTua}>
        <div className="grid gap-4 lg:grid-cols-2">
          <Bidang
            id="bidang-fatherName"
            label={TEKS.identitasAnak.labelNamaAyah}
            maxLength={BATAS.namaOrangTua}
            value={isi.fatherName}
            onChange={(p) => ubah("fatherName", p.target.value)}
            galat={galat.fatherName}
            autoComplete="off"
          />
          <Bidang
            id="bidang-fatherJob"
            label={TEKS.identitasAnak.labelPekerjaanAyah}
            maxLength={BATAS.pekerjaanOrangTua}
            value={isi.fatherJob}
            onChange={(p) => ubah("fatherJob", p.target.value)}
            galat={galat.fatherJob}
            autoComplete="off"
          />
          <Bidang
            id="bidang-motherName"
            label={TEKS.identitasAnak.labelNamaIbu}
            maxLength={BATAS.namaOrangTua}
            value={isi.motherName}
            onChange={(p) => ubah("motherName", p.target.value)}
            galat={galat.motherName}
            autoComplete="off"
          />
          <Bidang
            id="bidang-motherJob"
            label={TEKS.identitasAnak.labelPekerjaanIbu}
            maxLength={BATAS.pekerjaanOrangTua}
            value={isi.motherJob}
            onChange={(p) => ubah("motherJob", p.target.value)}
            galat={galat.motherJob}
            autoComplete="off"
          />
          <Bidang
            id="bidang-guardianName"
            label={TEKS.identitasAnak.labelNamaWali}
            bantuan={TEKS.identitasAnak.bantuanWali}
            maxLength={BATAS.namaOrangTua}
            value={isi.guardianName}
            onChange={(p) => ubah("guardianName", p.target.value)}
            galat={galat.guardianName}
            autoComplete="off"
          />
          <Bidang
            id="bidang-guardianJob"
            label={TEKS.identitasAnak.labelPekerjaanWali}
            maxLength={BATAS.pekerjaanOrangTua}
            value={isi.guardianJob}
            onChange={(p) => ubah("guardianJob", p.target.value)}
            galat={galat.guardianJob}
            autoComplete="off"
          />
          <Bidang
            id="bidang-phone"
            label={TEKS.identitasAnak.labelTelepon}
            bantuan={TEKS.identitasAnak.bantuanTelepon}
            maxLength={BATAS.telepon}
            value={isi.phone}
            onChange={(p) => ubah("phone", p.target.value)}
            galat={galat.phone}
            inputMode="tel"
            autoComplete="off"
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.identitasAnak.kelompokAlamat}>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <BidangPanjang
              id="bidang-addressStreet"
              label={TEKS.identitasAnak.labelJalan}
              rows={2}
              maxLength={BATAS.alamatJalan}
              value={isi.addressStreet}
              onChange={(p) => ubah("addressStreet", p.target.value)}
              galat={galat.addressStreet}
            />
          </div>
          <Bidang
            id="bidang-addressVillage"
            label={TEKS.identitasAnak.labelKelurahan}
            maxLength={BATAS.kelurahan}
            value={isi.addressVillage}
            onChange={(p) => ubah("addressVillage", p.target.value)}
            galat={galat.addressVillage}
            autoComplete="off"
          />
          <Bidang
            id="bidang-addressDistrict"
            label={TEKS.identitasAnak.labelKecamatan}
            maxLength={BATAS.kecamatan}
            value={isi.addressDistrict}
            onChange={(p) => ubah("addressDistrict", p.target.value)}
            galat={galat.addressDistrict}
            autoComplete="off"
          />
          <Bidang
            id="bidang-addressCity"
            label={TEKS.identitasAnak.labelKota}
            maxLength={BATAS.kota}
            value={isi.addressCity}
            onChange={(p) => ubah("addressCity", p.target.value)}
            galat={galat.addressCity}
            autoComplete="off"
          />
          <Bidang
            id="bidang-addressProvince"
            label={TEKS.identitasAnak.labelProvinsi}
            maxLength={BATAS.provinsi}
            value={isi.addressProvince}
            onChange={(p) => ubah("addressProvince", p.target.value)}
            galat={galat.addressProvince}
            autoComplete="off"
          />
        </div>
      </KelompokBidang>

      <KelompokBidang judul={TEKS.identitasAnak.kelompokPasfoto}>
        <Catatan ragam="info">{TEKS.identitasAnak.catatanPasfoto}</Catatan>
      </KelompokBidang>

      <Catatan ragam="info">{TEKS.identitasAnak.catatanIdentitas}</Catatan>

      <div className="flex flex-wrap justify-end gap-2.5">
        <Tombol onClick={() => router.push(kembaliKe)}>{TEKS.identitasAnak.tombolBatal}</Tombol>
        <Tombol type="submit" ragam="utama" memuat={memuat}>
          {TEKS.identitasAnak.tombolSimpan(panggilan)}
        </Tombol>
      </div>
    </form>
  );
}
