#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   Injects the icon sprite (tools/sprite.mjs) into every served page, between
   its <!-- sprite:start --> and <!-- sprite:end --> markers.

   Why a generator rather than eight copies: the sprite is chrome, and chrome
   on this site is byte-identical everywhere or it is drift nobody reading one
   page at a time can see (tools/coherence-check.mjs checks 4 and 5 exist for
   exactly that). Three of these pages are themselves generated, so they emit
   the markers empty and this fills them; running a generator and forgetting
   this leaves a page with no sprite, which check 13 then fails.

   Runs in `npm run gate` AFTER build-evidence / build-questions /
   build-crosswalk / build-community-settings and BEFORE stamp-assets.
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";
import { SPRITE, SPRITE_START, SPRITE_END } from "./sprite.mjs";
import { chromePages } from "./served-pages.mjs";

/* DERIVED, not typed (v0.91.0). This was eleven filenames by hand, and a
   twelfth page would have shipped with an empty sprite and no icons until
   somebody noticed a blank square. The answer comes from the directory now;
   see tools/served-pages.mjs for why six files stopped keeping their own
   copy of this list. */
const PAGES = chromePages();

let changed = 0;
const fail = [];
for (const page of PAGES) {
  const url = new URL(`../apps/web/${page}`, import.meta.url);
  const src = readFileSync(url, "utf8");
  const i = src.indexOf(SPRITE_START);
  const j = src.indexOf(SPRITE_END);
  if (i < 0 || j < 0 || j < i) {
    fail.push(`${page}: sprite markers missing. Every page carries ${SPRITE_START}${SPRITE_END} after its skip link.`);
    continue;
  }
  const out = src.slice(0, i + SPRITE_START.length) + SPRITE + src.slice(j);
  if (out !== src) { writeFileSync(url, out); changed++; }
}
if (fail.length) {
  console.error("BUILD-SPRITE FAILED:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`build-sprite: ${SPRITE.length} bytes on ${PAGES.length} pages (${changed} updated)`);
