#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE ENGLISH UI KEY LIST, GENERATED FROM THE CALL SITES (IR-15).

   apps/web/src/ui.en.json is a BUILD ARTIFACT, exactly like questions.html and
   evidence.html, and for the same reason: a hand-maintained copy deck goes
   stale the first week and nobody finds out until a Spanish speaker reads an
   English sentence. CI runs this generator before the parity gate, so a
   sentence written into app.ts today is in the key list today.

   WHERE THE KEYS COME FROM. Two shapes, and nothing else is allowed:

     1. t("...") and ti`...` at the point the sentence is written. The key is
        the English text itself (see the header of apps/web/src/i18n.ts for
        why), so this generator's whole job is to read the literal and decode
        its escapes the way the JavaScript engine will.

     2. TABLES marked with a /* i18n-keys *​/ comment. A const is evaluated once
        at module load, so a t() inside the literal would freeze whichever
        language the page happened to boot in; those tables are read through
        t() at the USE site instead, and the marker is what tells this file
        where their sentences live. `i18n-keys[field, field]` narrows it to the
        named properties (SAMPLE_PERSONAS carries ids and answer maps as well
        as its banner paragraph).

   THE DYNAMIC-CALL GATE. Because shape 2 exists, t() can be called with
   something that is not a literal, and an unnoticed t(someVariable) would be a
   sentence with no key and therefore no possible translation. Every such call
   site is listed in DYNAMIC_CALLS below and the set has to match exactly: a
   new one fails this generator until somebody writes down what table it reads.
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";

const APP = "apps/web/src/app.ts";
const OUT = "apps/web/src/ui.en.json";
const src = readFileSync(APP, "utf8");

/* Every t() call whose argument is not a string literal, with the table it
   reads. Each one is a deliberate use-site lookup; see the block comment. */
const DYNAMIC_CALLS = [
  "t(MODE_LINES[mode])",
  "t(MODE_LABELS[payload.mode])",
  "t(proxy ? n.them : n.you)",
  "t(phaseFor(item.id))",
  "t(itemPhase)",
  "t(MONTH_NAMES[Number(m[2]) - 1] ?? m[2]!)",
  "t(persona.banner)",
  /* Proxy mode (2026-09-04). The two closed lists on the intro screen
     (PROXY_RELATIONSHIPS, PROXY_BASES) and the missing-answer vocabulary
     (MISSING_LABEL), all read at the use site for the reason in the header:
     a const is evaluated once at module load and would freeze whichever
     language the page booted in. */
  "t(o.label)",
  "t(MISSING_LABEL[missingKindOf(id)])",
];

/* ---------- a JS-literal scanner, shared shape with readability.test.ts ---- */
function endOfString(s, open) {
  const q = s[open];
  for (let i = open + 1; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { i += 1; continue; }
    if (q === "`" && c === "$" && s[i + 1] === "{") {
      let depth = 1; i += 2;
      for (; i < s.length && depth > 0; i++) {
        const d = s[i];
        if (d === '"' || d === "'" || d === "`") { i = endOfString(s, i); continue; }
        if (d === "{") depth += 1;
        else if (d === "}") depth -= 1;
      }
      i -= 1;
      continue;
    }
    if (c === q) return i;
  }
  throw new Error("unterminated string literal in " + APP);
}

/** Escapes the JS engine will process, so the key here is the string the page
    renders. Anything not listed drops its backslash, which is what JS does. */
function cook(raw) {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] !== "\\") { out += raw[i]; continue; }
    const n = raw[++i];
    if (n === "n") out += "\n";
    else if (n === "t") out += "\t";
    else if (n === "r") out += "\r";
    else if (n === "b") out += "\b";
    else if (n === "f") out += "\f";
    else if (n === "v") out += "\v";
    else if (n === "0" && !/[0-9]/.test(raw[i + 1] ?? "")) out += "\0";
    else if (n === "x") { out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 3), 16)); i += 2; }
    else if (n === "u" && raw[i + 1] === "{") {
      const close = raw.indexOf("}", i);
      out += String.fromCodePoint(parseInt(raw.slice(i + 2, close), 16));
      i = close;
    } else if (n === "u") { out += String.fromCharCode(parseInt(raw.slice(i + 1, i + 5), 16)); i += 4; }
    else if (n === "\n") { /* line continuation */ }
    else out += n;
  }
  return out;
}

