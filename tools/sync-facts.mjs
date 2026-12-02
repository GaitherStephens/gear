#!/usr/bin/env node
/**
 * Single-source facts writer (owner directive 2026-08-31): a value stated on
 * the site is never typed twice. Sources:
 *   - configs/site-version.json          site version + release date
 *   - instruments/core/<v>/core.json     instrument-derived counts
 * Targets (static pages only; questions.html and evidence.html are emitted by
 * their own generators, which read the version out of assessment.html and so
 * inherit whatever this tool wrote there):
 *   - footer "GEAR vX · DATE" span
 *   - gd-flag-config "version" (the "site" value belongs to
 *     tools/build-deployment.mjs and is not touched here)
 *   - every element carrying data-fact="<key>" for the keys this tool can
 *     compute from JSON alone. Keys needing the real engines
 *     (sample-asked-min/max, data-sample values) stay owned by
 *     landing.test.ts, which recomputes them through the engines.
 *
 * Modes: default writes; --check exits 1 if a write would change anything
 * (CI runs --check so a hand-edited number can never ship).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CHECK = process.argv.includes("--check");
const site = JSON.parse(fs.readFileSync(path.join(ROOT, "configs/site-version.json"), "utf8"));
const instrument = JSON.parse(fs.readFileSync(path.join(ROOT, "instruments/core/0.1.0-pilot/core.json"), "utf8"));

/* Facts computable from JSON alone. core-questions uses the same expression
   as landing.test.ts and the assessment intro: core items with no askWhen. */
const FACTS = {
  "core-questions": String(instrument.core.filter((i) => i.askWhen === undefined).length),
  "question-cap": String(instrument.questionCap),
  "support-bands": String(instrument.supportNeedBands.length),
  "instrument-version": instrument.instrumentVersion,
  /* The adoption page's version line (v0.104.0): the version a reader is
     looking at, beside the instrument, never typed by hand. */
  "site-version": site.version,
};

const STATIC_PAGES = ["index.html", "assessment.html", "about.html", "adopt.html"];
/* README.md is written too, further down: its version lines are the same fact. */
const problems = [];
let changed = 0;

for (const page of STATIC_PAGES) {
  const p = path.join(ROOT, "apps/web", page);
  const before = fs.readFileSync(p, "utf8");
  let s = before;

  // 1. footer version. index.html shows "vX · DATE"; the other pages show
  //    just "vX". Each page keeps its own shape; both read from one source.
  const verRe = /(<span class="ver">GEAR v)([0-9.]+)( · [0-9-]+)?(<\/span>)/;
  if (!verRe.test(s)) problems.push(`${page}: footer version span missing`);
  s = s.replace(verRe, (_m, pre, _v, hadDate, close) =>
    pre + site.version + (hadDate ? ` · ${site.date}` : "") + close);

  // 2. flag-config version
  const cfgRe = /("version":")([0-9.]+)("\}<\/script>)/;
  if (!cfgRe.test(s)) problems.push(`${page}: gd-flag-config version missing`);
  s = s.replace(cfgRe, `$1${site.version}$3`);

  // 3. data-fact values this tool owns
  s = s.replace(/(<[^>]*\bdata-fact="([a-z-]+)"[^>]*>)([^<]*)(<)/g, (m, open, key, _old, close) =>
    key in FACTS ? open + FACTS[key] + close : m);

  if (s !== before) {
    changed++;
    if (!CHECK) fs.writeFileSync(p, s);
  }
}

/* The README's two version lines. They are the first thing anybody evaluating
   HEAT reads, and on 2026-09-07 they disagreed with each other: the release
   line had been left three releases behind the status line above it. Writing
   them here rather than checking them is the same decision the footers got. */
{
  const p = path.join(ROOT, "README.md");
  const before = fs.readFileSync(p, "utf8");
  let s = before
    .replace(/(\*\*Status:\*\* v)[\d.]+/, `$1${site.version}`)
    .replace(/(- \*\*Release:\*\* v)[\d.]+/, `$1${site.version}`)
    .replace(/(\*\*Instrument:\*\* )[\d.]+-pilot/, `$1${instrument.instrumentVersion}`)
    .replace(/(\*\*Status:\*\* v[\d.]+, \*\*Pilot Candidate 1\*\*, instrument )[\d.]+-pilot/,
      `$1${instrument.instrumentVersion}`);
  if (s !== before) {
    changed++;
    if (!CHECK) fs.writeFileSync(p, s);
  }
}

