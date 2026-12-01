#!/usr/bin/env node
/**
 * Generates apps/web/crosswalk.html, the public compliance crosswalk, from
 * docs/COMPLIANCE_CROSSWALK.md. Never hand-edit the output: change the
 * document, then run this. (Same rule as questions.html and evidence.html.)
 *
 * WHY THIS PAGE EXISTS. The crosswalk was written for a reviewer and then kept
 * in the repository, where no reviewer could read it. A tool that asks a
 * community to trust its governance and keeps its own reading of the
 * regulation private is asking for exactly the trust it says nobody should
 * have to extend. So the mapping is published, with the honest header the
 * mapping needs: this is GEAR's reading, not HUD's ruling.
 *
 * WHY THE GENERATOR SCRUBS RATHER THAN COPIES. The source document is an
 * INTERNAL working artifact. It carries revision notes, quotations of the
 * owner, links to other internal documents, improvement-register ids, internal
 * shorthand, and a paragraph of open items for counsel. None of that is
 * public, and a hand-copied public version would drift from the source on the
 * first edit and would re-acquire the internal material on the second. So the
 * publishing rule is mechanical and has three parts:
 *
 *   1. ALLOWLIST, not blocklist. Only seven blocks of the document are
 *      emitted: the CPD-17-01 table, the second table of other rules, the
 *      scope note, the second table's introduction, the supporting argument,
 *      the appeals pathway, and (from v0.71.0) the four `plain[key]:` lines,
 *      one per section of this page, which are written for a general reader
 *      rather than for a reviewer. Anything else added to the document is
 *      invisible to this tool by construction, which is the safe default: a
 *      new internal paragraph cannot leak by being forgotten.
 *   2. REWRITES, explicit and asserted. A short list of anchored substitutions
 *      that strip an internal reference from text that is otherwise publish-
 *      able. Every one MUST match, or the build fails: if the document changed
 *      so a rewrite no longer applies, somebody has to re-read it rather than
 *      let a silent no-op publish the original.
 *   3. FORBIDDEN, scanned over the finished HTML. The owner's standing public-
 *      hygiene rule, encoded. Pilot communities and CoC numbers, security
 *      review material, commercial strategy, the internal architecture
 *      vocabulary, improvement-register ids, internal document paths, and
 *      personal names. If one reaches the page the build stops.
 *
 * Run: node tools/build-crosswalk.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { communityDirectory } from "./build-register-communities.mjs";

const doc = readFileSync(new URL("../docs/COMPLIANCE_CROSSWALK.md", import.meta.url), "utf8");
/* The site version is read from assessment.html, never typed here, so this
   page's footer can never drift from the rest of the site (same trick as
   build-evidence.mjs and build-questions.mjs; the coherence gate checks every
   page agrees). */
const ver = (readFileSync(new URL("../apps/web/assessment.html", import.meta.url), "utf8")
  .match(/"version":"([\d.]+)"/) || [, "0.0.0"])[1];
/* The release-candidate label, read from the same page the version is read
   from, for the same reason: a label typed into three generators is a label
   that disagrees with the site the first time it changes. Empty string when
   the site is not carrying one. */
const relCand = (readFileSync(new URL("../apps/web/assessment.html", import.meta.url), "utf8")
  .match(/<span class="ver relcand">[^<]*<\/span>/) || [""])[0];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------------------------------------------------------------------------
   2. REWRITES. Anchored, argued, and each one asserted to have applied.
