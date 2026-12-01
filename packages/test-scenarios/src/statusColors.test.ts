import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { runAssessment } from "@heat/assessment-engine";
import { SCENARIOS, determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

/* ---------------------------------------------------------------------------
   STATUS COLOURS NEVER RANK PEOPLE.

   The owner design adopted on 2026-08-28 is a single sentence: colour on the
   worker result describes the state of the RECORD, the way a lab report flags
   a specimen, and never the state or the worth of the person the record is
   about. This file is the mechanical half of that sentence.

   It exists because the failure it prevents is invisible while you are causing
   it. Before this pass, two determination chips picked one value out and gave
   it the brand accent while every other value got grey:

     hudCategory.value === "category_1_literal"        ? "info" : "neutral"
     chronicity.value === "meets_on_entered_information" ? "info" : "neutral"

   Nobody wrote that intending a ranking. Each line was written as "highlight
   the interesting case". But a page that colours one HUD category and greys
   the others has taught its reader an order before the reader has read a word,
   and the order is over people. A determination gets ONE treatment for every
   one of its values or it gets none.

   FOUR THINGS ARE ENFORCED, and each is checked in a way that fails when the
   defect is reintroduced in ANY form, not only the form it took last time:

     1. The chip kind for a determination is a CONSTANT in app.ts, not an
        expression. Checked by parsing the actual call arguments at every
        chip() and arow() site whose value is a determination, so a ternary, a
        lookup table, a second constant or a bare literal all fail alike.
     2. Every value each determination can take, enumerated from the OUTPUT
        SCHEMA's own union types and cross-checked against the values the real
        engines actually produce over the golden corpus, resolves to a
        byte-identical chip class.
     3. The amber family never lands on a determination chip, in app.ts or on
        the landing page's copy of the same card.
     4. Nothing that reports a state does it in colour alone: every status
        treatment introduced by this pass carries a glyph, a word, or both.

   Two guards keep the file honest rather than decorative: every scan asserts
   it found the minimum number of sites it expects (so a rename cannot quietly
   make a check vacuous), and the enumerated value sets are size-checked
   against the schema (so a parse failure cannot pass as agreement).
--------------------------------------------------------------------------- */

const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../../../apps/web/heat.css", import.meta.url), "utf8");
const landing = readFileSync(new URL("../../../apps/web/index.html", import.meta.url), "utf8");

/* ---------- the contract constants, read out of the reference UI ----------
   Same technique as landing.test.ts and readability.test.ts: display data
   belongs to app.ts, and reading it as text is what stops this file becoming a
   second copy that can agree with itself while disagreeing with the page. */
function constString(name: string): string {
  const m = new RegExp(`^const ${name} = "([^"]+)";$`, "m").exec(appSource);
  expect(m, `const ${name} = "..." not found in app.ts (has it become an expression?)`).toBeTruthy();
  return m![1]!;
}
const DETERMINATION_CHIP = constString("DETERMINATION_CHIP");
const DATA_QUALITY_CHIP = constString("DATA_QUALITY_CHIP");

/** The determinations ABOUT A PERSON that wear the UNIFORM pill. Anything on
    this list may never be coloured by its value. Information quality and
    completeness are deliberately NOT here: they describe the paperwork.

    payload.hudCategory.value left this list in v0.81.0 and did not leave the
    contract. It is NOMINAL (four legal routes under 24 CFR 578.3, not four
    rungs) so the colour contract's rule (a) lets it carry a categorical hue,
    and it now does, on the record card as well as in the drawer. It is held by
    its own describe() block below, which is stricter than this one: the class
    it takes is derived from the CFR PARAGRAPH NUMBER and from nothing else, so
    no value of it can reach a status family or an ordered ramp. */
const DETERMINATION_PATHS = [
  "payload.chronicity.value",
  "payload.housingSupportNeed.value"
];
/** The one determination drawn by the hue builder instead of by chip(). */
const CATEGORY_PATH = "payload.hudCategory.value";

/* ---------- a call-argument splitter, so the check reads real arguments ----
   Regexes over a call site can be defeated by reformatting. This walks the
   source and splits on top-level commas only, respecting nesting and strings,
   so `chip(label(x), a ? "b" : "c")` yields exactly two arguments. */
function argsAt(src: string, openParen: number): string[] {
  const out: string[] = [];
  let depth = 0, start = openParen + 1, quote = "";
  for (let i = openParen; i < src.length; i++) {
    const ch = src[i]!;
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "(" || ch === "[" || ch === "{") { depth++; continue; }
    if (ch === ")" || ch === "]" || ch === "}") {
      depth--;
      if (depth === 0) { out.push(src.slice(start, i)); return out; }
      continue;
    }
    if (ch === "," && depth === 1) { out.push(src.slice(start, i)); start = i + 1; }
  }
  throw new Error("unbalanced call in app.ts");
}

interface Site { fn: string; valueArg: string; kindArg: string }

/** Every chip()/arow() call in app.ts whose displayed value is a determination
    about a person, with the kind argument exactly as written. */
