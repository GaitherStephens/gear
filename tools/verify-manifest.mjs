#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   IS THIS COPY THE ONE THAT WAS RELEASED?

   MANIFEST.sha256.json, at the top of a released copy, lists every file in
   the release with its SHA-256 fingerprint, and the version and instrument
   version it belongs to. This recomputes every fingerprint and says, in plain
   words, which files were changed, which are missing and which were added.

   It cannot say who changed a file or why, and a person who changes files
   can change the manifest too. It answers one question: does this folder
   still match the list it came with?

   Left out on purpose: node_modules, dist and .git (installed, built or
   version-control files, not part of a release) and the manifest itself.

     node tools/verify-manifest.mjs            check the folder this tool is in
     node tools/verify-manifest.mjs <folder>   check another copy

   Exit code 0 when everything matches, 1 when anything differs, 2 when
   there is no manifest to check against.
--------------------------------------------------------------------------- */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const MANIFEST = "MANIFEST.sha256.json";
export const SKIP_DIRS = new Set(["node_modules", "dist", ".git"]);

/** Every file under root, as sorted forward-slash paths, minus the skipped
    folders and the manifest. Symbolic links are listed but never followed. */
export function listFiles(root) {
  const out = [];
  const walk = (rel) => {
    for (const d of readdirSync(join(root, rel), { withFileTypes: true })) {
      const p = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) { if (!SKIP_DIRS.has(d.name)) walk(p); }
      else if (p !== MANIFEST) out.push(p);
    }
  };
  walk("");
  return out.sort();
}

export const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = resolve(process.argv[2] || fileURLToPath(new URL("..", import.meta.url)));
  const file = join(root, MANIFEST);
  if (!existsSync(file)) {
    console.error(`verify-manifest: there is no ${MANIFEST} in ${root}, so there is nothing to check this copy against.`);
    process.exit(2);
  }
  const m = JSON.parse(readFileSync(file, "utf8"));
  const want = m.files || {};
  const have = listFiles(root);
  const changed = [], missing = [], extra = [];
  for (const [p, h] of Object.entries(want)) {
    if (!existsSync(join(root, p))) { missing.push(p); continue; }
    if (sha256(readFileSync(join(root, p))) !== h) changed.push(p);
  }
  for (const p of have) if (!(p in want)) extra.push(p);
  const total = Object.keys(want).length;
  console.log(`GEAR v${m.version}, instrument ${m.instrumentVersion}: ${total} files listed.`);
  if (!changed.length && !missing.length && !extra.length) {
    console.log("Every file matches its fingerprint. Nothing is missing and nothing was added.");
    process.exit(0);
  }
  const say = (list, what) => {
    if (!list.length) return;
    console.log(`${list.length} ${list.length === 1 ? "file" : "files"} ${what}:`);
    for (const p of list) console.log(`  ${p}`);
  };
  say(changed, "changed since this release (the contents are different)");
  say(missing, "listed in this release but missing here");
  say(extra, "here but not part of this release (added since)");
  console.log("This copy does not match the release it came with. A changed copy must say that it was changed.");
  process.exit(1);
}
