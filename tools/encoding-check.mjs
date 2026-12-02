#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE VISUAL ENCODING GATE (v0.80.0).

   docs/DESIGN_SYSTEM.md section 4c is the colour contract, and this file is
   the half of it a machine can fail. The contract in one paragraph:

     NOMINAL things (kinds, not ranks) may carry a categorical hue. ORDINAL
     things may not, ever: the four support-planning bands and anything that
     reads as rank or priority stay uniform cyan, because colouring a rank
     draws an order over people and that is the one thing HEAT promises never
     to do. Record and workflow STATE keeps the status families it already
     had. A person's own answers get a neutral shape pair and never a valenced
     one. And colour never carries meaning alone, anywhere.

   Six checks, and each one is written to fail when the defect comes back in
   ANY form rather than in the form it took the first time. Every one also
   asserts a minimum number of things found, because the way a gate dies is
   not by being deleted, it is by quietly matching nothing.
--------------------------------------------------------------------------- */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const css = read("apps/web/heat.css");
const flagCss = read("apps/web/heat-flag.css");
const app = read("apps/web/src/app.ts");
const design = read("docs/DESIGN_SYSTEM.md");
const fail = [];
const counts = {};

/* Every rule in a stylesheet as { selector, body }. A hand-rolled split is
   enough here and costs no dependency: the sheets carry no nested at-rules
   with braces inside a selector. */
function rules(sheet) {
  const out = [];
  const stripped = sheet.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    out.push({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2] });
  }
  return out;
}
const cssRules = rules(css);

