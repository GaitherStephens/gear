import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { AssessmentResultPayload, LocalConfig } from "@heat/output-schema";
import {
  evalCondition, pruneUnaskedAnswers, runAssessment, type AssessmentInput
} from "@heat/assessment-engine";
import { determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import betaPublicConfig from "../../../configs/beta-public/local-config.json";

/* ---------------------------------------------------------------------------
   THE FRONT PAGE MAY NOT STATE A NUMBER IT CANNOT PROVE.

   The landing page carries two kinds of borrowed fact: a strip of counts
   ("everyone is asked the same 23 questions") and a card showing one real
   sample result ("Meets, based on entered information", "2 documents"). Both
   are static HTML, because the site is static HTML, and a static copy of a
   computed thing rots silently: the roadmap paragraph stated a test total for
   three releases after the suite had passed it, an outside reviewer read that
   number and repeated it back to us in a written review, and three separate
   question counts have already been retired for the same reason (155, 191,
   "about 25", "25 to 28", "26 to 28").

   So no number on that page is typed by a person. Each one is marked in the
   HTML with data-fact (read from the instrument) or data-sample (produced by
   running the published "chronic" persona through the real engines with the
   real public config, which is exactly what /assessment#sample=chronic
   renders). This file recomputes every one of them and fails when the page and
   the engine disagree, in either direction.

   Two guards make the mechanism honest rather than decorative:
     - every marked value in the page must be one this file knows how to
       compute, so a new unchecked number cannot be smuggled in beside the
       checked ones;
     - a value repeated in more than one place on the page (the sample's
       chronicity appears in the result card and again under output card 02)
       must be identical everywhere, so the two halves cannot drift apart.
--------------------------------------------------------------------------- */

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = betaPublicConfig as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
const landing = readFileSync(new URL("../../../apps/web/index.html", import.meta.url), "utf8");

/* ---------- the reference UI's own data, read out of its source ----------
   Same technique as personas.test.ts: the personas and the display labels are
   display data belonging to the reference UI, and reading them as text is what
   keeps this file from becoming a second copy that can agree with itself while
   disagreeing with the page. */
type Answers = Record<string, string | number | string[]>;

function objectLiteralAfter(marker: string, openAfter: string): string {
  const start = appSource.indexOf(marker);
  expect(start, `${marker} not found in app.ts`).toBeGreaterThan(-1);
  const open = appSource.indexOf("{", appSource.indexOf(openAfter, start));
  let depth = 0, end = open;
  for (; end < appSource.length; end++) {
    if (appSource[end] === "{") depth += 1;
    else if (appSource[end] === "}") { depth -= 1; if (depth === 0) break; }
  }
  return appSource.slice(open, end + 1);
}

function toJson(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/monthsAgo\((\d+)\)/g, (_s, n: string) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - Number(n));
      return JSON.stringify(d.toISOString().slice(0, 7));
    })
    .replace(/^(\s*)([A-Za-z_][A-Za-z0-9_]*):/gm, '$1"$2":')
    .replace(/,(\s*[}\]])/g, "$1");
}

function personasFromSource(): { id: string; answers: Answers }[] {
  const start = appSource.indexOf("const SAMPLE_PERSONAS: SamplePersona[] = [");
  expect(start, "SAMPLE_PERSONAS not found in app.ts").toBeGreaterThan(-1);
  const block = appSource.slice(start, appSource.indexOf("\n];", start));
  const out: { id: string; answers: Answers }[] = [];
  for (const m of block.matchAll(/^ {4}id: "([a-z_]+)",$/gm)) {
    const open = block.indexOf("{", block.indexOf("answers: {", m.index!));
    let depth = 0, end = open;
    for (; end < block.length; end++) {
      if (block[end] === "{") depth += 1;
      else if (block[end] === "}") { depth -= 1; if (depth === 0) break; }
    }
    out.push({ id: m[1]!, answers: JSON.parse(toJson(block.slice(open, end + 1))) as Answers });
  }
  return out;
}

/** The display strings the results page prints for every enumerated value.
    Read from app.ts, so renaming a band on the results page and forgetting the
    front page fails here rather than shipping two names for one thing. */
const LABELS: Record<string, string> = Object.fromEntries(
  [...objectLiteralAfter("const LABELS: Record<string, string> = {", "= {")
    .matchAll(/([A-Za-z_][A-Za-z0-9_]*):\s*"((?:[^"\\]|\\.)*)"/g)]
    .map((m) => [m[1]!, m[2]!])
);
const label = (k: string) => {
  const v = LABELS[k];
  expect(v, `no label for "${k}" in app.ts LABELS`).toBeTruthy();
  return v!;
};

/* ---------- the pipeline, exactly as the browser runs it ---------- */
function input(values: Answers): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value }, provenance: "participant_reported" };
  }
  /* showSample() sets assessor_administered and buildInput() stamps today and
     prunes, so this is the same call the page makes. */
  return {
    instrumentVersion: instrument.instrumentVersion,
    mode: "assessor_administered",
    asOf: new Date().toISOString().slice(0, 10),
    answers
  };
}

