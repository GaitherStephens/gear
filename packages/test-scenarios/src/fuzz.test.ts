/* ---------------------------------------------------------------------------
   HOSTILE AND EDGE INPUTS TO THE ENGINE, WITH A FIXED SEED (v0.96.0).

   Every other engine test feeds the engine answers a person could give on the
   screen. The engine is also a library: a record can be pre-filled from an
   export, a JSON file can be edited by hand, a future client can have a bug.
   So this throws everything at runAssessment that fits the TYPE of an answer
   and a good deal that does not, against the real instrument and both real
   deployment configs:

     - every item at its bounds: min, max, max + 1, -1, 0, fractions, NaN,
       Infinity, 1e308, and the not-sure, prefer-not and "more than" states;
     - answers of the wrong shape: a string where a count belongs, a number
       where an option belongs, an option that does not exist, an empty array,
       a 10,000 character string, unicode (right-to-left marks, emoji,
       combining characters, a lone surrogate);
     - impossible combinations: an episode that starts in the future or in
       month 13, more months homeless than months in the window, an age under
       18 with the adult items answered, an institutional stay longer than the
       episode, a person housed tonight with an episode start;
     - unknown item ids, a record whose itemId disagrees with its key, every
       mode, and a reference date that is itself malformed;
     - and 5,000 random answer sets drawn from the valid options, so the
       ordinary space is covered as well as the edges.

   What must hold for every one of them: nothing throws; the payload has every
   construct; the reasoning trace exists; every status is one of the four
   words; every unable_to_determine names why (a missing item or a stated
   reason); the payload survives JSON; and the same input gives the same bytes
   twice. The seed is fixed so a failure here is reproducible from this file.
--------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { AssessmentResultPayload, LocalConfig } from "@heat/output-schema";
import { canonicalize, runAssessment, type AssessmentInput } from "@heat/assessment-engine";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import betaConfig from "../../../configs/beta-public/local-config.json";
import exampleConfig from "../../../configs/example-community/local-config.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const CONFIGS = [betaConfig as LocalConfig, exampleConfig as LocalConfig];
const ITEMS = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
const MODES = ["self_administered", "assessor_administered", "proxy_administered"] as const;
const SEED = 20260929;
const STATUSES = new Set(["determined", "provisional", "unable_to_determine", "not_determined_proxy"]);

const LONG = "a".repeat(10_000);
const UNICODE = ["‮evil‬", "ñandú 🏠👨‍👩‍👧", "é́́", "\uD800", "", " ", "null", "undefined", "__proto__", "constructor", "<script>alert(1)</script>", LONG];
const NUMBERS = [0, -1, -0, 0.5, 1, 11, 12, 13, 24, 36, 37, 136, 137, 200, 1200, 1201, 1e308, -1e308, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER];
const MONTHS = ["2026-09", "2026-10", "2027-01", "2099-12", "1940-01", "1900-01", "2025-13", "2025-00", "2025-1", "abcd-ef", "", "2026-09-31", "2024-02"];

/** Every shape an answer can arrive in, valid or not. */
const anyState = fc.oneof(
  fc.constant({ state: "declined" }),
  fc.constant({ state: "unknown" }),
  fc.constant({ state: "not_asked" }),
  fc.constant({ state: "not_applicable" }),
  fc.constantFrom(...NUMBERS).map((v) => ({ state: "answered", value: v })),
  fc.constantFrom(...NUMBERS).map((v) => ({ state: "answered", value: v, bound: "at_least" })),
  fc.constantFrom(...UNICODE).map((v) => ({ state: "answered", value: v })),
  fc.constantFrom(...MONTHS).map((v) => ({ state: "answered", value: v })),
  fc.constantFrom(true, false).map((v) => ({ state: "answered", value: v })),
  fc.constantFrom([], ["other"], ["life_skills", "life_skills"], [LONG]).map((v) => ({ state: "answered", value: v })),
  fc.constant({ state: "answered" }),
  fc.constant({ state: "bogus" })
);

/** A valid answer for one item, including its decline and unknown states. */
/* Typed as one Arbitrary: fast-check 4 keeps each oneof() branch's own type,
   so the bare return was a union of arbitraries and .filter() on it stopped
   typechecking (TS2349). Same values, same generator. */