/** The pieces of a template literal: its text with each ${...} removed. The
    key is those pieces joined by {0}, {1} ... which is exactly what
    i18n.templateKey() produces at runtime from the same template. */
function templateParts(raw) {
  const parts = [];
  let buf = "";
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === "\\") { buf += c + (raw[i + 1] ?? ""); i += 1; continue; }
    if (c === "$" && raw[i + 1] === "{") {
      let depth = 1; let j = i + 2;
      for (; j < raw.length && depth > 0; j++) {
        const d = raw[j];
        if (d === '"' || d === "'" || d === "`") { j = endOfString(raw, j); continue; }
        if (d === "{") depth += 1;
        else if (d === "}") { depth -= 1; if (depth === 0) break; }
      }
      parts.push(buf); buf = ""; i = j;
      continue;
    }
    buf += c;
  }
  parts.push(buf);
  return parts.map(cook);
}

const templateKey = (parts) => parts.reduce((acc, part, i) => (i === 0 ? part : `${acc}{${i - 1}}${part}`), "");

const keys = [];
const seen = new Set();
/* WHERE EACH KEY WAS WRITTEN (v0.83.0). The offset of a key's first call site
   in app.ts, kept so a second tool can say WHICH SCREEN a sentence belongs to
   without walking the file a second time with a second scanner. The Spanish
   review page needs that ("never show a bare string without saying where it
   lives"), and two implementations of this walk is how the two answers start
   to differ. Nothing in the emitted ui.en.json changes. */
const offsets = new Map();
const add = (key, where, offset) => {
  if (key === "") throw new Error(`${where}: empty i18n key`);
  if (key.includes("{") && !/^(?:[^{}]|\{\d+\})*$/.test(key)) {
    throw new Error(`${where}: a key may only contain {0}-style placeholders: ${JSON.stringify(key)}`);
  }
  if (seen.has(key)) return;
  seen.add(key);
  keys.push(key);
  if (typeof offset === "number") offsets.set(key, offset);
};

/* ---------- shape 1: t("...") and ti`...` --------------------------------- */
/* The walk RECURSES into template holes. `${t(MODE_LABELS[m])}` inside a ti``
   sentence is a real call site, and a scanner that skips a template literal
   whole cannot see it; three of them hid there on the first run of this file. */
const dynamicFound = [];
const wordChar = /[A-Za-z0-9_$.]/;
function harvest(s, base) {
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const n = s[i + 1];
    if (c === "/" && n === "/") { i = s.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "/" && n === "*") { i = s.indexOf("*/", i) + 1; continue; }
    const prev = i === 0 ? "" : s[i - 1];
    if (c === "t" && n === "i" && s[i + 2] === "`" && !wordChar.test(prev)) {
      const end = endOfString(s, i + 2);
      const raw = s.slice(i + 3, end);
      add(templateKey(templateParts(raw)), "ti template at offset " + (base + i), base + i);
      harvestHoles(raw, base + i + 3);
      i = end;
      continue;
    }
    if (c === "t" && n === "(" && !wordChar.test(prev)) {
      const q = s[i + 2];
      if (q === '"' || q === "'" || q === "`") {
        const end = endOfString(s, i + 2);
        if (s[end + 1] === ")") {
          const body = s.slice(i + 3, end);
          add(q === "`" ? templateKey(templateParts(body)) : cook(body), "t() at offset " + (base + i), base + i);
          if (q === "`") harvestHoles(body, base + i + 3);
          i = end + 1;
          continue;
        }
      }
      let depth = 0; let j = i + 1;
      for (; j < s.length; j++) {
        const d = s[j];
        if (d === '"' || d === "'" || d === "`") { j = endOfString(s, j); continue; }
        if (d === "(") depth += 1;
        else if (d === ")") { depth -= 1; if (depth === 0) break; }
      }
      dynamicFound.push(s.slice(i, j + 1));
      i = j;
      continue;
    }
    if (c === '"' || c === "'") { i = endOfString(s, i); continue; }
    if (c === "`") {
      const end = endOfString(s, i);
      harvestHoles(s.slice(i + 1, end), base + i + 1);
      i = end;
      continue;
    }
  }
}
function harvestHoles(raw, base) {
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c === "\\") { i += 1; continue; }
    if (c !== "$" || raw[i + 1] !== "{") continue;
    let depth = 1; let j = i + 2;
    for (; j < raw.length && depth > 0; j++) {
      const d = raw[j];
      if (d === '"' || d === "'" || d === "`") { j = endOfString(raw, j); continue; }
      if (d === "{") depth += 1;
      else if (d === "}") { depth -= 1; if (depth === 0) break; }
    }
    harvest(raw.slice(i + 2, j), base + i + 2);
    i = j;
  }
}
harvest(src, 0);

