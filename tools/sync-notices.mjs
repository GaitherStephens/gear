#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE LICENSE TEXTS AND CREDITS TRAVEL WITH THE SITE (v0.102.2).

   NOTICE and the license texts live at the top of the repository, but what
   gets published is apps/web (or a community build copied from it). Apache 2.0
   asks that NOTICE travel with a distribution, and CC BY 4.0 asks that its
   license go with the content, so a copy of the site must carry both. This
   tool copies them into apps/web/licenses/, which every build then copies
   along with the rest of the site. The governance page links to
   /licenses/NOTICE.txt.

     node tools/sync-notices.mjs           write the copies
     node tools/sync-notices.mjs --check   fail if a copy differs (the gate)
--------------------------------------------------------------------------- */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const OUT = path.join(ROOT, "apps", "web", "licenses");
const pairs = [["NOTICE", "NOTICE.txt"]];
for (const f of fs.readdirSync(path.join(ROOT, "LICENSES")).sort()) {
  if (f.endsWith(".txt")) pairs.push([path.join("LICENSES", f), f]);
}
const bad = [];
if (!CHECK) fs.mkdirSync(OUT, { recursive: true });
for (const [from, to] of pairs) {
  const src = fs.readFileSync(path.join(ROOT, from));
  const dest = path.join(OUT, to);
  if (CHECK) {
    if (!fs.existsSync(dest) || !src.equals(fs.readFileSync(dest))) bad.push(to);
  } else {
    fs.writeFileSync(dest, src);
  }
}
if (CHECK) {
  const extra = fs.existsSync(OUT)
    ? fs.readdirSync(OUT).filter((f) => !pairs.some(([, to]) => to === f))
    : [];
  if (bad.length || extra.length) {
    console.error("sync-notices: apps/web/licenses/ does not match NOTICE and LICENSES/: " +
      [...bad.map((f) => f + " differs or is missing"), ...extra.map((f) => f + " is extra")].join("; ") +
      ". Run node tools/sync-notices.mjs.");
    process.exit(1);
  }
  console.log(`sync-notices: ok, ${pairs.length} license and credit files in apps/web/licenses/ match the repository's own.`);
} else {
  console.log(`sync-notices: ${pairs.length} file(s) written to apps/web/licenses/.`);
}
