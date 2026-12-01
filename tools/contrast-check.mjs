#!/usr/bin/env node
/* COLOUR CONTRAST GATE (2026-09-02, government-lens audit).
 *
 * axe finds contrast failures on TEXT THAT IS RENDERED. It cannot find a
 * failure in a colour that is currently drawn as an SVG stroke, or one that
 * only appears on a screen the crawler never reached, and it says nothing at
 * all about a palette until something is painted in it. HEAT has four
 * palettes (light, dark, and a colour-vision variant of each) and draws its
 * status colours as rules and glyphs as often as ink, so the only way to know
 * every combination holds is to compute every combination.
 *
 * What this found on the day it was written: --warn-line in the DEFAULT LIGHT
 * palette was #d9b96a, which is 1.89:1 on white. It is drawn as a glyph in
 * three places, one of them the amber zone mark on the page written to the
 * person being assessed, so it was a WCAG 1.4.11 failure sitting in the most
 * sensitive surface in the product, and it had been explicitly declared "out
 * of scope" by an earlier colour pass. A scope note is not a contrast ratio.
 *
 * THRESHOLDS. 4.5:1 for anything drawn as body-sized INK (WCAG 1.4.3), 3:1 for
 * anything drawn as a RULE, a BORDER or a GLYPH (WCAG 1.4.11). Which of the
 * two a token is comes from how heat.css actually uses it, and the split is
 * already named there: --cyan and --warn-line are rule colours, --accent-ink
 * and --warn-ink are their readable twins.
 *
 * Large text (18pt, or 14pt bold) is allowed 3:1 by 1.4.3. HEAT does not take
 * that allowance anywhere in this table on purpose: a heading that only just
 * clears at its own size stops clearing the moment someone reuses the class.
 */
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../apps/web/heat.css", import.meta.url), "utf8");
const blockOf = (sel) => {
  const i = css.indexOf(sel);
  if (i === -1) throw new Error(`heat.css no longer declares ${sel}`);
  const s = css.indexOf("{", i);
  return css.slice(s + 1, css.indexOf("}", s));
};
const tokensOf = (sel, base = {}) => {
  const o = { ...base };
  for (const m of blockOf(sel).matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})/g)) o["--" + m[1]] = m[2];
  return o;
};
const light = tokensOf('html[data-theme="light"]');
const dark = tokensOf('html[data-theme="dark"]');
const PALETTES = {
  light,
  dark,
  // The colour-vision blocks OVERRIDE their theme, exactly as the cascade does.
  "light-colorblind": tokensOf('html[data-vision="colorblind"][data-theme="light"]', light),
  "dark-colorblind": tokensOf('html[data-vision="colorblind"][data-theme="dark"]', dark),
};

const chan = (h) => {
  let x = h.replace("#", "");
  if (x.length === 3) x = x.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
};
const relLum = (h) =>
  chan(h).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))
    .reduce((a, v, i) => a + [0.2126, 0.7152, 0.0722][i] * v, 0);