function validState(item: (typeof ITEMS)[number]): fc.Arbitrary<unknown> {
  const common = [fc.constant({ state: "declined" }), fc.constant({ state: "unknown" })];
  switch (item.responseType) {
    case "single_select":
      return fc.oneof(...common, fc.constantFrom(...item.options!.map((o) => o.value)).map((v) => ({ state: "answered", value: v })));
    case "multi_select":
      return fc.oneof(...common, fc.subarray(item.options!.map((o) => o.value), { minLength: 1 }).map((v) => ({ state: "answered", value: v })));
    case "integer_count":
      return fc.oneof(...common,
        fc.integer({ min: item.min ?? 0, max: item.max ?? 36 }).map((v) => ({ state: "answered", value: v })),
        fc.integer({ min: item.min ?? 0, max: item.max ?? 36 }).map((v) => ({ state: "answered", value: v, bound: "at_least" })));
    case "year_month_approx":
      return fc.oneof(...common, fc.tuple(fc.integer({ min: 1990, max: 2026 }), fc.integer({ min: 1, max: 12 }))
        .map(([y, m]) => ({ state: "answered", value: `${y}-${String(m).padStart(2, "0")}` })));
    default:
      return fc.oneof(...common);
  }
}

function input(answers: Record<string, unknown>, mode: string, asOf = "2026-09-29"): AssessmentInput {
  const a: Record<string, unknown> = {};
  for (const [id, st] of Object.entries(answers)) a[id] = { itemId: id, answer: st, provenance: "participant_reported" };
  return { instrumentVersion: instrument.instrumentVersion, mode, asOf, answers: a } as unknown as AssessmentInput;
}

/** Everything a payload must be, whatever went in. Returns the problems. */
function problems(p: AssessmentResultPayload): string[] {
  const out: string[] = [];
  for (const k of ["immediateAction", "chronicity", "hudCategory", "housingSupportNeed", "interventionDiscussion",
    "reassessment", "completeness", "prioritizationFacts", "recordPrefill"] as const) {
    if (!p[k] || typeof p[k] !== "object") out.push(`missing ${k}`);
  }
  if (!Array.isArray(p.reasoningTrace) || p.reasoningTrace.length === 0) out.push("no reasoning trace");
  for (const e of p.reasoningTrace ?? []) {
    if (typeof e.statement !== "string" || e.statement.trim() === "") out.push(`trace ${e.ruleId} has no statement`);
  }
  if (p.humanReviewRequired !== true) out.push("humanReviewRequired is not true");
  for (const k of ["immediateAction", "chronicity", "hudCategory", "housingSupportNeed"] as const) {
    const c = p[k] as unknown as { status: string; affectedByMissingItems?: string[]; reasoning?: unknown[]; notes?: string[] };
    if (!STATUSES.has(c.status)) out.push(`${k} status ${c.status}`);
    const v = (p[k] as unknown as { value: unknown }).value;
    if (c.status === "unable_to_determine" || v === "unable_to_determine" || v === "indeterminate") {
      const why = (c.affectedByMissingItems?.length ?? 0) + (c.reasoning?.length ?? 0) + (c.notes?.length ?? 0);
      if (why === 0) out.push(`${k} is ${c.status}/${String(v)} and names no reason`);
    }
  }
  const staleAfter = p.reassessment && (p.reassessment as unknown as { staleAfter?: string }).staleAfter;
  if (typeof staleAfter === "string" && /Invalid|NaN/.test(staleAfter)) out.push(`reassessment date ${staleAfter}`);
  return out;
}

/** What the runs actually reached, so a green result cannot come from a fuzz
    that only ever produced one kind of payload. */
const seen = new Set<string>();
let total = 0;

function runChecked(inp: AssessmentInput, config: LocalConfig): string[] {
  let p: AssessmentResultPayload;
  total++;
  try { p = runAssessment(inp, instrument, config); } catch (e) {
    return [`THREW ${(e as Error)?.message ?? e} on ${JSON.stringify(inp).slice(0, 400)}`];
  }
  for (const k of ["chronicity", "hudCategory", "housingSupportNeed", "immediateAction"] as const) {
    seen.add(`${k}:${p[k].status}:${String((p[k] as unknown as { value: unknown }).value)}`);
  }
  const out = problems(p);
  let json = "";
  try { json = JSON.stringify(p); JSON.parse(json); } catch (e) { out.push(`not JSON: ${(e as Error).message}`); }
  try {
    const again = runAssessment(inp, instrument, config);
    if (canonicalize(again) !== canonicalize(p)) out.push("not deterministic");
  } catch (e) { out.push(`second run threw ${(e as Error).message}`); }
  return out;
}