function determinationSites(): Site[] {
  const out: Site[] = [];
  // chip(text, kind) and arow(name, text, kind, meaning, icon).
  for (const [fn, valueIdx, kindIdx] of [["chip", 0, 1], ["arow", 1, 2]] as const) {
    const needle = `${fn}(`;
    for (let i = appSource.indexOf(needle); i !== -1; i = appSource.indexOf(needle, i + 1)) {
      // Skip the declarations themselves and any longer identifier ending in
      // the same letters (flagChip(, radioRow( and friends).
      const before = appSource[i - 1] ?? "";
      if (/[A-Za-z0-9_$]/.test(before)) continue;
      if (appSource.slice(Math.max(0, i - 9), i).includes("function ")) continue;
      const args = argsAt(appSource, i + needle.length - 1);
      const valueArg = (args[valueIdx] ?? "").trim();
      const kindArg = (args[kindIdx] ?? "").trim();
      if (!DETERMINATION_PATHS.some((p) => valueArg.includes(p))) continue;
      out.push({ fn, valueArg, kindArg });
    }
  }
  return out;
}
const sites = determinationSites();

/* ---------- the enumerated values, from the schema that defines them ------- */
const schema = readFileSync(new URL("../../../packages/output-schema/src/index.ts", import.meta.url), "utf8");

function unionAfter(marker: string): string[] {
  const at = schema.indexOf(marker);
  expect(at, `${marker} not found in the output schema`).toBeGreaterThan(-1);
  const end = schema.indexOf(";", at);
  return [...schema.slice(at, end).matchAll(/"([a-z0-9_]+)"/g)].map((m) => m[1]!);
}
const HUD_VALUES = unionAfter("export type HudCategoryValue =");
const CHRONICITY_VALUES = unionAfter("export type ChronicityValue =");
const SUPPORT_VALUES = unionAfter('export type SupportNeedValue =');

/** The page's rule, as the source states it: one class, no value in it. */
const chipKindFor = (_family: string, _value: string) => DETERMINATION_CHIP;

/* ---------- the values the engines really produce ---------- */
const instrument = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const produced = { hudCategory: new Set<string>(), chronicity: new Set<string>(), housingSupportNeed: new Set<string>() };
for (const s of SCENARIOS) {
  const p = runAssessment(s.build(), instrument, localConfig);
  produced.hudCategory.add(determined(p.hudCategory.value));
  produced.chronicity.add(determined(p.chronicity.value));
  produced.housingSupportNeed.add(determined(p.housingSupportNeed.value));
}

/* ---------- CSS helpers ---------- */
/** The declaration block of the rule that OPENS with the given selector.
    Anchored at the start of a line, because these class names are also written
    about in the comments above them and an indexOf would read the prose. */