const ratio = (a, b) => {
  const [x, y] = [relLum(a), relLum(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/* [what it is, foreground token, background token, minimum, why that minimum] */
const PAIRS = [
  ["body text on the page", "--fg", "--bg", 4.5, "1.4.3 ink"],
  ["body text on a card", "--fg", "--card-bg", 4.5, "1.4.3 ink"],
  ["secondary text on the page", "--muted", "--bg", 4.5, "1.4.3 ink"],
  ["secondary text on a card", "--muted", "--card-bg", 4.5, "1.4.3 ink"],
  ["link and accent ink on the page", "--accent-ink", "--bg", 4.5, "1.4.3 ink"],
  ["link and accent ink on a card", "--accent-ink", "--card-bg", 4.5, "1.4.3 ink"],
  ["cyan as a rule on the page", "--cyan", "--bg", 3, "1.4.11 rule"],
  ["cyan as a rule on a card", "--cyan", "--card-bg", 3, "1.4.11 rule"],
  ["ok/green as ink on the page", "--ok", "--bg", 4.5, "1.4.3 ink (register pros heading)"],
  ["ok/green as ink on a card", "--ok", "--card-bg", 4.5, "1.4.3 ink"],
  ["err/red as ink on the page", "--err", "--bg", 4.5, "1.4.3 ink (status band label)"],
  ["err/red as ink on a card", "--err", "--card-bg", 4.5, "1.4.3 ink"],
  ["amber ink on the amber panel", "--warn-ink", "--warn-bg", 4.5, "1.4.3 ink"],
  ["amber ink on a card", "--warn-ink", "--card-bg", 4.5, "1.4.3 ink"],
  ["amber as a rule or glyph on the page", "--warn-line", "--bg", 3, "1.4.11 glyph (zone mark, sensitivity mark)"],
  ["amber as a rule or glyph on a card", "--warn-line", "--card-bg", 3, "1.4.11 glyph"],
  ["amber rule on the amber panel", "--warn-line", "--warn-bg", 3, "1.4.11 rule"],
  ["button label on the primary button", "--btn-ink", "--cyan", 4.5, "1.4.3 ink"],
  ["strong hairline on a card", "--line-strong", "--card-bg", 3, "1.4.11 boundary"],
  /* The sprite (v0.77.0). Every .uicon is drawn in one of two colours and
     nothing else: cyan where it marks a determination or a principle, muted
     where it labels a record (a community setting, an unconfirmed answer).
     Both are already measured above as ink; they are measured again here as
     GLYPHS, at the 3:1 line 1.4.11 sets, because that is what they are and
     because a token that is only ever checked as text stops being checked the
     day somebody draws with it. */
  ["a sprite icon on the page", "--cyan", "--bg", 3, "1.4.11 glyph (.uicon)"],
  ["a sprite icon on a card", "--cyan", "--card-bg", 3, "1.4.11 glyph (.uicon)"],
  ["a quiet sprite icon on the page", "--muted", "--bg", 3, "1.4.11 glyph (.uicon in a record row)"],
  ["a quiet sprite icon on a card", "--muted", "--card-bg", 3, "1.4.11 glyph (.uicon in a record row)"],

  /* THE CATEGORICAL FAMILY (v0.80.0). The four HUD homeless-definition
     categories are nominal kinds, so they may carry a hue, and every one of
     them is drawn BOTH as a 4px rule and an 18px glyph (1.4.11, 3:1) AND as
     the bold category number in running text (1.4.3, 4.5:1). Both thresholds
     are measured for every token in every palette rather than the one that
     happens to be in use today, because a token checked at only one threshold
     stops being checked the day somebody draws with it the other way. The
     colour-vision palettes deliberately do NOT override these four: the source
     palette (UK Analysis Function, published with its own contrast matrix) is
     already checked against colour-blindness simulators and distinct in
     greyscale, so remapping it would be replacing a tested set with an
     untested one. See docs/DESIGN_SYSTEM.md section 4c. */
  ["HUD category 1 as ink", "--cat1", "--bg", 4.5, "1.4.3 ink (the category number)"],
  ["HUD category 1 as ink on a card", "--cat1", "--card-bg", 4.5, "1.4.3 ink"],
  ["HUD category 1 as a rule or glyph", "--cat1", "--bg", 3, "1.4.11 glyph (.catline mark and rule)"],
  ["HUD category 1 as a rule or glyph on a card", "--cat1", "--card-bg", 3, "1.4.11 glyph"],
  ["HUD category 2 as ink", "--cat2", "--bg", 4.5, "1.4.3 ink (the category number)"],
  ["HUD category 2 as ink on a card", "--cat2", "--card-bg", 4.5, "1.4.3 ink"],
  ["HUD category 2 as a rule or glyph", "--cat2", "--bg", 3, "1.4.11 glyph (.catline mark and rule)"],
  ["HUD category 2 as a rule or glyph on a card", "--cat2", "--card-bg", 3, "1.4.11 glyph"],
  ["HUD category 3 as ink", "--cat3", "--bg", 4.5, "1.4.3 ink (the category number)"],
  ["HUD category 3 as ink on a card", "--cat3", "--card-bg", 4.5, "1.4.3 ink"],
  ["HUD category 3 as a rule or glyph", "--cat3", "--bg", 3, "1.4.11 glyph (.catline mark and rule)"],
  ["HUD category 3 as a rule or glyph on a card", "--cat3", "--card-bg", 3, "1.4.11 glyph"],
  ["HUD category 4 as ink", "--cat4", "--bg", 4.5, "1.4.3 ink (the category number)"],
  ["HUD category 4 as ink on a card", "--cat4", "--card-bg", 4.5, "1.4.3 ink"],
  ["HUD category 4 as a rule or glyph", "--cat4", "--bg", 3, "1.4.11 glyph (.catline mark and rule)"],
  ["HUD category 4 as a rule or glyph on a card", "--cat4", "--card-bg", 3, "1.4.11 glyph"],
];

const fail = [];
const rows = [];
for (const [pname, p] of Object.entries(PALETTES)) {
  for (const [what, f, b, min, why] of PAIRS) {
    if (!p[f] || !p[b]) { fail.push(`${pname}: heat.css no longer declares ${!p[f] ? f : b}`); continue; }
    const r = ratio(p[f], p[b]);
    rows.push({ pname, what, r, min });
    if (r < min) fail.push(`${pname}  ${r.toFixed(2)}:1 (needs ${min}:1, ${why})  ${what}  ${p[f]} on ${p[b]}`);
  }
}
if (process.argv.includes("--report")) {
  for (const row of rows) console.log(`${row.r >= row.min ? "ok  " : "FAIL"} ${row.r.toFixed(2).padStart(6)}  ${row.pname.padEnd(18)} ${row.what}`);
}
if (fail.length) {
  console.error(`CONTRAST CHECK FAILED: ${fail.length}`);
  for (const f of fail) console.error("  " + f);
  console.error("\nFix the TOKEN, not the one place it showed up. A ratio below the line in one");
  console.error("palette is below the line everywhere that token is used in that palette.");
  process.exit(1);
}
console.log(`contrast check passed: ${PAIRS.length} pairs x ${Object.keys(PALETTES).length} palettes = ${rows.length} measured ratios, 0 below threshold`);
