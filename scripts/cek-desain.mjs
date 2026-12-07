#!/usr/bin/env node
/**
 * Pemeriksa konsistensi desain e-Rapor PAUD.
 * Jalankan: pnpm cek:desain   (atau: node scripts/cek-desain.mjs)
 * Gagal (exit 1) bila kode aplikasi melanggar aturan di docs/desain/DESIGN.md.
 *
 * Diperiksa: apps/web/app dan apps/web/components (kecuali components/ui, yang memang
 * tempat kelas khusus boleh ditulis, dan app/tokens.css, satu-satunya tempat hex).
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const AKAR = process.cwd();
const FOLDER = ["apps/web/app", "apps/web/components"];
const PENGECUALIAN = [join("apps", "web", "components", "ui") + sep, join("apps", "web", "app", "tokens.css")];
const EKSTENSI = /\.(tsx|ts|css)$/;

const ATURAN = [
  { pola: /#[0-9a-fA-F]{3,8}\b/g, pesan: "warna hex langsung. Pakai token: text-tinta, bg-pita, border-garis, dst." },
  { pola: /\b(?:[a-z-]+:)*[a-z]+(?:-[a-z]+)*-\[[^\]]+\]/g, pesan: "nilai arbitrer Tailwind (mis. w-[13px]). Pakai skala token atau buat komponen di components/ui." },
  { pola: /style=\{\{/g, pesan: "atribut style. Pakai kelas Tailwind dari token." },
  { pola: /\b(?:bg|text|border|ring|fill|stroke|from|to|via|outline|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d{2,3})?\b/g, pesan: "palet bawaan Tailwind (sudah dimatikan, kelasnya tidak menghasilkan apa-apa). Pakai token." },
  { pola: /\btext-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g, pesan: "ukuran huruf bawaan. Pakai text-keterangan, text-kecil, text-isi, text-isi-hp, text-judul-kecil, text-judul-hp, text-judul." },
  { pola: /\brounded(?:-(?:none|sm|md|lg|xl|2xl|3xl|full))?\b(?!-)/g, pesan: "radius bawaan. Pakai rounded-kecil, rounded-sedang, atau rounded-bulat." },
  { pola: /\bshadow(?:-(?:sm|md|lg|xl|2xl|inner))?\b(?!-)/g, pesan: "bayangan bawaan. Bayangan hanya shadow-kertas, khusus halaman rapor." },
  { pola: /\bfont-(?:sans|serif|mono)\b/g, pesan: "keluarga huruf bawaan. Pakai font-ui atau font-rapor." },
  { pola: /\b(?:uppercase|bg-gradient-to-[a-z]+|bg-linear-to-[a-z]+)\b/g, pesan: "huruf kapital semua atau gradasi, dilarang di DESIGN.md." },
  { pola: /\p{Extended_Pictographic}/gu, pesan: "emoji. Pakai ikon lucide-react." },
];

function telusuri(dir, hasil = []) {
  let isi;
  try { isi = readdirSync(dir); } catch { return hasil; }
  for (const nama of isi) {
    if (nama === "node_modules" || nama.startsWith(".")) continue;
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) telusuri(p, hasil);
    else if (EKSTENSI.test(nama)) hasil.push(p);
  }
  return hasil;
}

let jumlah = 0;
for (const folder of FOLDER) {
  for (const berkas of telusuri(join(AKAR, folder))) {
    const rel = relative(AKAR, berkas);
    if (PENGECUALIAN.some((x) => rel.startsWith(x))) continue;
    const baris = readFileSync(berkas, "utf8").split(/\r?\n/);
    baris.forEach((teks, i) => {
      if (/cek-desain-abaikan/.test(teks)) return;
      for (const { pola, pesan } of ATURAN) {
        pola.lastIndex = 0;
        const temu = teks.match(pola);
        if (temu) {
          jumlah++;
          console.log(`${rel}:${i + 1}  ${temu[0]}  -> ${pesan}`);
        }
      }
    });
  }
}

if (jumlah) {
  console.log(`\n${jumlah} pelanggaran desain. Perbaiki sebelum commit. Aturan lengkap: docs/desain/DESIGN.md`);
  process.exit(1);
}
console.log("Desain konsisten: tidak ada pelanggaran.");
