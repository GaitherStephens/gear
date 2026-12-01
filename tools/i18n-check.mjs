#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE UI TRANSLATION PARITY GATE (IR-15).

   ONE RULE, AND IT IS THE ONLY THING THAT KEEPS A TRANSLATION HONEST: every
   English string a person can read is EITHER translated OR written down, by
   key, as knowingly still in English. Never neither. Never both.

   The failure this exists to prevent is not a missing translation, which any
   reader notices at once. It is the SILENT one: somebody adds a sentence to
   the assessment in English, nothing anywhere says the Spanish is now short by
   one, and six months later the file claims to be a Spanish assessment while a
   Spanish speaker meets an English sentence in the middle of it with no
   warning and no marking. So a new English sentence fails this gate the day it
   is written, and the two ways to fix it are to translate it or to say out
   loud that it stays English. There is no third.

   THE ALLOWLIST IS THE POINT, not a workaround. ui.es.json ships in part 1
   with every key on the untranslated list, which is why the build is green
   with no Spanish in it: the file is not pretending. Part 2 of IR-15 empties
   the list, and the gate refuses "complete" while anything is on it and
   refuses "incomplete" once nothing is, so the state on the file can never
   drift from the state of the file.

   SCOPE. This gate reads the UI string tables, which are plain JSON. The
   INSTRUMENT translation (core.es.json) is gated by the same rule plus the
   item-version equality check, in packages/test-scenarios/src/i18n.test.ts,
   which can import checkTranslationParity from @heat/instrument-schema and so
   does not have to reimplement it here. Two implementations of one rule is
   how the two answers start to differ.

   Run order in CI: build-i18n.mjs (writes ui.en.json from the call sites),
   then this.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const en = read("apps/web/src/ui.en.json");
const fail = [];

/* Languages with a UI table. One row per ui.<lang>.json. */
const LANGS = [["es", "apps/web/src/ui.es.json"]];

if (en.language !== "en" || !Array.isArray(en.keys) || en.keys.length === 0) {
  fail.push("apps/web/src/ui.en.json is not the generated English key list (run tools/build-i18n.mjs)");
}
const enKeys = new Set(en.keys ?? []);
if ((en.keys ?? []).length !== enKeys.size) fail.push("ui.en.json contains a duplicate key");

let translatedTotal = 0;
let deferredTotal = 0;
for (const [lang, path] of LANGS) {
  const tr = read(path);
  const where = `${path}`;
  if (tr.language !== lang) fail.push(`${where}: language is "${tr.language}", expected "${lang}"`);
  if (typeof tr.note !== "string" || tr.note.length < 40) {
    fail.push(`${where}: note must say what state this translation is in and who may rely on it`);
  }
  if (tr.status !== "draft" && tr.status !== "certified") {
    fail.push(`${where}: status must be "draft" or "certified". A translation with no stated review state is one nobody can weigh.`);
  }
  const strings = tr.strings ?? {};
  const deferred = tr.untranslated ?? [];
  if (!Array.isArray(deferred)) fail.push(`${where}: untranslated must be an array of English keys`);

  for (const key of Object.keys(strings)) {
    if (!enKeys.has(key)) fail.push(`${where}: translates a string the app no longer writes: ${JSON.stringify(key)}`);
    if (typeof strings[key] !== "string" || strings[key] === "") {
      fail.push(`${where}: empty translation for ${JSON.stringify(key)}. A blank is worse than the English.`);
    }
  }
  const deferredSet = new Set(deferred);
  if (deferred.length !== deferredSet.size) fail.push(`${where}: untranslated lists a key twice`);
  for (const key of deferred) {
    if (!enKeys.has(key)) fail.push(`${where}: untranslated names a string the app no longer writes: ${JSON.stringify(key)}`);
    if (key in strings) fail.push(`${where}: ${JSON.stringify(key)} is both translated and listed as untranslated`);
  }
  const missing = [...enKeys].filter((k) => !(k in strings));
  for (const key of missing) {
    if (!deferredSet.has(key)) {
      fail.push(
        `${where}: no ${lang} for ${JSON.stringify(key)} and it is not on the untranslated list. ` +
        `Translate it, or add it to untranslated so the page can mark it as English.`
      );
    }
  }
  const complete = missing.length === 0;
  if (tr.completeness === "complete" && !complete) {
    fail.push(`${where}: completeness says "complete" with ${missing.length} string(s) still in English`);
  }
  if (tr.completeness === "incomplete" && complete) {
    fail.push(`${where}: every string is translated. Set completeness to "complete" and empty untranslated.`);
  }
  if (tr.completeness !== "complete" && tr.completeness !== "incomplete") {
    fail.push(`${where}: completeness must be "incomplete" or "complete"`);
  }
  translatedTotal += Object.keys(strings).length;
  deferredTotal += deferred.length;
}

if (fail.length) {
  console.error("I18N PARITY CHECK FAILED:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(
  `i18n parity check passed: ${enKeys.size} English UI strings, ${LANGS.length} translation table(s), ` +
  `${translatedTotal} translated, ${deferredTotal} explicitly deferred to IR-15 part 2`
);