--------------------------------------------------------------------------- */
const REWRITES = [
  ["**Trade-off filed as IR-39**: this", "Trade-off, published rather than buried: this",
    "the trade-off is public and is stated on /governance#rights; the register id it is filed under is not"],
  ["; open in the register as IR-13", "",
    "the state of the Spanish review is stated in the row's own text; the register id is internal"],
  ["Scope note (Model 3):", "Scope note:",
    "internal shorthand for the product-scope model, meaningless to a reader and inside the architecture vocabulary the hygiene rule keeps private"],
  ["| Model 3 architecture; no numeric score exists;", "| The assessment and prioritization layers are separate by construction; no numeric score exists;",
    "same shorthand, spelled out as the thing it names"],
  ["## Appeals pathway (round-3 addition)", "## Appeals pathway",
    "an internal revision marker"],
  [", and until 2026-09-02 this crosswalk had nothing to say about any of the rest.", ".",
    "a dated revision note about this document's own history, which is the reader's business only inside the repository"],
  ["client-view", "participant-view",
    "the two result views are identified in code as client|worker; the page a person reads is the PARTICIPANT view everywhere a person reads it, and tools/language-check.mjs is right to stop the identifier reaching copy"],
  ["| `VALIDATION_PLAN.md` \u00a71; module gating |", "| The `purpose` field the schema requires on every item; module gating |",
    "the necessity test is stated in an internal document; the enforceable half of it is the item field, which is public on the Evidence Register"],
];

/* ---------------------------------------------------------------------------
   3. FORBIDDEN. The owner's public-hygiene rule, mechanised. Scanned over the
   finished HTML, so it catches the chrome and the header as well as the
   document. Each entry says what it protects.
--------------------------------------------------------------------------- */
/* Every real community deployment's own name (configs/<name>/deployment.json,
   demos excluded), as patterns. Read rather than typed, so no community is
   named in this file (v0.102.0): a copy with no community has none to find. */