/* -------------------------------------------------------------------------
   1. THE CATEGORICAL HUES ARE DECLARED ONCE AND SPENT IN ONE PLACE.

   A hue that can be used anywhere is a hue that will end up on a band. Every
   var(--catN) reference in the stylesheet has to sit in a rule whose selector
   names .catline, which is the one component the contract lets wear one.
------------------------------------------------------------------------- */
let hueUses = 0;
for (const r of cssRules) {
  if (!/var\(--cat[1-4]\)/.test(r.body)) continue;
  // The palette blocks themselves DECLARE the tokens; they do not spend them.
  if (/^html\[data-/.test(r.selector)) continue;
  hueUses++;
  if (!r.selector.includes("catline")) {
    fail.push(`heat.css: "${r.selector}" spends a categorical hue. Only .catline may. ` +
      "Nominal kinds carry a hue; ordinal bands and priority surfaces never do (DESIGN_SYSTEM 4c).");
  }
}
if (hueUses < 4) fail.push(`heat.css: only ${hueUses} categorical hue use(s) found. The four .catline rules are gone, or this check stopped matching.`);
counts.hueUses = hueUses;

/* -------------------------------------------------------------------------
   2. THE PALETTE IS THE DOCUMENTED ONE, VALUE FOR VALUE.

   docs/DESIGN_SYSTEM.md section 4c carries the table with the hex for both
   themes and the name of the published palette each one came from. If the
   stylesheet and the table disagree, the table is a story about a palette
   that is not on the screen.
------------------------------------------------------------------------- */
const tokensIn = (sel) => {
  const i = css.indexOf(sel);
  if (i < 0) return {};
  const body = css.slice(css.indexOf("{", i) + 1, css.indexOf("}", css.indexOf("{", i)));
  const o = {};
  for (const m of body.matchAll(/--(cat[1-4]):\s*(#[0-9a-fA-F]{6})/g)) o[m[1]] = m[2].toLowerCase();
  return o;
};
const cssLight = tokensIn('html[data-theme="light"] {');
const cssDark = tokensIn('html[data-theme="dark"] {');
const tableRows = [...design.matchAll(/^\| `--(cat[1-4])` \| ([^|]+) \| `(#[0-9a-fA-F]{6})` \| `(#[0-9a-fA-F]{6})` \|/gm)];
if (tableRows.length !== 4) {
  fail.push(`docs/DESIGN_SYSTEM.md: the categorical palette table has ${tableRows.length} row(s), not 4. ` +
    "Section 4c's table is this check's source; every hue on the screen is named there or it does not exist.");
} else {
  for (const [, token, , lightHex, darkHex] of tableRows) {
    if (cssLight[token] !== lightHex.toLowerCase()) {
      fail.push(`--${token}: heat.css light is ${cssLight[token] ?? "(absent)"}, docs/DESIGN_SYSTEM.md says ${lightHex}.`);
    }
    if (cssDark[token] !== darkHex.toLowerCase()) {
      fail.push(`--${token}: heat.css dark is ${cssDark[token] ?? "(absent)"}, docs/DESIGN_SYSTEM.md says ${darkHex}.`);
    }
  }
}
counts.paletteRows = tableRows.length;

/* -------------------------------------------------------------------------
   3. THE HUE IS SPENT ON THE HUD CATEGORY AND ON NOTHING ELSE.

   One function builds the coloured line, and it is called on the HUD category
   determination only. Checked by reading the real call sites rather than by
   trusting the name: a second call, on the band or on the prioritization
   card, is the defect this whole contract exists to prevent.
------------------------------------------------------------------------- */
const catlineCalls = [...app.matchAll(/categoryLine\(([^)]*)\)/g)]
  .filter((m) => !app.slice(Math.max(0, m.index - 9), m.index).includes("function "));
/* v0.81.0 RELAXED THE COUNT AND KEPT THE RULE. It used to be "exactly once",
   which was a proxy for "only on the HUD category" and it turned out to be a
   proxy that cost the change its point: the one call was inside a drawer, so
   the hue never reached the record card and the owner's complaint ("they are
   both cyan, so they are equal") was still true on the surface he was looking
   at. What matters is not how many times the builder is called, it is that
   every call reads the HUD category and nothing else does. */
if (catlineCalls.length < 1) {
  fail.push("app.ts: categoryLine() is never called. The categorical hue is declared and not spent.");
}
for (const c of catlineCalls) {
  if (!c[1].includes("hudCategory")) {
    fail.push(`app.ts: categoryLine(${c[1]}) is not reading the HUD category. ` +
      "The categorical hue belongs to a nominal kind, and nothing else on this page is one.");
  }
}
/* AND IT REACHES A PILL, not only a block line in a drawer. This is the
   v0.81.0 defect stated as a check: a hue that exists only three screens into
   a collapsed section is a contract nobody can see. */
if (!/catline catline--chip/.test(app)) {
  fail.push("app.ts: the categorical hue has no pill variant, so it can only be drawn inside a drawer. " +
    "The record card is where a reader meets the category first (DESIGN_SYSTEM 4f).");
}
if (!cssRules.some((r) => r.selector.includes(".catline--chip"))) {
  fail.push("heat.css: .catline--chip has no rule, so the category pill is not drawn as a pill.");
}
/* And the class never appears by hand: a literal "catline" written into any
   other builder would take the hue somewhere the call-site check cannot see. */
const fnAt = app.indexOf("function categoryLine(");
const fnEnd = fnAt < 0 ? -1 : app.indexOf("\n}", fnAt);
if (fnAt < 0 || fnEnd < 0) fail.push("app.ts: categoryLine() is gone; the categorical encoding has no single builder.");
const outsideBuilder = app.slice(0, Math.max(fnAt, 0)) + app.slice(fnEnd < 0 ? app.length : fnEnd);
const handWritten = [...outsideBuilder.matchAll(/"catline[^"]*"/g)].length;
if (handWritten > 0) {
  fail.push(`app.ts: "catline" is written as a literal ${handWritten} time(s) outside categoryLine(). ` +
    "One builder owns the hue, or the call-site check above is measuring nothing.");
}
counts.categoryLineCalls = catlineCalls.length;

/* -------------------------------------------------------------------------
   4. THE PERSON'S OWN ANSWERS TAKE A NEUTRAL PAIR, NEVER A VALENCED ONE.

   A check for yes and a bar for no. No X, no red, no green: HEAT's sixth
   principle is "Nothing you say can screen you out", and a red X beside
   somebody's own answer says they failed a question that cannot be failed.
------------------------------------------------------------------------- */
const sprite = read("tools/sprite.mjs");
const answerBlock = sprite.slice(sprite.indexOf("export const ANSWER_ICONS"),
  sprite.indexOf("}", sprite.indexOf("export const ANSWER_ICONS")));
if (!/"ans-yes"/.test(answerBlock) || !/"ans-no"/.test(answerBlock)) {
  fail.push("tools/sprite.mjs: the neutral answer pair (ans-yes, ans-no) is gone.");
}
/* An X is two crossing strokes. The "no" mark is one horizontal rule and
   nothing else, which is what makes it neutral rather than a verdict. */
const noPath = /"ans-no":\s*'([^']*)'/.exec(sprite)?.[1] ?? "";
if (!/^<path d="M5 12h14"\/>$/.test(noPath)) {
  fail.push(`tools/sprite.mjs: the "no" mark is now ${noPath || "(absent)"}. It is one bar, deliberately, and never an X.`);
}
const ansgRules = cssRules.filter((r) => /(^|[ ,.])ansg\b/.test(r.selector.replace(/\./g, " .").replace(/\./g, "")) || r.selector.includes(".ansg"));
if (!ansgRules.length) fail.push("heat.css: .ansg has no rule, so the answer marks have no colour contract.");
for (const r of ansgRules) {
  if (/var\(--(err|ok|warn-line|warn-ink)\)/.test(r.body)) {
    fail.push(`heat.css: "${r.selector}" draws an answer mark in a status colour. ` +
      "A person's own answer is never pass or fail.");
  }
}
counts.answerRules = ansgRules.length;

/* -------------------------------------------------------------------------
   5. EVERY DISCLOSURE IS OBVIOUSLY A DISCLOSURE.

   A chevron, an action-and-object label, and a 44 by 44 target. The owner
   could not tell that a bare count chip expanded anything, and NN/g's 2020
   study says he is not unusual: a header with no icon is significantly more
   likely to be read as a link to another page.
------------------------------------------------------------------------- */
const toggleRule = cssRules.find((r) => r.selector === ".dtoggle");
if (!toggleRule) fail.push("heat.css: .dtoggle has no rule, so no disclosure has a visible control.");
else {
  const mh = /min-height:\s*([0-9]+)px/.exec(toggleRule.body);
  if (!mh || Number(mh[1]) < 44) {
    fail.push(`heat.css: .dtoggle min-height is ${mh ? mh[1] + "px" : "unset"}. ` +
      "The disclosure target is 44 CSS pixels (WCAG 2.5.5 Enhanced), not the 24 the AA line allows.");
  }
}
const chevron = cssRules.find((r) => r.selector === ".dtoggle__c");
if (!chevron || !/transform:\s*rotate/.test(chevron.body)) {
  fail.push("heat.css: .dtoggle__c no longer rotates. A chevron that does not turn says nothing about state.");
}
if (!cssRules.some((r) => r.selector.includes("details[open]") && r.selector.includes("dtoggle__c"))) {
  fail.push("heat.css: nothing rotates the chevron on [open]. The closed and the open states look identical.");
}
/* Every <details> in the shipped source is built by one of the three builders
   that attach the pattern, or it carries the toggle markup itself. */
let disclosures = 0;
for (const [file, src] of [["apps/web/src/app.ts", app]]) {
  /* Constructions only: a <details> mentioned in a comment is prose, and a
     gate that fails on its own documentation is a gate people delete. */
  for (const m of src.matchAll(/createElement\("details"\)|<details class="/g)) {
    disclosures++;
    const window = src.slice(m.index, m.index + 1400);
    if (!/discloseToggle\(|dtoggle/.test(window)) {
      fail.push(`${file}: a <details> at offset ${m.index} does not carry the disclosure pattern. ` +
        "Build it with dsection() or fold(), or give it the same toggle.");
    }
  }
}
/* Two since v0.105.0: register.js, which built the third, was removed. */
if (disclosures < 2) fail.push(`only ${disclosures} disclosure(s) found in the source; this check has stopped matching.`);
counts.disclosures = disclosures;

/* -------------------------------------------------------------------------
   6. NO PIXEL FONT-SIZE IS SERVED, ANYWHERE.

   The text-size control is one percentage on the root element, so a px
   font-size anywhere below it is a piece of the page that does not grow.
   That is the "only does titles" button the owner told us he has seen, and
   it is also how a px root font-size silently overrides a reader's own
   browser preference (MDN). Scanned across the stylesheets, the served HTML
   (inline styles and <style> blocks) and every served script, because the
   defect can be written in any of the three.
------------------------------------------------------------------------- */
const PX_FONT = /font-size\s*:\s*[0-9.]+px/gi;
/* Deliberately EMPTY. A px font-size that is genuinely necessary gets a row
   here with a date and a reason, exactly like a known deviation. Nothing
   qualifies today, and an allowlist with nothing in it is the strongest
   version of this rule. */
const PX_FONT_ALLOW = [];
let scanned = 0;
const webDir = new URL("../apps/web/", import.meta.url);
for (const name of readdirSync(webDir).sort()) {
  if (!/\.(css|html|js)$/.test(name)) continue;
  const src = readFileSync(join(webDir.pathname, name), "utf8");
  scanned++;
  for (const m of src.matchAll(PX_FONT)) {
    if (PX_FONT_ALLOW.includes(`${name}:${m[0]}`)) continue;
    const line = src.slice(0, m.index).split("\n").length;
    fail.push(`apps/web/${name}:${line}: "${m[0]}". Every served font-size is rem, ` +
      "so the text-size control moves it. Add a row to PX_FONT_ALLOW with a reason if one is genuinely necessary.");
  }
}
for (const [name, src] of [["heat.css", css], ["heat-flag.css", flagCss]]) {
  if (!/font-size/.test(src)) fail.push(`apps/web/${name}: no font-size at all; this check has stopped matching.`);
}
if (scanned < 8) fail.push(`only ${scanned} served file(s) scanned for pixel font sizes; the scan is not finding the site.`);
counts.filesScanned = scanned;

/* The root itself. A percentage multiplies the reader's browser preference;
   a pixel value replaces it. */
const rootRule = cssRules.find((r) => r.selector === "html" && /font-size/.test(r.body));
if (!rootRule || !/font-size:\s*100%/.test(rootRule.body)) {
  fail.push("heat.css: the root font-size is not 100%. A px root replaces the reader's own browser setting (MDN).");
}
for (const step of ["125", "150"]) {
  if (!cssRules.some((r) => r.selector === `html[data-textsize="${step}"]` && /font-size:\s*\d+%/.test(r.body))) {
    fail.push(`heat.css: the ${step}% text size step is missing or is not a percentage.`);
  }
}

/* -------------------------------------------------------------------------
   7. A PILL IS AN OUTPUT, AND ONE PILL CARRIES ONE MARK (v0.81.0).

   The owner, on a screenshot of the record card: "I don't want to look at an
   assessment or category or info on the site and think, oh, they are both
   cyan, so they are equal." Eight rows, one pill, one dot: a determination, a
   document count, the number 14, the number 2, where somebody slept, a No, a
   Yes. The strongest fix for that is not more colour, it is hierarchy, and
   this check holds the hierarchy the way check 1 holds the hue.

   docs/DESIGN_SYSTEM.md section 4f is the rule.
------------------------------------------------------------------------- */
let pillChecks = 0;
const pill = (what, ok, why) => { pillChecks++; if (!ok) fail.push(`${what}: ${why}`); };
pill("app.ts", /function dataValue\(text: string, answer\?: "yes" \| "no"\)/.test(app),
  "dataValue() is gone. A count, a yes, a no and where somebody slept are values the PERSON gave, " +
  "and drawing them in the pill HEAT uses for its own findings says the tool decided them.");
pill("heat.css", cssRules.some((r) => r.selector === ".dval"),
  ".dval has no rule, so a plain value is indistinguishable from a determination.");
{
  const dval = cssRules.find((r) => r.selector === ".dval")?.body ?? "";
  pill("heat.css", !/border:/.test(dval) && /font-weight:\s*400/.test(dval),
    ".dval has grown a border or a heavier weight. It is one step QUIETER than the pill beside it, " +
    "which is the entire difference a reader sees before they read a word.");
  /* And it may never reach a status family or a categorical hue: a person's
     own answer is not a state of the record and not a kind of anything. */
  for (const r of cssRules.filter((x) => x.selector.includes(".dval"))) {
    if (/var\(--(err|ok|warn-line|warn-ink|cat[1-4])\)/.test(r.body)) {
      fail.push(`heat.css: "${r.selector}" draws a person's own answer in a status or category colour.`);
    }
  }
}
pill("heat.css", /content:\s*none/.test(cssRules.find((r) => r.selector === ".chip.chip--mk::before")?.body ?? ""),
  ".chip.chip--mk::before does not drop the generic dot, so a pill with an output mark draws two glyphs.");
pill("app.ts", /function chip\(text: string, kind: string, mark\?: string\)/.test(app),
  "chip() cannot carry an output mark, so every determination is back to the same dot.");
/* THE STATUS FAMILIES STAY TOLD APART BY SHAPE, not by hue, because the
   greyscale pass and the colour-vision palettes both depend on it. Four
   families, four different glyphs, no duplicates. */
{
  const glyphs = new Map();
  for (const r of cssRules) {
    const m = /^\.chip\.([a-z]+)::before$/.exec(r.selector);
    const g = /content:\s*"([^"]+)"/.exec(r.body)?.[1];
    if (m && g) glyphs.set(m[1], g);
  }
  pillChecks++;
  if (glyphs.size < 4) {
    fail.push(`heat.css: only ${glyphs.size} status pill glyph(s) found; this check has stopped matching.`);
  } else if (new Set(glyphs.values()).size !== glyphs.size) {
    fail.push("heat.css: two status pill families draw the same glyph, so they differ in colour alone " +
      `(WCAG 1.4.1): ${[...glyphs].map(([k, v]) => `${k}=${v}`).join(", ")}`);
  }
}
/* THE NEUTRAL PAIR REACHES A DISPLAYED ANSWER, not only the question screen.
   In v0.80.0 the pair existed and was drawn in two places, so "Veteran in the
   household: No" on the record still carried the identical cyan dot as every
   determination beside it. That is the same defect as the hue in the drawer:
   a rule that never reaches the surface it was written for. */
{
  const calls = [...app.matchAll(/answerGlyph\(/g)].length;
  pill("app.ts", calls >= 4,
    `answerGlyph() is called ${calls} time(s). It belongs on the question screen, the review screen ` +
    "and every displayed answer on a result, or rule (d) is a rule about one screen.");
}
counts.pillChecks = pillChecks;

if (fail.length) {
  console.error(`ENCODING CHECK FAILED: ${fail.length}`);
  for (const f of fail) console.error("  - " + f);
  console.error("\nThe contract is docs/DESIGN_SYSTEM.md section 4c and the evidence is");
  console.error("docs/VISUAL_ENCODING_RESEARCH.md. Change the contract first if it needs changing.");
  process.exit(1);
}
console.log(
  `encoding check passed: ${counts.paletteRows} categorical hues documented and matching the stylesheet, ` +
  `${counts.hueUses} hue use(s) all inside .catline, ${counts.categoryLineCalls} call on the HUD category and none on any band, ` +
  `${counts.answerRules} neutral answer rule(s) with no status colour and no X, ` +
  `${counts.disclosures} disclosures all carrying the chevron and the action label, ` +
  `${counts.pillChecks} pill-rule checks (outputs wear a pill, answers do not, one pill one mark), ` +
  `0 pixel font-sizes across ${counts.filesScanned} served files`);