/** Mirrors buildQueue() in apps/web/src/app.ts (same mirror personas.test.ts
    keeps, for the same reason: the queue is what a person is actually asked). */
function askedQueue(inp: AssessmentInput): string[] {
  const open = instrument.modules.filter((m) => evalCondition(m.entryCondition, inp));
  const q: string[] = [];
  for (const item of instrument.core) {
    if (item.askWhen === undefined || evalCondition(item.askWhen, inp)) q.push(item.id);
    for (const m of open) if (m.insertAfter === item.id) q.push(...m.items.map((i) => i.id));
  }
  for (const m of open) if (m.insertAfter === undefined) q.push(...m.items.map((i) => i.id));
  return q;
}

/** Mirrors isCountingRule(), which moved from app.ts into
    @heat/assessment-engine on 2026-08-28: the checklist carries both documents
    to collect and HUD counting rules, and only the documents are countable.
    Kept as a copy on purpose, the same way this file keeps a copy of every
    other display derivation it checks: importing the real one would make the
    test a mirror that can only ever agree with itself. */
const isCountingRule = (s: string) => /Self-certification may cover|is a break with no credit/.test(s);

/** Mirrors situationLine() in app.ts. The sentence is derived from the same
    answers and the same payload arithmetic; keeping the derivation here rather
    than the sentence is what stops this test from being a second hand copy. */
function situationLine(answers: Answers, payload: AssessmentResultPayload): string {
  const age = answers["age_category"];
  const who =
    age === "under_18" ? "A person under 18" :
    age === "18_24" ? "A young adult" :
    age === "60_61" || age === "62_plus" ? "An older adult" :
    age === "25_34" || age === "35_44" || age === "45_54" || age === "55_59" ? "An adult" : "A person";
  const vet = payload.flags.includes("veteran") ? " in a veteran household" : "";
  const ch = answers["household_children"];
  const withKids = typeof ch === "number" && ch > 0 ? ` with ${ch} child${ch === 1 ? "" : "ren"}` : "";
  const living = answers["living_situation"];
  const where =
    living === "unsheltered" ? "sleeping outside as of last night" :
    living === "emergency_shelter" ? "in an emergency shelter as of last night" :
    living === "doubled_up" ? "staying with family or friends" :
    living === "institution" ? "currently in a facility" :
    living === "own_housing" ? "currently in their own housing" :
    "housing situation not stated";
  const cont = payload.chronicity.arithmetic.continuousMonthsFromEpisodeStart;
  const duration = cont !== null && cont > 0 ? `, in month ${cont} without housing` : "";
  return `${who}${vet}${withKids}, ${where}${duration}.`;
}

/* ---------- what the page says ----------
   The visible text of every element carrying the attribute, with any inline
   markup inside it removed. Reading the whole element rather than the first
   text node matters: chips carry a nowrap wrapper around an abbreviation (so a
   phone cannot break "(PSH" from "): discuss first"), and glossary.js will add
   more markup inside these elements at runtime. A checker that stopped at the
   first "<" would have silently compared half a value. */
function elementsWith(attr: string): { key: string; text: string }[] {
  const out: { key: string; text: string }[] = [];
  const open = new RegExp(`<([a-z]+)\\b[^>]*\\b${attr}="([a-z_-]+)"[^>]*>`, "g");
  for (const m of landing.matchAll(open)) {
    const tag = m[1]!;
    let i = m.index! + m[0].length;
    let depth = 1;
    const start = i;
    const step = new RegExp(`<(/?)${tag}\\b`, "g");
    step.lastIndex = i;
    for (let hit = step.exec(landing); hit; hit = step.exec(landing)) {
      depth += hit[1] === "/" ? -1 : 1;
      if (depth === 0) { i = hit.index; break; }
    }
    const text = landing.slice(start, i)
      .replace(/<[^>]*>/g, "")
      .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ").trim();
    out.push({ key: m[2]!, text });
  }
  return out;
}

function markedValues(attr: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const { key, text } of elementsWith(attr)) {
    out.set(key, [...(out.get(key) ?? []), text]);
  }
  return out;
}

const facts = markedValues("data-fact");
const samples = markedValues("data-sample");
const chipOrder = elementsWith("data-sample-opt").map((e) => ({ projectType: e.key, text: e.text }));

const personas = personasFromSource();
const chronic = personas.find((p) => p.id === "chronic");
const chronicPayload = runAssessment(
  pruneUnaskedAnswers(input(chronic!.answers), instrument), instrument, localConfig
);