/* ---------- shape 2: /* i18n-keys *​/ tables ------------------------------- */
const MARKER = /\/\*\s*i18n-keys(?:\[([^\]]*)\])?[\s\S]*?\*\/\s*(?:\/\*[\s\S]*?\*\/\s*)*(const\s+[A-Za-z_$][\w$]*)/g;
let tables = 0;
for (const m of src.matchAll(MARKER)) {
  tables += 1;
  const fields = (m[1] ?? "").split(",").map((f) => f.trim()).filter(Boolean);
  const declStart = m.index + m[0].length - m[2].length;
  // The declaration runs to the first semicolon that is not inside a literal.
  let i = src.indexOf("=", declStart);
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i];
    const n2 = src[i + 1];
    if (c === "/" && n2 === "/") { i = src.indexOf("\n", i); continue; }
    if (c === "/" && n2 === "*") { i = src.indexOf("*/", i) + 1; continue; }
    if (c === '"' || c === "'" || c === "`") { i = endOfString(src, i); continue; }
    if (c === "{" || c === "[" || c === "(") depth += 1;
    else if (c === "}" || c === "]" || c === ")") depth -= 1;
    else if (c === ";" && depth === 0) break;
  }
  const block = src.slice(declStart, i);
  const label = m[2];
  // Property values only: `name: "..."`, or bare elements of an array.
  for (let j = 0; j < block.length; j++) {
    const c = block[j];
    const n3 = block[j + 1];
    if (c === "/" && n3 === "/") { j = block.indexOf("\n", j); if (j < 0) break; continue; }
    if (c === "/" && n3 === "*") { j = block.indexOf("*/", j) + 1; continue; }
    if (c !== '"' && c !== "'" && c !== "`") continue;
    const end = endOfString(block, j);
    const before = block.slice(0, j);
    const prop = /([A-Za-z_$][\w$]*)\s*:\s*$/.exec(before)?.[1] ?? null;
    const isKeyPosition = /:\s*$/.test(block.slice(end + 1, end + 3));
    if (!isKeyPosition && (fields.length === 0 || (prop && fields.includes(prop)))) {
      add(cook(block.slice(j + 1, end)), `${label} in ${APP}`, declStart + j);
    }
    j = end;
  }
}

/* The scan, for a second reader. tools/build-spanish-review.mjs imports this
   module to learn which of app.ts's declarations each sentence was written in;
   importing is what keeps ONE scanner. Everything below the gate runs only
   when this file is the program being run. */
export const UI_KEYS = keys;
export const UI_KEY_OFFSETS = offsets;
export const UI_SOURCE = src;

const isMain = process.argv[1] &&
  new URL(`file://${process.argv[1]}`).pathname === new URL(import.meta.url).pathname;

/* ---------- the dynamic-call gate ----------------------------------------- */
const norm = (x) => x.replace(/\s+/g, " ").trim();
const found = [...new Set(dynamicFound.map(norm))].sort();
const declared = [...new Set(DYNAMIC_CALLS.map(norm))].sort();
if (isMain && JSON.stringify(found) !== JSON.stringify(declared)) {
  console.error("BUILD-I18N FAILED: the non-literal t() call sites are not the ones DYNAMIC_CALLS declares.");
  for (const f of found) if (!declared.includes(f)) console.error(`  + undeclared: ${f}`);
  for (const d of declared) if (!found.includes(d)) console.error(`  - declared but gone: ${d}`);
  console.error("Each one reads an /* i18n-keys */ table. Add it to DYNAMIC_CALLS, or use a literal.");
  process.exit(1);
}

keys.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const out = {
  language: "en",
  note:
    "GENERATED by tools/build-i18n.mjs from the t() and ti`` call sites in apps/web/src/app.ts. " +
    "Never hand-edit: change the sentence in app.ts and run the generator. The key IS the English " +
    "sentence, so English rendering is the identity function and cannot drift from this list.",
  keys
};
if (isMain) {
  writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
  console.log(
    `build-i18n: ${keys.length} English UI strings from ${APP} ` +
    `(${tables} marked tables, ${found.length} declared dynamic call sites) -> ${OUT}`
  );
}
