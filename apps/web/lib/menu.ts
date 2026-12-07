import {
  BookOpen,
  Building2,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  KeyRound,
  Layers,
  Library,
  Link2,
  ListChecks,
  Printer,
  ScrollText,
  Settings,
  Upload,
  Users,
} from "lucide-react";
import type { PeranLembaga } from "@/server/peran";
import type { ItemMenu } from "@/components/ui/Navigasi";
import { TEKS } from "@/messages/id";

/**
 * Menu tiap peran (DESIGN.md bagian 6). Maksimal 7 item di laptop dan 4 di HP.
 *
 * Rute yang belum dibangun tetap ditulis apa adanya: A1, A4, K1, K2, K3, K4, K6, A7, dan
 * dasbor pengelola menyusul pada langkah 4, 6, 7, dan 11. Guru memakai rute kelas yang
 * dipilih dulu (G1, langkah 5).
 *
 * Item keempat menu HP berlabel "Pengaturan", bukan "Lainnya": lembar "Lainnya" butuh
 * komponen Dialog Radix yang belum ada di kit. Sampai itu dibuat, label menyebut tujuannya.
 */

const GURU: { laptop: ItemMenu[]; hp: ItemMenu[] } = {
  laptop: [
    { href: "/kelas", label: TEKS.menu.kelasSaya, ikon: Users },
    { href: "/kelas/ceklis", label: TEKS.menu.ceklisPerTp, ikon: ListChecks },
    { href: "/kelas/cek", label: TEKS.menu.cekDanAjukan, ikon: FileCheck2 },
    { href: "/kelas/anak", label: TEKS.menu.dataAnak, ikon: GraduationCap },
  ],
  hp: [
    { href: "/kelas", label: TEKS.menu.kelas, ikon: Users },
    { href: "/kelas/ceklis", label: TEKS.menu.ceklis, ikon: ListChecks },
    { href: "/kelas/cek", label: TEKS.menu.ajukan, ikon: FileCheck2 },
    { href: "/akun", label: TEKS.menu.akun, ikon: Settings },
  ],
};

const KEPALA: { laptop: ItemMenu[]; hp: ItemMenu[] } = {
  laptop: [
    { href: "/persetujuan", label: TEKS.menu.persetujuan, ikon: ClipboardCheck },
    { href: "/kelas-anak", label: TEKS.menu.kelasDanAnak, ikon: Users },
    { href: "/cetak", label: TEKS.menu.cetak, ikon: Printer },
    { href: "/tautan", label: TEKS.menu.tautanOrangTua, ikon: Link2 },
    { href: "/bank-narasi", label: TEKS.menu.bankNarasi, ikon: BookOpen },
    { href: "/log", label: TEKS.menu.log, ikon: ScrollText },
    { href: "/pengaturan", label: TEKS.menu.pengaturan, ikon: Settings },
  ],
  hp: [
    { href: "/persetujuan", label: TEKS.menu.persetujuan, ikon: ClipboardCheck },
    { href: "/kelas-anak", label: TEKS.menu.kelas, ikon: Users },
    { href: "/cetak", label: TEKS.menu.cetak, ikon: Printer },
    { href: "/pengaturan", label: TEKS.menu.pengaturan, ikon: Settings },
  ],
};

const ADMIN: { laptop: ItemMenu[]; hp: ItemMenu[] } = {
  laptop: [
    { href: "/kelas-anak", label: TEKS.menu.kelasDanAnak, ikon: Users },
    { href: "/impor", label: TEKS.menu.impor, ikon: Upload },
    { href: "/cetak", label: TEKS.menu.cetak, ikon: Printer },
    { href: "/tautan", label: TEKS.menu.tautanOrangTua, ikon: Link2 },
    { href: "/pengaturan", label: TEKS.menu.pengaturan, ikon: Settings },
  ],
  hp: [
    { href: "/kelas-anak", label: TEKS.menu.kelas, ikon: Users },
    { href: "/cetak", label: TEKS.menu.cetak, ikon: Printer },
    { href: "/tautan", label: TEKS.menu.tautan, ikon: Link2 },
    { href: "/pengaturan", label: TEKS.menu.pengaturan, ikon: Settings },
  ],
};

const PENGELOLA: ItemMenu[] = [
  { href: "/pengelola/lembaga", label: TEKS.menu.lembaga, ikon: Building2 },
  { href: "/pengelola/token", label: TEKS.menu.token, ikon: KeyRound },
  /* Kurikulum dan Bank narasi berbagi ikon BookOpen sampai laporan 010; gambar P3 membedakannya. */
  { href: "/pengelola/kurikulum", label: TEKS.menu.kurikulum, ikon: Layers },
  { href: "/pengelola/bank-narasi", label: TEKS.menu.bankNarasi, ikon: Library },
  { href: "/pengelola/log", label: TEKS.menu.logAudit, ikon: ScrollText },
];

const tandai = (daftar: ItemMenu[], aktif?: string): ItemMenu[] =>
  daftar.map((item) => (aktif && item.href === aktif ? { ...item, aktif: true } : item));

/**
 * Menu untuk peran yang dipegang akun di lembaga aktif. Kepala satuan didahulukan karena
 * ia memegang semua hak admin lembaga (PRD bagian peran).
 */
export function menuPeran(peran: readonly PeranLembaga[], aktif?: string): { laptop: ItemMenu[]; hp: ItemMenu[] } {
  const dasar = peran.includes("kepala_satuan") ? KEPALA : peran.includes("admin") ? ADMIN : GURU;
  return { laptop: tandai(dasar.laptop, aktif), hp: tandai(dasar.hp.length > 0 ? dasar.hp : dasar.laptop.slice(0, 4), aktif) };
}

/** Menu pengelola platform (super admin). Bukan peran lembaga, jadi dipanggil terpisah. */
export function menuPengelola(aktif?: string): { laptop: ItemMenu[]; hp: ItemMenu[] } {
  return { laptop: tandai(PENGELOLA, aktif), hp: [] };
}