describe("landing page: every stated number is read from the instrument", () => {
  const expected: Record<string, string> = {
    /* "Everyone is asked the same N": core items with no gate of their own.
       Same expression the assessment intro uses, for the same reason (one core
       item is skipped for people with a place tonight, so counting all 24
       would make "the same" false). */
    "core-questions": String(instrument.core.filter((i) => i.askWhen === undefined).length),
    "question-cap": String(instrument.questionCap),
    "support-bands": String(instrument.supportNeedBands.length),
    "instrument-version": instrument.instrumentVersion,
    "sample-asked-min": "",   // filled below: they need the personas
    "sample-asked-max": ""
  };
  const asked = personas.map((p) => askedQueue(input(p.answers)).length);
  expected["sample-asked-min"] = String(Math.min(...asked));
  expected["sample-asked-max"] = String(Math.max(...asked));

  it("the page marks numbers this file knows how to compute, and no others", () => {
    expect(facts.size, "no data-fact values found in index.html").toBeGreaterThan(0);
    expect([...facts.keys()].filter((k) => !(k in expected))).toEqual([]);
  });

  for (const [key, want] of Object.entries(expected)) {
    it(`${key} = ${want}`, () => {
      const found = facts.get(key);
      expect(found, `data-fact="${key}" is not on the landing page`).toBeTruthy();
      /* Every printing of the same number, everywhere on the page. */
      for (const got of found!) expect(got).toBe(want);
    });
  }

  it("the four published samples really are asked that many questions", () => {
    /* The range is a claim about the four personas the page links to, so it is
       proved persona by persona rather than by the min and max alone. */
    const min = Number(expected["sample-asked-min"]);
    const max = Number(expected["sample-asked-max"]);
    expect(personas.map((p) => p.id)).toEqual(["chronic", "veteran", "youth", "family"]);
    for (const n of asked) {
      expect(n).toBeGreaterThanOrEqual(min);
      expect(n).toBeLessThanOrEqual(max);
      expect(n).toBeLessThanOrEqual(instrument.questionCap);
    }
  });
});

describe("landing page: the sample result card is what the engines produce", () => {
  const docs = chronicPayload.chronicity.documentationChecklist.filter((d) => !isCountingRule(d));
  /* data-sample="intervention-first" left the page with v0.73.0. It lived only
     in the four "In the sample above:" lines under cards 01 to 04, which
     restated values the sample card above them already showed, and the whole
     set was cut. The interventions themselves are still asserted against the
     engine, chip for chip and in the engine's order, by the test below. */

  const expected: Record<string, string> = {
    situation: situationLine(chronic!.answers, chronicPayload),
    "immediate-action": label(chronicPayload.immediateAction.value),
    "hud-category": label(determined(chronicPayload.hudCategory.value)),
    chronicity: label(determined(chronicPayload.chronicity.value)),
    documents: String(docs.length),
    "support-band": label(determined(chronicPayload.housingSupportNeed.value))
  };

  it("the page marks sample values this file knows how to compute, and no others", () => {
    expect(samples.size, "no data-sample values found in index.html").toBeGreaterThan(0);
    expect([...samples.keys()].filter((k) => !(k in expected))).toEqual([]);
  });

  for (const [key, want] of Object.entries(expected)) {
    it(`${key} = "${want}"`, () => {
      const found = samples.get(key);
      expect(found, `data-sample="${key}" is not on the landing page`).toBeTruthy();
      for (const got of found!) expect(got).toBe(want);
    });
  }

  it("the interventions are the engine's options, in the engine's order", () => {
    expect(chipOrder.map((c) => c.projectType))
      .toEqual(chronicPayload.interventionDiscussion.options.map((o) => o.projectType));
    expect(chipOrder.map((c) => c.text)).toEqual(
      chronicPayload.interventionDiscussion.options
        .map((o) => `${label(o.projectType)}: ${label(o.disposition).toLowerCase()}`)
    );
    /* An option the local config suppressed must never appear as one GEAR
       raised: the front page is the one place nobody scrolls to the reason. */
    const suppressed: string[] = chronicPayload.interventionDiscussion.suppressed.map((s) => s.projectType);
    expect(chipOrder.filter((c) => suppressed.includes(c.projectType))).toEqual([]);
  });

  it("the card shows every row the real result page would show, and no row it would hide", () => {
    /* Three conditionals on the real card. If any of them flips for this
       persona the front-page copy is showing a row the tool would not, or
       hiding one it would, and the fix is the card and not this assertion. */
    expect(chronicPayload.hudCategory.sensitive, "a sensitive category is never printed").toBe(false);
    expect(chronicPayload.completeness.level, "an Information quality row would be missing").toBe("sufficient");
    expect(chronicPayload.flags.includes("minor"), "a minor gets a routing notice this card has no room for").toBe(false);
  });

  it("the documentation count is documents to collect, not counting rules", () => {
    /* The same distinction the results page draws. If the checklist ever loses
       its counting rules the number changes, and the page has to change with
       it rather than quietly overstating the paperwork. */
    expect(docs.length).toBeLessThan(chronicPayload.chronicity.documentationChecklist.length);
    expect(docs.every((d) => !isCountingRule(d))).toBe(true);
  });
});

describe("landing page: the claims around the sample stay true of it", () => {
  it("the page promises no score, and the payload carries none", () => {
    /* Not a wording check: the front page says a numeric priority score does
       not exist anywhere in the tool, so the shipped output object must not
       have grown a field that looks like one. */
    const json = JSON.stringify(chronicPayload);
    expect(/"(score|rank|priority(Score|Rank)|vulnerability)"\s*:/i.test(json)).toBe(false);
  });

  it("the sample links to the persona it actually shows", () => {
    expect(landing).toContain('href="/assessment#sample=chronic"');
    expect(chronic!.id).toBe("chronic");
  });
});