if (problems.length) {
  console.error("sync-facts FAILED:\n  " + problems.join("\n  "));
  process.exit(1);
}
if (CHECK && changed) {
  console.error(`sync-facts --check: ${changed} page(s) disagree with the sources. Run: node tools/sync-facts.mjs`);
  process.exit(1);
}
console.log(CHECK
  ? `sync-facts check passed: ${STATIC_PAGES.length} pages and README.md agree with site-version.json + instrument`
  : `sync-facts: ${changed} page(s) updated (v${site.version}, facts ${Object.values(FACTS).join("/")})`);

/* ---------------------------------------------------------------------------
   THE AGREEMENT AUDIT (v0.78.0, owner: "I want to make sure everything
   agrees").

   The writer above owns five static pages and the values it can compute from
   JSON. Everything else on the site states its facts in prose, in a generator,
   in the app, or in a document, and NOTHING was comparing those with each
   other. The audit at the 2026-09-07 condensing pass found three that had
   already drifted, all of them in README.md, all of them read by anybody
   evaluating HEAT: the release line said v0.76.0 while the status line two
   screens above it said v0.77.0, the suite line said 885 tests when the suite
   had passed 974, and the version-freeze section still named v0.69.0 as the
   candidate.

   This half writes nothing. It reads every surface that states one of these
   facts and fails if two of them disagree, which is the only way "everything
   agrees" survives the next release. Three rules keep it from becoming a
   grab-bag of regexes:

     - A FACT HAS ONE SOURCE. Every expectation below is computed from
       configs/site-version.json or from the instrument, never typed.
     - HISTORY IS NOT A CLAIM. evidence.html quotes old versions on purpose
       and is never scanned (the changelog page did too, until v0.105.0
       removed it; its history is an archive the publisher keeps, not served). Everywhere else, a version
       string is a statement about what is running now.
     - IF IT CANNOT BE COMPUTED, IT IS NOT STATED. The test total is the
       standing example: it cannot be computed without running the suite, so
       the README names the command instead of a number, which is the rule the
       landing page's facts strip has followed since 2026-08-27.
--------------------------------------------------------------------------- */
const label = (site.releaseLabel ?? "").trim();
const moduleItems = instrument.modules.reduce((n, m) => n + m.items.length, 0);
const totalItems = instrument.core.length + moduleItems;
const interventions = Object.keys(
  JSON.parse(fs.readFileSync(path.join(ROOT, "configs/beta-public/local-config.json"), "utf8")).interventions
);
const NUMBER_WORD = ["zero", "one", "two", "three", "four", "five", "six", "seven",
  "eight", "nine", "ten"];

/** Pages whose every version string is a statement about what is running now.
    Two are left out and each for the same reason: evidence.html quotes old
    versions on purpose, and questions.html carries the generator's own notes
    about which instrument release changed a question. Both state the CURRENT
    version too, and coherence-check checks 1 and 3 hold that half. */
const LIVE_PAGES = ["index.html", "assessment.html", "about.html",
  "crosswalk.html", "adopt.html"];

const disagree = [];
const say = (file, what, got, want) =>
  disagree.push(`${file}: ${what} says "${got}", the source says "${want}"`);

/* A. The instrument version, wherever a live page names one. */
for (const page of LIVE_PAGES) {
  const s = fs.readFileSync(path.join(ROOT, "apps/web", page), "utf8");
  for (const m of s.matchAll(/\b\d+\.\d+\.\d+-pilot\b/g)) {
    if (m[0] !== instrument.instrumentVersion) say(page, "an instrument version", m[0], instrument.instrumentVersion);
  }
  for (const m of s.matchAll(/GEAR v(\d+\.\d+\.\d+)/g)) {
    if (m[1] !== site.version) say(page, "a site version", m[1], site.version);
  }
  if (label) {
    for (const m of s.matchAll(/Pilot Candidate (\d+)/g)) {
      if (`Pilot Candidate ${m[1]}` !== label) say(page, "a release label", m[0], label);
    }
  }
}

/* B. Facts stated in prose, on the surfaces the writer above cannot reach:
      the generated pages, the app, and the documents a reviewer reads. Each
      row names the phrase that states the fact, so a phrase that stops
      existing fails here rather than passing silently. */