describe("engine fuzz (fixed seed)", () => {
  /* 20 s, not vitest's 5 s: this one walks every item through every boundary
     and hostile shape and takes 2 to 3 s on a quick runner, 5.1 s on the
     Ubuntu 26.04 runner's slow morning (ci 3cb1d3b, 2026-11-02). The limit
     is a runner-speed guard, not part of what the test asserts. */
  it("every item at every boundary and every hostile shape, one at a time", { timeout: 20_000 }, () => {
    const found: string[] = [];
    const hostile = [
      { state: "declined" }, { state: "unknown" }, { state: "not_asked" }, { state: "not_applicable" },
      ...NUMBERS.flatMap((v) => [{ state: "answered", value: v }, { state: "answered", value: v, bound: "at_least" }]),
      ...UNICODE.map((v) => ({ state: "answered", value: v })),
      ...MONTHS.map((v) => ({ state: "answered", value: v })),
      { state: "answered", value: [] }, { state: "answered", value: [LONG] }, { state: "answered", value: true },
      { state: "answered" }, { state: "bogus" }, null, undefined, 42, "yes"
    ];
    let runs = 0;
    for (const item of ITEMS) {
      const extra = item.responseType === "integer_count"
        ? [item.min ?? 0, item.max ?? 0, (item.max ?? 0) + 1, (item.min ?? 0) - 1].map((v) => ({ state: "answered", value: v }))
        : (item.options ?? []).map((o) => ({ state: "answered", value: item.responseType === "multi_select" ? [o.value] : o.value }));
      for (const st of [...hostile, ...extra]) {
        for (const mode of MODES) {
          runs++;
          found.push(...runChecked(input({ living_situation: { state: "answered", value: "unsheltered" }, [item.id]: st }, mode), CONFIGS[runs % 2]!));
        }
      }
    }
    expect(runs).toBeGreaterThan(5000);
    expect(found.slice(0, 10)).toEqual([]);
  });

  it("impossible combinations", () => {
    const ans = (v: unknown) => ({ state: "answered", value: v });
    const cases: Record<string, unknown>[] = [
      { living_situation: ans("unsheltered"), episode_start: ans("2099-12"), months_since_permanent_housing: ans(3) },
      { living_situation: ans("unsheltered"), episode_start: ans("2026-10"), months_homeless_3yr: ans(36), occasions_3yr: ans(0) },
      { living_situation: ans("emergency_shelter"), months_homeless_3yr: ans(36), months_since_permanent_housing: ans(2), episode_start: ans("2026-08") },
      { living_situation: ans("unsheltered"), occasions_3yr: ans(136), months_homeless_3yr: ans(1) },
      { age_category: ans("under_18"), disabling_condition: ans("yes"), military_service: ans("yes"), living_situation: ans("unsheltered") },
      { living_situation: ans("institution"), inst_stay_length: ans("ninety_plus"), inst_prior_situation: ans("yes"), episode_start: ans("2026-09"), months_homeless_3yr: ans(0) },
      { living_situation: ans("own_housing"), episode_start: ans("2010-01"), months_homeless_3yr: ans(36), disabling_condition: ans("yes") },
      { living_situation: ans("unsheltered"), episode_start: { state: "answered", value: 202609 } },
      { living_situation: ans("unsheltered"), months_since_permanent_housing: { state: "answered", value: 13, bound: "at_least" }, episode_start: ans("2026-09") },
      { safety_danger_now: ans("yes"), safety_medical_now: ans("yes"), safety_fleeing_violence: ans("yes"), living_situation: { state: "declined" } },
      { household_adults: ans(0), household_children: ans(15) }
    ];
    const found: string[] = [];
    for (const c of cases) for (const mode of MODES) for (const cfg of CONFIGS) {
      for (const asOf of ["2026-09-29", "2026-02-29", "2028-02-29", "2026-12-31", "2027-01-01", "not-a-date", ""]) {
        found.push(...runChecked(input(c, mode, asOf), cfg));
      }
    }
    expect(found.slice(0, 10)).toEqual([]);
  });

  it("5,000 random answer sets from the valid options", () => {
    const found: string[] = [];
    const arb = fc.record({
      mode: fc.constantFrom(...MODES),
      cfg: fc.constantFrom(0, 1),
      answers: fc.record(Object.fromEntries(ITEMS.map((i) => [i.id, validState(i)])), { requiredKeys: [] })
    });
    fc.assert(fc.property(arb, ({ mode, cfg, answers }) => {
      const out = runChecked(input(answers, mode), CONFIGS[cfg]!);
      if (out.length) found.push(...out);
      return out.length === 0;
    }), { seed: SEED, numRuns: 5000 });
    expect(found).toEqual([]);
  });

  it("1,000 complete answer sets, every item answered", () => {
    /* The optional-key run above rarely answers everything, and a support
       level is only "determined" when nothing is missing. */
    const answered = (i: (typeof ITEMS)[number]) =>
      validState(i).filter((st) => (st as { state: string }).state === "answered");
    const arb = fc.record({
      mode: fc.constantFrom("self_administered", "assessor_administered"),
      cfg: fc.constantFrom(0, 1),
      answers: fc.record(Object.fromEntries(ITEMS.map((i) => [i.id, answered(i)])))
    });
    const found: string[] = [];
    fc.assert(fc.property(arb, ({ mode, cfg, answers }) => {
      const out = runChecked(input(answers, mode), CONFIGS[cfg]!);
      if (out.length) found.push(...out);
      return out.length === 0;
    }), { seed: SEED, numRuns: 1000 });
    expect(found).toEqual([]);
  });

  it("2,000 random answer sets of any shape at all", () => {
    const arb = fc.record({
      mode: fc.constantFrom(...MODES, "made_up_mode"),
      cfg: fc.constantFrom(0, 1),
      answers: fc.dictionary(fc.constantFrom(...ITEMS.map((i) => i.id), "not_an_item", "__proto__"), anyState, { maxKeys: 40 })
    });
    const found: string[] = [];
    fc.assert(fc.property(arb, ({ mode, cfg, answers }) => {
      const out = runChecked(input(answers, mode), CONFIGS[cfg]!);
      if (out.length) found.push(...out);
      return out.length === 0;
    }), { seed: SEED, numRuns: 2000 });
    expect(found).toEqual([]);
  });

  it("reached every kind of conclusion, including every way of not concluding", () => {
    for (const want of [
      "chronicity:determined:meets_on_entered_information",
      "chronicity:unable_to_determine:unable_to_determine",
      "chronicity:not_determined_proxy:null",
      "hudCategory:determined:category_1_literal",
      "hudCategory:unable_to_determine:unable_to_determine",
      "housingSupportNeed:determined:",
      "housingSupportNeed:unable_to_determine:indeterminate",
      "immediateAction:determined:emergency_response_now"
    ]) expect([...seen].sort().join("\n")).toContain(want);
    expect(total).toBeGreaterThan(15000);
  });
});