const COMMUNITY_NAMES = Object.entries(communityDirectory()).flatMap(([key, d]) => [
  [new RegExp(String(d.name).replace(/\s+CoC$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "pilot community not publicly confirmed"],
  [new RegExp(`\\b${key.replace(/-/g, "\\W?")}\\b`, "i"), "pilot community not publicly confirmed"],
]);
const FORBIDDEN = [
  [/\bIR-\d+\b/, "improvement-register id (internal to-do list)"],
  ...COMMUNITY_NAMES,
  [/\b[A-Z]{2}-\d{3}\b/, "a CoC number (no CoC is named on any GEAR page; a community is named by its name, on its own deployment only)"],
  [/security review/i, "security-review contents or open security items"],
  [/north[ -]?star/i, "the internal north-star architecture"],
  [/\bPolicy Engine\b/, "internal architecture vocabulary"],
  [/\bMatching Engine\b/, "internal architecture vocabulary"],
  [/\bModel [0-9]\b/, "internal product-scope shorthand"],
  [/\bElisa\b/, "a person's name (credit belongs on the register and the changelog, where consent was given)"],
  [/\bD. Gore\b/, "a person's name"],
  [/\bGaither\b(?!Dyn)/, "a person's name"],
  [/[A-Z_]+\.md\b/, "a link or path to an internal document"],
  [/\bdocs\//, "a path into the internal documentation"],
];

/* ---------------------------------------------------------------------------
   1. ALLOWLIST. Four blocks, found by their own anchors in the document.
--------------------------------------------------------------------------- */
/* An anchor is matched with its whitespace treated as "any run of whitespace",
   because the source is hand-wrapped markdown and a sentence moves across a
   line break every time somebody edits the paragraph before it. The anchor is
   still a literal in every other respect: no regex metacharacter in a rule
   means what it means in a regex. */
const anchorRe = (lit) =>
  new RegExp(lit.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+"), "g");
function scrub(text) {
  let out = text;
  for (const [from, to] of REWRITES) out = out.replace(anchorRe(from), to);
  return out;
}
const stale = REWRITES.map(([from]) => from).filter((from) => !anchorRe(from).test(doc));
if (stale.length) {
  console.error("build-crosswalk: scrub rule(s) no longer match the document:");
  for (const s of stale) console.error(`  - ${JSON.stringify(s)}`);
  console.error("The document changed under a rule that strips something internal. Re-read it,");
  console.error("then fix the rule. A scrub rule that silently stops matching publishes the original.");
  process.exit(1);
}
const src = scrub(doc);

/** Inline markdown a table cell is allowed to carry. Escaped first, so a stray
    angle bracket in the document can never become markup. */
function inline(md) {
  return esc(md)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")   // links are dropped to their text: every target is internal
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>")
    .replace(/\s+/g, " ")
    .trim();
}

/** Pipe tables, read as the blocks of consecutive lines that start with "|". */
function tables(text) {
  const out = [];
  let cur = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("|")) {
      const cells = line.slice(1, line.endsWith("|") ? -1 : undefined).split(" | ").map((c) => c.trim());
      if (/^[-: |]+$/.test(line)) continue;      // the rule row under the header
      (cur ??= []).push(cells);
    } else if (cur) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur);
  return out;
}
const found = tables(src);
if (found.length !== 2) {
  console.error(`build-crosswalk: expected 2 tables in the document, found ${found.length}. ` +
    "The generator publishes exactly the two crosswalk tables; a third one is a decision, not a build step.");
  process.exit(1);
}
const [cpd, other] = found;
if (cpd[0][0] !== "#" || other[0][0] !== "Rule") {
  console.error("build-crosswalk: the tables are not the two this tool knows how to publish " +
    `(headers: ${JSON.stringify(cpd[0][0])}, ${JSON.stringify(other[0][0])}).`);
  process.exit(1);
}

/** A paragraph block that starts at a known anchor and runs to a blank line. */
function paragraphAt(anchor, what) {
  const at = src.indexOf(anchor);
  if (at === -1) { console.error(`build-crosswalk: ${what} not found (anchor ${JSON.stringify(anchor)})`); process.exit(1); }
  const end = src.indexOf("\n\n", at);
  return src.slice(at, end === -1 ? undefined : end);
}

const scopeNote = paragraphAt("Scope note:", "the scope note");
const supporting = paragraphAt("Supporting argument for the no-score design:", "the supporting argument");
const appeals = paragraphAt("Procedural fairness requires", "the appeals pathway");
const otherIntro = paragraphAt("CPD-17-01 is the coordinated entry notice.", "the second table's introduction");

/* ---------------------------------------------------------------------------
   PLAIN WORDS (v0.71.0, owner ruling). Every section of this page opens with a
   summary written for a sixth-grade reader, and the precise text stays under
   it unchanged. The summaries live in the SOURCE DOCUMENT, as `plain[key]:`
   lines, for the same reason every other word on this page does: the committed
   HTML is a build artifact and hand-editing it accomplishes nothing except
   drift. The four keys are declared here, in page order, and the build fails
   if the document is short one or carries a fifth, so a new public section
   cannot ship without a plain-words box.

   The reading level itself is gated elsewhere, in
   packages/test-scenarios/src/readability.test.ts, which scores these lines
   out of the markdown as well as out of the built page. Two readers, because
   a summary written above the level of the section it summarises is worse
   than none: the reader has already told you this was the part they could not
   follow. --------------------------------------------------------------- */
const PLAIN_KEYS = ["page", "cpd-17-01", "other-rules", "no-score", "appeals"];
const plainWords = new Map(
  [...src.matchAll(/^plain\[([a-z0-9-]+)\]:[ \t]*(.+?)[ \t]*$/gm)].map((m) => [m[1], m[2]])
);
const plainProblems = [
  ...PLAIN_KEYS.filter((k) => !plainWords.has(k)).map((k) => `missing plain[${k}]`),
  ...[...plainWords.keys()].filter((k) => !PLAIN_KEYS.includes(k)).map((k) => `unknown plain[${k}]`),
];
if (plainProblems.length) {
  console.error("build-crosswalk: the plain-words summaries do not match the page's sections:");
  for (const p of plainProblems) console.error(`  - ${p}`);
  console.error("Every section of /crosswalk opens with one, by owner ruling. Add the line to");
  console.error("docs/COMPLIANCE_CROSSWALK.md, or remove the section it was written for.");
  process.exit(1);
}

/* The shared component. Same markup on all four reference pages, so one CSS
   rule and one structural test cover every box on the site. role="note"
   rather than the complementary landmark an <aside> would otherwise be: there
   are four of these on this page and forty-eight on the Evidence Register,
   and axe's landmark-unique rule is right that four landmarks sharing one
   name help nobody. The glyph repeats the label and is hidden from assistive
   technology for that reason. */
const PLAIN_GLYPH =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';
const plainBox = (key, indent = "    ") =>
  `${indent}<aside class="plain" lang="en" role="note" aria-label="In plain words">\n` +
  `${indent}  <p class="plain__label">${PLAIN_GLYPH}In plain words</p>\n` +
  `${indent}  <p>${esc(plainWords.get(key))}</p>\n` +
  `${indent}</aside>`;

/* An id a reader can link to, built from the requirement label rather than a
   counter, so a row that moves keeps its anchor. */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);

function card(heading, rows) {
  return `<div class="qitem" id="${slug(heading)}">
  <h3>${inline(heading)}</h3>
${rows.map(([label, body]) => `  <p class="qhelp"><b>${label}:</b> ${inline(body)}</p>`).join("\n")}
</div>`;
}

const cpdCards = cpd.slice(1).map((r) =>
  card(`${r[1]}`, [["What the notice requires", r[2]], ["Where GEAR stands", r[3]], ["Where to check it", r[4]]])
).join("\n");

const otherCards = other.slice(1).map((r) =>
  card(r[0], [["What it requires", r[1]], ["Where GEAR stands", r[2]], ["Where to check it", r[3]]])
).join("\n");

const html = `<!doctype html>
<html lang="en" data-theme="dark" data-vision="default">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HUD alignment · GEAR (formerly HEAT)</title>
<meta name="description" content="A requirement-by-requirement crosswalk between HUD Notice CPD-17-01, the civil rights rules a reviewer opens a tool against, and what GEAR actually does.">
<link rel="canonical" href="https://housingtriage.org/crosswalk">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0f1419">
<meta property="og:site_name" content="GEAR">
<meta property="og:type" content="website">
<meta property="og:image" content="https://housingtriage.org/og-image.jpg?v=4">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The GEAR home page: Housing assessment without the black box.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://housingtriage.org/og-image.jpg?v=4">
<script src="/theme-init.js"></script>
<script src="/services.js"></script>
<link rel="stylesheet" href="/heat.css">
<link rel="stylesheet" href="/heat-flag.css">
<script src="/rum.js" defer></script>
<script src="/analytics.js" defer></script>
<script src="/sentry.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<!-- sprite:start --><!-- sprite:end -->
<div class="topbanner" role="region" aria-label="Emergency notice"><div class="wrap">
  <strong>Not an emergency service.</strong> Danger: 911. Crisis: 988, any hour.
</div></div>
<header class="site"><div class="wrap headrow">
  <a class="brandmark" href="/"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 3.6 21 11"/><path d="M5 9.9V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.9"/><path fill="currentColor" fill-rule="evenodd" stroke-width=".5" d="M11.32 11.38L11.47 10.29L12.53 10.29L12.68 11.38L13.52 11.73L14.40 11.06L15.14 11.80L14.47 12.68L14.82 13.52L15.91 13.67L15.91 14.73L14.82 14.88L14.47 15.72L15.14 16.60L14.40 17.34L13.52 16.67L12.68 17.02L12.53 18.11L11.47 18.11L11.32 17.02L10.48 16.67L9.60 17.34L8.86 16.60L9.53 15.72L9.18 14.88L8.09 14.73L8.09 13.67L9.18 13.52L9.53 12.68L8.86 11.80L9.60 11.06L10.48 11.73ZM13.25 14.20a1.25 1.25 0 1 0 -2.5 0a1.25 1.25 0 1 0 2.5 0Z"/></svg>GEAR</a>
  <span class="brandname">HUD alignment</span>
  <div class="prefs">
    <fieldset>
      <legend>Language</legend>
      <span class="seg" id="langSeg">
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/><path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg><input type="radio" name="langpref" value="en"><span>EN</span></label>
        <label lang="es"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/><path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg><input type="radio" name="langpref" value="es"><span>ES</span></label>
      </span>
    </fieldset>
    <fieldset>
      <legend>Color theme</legend>
      <span class="seg" id="themeSeg">
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8.5 20.5h7M12 17v3.5"/></svg><input type="radio" name="themepref" value="system"><span>System</span></label>
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.6M12 19.4V22M4.2 4.2 6 6M18 18l1.8 1.8M2 12h2.6M19.4 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg><input type="radio" name="themepref" value="light"><span>Light</span></label>
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5z"/></svg><input type="radio" name="themepref" value="dark"><span>Dark</span></label>
      </span>
    </fieldset>
    <button type="button" class="tszbtn" id="textSizeBtn" aria-label="Text size: 100 percent. Activate for 125 percent. Three steps: 100, 125, 150, then back to 100."><svg class="picon" width="15" height="15" aria-hidden="true"><use href="#i-ui-textsize"/></svg><span class="tsz" data-step="100" aria-hidden="true">100%</span><span class="tsz" data-step="125" aria-hidden="true">125%</span><span class="tsz" data-step="150" aria-hidden="true">150%</span></button>
    <button type="button" class="cbtoggle" id="cbToggle" aria-pressed="false"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>Colorblind mode</button>
  </div>
</div>
<nav class="sitenav" aria-label="Site sections"><div class="wrap">
  <a href="/"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/></svg>Home</a>
  <a href="/assessment"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>Assessment</a>
  <a href="/questions"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a>
  <a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a>
  <a href="/crosswalk" aria-current="page"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a>
  <a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a>
  <a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a>
</div></nav></header>
<main id="main" tabindex="-1" class="wrap">
  <div class="col">
    <h1><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>How GEAR lines up with HUD coordinated entry requirements</h1>
    <p class="help">This page is GEAR's own reading of the HUD coordinated entry rules, requirement by requirement, with what GEAR does about each one and where to check it.</p>
    <p><span class="badge"><svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-st-beta"/></svg><b>Public beta in development.</b> Not for production decision making.</span></p>
    <p class="badgenote">GEAR used to be named HEAT. The name changed on November 30, 2026.</p><!-- rename notice: remove after 2027-01-29 (configs/rename.json noticeUntil; tools/name-check.mjs fails the gate after that date) -->
${plainBox("page")}
    <p class="help">
      <b class="lead">Read this first, because it changes what the rest of the page is.</b>
      This is GEAR's own reading of what the rules require and of what GEAR does about each one.
      It is not a HUD determination, not an approval, and not a certification, and no reviewer
      has signed it. Nothing here is legal advice. Every section number below was checked against
      the notice or rule it cites, so a reader can open the citation and disagree with us on the
      record. Where this page and the annual Notice of Funding Opportunity differ, the NOFO
      controls, and so does anything HUD or a local HUD field office tells a community directly.
      It is published for the same reason every other page here is published: a tool that asks a
      community to trust its governance should not keep its own reading of the regulation private.
    </p>
    <p class="help">
      Several requirements in the notice bind a community's PROCESS rather than any tool. Each
      row says which it is, so nothing here claims credit for work that belongs to the
      Continuum of Care.
    </p>
    <p class="help">${inline(scopeNote.replace(/^Scope note:\s*/, ""))}</p>
  </div>
  <div class="qgrid">
    <h2 class="qgrid__head" id="cpd-17-01"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD Notice CPD-17-01 <span class="qgrid__count">${cpd.length - 1} requirements</span></h2>
${plainBox("cpd-17-01")}
    <p class="qgrid__note">Notice CPD-17-01, January 23, 2017, "Notice Establishing Additional Requirements for a Continuum of Care Centralized or Coordinated Assessment System". Section numbers verified against the notice itself.</p>
${cpdCards}
    <h2 class="qgrid__head" id="other-rules"><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>The other rules a reviewer will ask about <span class="qgrid__count">${other.length - 1} rules</span></h2>
${plainBox("other-rules")}
    <p class="qgrid__note">${inline(otherIntro)}</p>
${otherCards}
  </div>
  <div class="col">
    <h2><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Why named levels and no ranking are the cleanest fit, not a gap</h2>
${plainBox("no-score")}
    <p class="help">${inline(supporting.replace(/^Supporting argument for the no-score design:\s*/, ""))}</p>
    <h2><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>If a determination is wrong</h2>
${plainBox("appeals")}
    <p class="help">${inline(appeals)}</p>
    <p class="help">
      Disagree with any row on this page? Use the Feedback button, bottom left. A crosswalk
      nobody can argue with is a claim, not a check.
    </p>
  </div>
</main>
<footer class="site">
  <div class="wrap">
    <nav class="footnav" aria-label="Site sections, footer"><ul>
      <li><a href="/"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/></svg>Home</a></li>
      <li><a href="/assessment"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>Assessment</a></li>
      <li><a href="/questions"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a></li>
      <li><a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a></li>
      <li><a href="/crosswalk" aria-current="page"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a></li>
      <li><a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a></li>
      <li><a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a></li>
    </ul></nav>
    <p class="attrib">Created by Gaither Stephens · <a href="https://gaitherresearch.org">GaitherResearch.org</a></p>
    <p class="hudnote">GEAR is not approved or endorsed by HUD. It is a beta decision-support tool and is not for production decisions.</p>
    <p class="asisnote"><a href="/governance#as-is">Offered as is: read the limits</a></p>
    <div>© 2026 Gaither Stephens · <span class="ver">GEAR v${ver}</span>${relCand}</div>
  </div>
</footer>
<button type="button" class="flagfab noprint" data-gd-flag="open" aria-label="Send feedback or flag a problem"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21.5V3.5"/><path d="M5 4.5h13.5l-2.8 4 2.8 4H5z"/></svg>Feedback</button>
<script id="gd-flag-config" type="application/json">{"site":"housingtriage.org","version":"${ver}"}</script>
<script src="/prefs.js" defer></script>
<script src="/heat-flag.js" defer></script>
<script src="/glossary.js" defer></script>
</body>
</html>`;

/* The hygiene scan runs on the FINISHED page, chrome included, because the
   point is what a reader can see and not what this file happens to build.

   ONE EXCEPTION, AND IT IS A LITERAL, NOT A LOOSENING. From v0.69.2 the shared
   footer names the person who built GEAR and links to where the method is
   written up, so the owner's own name is on this page on purpose. The scan
   above exists to stop a person's name LEAKING out of the internal source
   document, which is a different thing, so the two authored chrome literals
   are lifted out of a scan copy first and each one must be present or that is
   its own build failure. Removing an exact string is not widening a pattern:
   the name appearing anywhere else on the page, in any other wording, still
   fails the build. */
const AUTHORED_NAME_LITERALS = [
  '<p class="attrib">Created by Gaither Stephens · <a href="https://gaitherresearch.org">GaitherResearch.org</a></p>',
  "<div>© 2026 Gaither Stephens · ",
];
let scanned = html;
for (const lit of AUTHORED_NAME_LITERALS) {
  if (!scanned.includes(lit)) {
    console.error("build-crosswalk: authored footer literal missing, so the hygiene scan cannot run honestly:");
    console.error(`  ${lit}`);
    process.exit(1);
  }
  scanned = scanned.split(lit).join("");
}
const leaks = FORBIDDEN.map(([rx, why]) => [rx, why, scanned.match(rx)]).filter(([, , m]) => m);
if (leaks.length) {
  console.error("build-crosswalk: PUBLIC-HYGIENE SCAN FAILED. The page would have carried:");
  for (const [, why, m] of leaks) console.error(`  - ${JSON.stringify(m[0])}  (${why})`);
  console.error("Fix the source document or add an anchored rewrite; never widen the scan.");
  process.exit(1);
}

writeFileSync(new URL("../apps/web/crosswalk.html", import.meta.url), html);
console.log(`crosswalk.html generated: ${cpd.length - 1} CPD-17-01 requirements + ${other.length - 1} other rules, ` +
  `${PLAIN_KEYS.length} plain-words boxes, ` +
  `${REWRITES.length} scrub rules applied, ${FORBIDDEN.length} forbidden patterns absent`);