const STATED = [
  /* The About page no longer states the item count (v0.105.1): beside the
     home page's "never more than 37 asked" it read as a contradiction. */
  /* The About page's version line is a data-fact span the writer above
     owns, so it is not restated here. */
  { file: "docs/PRINCIPLES.md", re: /Every one of the (\d+) items in the instrument/g,
    want: String(totalItems), what: "the item count" },
  { file: "docs/DESIGN_SYSTEM.md", re: /Register's (\d+) entries/g,
    want: String(totalItems), what: "the Evidence Register entry count" },
  { file: "README.md", re: /\*\*Status:\*\* v([\d.]+)/g, want: site.version, what: "the status line" },
  { file: "README.md", re: /\*\*Release:\*\* v([\d.]+)/g, want: site.version, what: "the release line" },
  { file: "README.md", re: /\*\*Instrument:\*\* ([\d.]+-pilot)/g,
    want: instrument.instrumentVersion, what: "the instrument line" },
  { file: "README.md", re: /instrument ([\d.]+-pilot)/g,
    want: instrument.instrumentVersion, what: "an instrument reference" },
  /* Two patterns that must not exist at all. Both were live defects on
     2026-09-07: a version-numbered candidate claim goes stale the moment the
     next release ships, and a typed suite total went stale for three
     releases and was quoted back at us in a written review. */
  { file: "README.md", re: /v[\d.]+ is \*\*Pilot Candidate/g, absent: true,
    what: "a version-numbered candidate claim" },
  { file: "README.md", re: /(\w+) intervention types GEAR can name/g,
    want: NUMBER_WORD[interventions.length] ?? String(interventions.length),
    what: "the intervention-type count" },
  /* The suite total is the one number that cannot be computed here, so the
     README states the command rather than a figure. This row asserts the
     figure has not crept back. */
  { file: "README.md", re: /\d+ automated tests/g, absent: true,
    what: "a typed suite total" },
];
for (const row of STATED) {
  const s = fs.readFileSync(path.join(ROOT, row.file), "utf8");
  let seen = 0;
  for (const m of s.matchAll(row.re)) {
    seen++;
    if (row.absent) {
      disagree.push(`${row.file}: ${row.what} is back: "${m[0]}". ` +
        "It cannot be computed from a source, so it is not stated.");
    } else if (m[1] !== row.want) {
      say(row.file, row.what, m[1], row.want);
    }
  }
  if (seen === 0 && !row.absent) {
    disagree.push(`${row.file}: the phrase that states ${row.what} is gone (${row.re}). ` +
      "Either restore it or drop this row; a check that matches nothing proves nothing.");
  }
}

/* C. The candidate label, in the two files that hold it. */
if (label && !fs.readFileSync(path.join(ROOT, "README.md"), "utf8").includes(label)) {
  disagree.push(`README.md: does not name the release label "${label}" from configs/site-version.json`);
}

/* D. THE RELEASE NOTES (v0.105.0, D-178). The changelog page is gone; a
      release now writes its plain-words notes to
      configs/release-notes/<version>.md, which the site shows nowhere and the
      publisher pastes as the GitHub release body (gh release create ...
      --notes-file). The notes for the version this tree says it is must exist,
      open with "# GEAR v<version>", and say something in words a person reads:
      no em-dash and never the word "call", the two rules that have crept back
      everywhere else. */
{
  const rel = `configs/release-notes/${site.version}.md`;
  const fp = path.join(ROOT, rel);
  if (!fs.existsSync(fp)) {
    disagree.push(`${rel}: missing. Every release writes its notes there before it ships (docs/RELEASE_POLICY.md section 7).`);
  } else {
    const notes = fs.readFileSync(fp, "utf8");
    const first = notes.split("\n")[0];
    if (first !== `# GEAR v${site.version}`) say(rel, "its first line", first, `# GEAR v${site.version}`);
    const body = notes.split("\n").slice(1).join(" ").replace(/<!--[\s\S]*?-->/g, " ").trim();
    if (body.split(/\s+/).filter(Boolean).length < 20) disagree.push(`${rel}: fewer than 20 words of notes.`);
    if (/\u2014/.test(notes)) disagree.push(`${rel}: an em-dash. Use a comma, a colon or a period.`);
    if (/\bcall(s|ed|ing)?\b/i.test(body)) disagree.push(`${rel}: the word "call". Say meeting, or name, or ask.`);
  }
}

if (disagree.length) {
  console.error("sync-facts agreement audit FAILED:\n  " + disagree.join("\n  "));
  process.exit(1);
}
console.log(`sync-facts agreement audit passed: instrument ${instrument.instrumentVersion} ` +
  `(${totalItems} items, cap ${instrument.questionCap}, ${instrument.supportNeedBands.length} bands, ` +
  `${interventions.length} intervention types), site v${site.version}${label ? ` ${label}` : ""}, ` +
  `agreed across ${LIVE_PAGES.length} live pages and ${new Set(STATED.map((r) => r.file)).size} documents`);