/* ---------------------------------------------------------------------------
   TIME, AT THE EDGES OF THE CALENDAR (v0.96.0).

   The engines never read a clock: the date is an input, and the page decides
   what today is (apps/web/src/app.ts, localYmd, which is where the one real
   time defect of this round was). What the engines do with a date is still
   arithmetic that can be wrong at a month end, a leap day or a year end, so
   each of those is pinned here with the answer worked out by hand.
--------------------------------------------------------------------------- */
describe("dates at the edges of the calendar", () => {
  const ans = (v: unknown) => ({ state: "answered", value: v });
  const base = { living_situation: ans("unsheltered"), disabling_condition: ans("yes"), safety_danger_now: ans("no"),
    safety_medical_now: ans("no"), safety_fleeing_violence: ans("no") };
  const run = (asOf: string, start: string) =>
    runAssessment(input({ ...base, episode_start: ans(start) }, "assessor_administered", asOf), instrument, CONFIGS[0]!);

  it("counts whole months the same way on the last and the first day of a month", () => {
    expect(run("2026-09-30", "2025-10").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(11);
    expect(run("2026-10-01", "2025-10").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(12);
    expect(run("2026-12-31", "2026-01").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(11);
    expect(run("2027-01-01", "2026-01").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(12);
    expect(run("2028-02-29", "2027-03").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(11);
    expect(run("2028-03-01", "2027-03").chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBe(12);
  });

  it("puts the reassessment date on a real day across a month end, a leap day and a year end", () => {
    for (const [asOf, days] of [["2026-09-30", 0], ["2028-02-29", 0], ["2026-12-31", 0], ["2026-03-08", 0], ["2026-11-01", 0]] as const) {
      const p = run(asOf, "2025-10");
      const n = p.reassessment.intervalDays;
      const d = new Date(Date.UTC(Number(asOf.slice(0, 4)), Number(asOf.slice(5, 7)) - 1, Number(asOf.slice(8, 10)) + n + days));
      expect(p.reassessment.staleAfter).toBe(d.toISOString().slice(0, 10));
      expect(p.reassessment.staleAfter).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("does not count a start date in the future as time already spent", () => {
    const p = run("2026-09-30", "2026-10");
    expect(p.chronicity.arithmetic.continuousMonthsFromEpisodeStart ?? null).toBeNull();
  });
});
