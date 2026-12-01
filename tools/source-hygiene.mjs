#!/usr/bin/env node
/**
 * SOURCE HYGIENE: no file in this repository may say which communities' HMIS
 * data was studied, or where any such data sits.
 *
 * The rule (2026-10-18): no CoC is named or stored in the tool's data or
 * site, except that a community's own deployment may name that community. The
 * datasets behind the retrospective study are not identified anywhere in GEAR.
 *
 * Scope: EVERY tracked file (git ls-files; in a folder that is not a git
 * checkout, every file under it except node_modules, dist and .git), not only
 * the served pages, and every file's own path. A binary file (one holding a
 * NUL byte) has its path checked and its contents skipped.
 *
 * What fails:
 *  1. A CoC number: two capitals, a hyphen, three digits. Also the compact
 *     forms that name a dataset folder: a state's postal code and three digits
 *     with an optional underscore between, and a lowercase code behind an lsa,
 *     apr, spm or coc prefix. The allowlist is EMPTY and is meant to stay empty:
 *     a community is named by its name, in its own configs folder only.
 *     One known future collision: the improvement register numbers its rows
 *     IR-n and sits in the sixties; its first three-digit number would fail this check. When the
 *     register gets there, change how the register numbers its rows; never
 *     add an allowlist entry.
 *  2. An HMIS vendor or platform name within 60 characters of "export" or
 *     "CoC" on the same line: the way a dataset is located by the software it
 *     came out of. Microsoft's analytics product shares one of the names and
 *     is not a dataset; "Microsoft" immediately before it exempts it.
 *  3. Data folder names and mount paths that locate study data, where the
 *     publisher lists them.
 *
 * A lowercase letter before the code does not shield it (a regex source such
 * as \\b followed by a code is still the code). The patterns below are
 * written so this file does not match itself.
 *
 *   node tools/source-hygiene.mjs                # exit 1 on any hit
 *   node tools/source-hygiene.mjs --root <dir>   # scan another checkout
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const argRoot = process.argv.indexOf("--root");
const ROOT = argRoot > -1 ? resolve(process.argv[argRoot + 1])
  : join(dirname(fileURLToPath(import.meta.url)), "..");

/** Deliberately empty. See rule 1 above. */
const CODE_ALLOWLIST = [];

/* The compact form (no hyphen) is limited to the postal codes a CoC number
   can start with, and needs a non-word neighbour on each side, because
   integrity hashes in package-lock.json are full of capital-capital-digits. */
const STATES = "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|PR|GU|VI|AS|MP";

const CODE_RULES = [
  [/(?<![A-Z0-9])[A-Z]{2}-[0-9]{3}(?![0-9])/g, "a CoC number"],
  [new RegExp(`(?<![A-Za-z0-9+])(?:${STATES})_?[0-9]{3}(?![0-9A-Za-z+=])`, "g"), "a CoC number written without its hyphen"],
  [/(?<![A-Za-z0-9])(?:lsa|apr|spm|coc)[-_]?[a-z]{2}[-_]?[0-9]{3}(?![0-9])/gi, "a CoC number inside a dataset folder name"],
];

/* Vendor and platform names. Each is spelled so the literal in this source is
   not itself a match. */
const VENDOR = new RegExp([
  "Wel+Sky", "Service[ ]?Point", "Bit[f]ocus", "Clar[i]ty", "Ecc[o]via", "Client[ ]?Track",
  "Case[W]orthy", "Foot[h]old", "Bowma[n] Systems", "Medi[w]are", "Adsys[t]ech",
  "Social Solution[s]", "Efforts to Outcome[s]",
].map((s) => `(?<!Microsoft )\\b${s}\\b`).join("|"), "g");
const NEAR = /\bexports?\b|\bCoCs?\b/i;
const WINDOW = 60;

const FOLDER_RULES = [
];

function trackedFiles() {
  if (existsSync(join(ROOT, ".git"))) {
    const out = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 << 20 });
    return out.split("\0").filter(Boolean);
  }
  /* Not a git checkout (a downloaded copy): every file, minus what is never source. */
  const skip = new Set(["node_modules", "dist", ".git"]);
  const out = [];
  const walk = (rel) => {
    for (const d of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      if (skip.has(d.name)) continue;
      const p = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) walk(p); else if (d.isFile()) out.push(p);
    }
  };
  walk("");
  return out.sort();
}

const hits = [];
let scanned = 0;
const scanLine = (line, at) => {
  for (const [rx, why] of CODE_RULES) {
    for (const m of line.matchAll(rx)) {
      if (CODE_ALLOWLIST.includes(m[0])) continue;
      hits.push(`${at}: ${why}: ${JSON.stringify(m[0])}`);
    }
  }
  for (const m of line.matchAll(VENDOR)) {
    const lo = Math.max(0, m.index - WINDOW);
    const ctx = line.slice(lo, m.index + m[0].length + WINDOW);
    if (NEAR.test(ctx)) hits.push(`${at}: an HMIS vendor named next to an export or a CoC: ${JSON.stringify(m[0])}`);
  }
  for (const [rx, why] of FOLDER_RULES) {
    for (const m of line.matchAll(rx)) hits.push(`${at}: ${why}: ${JSON.stringify(m[0])}`);
  }
};
for (const rel of trackedFiles()) {
  scanLine(rel, `${rel} (the file's own path)`);
  let buf;
  try { buf = readFileSync(join(ROOT, rel)); } catch { continue; } // removed in the working tree
  if (buf.includes(0)) continue;
  scanned++;
  const lines = buf.toString("utf8").split(/\r?\n/);
  lines.forEach((line, i) => scanLine(line, `${rel}:${i + 1}`));
}

if (hits.length > 0) {
  console.error(`source-hygiene: ${hits.length} hit(s) in ${scanned} tracked text files. No CoC number, no vendor-located export and no data folder may appear in this repository.`);
  for (const h of hits) console.error(`  ${h}`);
  process.exit(1);
}
console.log(`source-hygiene: ok, ${scanned} tracked text files, no CoC number, no vendor-located export, no data folder.`);
