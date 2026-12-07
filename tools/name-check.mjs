#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE NAME GATE (v0.100.0, 2026-11-30). The tool is GEAR, the Gaither Entry
   Assessment Record. It was HEAT until the rename (decision D-163), and the
   old proper name may not come back onto anything a person reads.

   WHAT IS READ. Every served page (tools/served-pages.mjs, so a new page is
   read from the day it exists), every script in apps/web including the built
   assessment bundle, both UI string tables (keys and translations), and the
   page generators in tools/, whose output is a served page tomorrow.

   WHAT MAY STILL SAY "HEAT", and nothing else:
     (a) history: an Evidence Register alternative whose reason is dated before the
         rename (the register's own dated record);
     (b) the 60-day notice: the notice sentence (English or Spanish) and the
         page-title suffix, both read from configs/rename.json, and only until
         noticeUntil. After that date this gate FAILS while either is still
         anywhere, which is how the notice comes off on time;
     (c) internalIdentifiers in configs/rename.json: machine keys that keep the old name, each with its reason.
         An entry is a fixed `text`, or a `pattern` (a regular expression) for
         the one place a minifier renames the code around the name: the
         variable in standard:m.literal("HEAT") is whatever esbuild picked for
         that build. A pattern must contain the old name itself, so it can
         never become a way to allow the name in general; the self-test below
         proves it lets that shape through and nothing near it.
   Environment variable names (HEAT_*) never match: the pattern needs a word
   boundary on both sides and "_" is a word character.

   ONLY THE PROPER NAME. The match is upper case, whole word. The common word
   "heat" (heat illness, the health_heat_injury item) is a different word and
   is never touched; check 3 below proves the weather question still says it.

   Modes: default checks the repository. --selftest runs fixed must-fail and
   must-pass strings through the same matcher first. GEAR_NAME_CHECK_TODAY
   (YYYY-MM-DD) overrides today's date, so the expiry can be proven before it
   arrives.
--------------------------------------------------------------------------- */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { servedPages, WEB } from "./served-pages.mjs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const R = JSON.parse(read("configs/rename.json"));
const OLD = R.formerName;
const today = process.env.GEAR_NAME_CHECK_TODAY || new Date().toISOString().slice(0, 10);
const noticeLive = today <= R.noticeUntil;

/* The old name as a whole word. "\nHEAT" inside a JSON or JS string literal is
   an escape followed by the word, so a preceding "\n" counts as a boundary. */
const OLD_RE = new RegExp(`(?:(?<=\\\\n)|(?<![A-Za-z0-9_$]))${OLD}(?![A-Za-z0-9_])`, "g");

/** Blank out every allowed span, then report what is left. Blanking keeps
 *  offsets, so a line number in a failure is the real line. */
function blank(s, needle) {
  if (!needle) return s;
  return s.split(needle).join(" ".repeat(needle.length));
}
function hits(s) {
  const out = [];
  for (const m of s.matchAll(OLD_RE)) {
    const line = s.slice(0, m.index).split("\n").length;
    const from = Math.max(0, m.index - 50);
    out.push({ line, ctx: s.slice(from, m.index + OLD.length + 50).replace(/\s+/g, " ") });
  }
  return out;
}
const NOTICE_TEXTS = [R.notice?.en, R.notice?.es, R.titleSuffix].filter(Boolean);
/* The notice sentence as it appears inside a JS string or JSON value too. */
const encodings = (t) => [t, JSON.stringify(t).slice(1, -1)];

const ID_PATTERNS = R.internalIdentifiers.filter((id) => id.pattern).map((id) => {
  if (!id.pattern.includes(OLD)) {
    console.error(`name-check: internalIdentifiers pattern ${id.pattern} does not name "${OLD}" literally; a pattern may only widen the code around the name, never the name.`);
    process.exit(1);
  }
  return new RegExp(id.pattern, "g");
});
function allowedOutside(s) {
  for (const t of NOTICE_TEXTS) for (const e of encodings(t)) s = blank(s, e);
  for (const id of R.internalIdentifiers) if (id.text) s = blank(s, id.text);
  for (const re of ID_PATTERNS) s = s.replace(re, (m) => " ".repeat(m.length));
  return s;
}

/** The Evidence Register's history: an alternative whose reason opens with a
 *  date before the rename is a dated record and keeps the old name, exactly
 *  as build-evidence.mjs escapes it onto /evidence. */
const escHtml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const EVIDENCE_HISTORY = (() => {
  const ev = JSON.parse(read("instruments/core/0.1.0-pilot/evidence.json"));
  const out = [];
  for (const e of ev.entries) for (const a of e.alternatives ?? []) {
    const d = /^(\d{4}-\d{2}-\d{2})/.exec(a.reason ?? "")?.[1];
    if (d && d < R.renamedOn && OLD_RE.test(a.reason)) out.push(escHtml(a.reason));
    OLD_RE.lastIndex = 0;
  }
  return out;
})();

/* ---- self-test ---------------------------------------------------------- */
const MUST_FAIL = [
  "HEAT is not approved or endorsed by HUD.",
  "<title>Register · HEAT</title>",
  "What HEAT's result says",
  "Linea uno.\\nHEAT cuenta que se abrió una página.",
  "standard: \"HEAT\"",          // not the exact allowlisted spelling
  /* The minified-literal pattern lets one shape through and nothing near it. */
  "x.literal(\"HEAT\")",                    // no standard key
  "label:m.literal(\"HEAT\")",              // a different key
  "standard:m.literal(\"HEAT is here\")",   // more than the name in the literal
  "standard:m.literal(\"HEAT\") HEAT",      // the name again beside an allowed span
  "standard:9m.literal(\"HEAT\")",          // not an identifier
];
const MUST_PASS = [
  "Have you ever needed care because of the heat? Heat stroke counts.",
  "process.env.HEAT_HMIS_SOURCES",
  "health_heat_injury",
  "/api/heat-count",
  "GEAR is not approved or endorsed by HUD.",
  "standard:\"HEAT\"",           // allowlisted internal identifier
  "standard:m.literal(\"HEAT\")",          // the minified schema literal, as built
  "standard:p.literal(\"HEAT\")",          // the same after the minifier renames it
  "{standard:$e.literal(\"HEAT\"),id:1}",  // a two-character name with $, in context
];
function selftest() {
  const bad = [];
  for (const s of MUST_FAIL) if (!hits(allowedOutside(s)).length) bad.push(`must fail, passed: ${s}`);
  for (const s of MUST_PASS) if (hits(allowedOutside(s)).length) bad.push(`must pass, failed: ${s}`);
  if (bad.length) { console.error("name-check self-test FAILED:\n  " + bad.join("\n  ")); process.exit(1); }
  return `${MUST_FAIL.length} must-fail and ${MUST_PASS.length} must-pass`;
}

/* ---- the repository ----------------------------------------------------- */
const fail = [];
const st = selftest();

/* --dir dist/<deployment> reads a BUILT community deployment instead (its
   pages carry the identity band and the community's own words), so the
   release can prove a configured build says the same name. */
const dirArg = process.argv.indexOf("--dir");
const DIR = dirArg > -1 ? process.argv[dirArg + 1] : null;
const surfaces = DIR
  ? readdirSync(join(ROOT, DIR)).filter((f) => /\.(html|js)$/.test(f)).sort().map((f) => `${DIR}/${f}`)
  : [
    ...servedPages().map((f) => `apps/web/${f}`),
    ...readdirSync(WEB).filter((f) => /\.(js|txt)$/.test(f)).map((f) => `apps/web/${f}`),
    /* A copy may serve no .well-known files at all. */
    ...(existsSync(join(WEB, ".well-known")) ? readdirSync(join(WEB, ".well-known")).map((f) => `apps/web/.well-known/${f}`) : []),
    "apps/web/src/app.ts",
    ...readdirSync(join(ROOT, "tools")).filter((f) => /^build-.*\.mjs$/.test(f)).map((f) => `tools/${f}`),
  ];
let scanned = 0;
for (const p of surfaces) {
  let s = read(p);
  /* A bundler writes "ó" as \xF3 or \u00F3; read the text a person sees. */
  if (p.endsWith(".js")) s = s.replace(/\\x([0-9A-Fa-f]{2})|\\u([0-9A-Fa-f]{4})/g, (_m, x, u) => String.fromCharCode(parseInt(x ?? u, 16)));
  if (p.endsWith("/evidence.html")) for (const h of EVIDENCE_HISTORY) s = blank(s, h);
  s = allowedOutside(s);
  for (const h of hits(s)) fail.push(`${p}:${h.line}: "${OLD}" outside history, the notice and the identifier allowlist: ...${h.ctx}...`);
  scanned++;
}
/* The string tables: every key and every translation, never the notes, which
   are the tables' own change log. */
const en = JSON.parse(read("apps/web/src/ui.en.json"));
const es = JSON.parse(read("apps/web/src/ui.es.json"));
const strings = [...en.keys, ...Object.keys(es.strings), ...Object.values(es.strings)];
for (const t of strings) {
  for (const h of hits(allowedOutside(t))) fail.push(`UI string table: "${OLD}" in: ...${h.ctx}...`);
}

/* 2. The notice has an end date, and this is where it is enforced. */
if (!noticeLive) {
  for (const p of surfaces) {
    const s = read(p);
    for (const t of NOTICE_TEXTS) {
      if (encodings(t).some((e) => s.includes(e))) {
        fail.push(`${p}: the rename notice "${t}" was due to come off after ${R.noticeUntil}. ` +
          "Remove it from every page, generator and string table, then empty notice and titleSuffix in configs/rename.json.");
      }
    }
  }
  if (R.notice || R.titleSuffix) {
    fail.push(`configs/rename.json: noticeUntil ${R.noticeUntil} has passed; set "notice" to null and "titleSuffix" to "".`);
  }
}

/* 3. Only the proper name moved. The weather question still says heat, and
      still means weather. */
const core = JSON.parse(read("instruments/core/0.1.0-pilot/core.json"));
const heatItem = [...core.core, ...core.modules.flatMap((m) => m.items)].find((i) => i.id === "health_heat_injury");
if (!heatItem || !/\bheat\b/.test(heatItem.wording) || !/\bHeat stroke\b/.test(heatItem.wording)) {
  fail.push("instruments core.json: health_heat_injury no longer says \"heat\" and \"Heat stroke\". The rename is of the proper name only.");
}

if (fail.length) {
  console.error(`name-check FAILED (${fail.length}):\n  ` + fail.slice(0, 60).join("\n  ") +
    (fail.length > 60 ? `\n  ...and ${fail.length - 60} more` : ""));
  process.exit(1);
}
console.log(`name-check passed: self-test ${st}; ${scanned} served pages, scripts and generators plus ` +
  `${strings.length} UI strings carry "${OLD}" only as history, the notice (${noticeLive ? `live until ${R.noticeUntil}` : "expired"}) ` +
  `or ${R.internalIdentifiers.length} allowlisted identifiers; the weather item still says heat.`);
