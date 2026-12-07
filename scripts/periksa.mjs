#!/usr/bin/env node
/**
 * Pemeriksaan gabungan e-Rapor PAUD.  pnpm periksa  [--cepat]
 *
 * Menjalankan typecheck, cek:desain, dan tes, lalu menulis ringkasan PENDEK ke
 * docs/kerja/periksa-terakhir.json. Ringkasan ini yang dibaca peninjau (Claude) lebih dulu,
 * jadi isinya sengaja padat: lolos/gagal per langkah, ekor galat, dan berkas berisiko
 * sejak tinjauan terakhir (commit di docs/kerja/.tinjauan-terakhir).
 *
 * --cepat  lewati tes (untuk perulangan saat mengerjakan; sebelum commit jalankan tanpa --cepat)
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const cepat = process.argv.includes("--cepat");
const pkg = existsSync("package.json") ? JSON.parse(readFileSync("package.json", "utf8")) : { scripts: {} };
const ada = (s) => Boolean(pkg.scripts && pkg.scripts[s]);
/* Pakai pengelola paket yang memanggil skrip ini (pnpm periksa -> pnpm), selain itu npm. */
const RUN = process.env.npm_execpath ? `"${process.execPath}" "${process.env.npm_execpath}" run -s` : "npm run -s";

function jalankan(nama, perintah) {
  const t0 = Date.now();
  const r = spawnSync(perintah, { shell: true, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  const keluaran = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split(/\r?\n/);
  const lolos = r.status === 0;
  return { nama, lolos, detik: Math.round((Date.now() - t0) / 100) / 10, ekor: lolos ? [] : keluaran.slice(-15) };
}

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

const langkah = [];
langkah.push(ada("typecheck") ? jalankan("typecheck", `${RUN} typecheck`) : { nama: "typecheck", lolos: false, ekor: ["script typecheck belum ada di package.json"] });
langkah.push(jalankan("cek:desain", "node scripts/cek-desain.mjs"));
if (!cepat && ada("test")) langkah.push(jalankan("test", `${RUN} test`));

/* Berkas yang berubah sejak tinjauan terakhir, dengan tanda risiko. */
const BERISIKO = [
  [/db\/migrations\//, "migrasi database"],
  [/db\/schema\.ts$/, "skema database"],
  [/server\/(authorize|scoped|auth)\.ts$/, "otorisasi"],
  [/lib\/(narasi|tokens|pin)\//, "logika inti (narasi/token-kuota/PIN)"],
  [/app\/tokens\.css$/, "token desain"],
  [/components\/ui\//, "komponen bersama"],
  [/scripts\/cek-desain\.mjs$/, "pemeriksa desain"],
  [/\.opencode\/agents\//, "aturan agent"],
  [/\.dsh\/skills\//, "aturan agent"],
  [/^AGENTS\.md$/, "aturan agent"],
  [/package\.json$/, "dependensi"],
];
const penanda = existsSync("docs/kerja/.tinjauan-terakhir") ? readFileSync("docs/kerja/.tinjauan-terakhir", "utf8").trim() : "";
const dasar = penanda && git(["cat-file", "-t", penanda]) === "commit" ? penanda : "";
const daftar = (dasar ? git(["diff", "--numstat", `${dasar}..HEAD`]) : git(["show", "--numstat", "--format=", "HEAD"]))
  .split("\n")
  .filter(Boolean)
  .map((b) => {
    const [tambah, hapus, berkas] = b.split("\t");
    const risiko = BERISIKO.find(([p]) => p.test(berkas));
    return { berkas, tambah: Number(tambah) || 0, hapus: Number(hapus) || 0, ...(risiko ? { risiko: risiko[1] } : {}) };
  })
  .filter((x) => !/pnpm-lock\.yaml$|docs\/kerja\/foto\//.test(x.berkas));

const laporan = git(["log", "--format=%h %s", dasar ? `${dasar}..HEAD` : "-1"]).split("\n").filter(Boolean);

const hasil = {
  waktu: new Date().toISOString(),
  commit: git(["rev-parse", "--short", "HEAD"]),
  sejakTinjauan: dasar || "(belum pernah ditinjau: hanya commit terakhir)",
  semuaLolos: langkah.every((l) => l.lolos),
  langkah,
  commitBaru: laporan,
  berkasBerisiko: daftar.filter((x) => x.risiko),
  berkasLain: { jumlah: daftar.filter((x) => !x.risiko).length, barisTambah: daftar.reduce((a, x) => a + x.tambah, 0), barisHapus: daftar.reduce((a, x) => a + x.hapus, 0) },
  belumCommit: git(["status", "--porcelain", "-uall"])
    .split("\n")
    .filter((b) => b && !/docs\/kerja\/(periksa-terakhir\.json|foto\/|\.tinjauan-terakhir)/.test(b)).length,
};

mkdirSync("docs/kerja", { recursive: true });
writeFileSync("docs/kerja/periksa-terakhir.json", JSON.stringify(hasil, null, 1) + "\n");

for (const l of langkah) {
  console.log(`${l.lolos ? "LOLOS" : "GAGAL"}  ${l.nama}${l.detik ? `  (${l.detik} dtk)` : ""}`);
  for (const e of l.ekor) console.log(`       ${e}`);
}
if (hasil.berkasBerisiko.length) {
  console.log("\nBerkas berisiko sejak tinjauan terakhir (sebut di laporan bagian Berisiko):");
  for (const b of hasil.berkasBerisiko) console.log(`  ${b.berkas}  [${b.risiko}]  +${b.tambah} -${b.hapus}`);
}
if (hasil.belumCommit) console.log(`\n${hasil.belumCommit} berkas belum di-commit.`);
console.log(`\nRingkasan: docs/kerja/periksa-terakhir.json`);
process.exit(hasil.semuaLolos ? 0 : 1);