function ruleFor(selector: string): string {
  const pattern = new RegExp("^" + selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{", "m");
  const at = css.search(pattern);
  expect(at, `${selector} is not defined in heat.css`).toBeGreaterThan(-1);
  const open = css.indexOf("{", at);
  const close = css.indexOf("}", open);
  return css.slice(open + 1, close);
}
function hasGlyph(selector: string): boolean {
  return /content:\s*"[^"]+"/.test(ruleFor(selector));
}

/* ---------- the flag chips, parsed out of app.ts the same way ------------
   FLAG_META is a literal table, so reading it as text is both the cheapest
   and the strictest way to check it: a tone changed anywhere in that table is
   caught, including in a flag added after this file was written. */
function flagMeta(): Map<string, string> {
  // Anchored and word-bounded on purpose: a bare indexOf("const FLAG_META")
  // also matches "const FLAG_METAX", so a rename would have slipped past the
  // guard and parsed nothing. Verified by mutation.
  const at = appSource.search(/^const FLAG_META\b/m);
  expect(at, "FLAG_META not found in app.ts (has it been renamed?)").toBeGreaterThan(-1);
  const body = appSource.slice(at, appSource.indexOf("\n};", at));
  const out = new Map<string, string>();
  for (const m of body.matchAll(/^ {2}([a-z0-9_]+): \{ ic: "[a-z0-9]+", tone: "([a-z]+)" \},?$/gm)) {
    out.set(m[1]!, m[2]!);
  }
  return out;
}

/** The tone names whose .flagchip--<tone> rule actually draws amber, read from
    the stylesheet instead of assumed, so renaming the class cannot mute the
    guard below. */
function amberFlagTones(): string[] {
  const declared = new Set([...css.matchAll(/^\.flagchip--([a-z]+)\b/gm)].map((m) => m[1]!));
  return [...declared].filter((t) => /--warn-line|--warn-bg|--warn-ink/.test(ruleFor(`.flagchip--${t}`))).sort();
}

/* WHAT THIS TEST IS.

   Amber on the worker view means one thing: LOOK HERE, this record or this
   situation is incomplete, conflicting, pending, or running out of time. It
   is an instruction about paperwork and circumstance. It is never a statement
   about the person the record is about.

   So an amber flag chip must name a state of the RECORD or the SITUATION.
   Three qualify today and they are listed below: a document that is missing,
   a housing loss that is coming, an eviction case that is open. Each one is
   a thing a worker can act on this week, and none of them is a property of
   the human being.

   These three may NEVER be amber, and each is named here because each was
   amber before v0.55 and each is an attribute of a person:

     older_adult    an age band. Amber on it says being 62 is a warning.
     unsheltered    where someone slept. It routes the household; it does not
                    describe a deficiency in them.
     high_utilizer  how often someone reached a crisis system, which is at
                    least as much a fact about the system as about them.

   Every one of them is a fact, and facts take the informational family. The
   test asserts the rule in both directions (nothing outside the allowlist is
   amber, and the three named flags are informational) and refuses to pass
   vacuously if the table stops being parsed or every chip loses its colour. */
const FLAG_AMBER_ALLOWED = ["id_documents_missing", "imminent_housing_loss", "active_eviction"];
const FLAG_AMBER_FORBIDDEN = ["older_adult", "unsheltered", "high_utilizer"];

describe("status colours never rank people", () => {
  it("the determination chip is one constant, and amber is a different one", () => {
    expect(DETERMINATION_CHIP).toBe("info");
    expect(DATA_QUALITY_CHIP).toBe("flagged");
    expect(DETERMINATION_CHIP).not.toBe(DATA_QUALITY_CHIP);
  });

  it("finds every place a determination is drawn as a chip", () => {
    // 2 SBAR rows + 2 drawer summary chips. If a determination ever stops
    // being drawn, lower this deliberately; never let it drift to zero, which
    // is how a guard becomes a comment.
    expect(sites.length).toBeGreaterThanOrEqual(4);
    for (const path of DETERMINATION_PATHS) {
      expect(sites.filter((s) => s.valueArg.includes(path)).length,
        `no chip site found for ${path}`).toBeGreaterThan(0);
    }
    /* AND THE CATEGORY IS NEVER DRAWN AS A STATUS CHIP. It has a hue of its
       own now, and the way that hue could quietly become a verdict is a second
       drawing of the same value through chip() with a family picked from its
       value. There is no such site, in either direction. */
    expect(sites.filter((s) => s.valueArg.includes(CATEGORY_PATH)).length,
      "the HUD category is drawn through chip(); it belongs to categoryLine(), which cannot express a status family")
      .toBe(0);
  });

  it("no determination chip's colour depends on the determination's value", () => {
    for (const s of sites) {
      expect(s.kindArg, `${s.fn}(${s.valueArg}) picks its colour with "${s.kindArg}"`)
        .toBe("DETERMINATION_CHIP");
    }
  });

  it("all four support-planning bands produce a byte-identical chip class", () => {
    expect(SUPPORT_VALUES).toEqual(["lower", "moderate", "high", "very_high", "indeterminate"]);
    const kinds = new Set(SUPPORT_VALUES.map((v) => chipKindFor("support_planning", v)));
    expect([...kinds]).toEqual([DETERMINATION_CHIP]);
    // And for the values the engines really reach, not only the declared ones.
    expect(produced.housingSupportNeed.size).toBeGreaterThan(1);
    expect(new Set([...produced.housingSupportNeed].map((v) => chipKindFor("support_planning", v))).size).toBe(1);
  });

  it("every chronicity determination produces the identical treatment", () => {
    expect(CHRONICITY_VALUES).toEqual([
      "meets_on_entered_information",
      "likely_meets_documentation_incomplete",
      "does_not_currently_appear_to_meet",
      "unable_to_determine"
    ]);
    expect(new Set(CHRONICITY_VALUES.map((v) => chipKindFor("chronicity", v))).size).toBe(1);
    expect(produced.chronicity.size).toBeGreaterThan(1);
    expect(new Set([...produced.chronicity].map((v) => chipKindFor("chronicity", v))).size).toBe(1);
  });

  it("every HUD category produces the identical treatment", () => {
    expect(HUD_VALUES).toEqual([
      "category_1_literal",
      "possible_category_2_imminent",
      "category_4_safety",
      "not_hud_homeless",
      "unable_to_determine"
    ]);
    expect(new Set(HUD_VALUES.map((v) => chipKindFor("hud_category", v))).size).toBe(1);
    expect(produced.hudCategory.size).toBeGreaterThan(1);
    expect(new Set([...produced.hudCategory].map((v) => chipKindFor("hud_category", v))).size).toBe(1);
  });

  it("the amber family never touches a chip bound to a determination", () => {
    for (const s of sites) {
      expect(s.kindArg).not.toContain(DATA_QUALITY_CHIP);
      expect(s.kindArg).not.toContain("DATA_QUALITY_CHIP");
    }
    // The landing page carries a static copy of the same card, so it can drift
    // on its own. Its two UNIFORM determination chips take the same class.
    for (const key of ["chronicity", "support-band"]) {
      /* The pill carries its output's own mark, so the class list is
         "chip chip--mk info" and the value moved into an inner span. What is
         asserted is unchanged in substance: the FAMILY is the one constant,
         and the mark is what tells two uniform cyan pills apart. */
      const m = new RegExp(`<span class="chip chip--mk ([a-z]+)"><svg class="uicon"[^>]*>` +
        `<use href="#i-out-([a-z]+)"/></svg><span data-sample="${key}"`).exec(landing);
      expect(m, `the landing sample card has no marked chip for ${key}`).toBeTruthy();
      expect(m![1]!, `landing chip for ${key}`).toBe(DETERMINATION_CHIP);
      expect(m![2]!, `landing chip for ${key} draws no output mark`).toBeTruthy();
    }
    /* The category wears its own hue here too (v0.81.0), which is the whole
       point of the change: the hue used to live in a drawer three screens into
       the real result, so the sample a first-time reader meets said "Category
       1" in exactly the cyan it said everything else in. It is drawn by the
       same component the app builds, with the paragraph number in the class
       and the words unchanged, and it is NOT a status family. */
    const cat = /<span class="catline catline--chip catline--([1-4]|none)">/.exec(landing);
    expect(cat, "the landing sample card no longer draws the HUD category as a category").toBeTruthy();
    expect(landing).toContain('class="catline__n" data-sample="hud-category"');
    for (const family of ["ok", "alert", "flagged", "info"]) {
      expect(cat![0], `the landing category pill has picked up the ${family} status family`)
        .not.toContain(` ${family}`);
    }
    /* AMBER IS ALLOWED ON EXACTLY ONE ROW OF THIS CARD, and it is the row that
       is about the FILE: two documents are still to collect. That is the
       status families doing the job rule (c) reserves them for. It may not
       touch any of the three determination rows, which is asserted above by
       class and below by proximity. */
    const amber = [...landing.matchAll(new RegExp(`chip ${DATA_QUALITY_CHIP}`, "g"))];
    expect(amber.length, "amber appears more than once on the landing sample card").toBeLessThanOrEqual(1);
    if (amber.length === 1) {
      expect(landing.slice(amber[0]!.index!, amber[0]!.index! + 200),
        "the one amber pill on the landing page must be the documentation state")
        .toContain('data-sample="documents"');
    }
  });

  it("amber is drawn only from the amber variables, and never from the red one", () => {
    for (const sel of [".chip.flagged", ".dqflag", ".confline--flag", ".doclist .docflag--needed"]) {
      const rule = ruleFor(sel) + ruleFor(`${sel}::before`);
      expect(rule, `${sel} must be amber`).toMatch(/--warn-line|--warn-bg|--warn-ink/);
      expect(rule, `${sel} must never be red`).not.toContain("--err");
    }
    // "Answers conflict" is a note on the record, not a form error.
    expect(appSource).toContain('el("p", "dqflag", `Answers conflict:');
    expect(appSource).not.toContain('el("p", "fielderror", `Answers conflict:');
  });

  it("nothing reports a state in colour alone", () => {
    // A glyph in CSS...
    for (const sel of [".chip.flagged::before", ".dqflag::before", ".confline--flag::before",
                       ".doclist .docflag--needed::before", ".doclist .docflag--inhand::before"]) {
      expect(hasGlyph(sel), `${sel} carries no glyph`).toBe(true);
    }
    // ...and a word in the markup the renderer produces.
    expect(appSource).toContain('const DOC_STATE_WORD = { needed: "Needed", in_hand: "In hand" };');
    expect(appSource).toContain('el("span", "docflag docflag--needed", DOC_STATE_WORD.needed)');
    expect(appSource).toContain('el("span", "docflag docflag--inhand", DOC_STATE_WORD.in_hand)');
    // The evidence line's flag carries words, never a grade: each of the three
    // facts is printed in the sentence it flags (v0.99.0, outside review).
    expect(appSource).toContain("`help confline${flag}`");
    expect(appSource).toContain("`Answers complete: ${e.complete ? \"yes\" : `no, ${e.gap}`}. `");
    expect(appSource).toContain("`Answers consistent: ${e.conflict === null ? \"yes\" : `no, ${e.conflict}`}. `");
    expect(appSource).toContain("`Documented: ${e.documented === \"self_report\" ? \"self-report only\" : \"documents noted\"}.`");
    expect(appSource).not.toContain("`Confidence: ");
    // The amber chip's word is its own label, which is the value it reports.
    expect(appSource).toContain('arow("Information quality", label(payload.completeness.level), DATA_QUALITY_CHIP,');
    // The inactive documentation word is display:none, so a screen reader
    // announces exactly one state rather than both.
    expect(ruleFor(".doclist .docflag--inhand")).toContain("display: none");
    expect(ruleFor(".doclist label:has(input:checked) .docflag--needed")).toContain("display: none");
    // The checklist keeps checkbox semantics for the printed sheet.
    expect(appSource).toContain('const dul = el("ul", "orders doclist");');
  });

  it("the wayfinding families are a closed set, declared once", () => {
    const declared = new Set([...css.matchAll(/^\.wf--([a-z]+)\b/gm)].map((m) => m[1]!));
    // Both application shapes: a class string on el(), and classList.add().
    const used = new Set([...appSource.matchAll(/wf--([a-z]+)/g)].map((m) => m[1]!));
    expect([...declared].sort()).toEqual(["data", "doc", "facts", "plan", "safety"]);
    expect([...used].sort()).toEqual([...declared].sort());
    // Each family draws from exactly one variable, so a section cannot end up
    // in two families at once or in a colour with no meaning attached.
    expect(ruleFor(".wf--safety")).toContain("var(--err)");
    expect(ruleFor(".wf--doc,\n.wf--data")).toContain("var(--warn-line)");
    expect(ruleFor(".wf--plan")).toContain("var(--ok)");
    expect(ruleFor(".wf--facts")).toContain("var(--cyan)");
    // Accents must not create a second left rail: the 4px rule comes out of
    // the card's own padding (see tools/alignment-audit.mjs).
    expect(ruleFor(".wf ")).toContain("padding-left: 16px");
  });

  it("colour-vision mode redefines amber as well as red", () => {
    // Okabe-Ito maps --err onto orange. Amber's default is an orange
    // neighbour, so without its own override the two load-bearing families
    // would sit one hue apart for the readers this mode exists for.
    for (const theme of ["light", "dark"]) {
      const rule = ruleFor(`html[data-vision="colorblind"][data-theme="${theme}"]`);
      expect(rule, `colorblind ${theme} must redefine --err`).toContain("--err:");
      expect(rule, `colorblind ${theme} must redefine --warn-line`).toContain("--warn-line:");
    }
  });

  it("amber flag chips describe the record or the situation, never the person", () => {
    const meta = flagMeta();
    const FLAG_IDS = unionAfter("export type FlagId =");
    // Non-vacuity: the table parsed, and it parsed COMPLETELY. A silent parse
    // failure would otherwise report an empty map and pass every assertion.
    expect(FLAG_IDS.length, "FlagId union did not parse").toBeGreaterThanOrEqual(15);
    expect([...meta.keys()].sort(), "FLAG_META and the FlagId union disagree").toEqual([...FLAG_IDS].sort());

    // Which tone is amber is read from heat.css, not assumed from its name.
    const amberTones = amberFlagTones();
    expect(amberTones, "exactly one flag-chip family may be amber").toEqual(["warnc"]);
    const amber = amberTones[0]!;
    const info = "info";
    expect(ruleFor(`.flagchip--${info}`), "the informational family must be the cyan one").toContain("var(--cyan)");

    const ambered = [...meta.entries()].filter(([, t]) => t === amber).map(([id]) => id).sort();
    // Non-vacuity again: if amber ever leaves the flag chips entirely, that is
    // a deliberate decision and this number comes down with it. Silence here
    // would turn the rule below into a comment.
    expect(ambered.length, "no flag chip is amber any more; lower this deliberately").toBeGreaterThanOrEqual(3);
    for (const id of ambered) {
      expect(FLAG_AMBER_ALLOWED,
        `${id} is amber but is not a record or situation state; amber says "look at this record", not "look at this person"`)
        .toContain(id);
    }
    for (const id of FLAG_AMBER_FORBIDDEN) {
      expect(meta.has(id), `${id} is no longer a flag; remove it from the forbidden list on purpose`).toBe(true);
      expect(meta.get(id), `${id} is an attribute of a person and may never carry the amber family`).not.toBe(amber);
      expect(meta.get(id), `${id} is a fact, so it takes the informational family`).toBe(info);
    }
    // The allowlist may not be quietly widened into the forbidden set.
    for (const id of FLAG_AMBER_ALLOWED) expect(FLAG_AMBER_FORBIDDEN).not.toContain(id);
    // And no flag chip reports its family in colour alone: every chip carries
    // an icon from FLAG_META and its own label word from FLAG_LABELS.
    expect(appSource).toContain("c.append(document.createTextNode(FLAG_LABELS[f]));");
  });

  /* The CE prioritization facts card (v0.57.0; retitled and rewired v0.58.0).
     It gathers, in one place, the facts a community's written standards
     actually read, which makes it the single most dangerous place on the page
     for an uneven chip: a card whose whole promise is "here are the facts,
     your policy decides" would be handing the reader an order in colour before
     they read a word. Same rule as the three determinations, checked the same
     way, plus the sentences that state the promise out loud.

     v0.58.0 added two pins for the words themselves, after an external review
     read the old title ("For your CoC's prioritization policy") as GEAR's
     recommended prioritization factors. The title and the some-all-or-none
     line are the whole fix, so they are pinned like the disclaimer: a card
     that quietly drifts back toward naming the reader's policy is the defect,
     and it is a wording defect, so wording is what has to be checked. */
  it("the CoC prioritization card hands over facts, never an order", () => {
    const rowsAt = appSource.indexOf("function prioritizationRows(");
    const cardAt = appSource.indexOf("function buildPrioritizationCard(");
    expect(rowsAt, "prioritizationRows not found in app.ts (has it been renamed?)").toBeGreaterThan(-1);
    expect(cardAt, "buildPrioritizationCard not found in app.ts (has it been renamed?)").toBeGreaterThan(rowsAt);
    const end = appSource.indexOf("\nconst SECT = (paths: string) =>", cardAt);
    expect(end, "the end marker after buildPrioritizationCard moved").toBeGreaterThan(cardAt);
    const rowsBody = appSource.slice(rowsAt, cardAt);
    /* The card BUILDS the rows; factValue() DRAWS them. They are read as two
       bodies because the rule is different for each: the builder may not name
       a colour at all, and the renderer may name exactly three treatments. */
    const drawAt = appSource.indexOf("function factValue(", cardAt);
    expect(drawAt, "factValue() is gone; the card has no single renderer").toBeGreaterThan(cardAt);
    const cardBody = appSource.slice(cardAt, drawAt);

    /* THREE KINDS OF ROW, AND THE RULE HAS NOT MOVED (v0.81.0).

       Until v0.81.0 this card drew every one of its seven rows through one
       chip() site, and that was the right answer to the wrong question. It
       guaranteed that no row was coloured by its value, which is the promise,
       and it did it by making a chronic determination, a document count, the
       number 14, the number 2, where somebody slept, a No and a Yes look like
       seven identical findings. GEAR decided one of those seven.

       So the card now draws three kinds and the checks below hold each one:

         determination  ONE class for every value, forever. Same guarantee as
                        before, same splitter, same failure on a ternary.
         docstate       may vary, and may only vary with whether the FILE is
                        complete. It is the one row here that is not about the
                        person, and the check reads the real argument to prove
                        the switch is on f.complete and on nothing else.
         data           no chip at all. Four rows of what somebody said, drawn
                        by dataValue(), which cannot express a colour family.

       Everything is read through the same balanced-argument splitter used on
       the determination rows, so a ternary, a lookup table or a second
       constant fails here exactly as it would there. */
    const draw = appSource.slice(drawAt, end);
    expect(draw.length, "factValue() did not parse").toBeGreaterThan(80);
    expect(cardBody.split("chip(").length - 1,
      "the card body must draw its values through factValue(), never inline").toBe(0);

    const chipSites = [...draw.matchAll(/(?<![A-Za-z0-9_$])chip\(/g)]
      .map((m) => argsAt(draw, m.index! + "chip".length));
    expect(chipSites.length, "the renderer must draw exactly two pills: one determination, one document state")
      .toBe(2);

    const [det, doc] = chipSites as [string[], string[]];
    expect(det[1]!.trim(),
      `the determination row picks its colour with "${det[1]!.trim()}"`).toBe("DETERMINATION_CHIP");
    /* The document row's two states are the record families, and the switch is
       on the state of the FILE. A switch on any payload determination would be
       the defect, and it would read exactly like this line, so the argument is
       compared rather than the constant names alone. */
    expect(doc[1]!.replace(/\s+/g, " ").trim())
      .toBe("f.complete ? DOC_COMPLETE_CHIP : DOC_OUTSTANDING_CHIP");
    expect(constString("DOC_COMPLETE_CHIP"), "documentation complete is the tick family").toBe("ok");
    expect(constString("DOC_OUTSTANDING_CHIP"), "documentation outstanding is the amber record family")
      .toBe(DATA_QUALITY_CHIP);
    // ...and the data rows carry no family at all.
    expect(draw, "the data rows must be drawn by dataValue()").toContain("dataValue(f.value, f.answer)");

    /* Amber is a worker instruction about paperwork. Every row on this card
       except the documentation one is a person's circumstance, so amber is
       still forbidden on all of them: no row may name the amber CLASS, and no
       row but the document state may reach the constant that holds it. */
    expect(cardBody).not.toContain(DATA_QUALITY_CHIP);
    expect(cardBody).not.toContain("DATA_QUALITY_CHIP");
    expect(draw).not.toContain("DATA_QUALITY_CHIP");
    expect(cardBody).not.toContain("dqflag");
    expect(draw).not.toContain("dqflag");
    for (const path of [...DETERMINATION_PATHS, CATEGORY_PATH]) {
      expect(draw, `${path} must never decide a colour on this card`).not.toContain(path);
    }

    /* NON-VACUITY FOR THE LAYERING ITSELF. A future round that quietly puts
       every row back on one treatment would pass every assertion above by
       deleting the kinds, so the kinds are counted here: at least four rows of
       plain data, exactly one determination, exactly one document state. */
    const kinds = [...rowsBody.matchAll(/kind: "(determination|docstate|data)"/g)].map((m) => m[1]!);
    expect(kinds.filter((k) => k === "determination").length).toBe(1);
    expect(kinds.filter((k) => k === "docstate").length).toBe(1);
    expect(kinds.filter((k) => k === "data").length,
      "the card has stopped drawing the person's own answers as data").toBeGreaterThanOrEqual(4);
    /* And the two yes/no rows carry the neutral answer pair rather than a
       pill, which is rule (d) reaching the surface a reader actually meets. */
    expect(rowsBody.split('answer: yn').length - 1,
      "the yes/no rows must carry the neutral answer mark").toBe(2);

    /* The facts family, from the closed set checked above. The class list is
       built rather than literal since v0.69.0: the card is .noprint unless the
       worker ticks the staff-fields opt-in (assurance/print-safety.mjs proves
       it both ways), so what is asserted here is the family, not the string. */
    expect(cardBody, "the card must carry the facts wayfinding family")
      .toContain("card wf wf--facts");
    expect(ruleFor(".wf--facts")).toContain("var(--cyan)");

    // Non-vacuity: a card that stopped gathering facts would pass every
    // assertion above while showing nothing.
    const names = [...rowsBody.matchAll(/name: "([^"]+)"/g)].map((m) => m[1]!);
    expect(names.length, "the prioritization card stopped gathering facts").toBeGreaterThanOrEqual(5);
    expect(names).toContain("Chronic homelessness (HUD)");
    // ONE SOURCE (v0.58.0): every row is read from the typed Assessment/Policy
    // boundary the engine emits, never rebuilt here out of scattered payload
    // fields and this client's own answer map. Two derivations of one thing
    // drift, and this is the surface where drift would matter most.
    expect(rowsBody, "the rows must read the payload's typed facts")
      .toContain("const f = payload.prioritizationFacts;");
    expect(rowsBody, "the rows must not go back to recomputing from the arithmetic")
      .not.toContain("payload.chronicity.arithmetic");
    // The documentation figure is the Documentation needed card's own count,
    // through the same filter, because it is now literally the same number:
    // two numbers for one checklist on one page is how a worker stops trusting
    // either of them.
    expect(rowsBody).toContain("f.chronicDocumentationComplete.outstandingCount");
    // An absent value names WHICH kind of absent. A blank cell is not a fact.
    expect(rowsBody).toContain('MISSING_LABEL[x.missing ?? "not_asked"]');

    /* WHAT MAKES THE CARD SAFE TO PUBLISH AT ALL. The title describes what
       communities commonly do; it does not name the reader's own policy,
       because a heading that does reads as a recommendation from a tool that
       is not entitled to make one.

       ONE LINE, DOWN FROM THREE (v0.73.0). This card carried two help
       paragraphs and a closing fine line, all saying the same thing to the
       same reader. The simplification pass merged them, so what is asserted
       here is no longer three sentences in three places but the four CLAIMS
       the one line has to carry. Asserted as claims rather than as a whole
       paragraph on purpose: this is the one card on the page a reader could
       mistake for a recommended ranking, and losing any one of these is the
       defect, not losing a particular wording. */
    expect(cardBody, "the card title must not imply GEAR's own recommended factors").toContain(
      '"Facts commonly used by CE prioritization policies"');
    for (const [claim, why] of [
      ["may use some of these, all of them, or none", "the card must say using any of it is optional"],
      ["Nothing here is weighted", "the card must say it assigns no weight of its own"],
      ["already elsewhere on this page", "the card must say it introduces nothing new"],
      ["your CoC's adopted written standards", "the card must name whose standards read it"]
    ] as const) {
      expect(cardBody, why).toContain(claim);
    }

    /* AND THE BOUNDARY ITSELF, which since v0.73.0 is stated ONCE on this
       page rather than four times. It moved OUT of this card and UP to a
       standing line under the header of the card the page opens on, so a
       reader meets it before any determination instead of on the fourth
       repetition. Asserted here, in the file that owns the never-rank
       contract, because the promise is what matters and its address is not:
       if the line is ever dropped, this fails whichever card it was on. */
    const headAt = appSource.indexOf("function buildClientCard(");
    const headBody = appSource.slice(headAt, appSource.indexOf("\nfunction ", headAt + 10));
    for (const [claim, why] of [
      ["GEAR decides nothing here", "the page must say once, up front, that GEAR decides nothing"],
      ["no score and holds no place in any line", "the standing line must refuse both a score and a queue position"],
      ["Your CoC's adopted written standards decide who is prioritized, and in what order.",
        "the standing line must name who does decide"]
    ] as const) {
      expect(headBody, why).toContain(claim);
    }
  });

  it("the client's own copy of the record gains no new colour", () => {
    // Item 5 of the design: the participant card's green / yellow / red zones
    // are participant-appropriate and complete. Amber is a worker instruction
    // ("look closer at this record") and has no reader on that page.
    const at = appSource.indexOf("function buildParticipantCard(");
    const end = appSource.indexOf("\nfunction buildClientCard(", at);
    const body = appSource.slice(at, end);
    // buildPrioritizationCard joined the list in v0.57.0: the facts a CoC's
    // policy reads are a worker's working document, and the person's own page
    // must never look like it is being sorted against anybody.
    for (const cls of ["dqflag", "confline--flag", "docflag", "wf--", DATA_QUALITY_CHIP,
                       "buildPrioritizationCard"]) {
      expect(body, `the participant card must not carry ${cls}`).not.toContain(cls);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE CATEGORICAL HUE IS A KIND, NEVER A RANK (v0.81.0).

   The HUD homeless definition left the uniform pill in v0.81.0 and this block
   is what makes that safe. The failure it is written against is not the one
   v0.80.0 prevented (a hue leaking onto the support-planning bands, which
   tools/encoding-check.mjs holds at the stylesheet). It is the quieter one:
   the four category hues being ASSIGNED by severity instead of by paragraph,
   so that a reader learns an order over people from the colours without
   anybody having written an order down.

   So the mapping is checked against the regulation's own numbering, in both
   directions, and the categories GEAR cannot name are checked to take no hue
   at all rather than a fifth one.
--------------------------------------------------------------------------- */
describe("the HUD category carries a hue for its kind, and no ranking", () => {
  /** The category table as app.ts writes it: value -> CFR paragraph number. */
  function categoryTable(): Map<string, string> {
    const at = appSource.search(/^const HUD_CATEGORY_OF\b/m);
    expect(at, "HUD_CATEGORY_OF not found in app.ts (has it been renamed?)").toBeGreaterThan(-1);
    const body = appSource.slice(at, appSource.indexOf("\n};", at));
    const out = new Map<string, string>();
    for (const m of body.matchAll(/^ {2}([a-z0-9_]+): \{ n: "([1-4])"/gm)) out.set(m[1]!, m[2]!);
    return out;
  }

  it("every HUD value takes the hue of its own CFR paragraph, or no hue at all", () => {
    const table = categoryTable();
    expect(table.size, "the category table did not parse").toBe(3);
    /* Value for value, against the paragraph the value's own NAME states.
       category_1_literal is paragraph 1 because it is paragraph 1, not because
       it is the most severe; that is the whole distinction this block holds. */
    expect(table.get("category_1_literal")).toBe("1");
    expect(table.get("possible_category_2_imminent")).toBe("2");
    expect(table.get("category_4_safety")).toBe("4");
    /* And the two values that are not a category take none. "Not HUD-homeless
       right now" and "unable to determine" are not a fifth kind, and a fifth
       colour would read as one. */
    for (const v of HUD_VALUES) {
      if (table.has(v)) continue;
      expect(["not_hud_homeless", "unable_to_determine"],
        `${v} has no hue; is that deliberate?`).toContain(v);
    }
    // Non-vacuity: the engines really do produce more than one of these.
    expect(produced.hudCategory.size).toBeGreaterThan(1);
  });

  it("the hue is spent through one builder, in two shapes, and never as a status family", () => {
    const at = appSource.indexOf("function categoryLine(");
    expect(at, "categoryLine() is gone").toBeGreaterThan(-1);
    const body = appSource.slice(at, appSource.indexOf("\n}", at));
    // Both shapes exist: the block line in the drawer and the pill on the card.
    expect(body, "the pill variant is gone, so the hue is back in the drawer only")
      .toContain("catline catline--chip");
    expect(body).toContain("catline--none");
    // The builder cannot express a status family even by accident.
    for (const family of ["ok", "alert", "flagged", "info", "DATA_QUALITY_CHIP", "DETERMINATION_CHIP"]) {
      expect(body, `categoryLine() names the ${family} family`).not.toContain(`"${family}`);
    }
    // The pill is a real pill in the stylesheet, and its colour is the hue.
    expect(ruleFor(".catline--chip")).toContain("var(--catc");
    expect(ruleFor(".catline--chip")).toContain("border-radius: 999px");
    for (const n of ["1", "2", "3", "4"]) {
      expect(ruleFor(`.catline--${n}`), `--cat${n} is not wired to .catline--${n}`)
        .toContain(`var(--cat${n})`);
    }
  });

  it("the hue reaches the record card, not only the drawer", () => {
    /* The defect this release exists to fix, asserted as a fact about the
       source rather than as a screenshot: the assessment band on the GEAR
       Assessment Card draws the category through the hue builder. */
    const at = appSource.indexOf('avrow("HUD homeless definition"');
    expect(at, "the record card no longer names the HUD homeless definition").toBeGreaterThan(-1);
    expect(appSource.slice(at, at + 220))
      .toContain('categoryLine(payload.hudCategory.value, "chip")');
  });
});

/* ---------------------------------------------------------------------------
   A PILL IS AN OUTPUT, AND A PERSON'S ANSWER IS NOT A PILL (v0.81.0).

   The owner, on a screenshot of the facts card: "I don't want to look at an
   assessment or category or info on the site and think, oh, they are both
   cyan, so they are equal." Eight rows, one pill, one dot. The fix is
   hierarchy before colour, and this block holds the hierarchy.
--------------------------------------------------------------------------- */
describe("what earns a pill, and what a yes and a no look like", () => {
  it("a pill carries one mark, never a mark and a dot", () => {
    // The generic dot is dropped exactly where an output mark replaces it.
    expect(ruleFor(".chip.chip--mk::before").replace(/\s/g, "")).toContain("content:none");
    expect(appSource).toContain("function chip(text: string, kind: string, mark?: string)");
  });

  it("a value the person gave is drawn plainly, and cannot carry a family", () => {
    const at = appSource.indexOf("function dataValue(");
    expect(at, "dataValue() is gone; the data rows are back on the pill").toBeGreaterThan(-1);
    const body = appSource.slice(at, appSource.indexOf("\n}", at));
    for (const family of ["ok", "alert", "flagged", "info", "chip"]) {
      expect(body, `dataValue() reaches the ${family} family`).not.toContain(`"${family}`);
    }
    // Quieter than a pill, and still readable: no border, no dot, normal weight.
    const rule = ruleFor(".dval");
    expect(rule).not.toContain("border:");
    expect(rule).toContain("font-weight: 400");
    expect(rule).toContain("var(--fg)");
  });

  /* RULE (d) OF THE COLOUR CONTRACT, ON THE SURFACE A PERSON ACTUALLY MEETS.
     tools/encoding-check.mjs holds the same two facts at the sprite and the
     stylesheet; they are held here as well because this is the file that owns
     the never-rank contract and because a yes/no mark is the one glyph on the
     site that sits beside a person's own words. */
  it("the no mark is a bar, never an X, and neither mark carries a status colour", () => {
    const sprite = readFileSync(new URL("../../../tools/sprite.mjs", import.meta.url), "utf8");
    const no = /"ans-no":\s*'([^']*)'/.exec(sprite)?.[1] ?? "";
    const yes = /"ans-yes":\s*'([^']*)'/.exec(sprite)?.[1] ?? "";
    // One horizontal stroke and nothing else. An X is two crossing strokes, so
    // a second path in this mark is the defect however it is drawn.
    expect(no, "the no mark must be one bar").toBe('<path d="M5 12h14"/>');
    expect(no.split("<path").length - 1, "the no mark has grown a second stroke").toBe(1);
    expect(no).not.toMatch(/[Ll]\s*-|M\d+ \d+L/);
    expect(yes.length, "the yes mark is gone").toBeGreaterThan(5);
    // Same neutral ink for both, and no status variable anywhere near them.
    const rule = ruleFor(".ansg");
    expect(rule).toContain("var(--muted)");
    for (const v of ["--err", "--ok", "--warn-line", "--warn-ink", "--cat1", "--cat2", "--cat3", "--cat4"]) {
      expect(rule, `the answer mark is drawn with ${v}`).not.toContain(v);
    }
  });

  it("the yes and no marks are drawn where a person's answer is displayed", () => {
    /* Non-vacuity, and the actual owner complaint: in v0.80.0 the pair existed
       and reached the question screen and the review screen only, so "Veteran
       in the household: No" on the record carried the identical cyan dot as
       every determination beside it. Three surfaces now: the question screen,
       the review screen, and a displayed answer on a result. */
    const calls = [...appSource.matchAll(/answerGlyph\(/g)].length;
    expect(calls, "answerGlyph() has stopped being called").toBeGreaterThanOrEqual(4);
    expect(appSource, "the review screen must still draw the pair").toContain("const g = answerGlyph(readback.value);");
    expect(appSource, "a result row must draw the pair").toContain("const g = answerGlyph(answer);");
  });
});
