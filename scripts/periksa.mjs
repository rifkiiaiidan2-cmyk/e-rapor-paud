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
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const cepat = process.argv.includes("--cepat");
const pkg = existsSync("package.json") ? JSON.parse(readFileSync("package.json", "utf8")) : { scripts: {} };
const ada = (s) => Boolean(pkg.scripts && pkg.scripts[s]);
/* Pakai pengelola paket yang memanggil skrip ini (pnpm periksa -> pnpm), selain itu npm. */
const RUN = process.env.npm_execpath ? `"${process.execPath}" "${process.env.npm_execpath}" run -s` : "npm run -s";

function jalankan(nama, perintah) {
  const t0 = Date.now();
  const r = spawnSync(perintah, { shell: true, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  // eslint-disable-next-line no-control-regex
  const keluaran = `${r.stdout ?? ""}${r.stderr ?? ""}`.replace(/\x1b\[[0-9;]*m/g, "").trim().split(/\r?\n/);
  const lolos = r.status === 0;
  return { nama, lolos, detik: Math.round((Date.now() - t0) / 100) / 10, ekor: lolos ? [] : keluaran.slice(-15), keluaran };
}

/**
 * Jumlah tes per pelari dari keluaran `pnpm test`. Tes yang dilewati (test.skip bersyarat,
 * mis. saat PostgreSQL mati) membuat "LOLOS" menyesatkan, jadi jumlahnya selalu ditampilkan.
 * Vitest:     " Tests  77 passed | 1 skipped (78)" dan per berkas "(2 tests | 1 skipped)".
 * Playwright: "  10 passed (13.0s)", "  2 skipped", "  1 failed", dan baris "  -  3 [chromium] › ..." per tes dilewati.
 * null = pelari itu tidak berjalan (mis. unit gagal sehingga e2e tidak dimulai) atau formatnya tidak terbaca.
 */
function hitungTes(keluaran) {
  const kosong = () => ({ lulus: 0, dilewati: 0, gagal: 0, berkasDilewati: [] });
  let unit = null;
  let e2e = null;
  for (const baris of keluaran) {
    const v = baris.match(/^\s*Tests\s+(.+)$/);
    if (v) {
      unit ??= kosong();
      for (const [, n, jenis] of v[1].matchAll(/(\d+) (passed|skipped|failed|todo)/g)) {
        if (jenis === "passed") unit.lulus += Number(n);
        else if (jenis === "failed") unit.gagal += Number(n);
        else unit.dilewati += Number(n);
      }
      continue;
    }
    const vb = baris.match(/^\s*\S\s+(\S+)\s+\(\d+ tests? \|.*?(\d+) skipped/);
    if (vb) (unit ??= kosong()).berkasDilewati.push(vb[1]);
    const p = baris.match(/^\s+(\d+) (passed|skipped|failed|flaky|did not run|interrupted)\b/);
    if (p) {
      e2e ??= kosong();
      const n = Number(p[1]);
      if (p[2] === "passed" || p[2] === "flaky") e2e.lulus += n;
      else if (p[2] === "failed" || p[2] === "interrupted") e2e.gagal += n;
      else e2e.dilewati += n;
    }
    const pd = baris.match(/^\s+-\s+\d+\s+(\[.+)$/);
    if (pd) (e2e ??= kosong()).berkasDilewati.push(pd[1].trim());
  }
  return { unit, e2e };
}

function teksTes(nama, h) {
  if (!h) return `${nama} tidak berjalan atau tidak terbaca`;
  return `${nama} ${h.lulus} lulus, ${h.dilewati} dilewati${h.gagal ? `, ${h.gagal} gagal` : ""}`;
}

function git(args) {
  const r = spawnSync("git", args, { encoding: "utf8" });
  return r.status === 0 ? r.stdout.trim() : "";
}

/**
 * T-036: laporan agent maksimal 40 baris (AGENTS.md, Serah terima no. 2). Laporan 001-022 lahir
 * sebelum aturan ini diperiksa mesin, jadi hanya nomor 023 ke atas yang dihitung.
 */
const BATAS_LAPORAN = 40;
const LAPORAN_DIPERIKSA_MULAI = 23;
function periksaLaporan() {
  const folder = "docs/kerja/laporan";
  const ekor = [];
  for (const berkas of existsSync(folder) ? readdirSync(folder) : []) {
    const nomor = Number(berkas.match(/^(\d{3})-.*\.md$/)?.[1]);
    if (!(nomor >= LAPORAN_DIPERIKSA_MULAI)) continue;
    const baris = readFileSync(`${folder}/${berkas}`, "utf8").replace(/\s+$/, "").split(/\r?\n/).length;
    if (baris > BATAS_LAPORAN) ekor.push(`${folder}/${berkas}: ${baris} baris, maksimal ${BATAS_LAPORAN}. Ringkas: Berkas per folder, Keputusan maksimal 5 butir.`);
  }
  return { nama: "laporan", lolos: ekor.length === 0, detik: 0, ekor };
}

const langkah = [];
langkah.push(ada("typecheck") ? jalankan("typecheck", `${RUN} typecheck`) : { nama: "typecheck", lolos: false, ekor: ["script typecheck belum ada di package.json"] });
langkah.push(jalankan("cek:desain", "node scripts/cek-desain.mjs"));
langkah.push(periksaLaporan());
if (!cepat && ada("test")) {
  const t = jalankan("test", `${RUN} test`);
  t.jumlah = hitungTes(t.keluaran);
  langkah.push(t);
}
for (const l of langkah) delete l.keluaran;
const tes = langkah.find((l) => l.nama === "test")?.jumlah;
const totalDilewati = tes ? (tes.unit?.dilewati ?? 0) + (tes.e2e?.dilewati ?? 0) : 0;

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
  tesDilewati: totalDilewati,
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
  if (l.jumlah) console.log(`       ${teksTes("unit", l.jumlah.unit)}; ${teksTes("e2e", l.jumlah.e2e)}`);
  for (const e of l.ekor) console.log(`       ${e}`);
}
if (totalDilewati) {
  console.log(`\nPERHATIAN: ${totalDilewati} tes dilewati. LOLOS tidak berarti tes ini berjalan; sebut alasannya di laporan.`);
  for (const b of [...(tes.unit?.berkasDilewati ?? []), ...(tes.e2e?.berkasDilewati ?? [])]) console.log(`  ${b}`);
}
if (hasil.berkasBerisiko.length) {
  console.log("\nBerkas berisiko sejak tinjauan terakhir (sebut di laporan bagian Berisiko):");
  for (const b of hasil.berkasBerisiko) console.log(`  ${b.berkas}  [${b.risiko}]  +${b.tambah} -${b.hapus}`);
}
if (hasil.belumCommit) console.log(`\n${hasil.belumCommit} berkas belum di-commit.`);
console.log(`\nRingkasan: docs/kerja/periksa-terakhir.json`);
process.exit(hasil.semuaLolos ? 0 : 1);
