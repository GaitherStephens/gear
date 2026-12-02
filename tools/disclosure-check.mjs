#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE DISCLOSURE GATE (v0.100.1, 2026-11-30, decision D-165). Sibling of
   tools/source-hygiene.mjs and tools/name-check.mjs.

   WHY. source-hygiene keeps CoC numbers, vendors and data folders out of every
   tracked file. A results page can still give a data source away without
   naming it: an exact total, a figure for one source, or a trait of one
   source is enough for a determined reader to work out which community it
   is. The study page prints pooled, rounded figures only; this gate keeps it
   that way on every served page.

   WHAT IS READ. Every served page (tools/served-pages.mjs) and, when it has
   been built, every page of every community build under dist/ (a
   community deployment serves the same pages).

   WHAT FAILS.
     1. A per-source label: "CoC" followed by one capital letter, A to E, as a
        whole word. ("CoC APR" is a HUD report and does not match.)
     2. The phrase "data agreement" (also "data sharing agreement" and "data
        use agreement"), in any case: the terms data is shared under say
        something about where it came from.
     3. A number of five or more digits in the text a person reads, unless it
        is (a) a rounded pooled study figure declared in tools/study-pooled.json
        with at most two significant figures, (b) on the short FIXED list
        below, (c) a legal citation (the number follows FR, U.S.C., CFR,
        Executive Order or Pub. L.), or (d) a figure in changelog history on
        the LEGACY list, which is pooled, dated and immutable.

   Modes: default checks the pages. --selftest runs fixed must-fail and
   must-pass strings through the same matcher first. --files <f...> checks the
   named files instead (how the gate was proven against the old page).
--------------------------------------------------------------------------- */
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, basename } from "node:path";
import { servedPages, WEB } from "./served-pages.mjs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

/** Rounded figures used on pages other than /study, each with its reason. */
const FIXED = new Map([
  ["10,000", "rates are stated per 10,000 sessions of a simulated population"],
  ["18,000", "the rounded size of the engine's hostile and random answer test"],
  ["20,000", "the size of a synthetic simulated population"],
]);

/** Figures a served page may carry for a historical reason. Empty since
    v0.105.0: the only entries were old changelog entries, and the changelog
    page is no longer served (its history is an archive the publisher keeps,
    which a public copy does not carry). A new entry needs a reason. */
const LEGACY = new Map([]);

const pooled = JSON.parse(readFileSync(join(ROOT, "tools/study-pooled.json"), "utf8")).figures;
const sigFigs = (s) => String(Number(s.replace(/,/g, ""))).replace(/0+$/, "").length;
const POOLED = new Set(Object.values(pooled).filter((v) => /^\d{1,3}(,\d{3})+$/.test(v) && v.replace(/,/g, "").length >= 5));

const LABEL = /\bCoC [A-E]\b(?![-'])/g;
const AGREEMENT = /\bdata[- ](?:(?:sharing|use)[- ])?agreements?\b/gi;
const BIGNUM = /(?<![\d.,])(?:\d{1,3}(?:,\d{3})+|\d{5,})(?![\d])/g;
const CITATION = /(?:\bPMC|\bPMID:?|\bFR|U\.S\.C\.|\bCFR|Executive Order|Pub\. L\.)\s*(?:§\s*)?$/;

function visibleText(html) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&middot;/g, "·")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

export function check(html, file) {
  const hits = [];
  for (const m of html.matchAll(LABEL)) hits.push(`${file}: a per-source label ${JSON.stringify(m[0])}`);
  for (const m of html.matchAll(AGREEMENT)) hits.push(`${file}: the phrase ${JSON.stringify(m[0])}`);
  const text = visibleText(html);
  const legacy = LEGACY.get(basename(file)) || [];
  for (const m of text.matchAll(BIGNUM)) {
    const n = m[0];
    if (n.replace(/,/g, "").length < 5) continue;
    if (POOLED.has(n) && sigFigs(n) <= 2) continue;
    if (FIXED.has(n)) continue;
    if (legacy.includes(n)) continue;
    if (CITATION.test(text.slice(Math.max(0, m.index - 24), m.index))) continue;
    const ctx = text.slice(Math.max(0, m.index - 50), m.index + n.length + 30).trim();
    hits.push(`${file}: an unrounded number ${n} (…${ctx}…)`);
  }
  return hits;
}

function selftest() {
  const mustFail = [
    "<p>Co" + "C B: 123," + "457 records</p>",
    "<p>because the data agreements that allowed this analysis</p>",
    "<p>under a Data Sharing Agreement</p>",
    "<p>54," + "321 records</p>",
    "<p>312," + "345 sessions</p>",
    "<p>48" + "213 rows</p>",
  ];
  const mustPass = [
    "<p>the CoC APR and the CoC Program</p>",
    "<p>about 300,000 records</p>",
    "<p>24 per 10,000 sessions</p>",
    "<p>80 FR 75791 and 42 U.S.C. 11360(10) and Executive Order 13166</p>",
    "<p>1,234 strata, 5,678 rows</p>",
  ];
  const bad = [];
  for (const s of mustFail) if (check(s, "selftest.html").length === 0) bad.push(`must fail and passed: ${s}`);
  for (const s of mustPass) { const h = check(s, "selftest.html"); if (h.length) bad.push(`must pass and failed: ${s} (${h.join("; ")})`); }
  if (bad.length) { console.error("disclosure-check selftest FAILED:\n  " + bad.join("\n  ")); process.exit(1); }
  console.log(`disclosure-check selftest: ${mustFail.length} must-fail and ${mustPass.length} must-pass strings behave`);
}

const args = process.argv.slice(2);
if (args.includes("--selftest")) selftest();

let files;
const fi = args.indexOf("--files");
if (fi > -1) {
  files = args.slice(fi + 1);
} else {
  files = servedPages().map((f) => join(WEB, f));
  const dist = join(ROOT, "dist");
  if (existsSync(dist)) {
    for (const d of readdirSync(dist)) {
      const dir = join(dist, d);
      if (!statSync(dir).isDirectory()) continue;
      for (const f of readdirSync(dir)) if (f.endsWith(".html")) files.push(join(dir, f));
    }
  }
}

const hits = [];
for (const f of files) hits.push(...check(readFileSync(f, "utf8"), f.replace(ROOT + "/", "")));
if (hits.length) {
  console.error(`disclosure-check: ${hits.length} hit(s). The study's sources must be invisible (D-165): pooled, rounded figures only, no per-source label, no mention of data agreements.`);
  for (const h of hits) console.error("  " + h);
  process.exit(1);
}
console.log(`disclosure-check: ok, ${files.length} pages, no per-source label, no data agreement, no unrounded five-digit figure.`);
