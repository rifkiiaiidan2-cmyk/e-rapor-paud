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

/**
 * Aturan maxLength (butir tinjauan T-031, permintaan pemilik produk 8 Des 2026).
 *
 * Setiap kolom isian harus punya batas panjang, dan pengguna harus tertahan saat mengetik, bukan
 * baru ditolak setelah menekan simpan. Karena itu Bidang, BidangSandi, BidangPanjang, textarea,
 * dan input bertipe teks WAJIB membawa maxLength.
 *
 * Diperiksa per TAG, bukan per baris: penulisan <Bidang ... /> di aplikasi ini selalu satu atribut
 * per baris, jadi atribut maxLength ada di baris lain dari nama tagnya. Yang dikecualikan adalah
 * tipe input yang memang tidak punya isi teks bebas:
 *   - date/time/number (nilainya tanggal/angka, bukan teks),
 *   - hidden, radio, checkbox, file (bukan isian ketik).
 * BidangPilih (select) tidak diperiksa: pilihannya tetap, bukan teks yang diketik.
 */
const TAG_BERBATAS = /<(Bidang|BidangSandi|BidangPanjang|textarea|input)\b/g;
const TIPE_TANPA_BATAS = new Set(["date", "time", "datetime-local", "month", "week", "number", "hidden", "radio", "checkbox", "file", "range", "color"]);

/**
 * Mengambil isi atribut sebuah tag JSX mulai dari indeks '<', berhenti di '>' penutup.
 *
 * Harus paham tiga hal, kalau tidak ia berhenti terlalu cepat:
 *   - tanda kutip ("...", '...', `...`) di dalam nilai atribut,
 *   - kurung kurawal { ... } ekspresi JSX, yang isinya boleh memuat '>' (mis. perbandingan
 *     atau panah fungsi), dan boleh bersarang,
 *   - kurung biasa ( ) di dalam ekspresi, supaya '>' pada panah '=>' tidak dihitung penutup.
 */
function isiTag(teks, mulai) {
  let i = mulai;
  let tandaKutip = null;
  let kurawal = 0;
  while (i < teks.length) {
    const c = teks[i];
    if (tandaKutip) {
      if (c === "\\") i++; // lewati karakter yang di-escape
      else if (c === tandaKutip) tandaKutip = null;
    } else if (c === '"' || c === "'" || c === "`") {
      tandaKutip = c;
    } else if (c === "{") {
      kurawal++;
    } else if (c === "}") {
      kurawal = Math.max(0, kurawal - 1);
    } else if (c === ">" && kurawal === 0) {
      return teks.slice(mulai, i + 1);
    }
    i++;
  }
  return teks.slice(mulai);
}

/**
 * Mengembalikan null bila tag ini sudah benar atau memang dikecualikan, atau alasan pelanggaran.
 * Bidang dan BidangSandi mewarisi maxLength ke <input> di dalamnya, jadi cukup dicek di tagnya.
 */
function periksaMaxLength(tag, isi) {
  if (/maxLength\s*=/.test(isi)) return null;
  const nama = tag.slice(1);
  if (nama === "Bidang" || nama === "BidangSandi" || nama === "BidangPanjang") {
    return `<${nama}> tanpa maxLength. Tambahkan maxLength={BATAS.<kunci>} dari apps/web/lib/batas.ts, sama dengan batas di skema Zod.`;
  }
  const tipe = /type\s*=\s*["']([a-z-]+)["']/.exec(isi);
  if (tipe && TIPE_TANPA_BATAS.has(tipe[1])) return null;
  /* <input> tanpa type = teks, jadi ikut diperiksa. */
  return `<${nama}> bertipe teks tanpa maxLength. Tambahkan maxLength={BATAS.<kunci>} dari apps/web/lib/batas.ts.`;
}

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
    const utuh = readFileSync(berkas, "utf8");
    /* Aturan maxLength memeriksa isi TAG, jadi dijalankan pada teks utuh, bukan per baris. */
    if (/\.tsx$/.test(berkas)) {
      TAG_BERBATAS.lastIndex = 0;
      let temuTag;
      while ((temuTag = TAG_BERBATAS.exec(utuh)) !== null) {
        const isi = isiTag(utuh, temuTag.index);
        if (/cek-desain-abaikan/.test(isi)) continue;
        const alasan = periksaMaxLength(temuTag[0], isi);
        if (!alasan) continue;
        jumlah++;
        const nomorBaris = utuh.slice(0, temuTag.index).split("\n").length;
        console.log(`${rel}:${nomorBaris}  ${temuTag[0]}  -> ${alasan}`);
      }
    }
    const baris = utuh.split(/\r?\n/);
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
