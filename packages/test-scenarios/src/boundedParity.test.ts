/* ---------------------------------------------------------------------------
   A FLOOR READS AS ITS NUMBER, IN EVERY ENGINE (found 2026-12-04, fixed in
   v0.105.4).

   WHAT WENT WRONG. The instrument says of the answer "More than a year, I am
   not sure how many months": every rule that reads the 3-year total reads 13,
   the bottom of the range. The chronicity engine, the condition evaluator and
   the cross-checks all read it through answeredBoundedNumber(), the one reader
   of a bound. The support-need engine read it with answeredNumber(), which
   returns nothing for a named answer. So SN-R4, SN-R5 and SN-R9 never saw the
   months, and the same person got a lower support level for choosing the
   honest answer than for typing 13:

     slept outside, more than a year       typed 13     named answer
     support planning level                Intensive    Standard
     PSH                                   discuss first  consider
     reassess in                           14 days      90 days

   The page still said "at least 13 months", chronic status "Meets" and
   "Answers complete: yes". Nothing told the worker the level had been worked
   out without the months.

   WHAT THIS FILE HOLDS. For every answer the engines declare as a floor
   (AT_LEAST_ANSWERS, so a second one is covered the day it is added), and for
   every profile this suite has (each golden scenario, each of the answer
   sweep's sessions, and the three pairs the audit found), the named answer
   and its floor typed as a number give:

     - the same support-need result, whole (band, status, rules, missing list);
     - the same reassessment clock (days and date);
     - where the typed number does not contradict the episode date, the same
       chronic status, the same options to discuss and the same reassessment
       triggers.

   The last group has a condition on purpose. A typed 13 is a point, and a
   point can contradict an episode date that implies more (CH-R1); a floor of
   13 cannot (CH-R1d, IR-46, boundedAndConfigured.test.ts). That difference is
   the rule working, so those sessions are held to the first two claims only,
   and the count of sessions held to all three is asserted so the condition
   cannot quietly swallow the proof.
--------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { runAssessment, type AnswerState, type AssessmentInput } from "@heat/assessment-engine";
import { AT_LEAST_ANSWERS } from "@heat/instrument-schema";
import type { AssessmentResultPayload, LocalConfig } from "@heat/output-schema";
import demoConfigJson from "../../../configs/demo-coc/local-config.json";
import publicConfigJson from "../../../configs/beta-public/local-config.json";
import { SCENARIOS } from "./scenarios.js";
import { CASES, SWEEP_BASE, instrument, sweepInput } from "./sweep.js";

const CONFIGS: [string, LocalConfig][] = [
  ["demo-coc", demoConfigJson as LocalConfig],
  ["beta-public", publicConfigJson as LocalConfig]
];

const A = (value: string | number): AnswerState => ({ state: "answered", value });

/** Every floor the engines know: [item id, named value, floor]. */
const FLOORS: [string, string, number][] = [...AT_LEAST_ANSWERS.entries()]
  .flatMap(([itemId, m]) => [...m.entries()].map(([value, floor]) => [itemId, value, floor] as [string, string, number]));

interface Profile { id: string; input: AssessmentInput }

/** Every profile the suite has, as a full pipeline input. */
function profiles(): Profile[] {
  const out: Profile[] = [];
  for (const s of SCENARIOS) out.push({ id: `golden:${s.id}`, input: s.build() });
  for (const c of CASES()) out.push({ id: `sweep:${c.id}`, input: sweepInput(c.answers) });
  return out;
}

function withAnswer(input: AssessmentInput, itemId: string, answer: AnswerState): AssessmentInput {
  return {
    ...input,
    answers: { ...input.answers, [itemId]: { itemId, answer, provenance: "participant_reported" } }
  };
}

const optionsOf = (p: AssessmentResultPayload) =>
  p.interventionDiscussion.options.map((o) => `${o.projectType}:${o.disposition}:${o.reasons.map((r) => r.ruleId).join("+")}`);

describe("a floor reads as its number in the support-need engine (v0.105.4)", () => {
  it("the engines declare at least one floor, so this file is not empty by accident", () => {
    expect(FLOORS.length).toBeGreaterThanOrEqual(1);
    expect(FLOORS).toContainEqual(["months_homeless_3yr", "more_than_12", 13]);
  });

  for (const [cfgName, config] of CONFIGS) {
    for (const [itemId, named, floor] of FLOORS) {
      it(`${cfgName}: "${named}" on ${itemId} and a typed ${floor} give the same band, clock and options on every profile`, () => {
        let heldToAll = 0;
        let total = 0;
        const everyBand = new Set<string>();
        for (const { id, input } of profiles()) {
          total++;
          const typed = runAssessment(withAnswer(input, itemId, A(floor)), instrument, config);
          const bounded = runAssessment(withAnswer(input, itemId, A(named)), instrument, config);
          everyBand.add(String(typed.housingSupportNeed.value));

          // 1. The support-need result, whole.
          expect(bounded.housingSupportNeed, `${id}: support need`).toEqual(typed.housingSupportNeed);
          // 2. The reassessment clock.
          expect(bounded.reassessment.intervalDays, `${id}: reassess days`).toBe(typed.reassessment.intervalDays);
          expect(bounded.reassessment.staleAfter, `${id}: reassess date`).toBe(typed.reassessment.staleAfter);

          // 3. Everything downstream, where a point and a floor are allowed to agree.
          if (typed.chronicity.contradictions.length === 0 && bounded.chronicity.contradictions.length === 0) {
            heldToAll++;
            expect(bounded.chronicity.value, `${id}: chronic status`).toBe(typed.chronicity.value);
            expect(optionsOf(bounded), `${id}: options`).toEqual(optionsOf(typed));
            expect(bounded.interventionDiscussion.suppressed, `${id}: suppressed`).toEqual(typed.interventionDiscussion.suppressed);
            expect(bounded.reassessment.triggers, `${id}: triggers`).toEqual(typed.reassessment.triggers);
          }
        }
        // The condition above must not swallow the proof, and the profiles must
        // reach every band, or "the same" would be true of nothing much.
        expect(total).toBeGreaterThan(250);
        expect(heldToAll / total).toBeGreaterThan(0.9);
        expect([...everyBand].sort()).toEqual(["high", "indeterminate", "lower", "moderate", "very_high"].filter((b) => everyBand.has(b)).sort());
        expect(everyBand.has("very_high")).toBe(true);
        expect(everyBand.has("high")).toBe(true);
      });
    }
  }
});

/* The three pairs the audit ran in a browser, as engine sessions. Each is one
   person; only the form of the months answer differs. */
describe("the three sessions the audit found, held by name", () => {
  const person = (over: Record<string, AnswerState>): AssessmentInput => {
    const answers: Record<string, AnswerState> = {};
    for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = A(value as string | number);
    Object.assign(answers, {
      // One adult, one period, no crisis use, nothing else that raises a band.
      age_category: A("35_44"), occasions_3yr: A(1), months_since_permanent_housing: A(14),
      functional_support_need: A("no"), crisis_contacts_12mo: A(0), pets_any: A("no"),
      housing_worked_before: A("no")
    }, over);
    return sweepInput(answers);
  };
  const run = (over: Record<string, AnswerState>) => runAssessment(person(over), instrument, demoConfigJson as LocalConfig);
  const psh = (p: AssessmentResultPayload) => p.interventionDiscussion.options.find((o) => o.projectType === "psh")?.disposition;
  const NAMED = A("more_than_12");

  const PAIRS: [string, Record<string, AnswerState>, string[]][] = [
    ["slept outside, nobody to stay with (SN-R5, SN-R9)",
      { living_situation: A("unsheltered"), natural_support: A("no") }, ["SN-R5", "SN-R9"]],
    ["slept outside, someone to stay with (SN-R5, SN-R9)",
      { living_situation: A("unsheltered"), natural_support: A("yes") }, ["SN-R5", "SN-R9"]],
    ["in a shelter with a past cold injury (SN-R4)",
      { living_situation: A("emergency_shelter"), natural_support: A("yes"), health_cold_injury: A("yes") }, ["SN-R1", "SN-R4", "SN-R9"]]
  ];

  for (const [name, over, rules] of PAIRS) {
    it(`${name}: Intensive, PSH discuss first, reassess in 14 days, typed or named`, () => {
      for (const months of [A(13), NAMED]) {
        const p = run({ ...over, months_homeless_3yr: months });
        const label = `${name} / ${JSON.stringify(months)}`;
        expect(p.housingSupportNeed.value, label).toBe("very_high");
        expect(p.housingSupportNeed.status, label).toBe("determined");
        expect(p.housingSupportNeed.reasoning.map((r) => r.ruleId), label).toEqual(rules);
        expect(psh(p), label).toBe("discuss_first");
        expect(p.reassessment.intervalDays, label).toBe(14);
      }
    });
  }

  it("the floor is still only a floor: a threshold above it is not met by the named answer", () => {
    /* 13 is all any rule may read. An instrument whose long-exposure line sat
       at 14 would not be met by "more than a year", exactly as a typed 13
       would not meet it. */
    const strict = { ...instrument, supportNeedThresholds: { ...instrument.supportNeedThresholds!, monthsLongExposure: 14 } };
    for (const months of [A(13), NAMED]) {
      const p = runAssessment(person({ living_situation: A("unsheltered"), natural_support: A("yes"), months_homeless_3yr: months }), strict, demoConfigJson as LocalConfig);
      expect(p.housingSupportNeed.reasoning.map((r) => r.ruleId)).not.toContain("SN-R5");
      expect(p.housingSupportNeed.value).toBe("moderate");
    }
  });

  it("\"I do not know\" is still missing, and still never lowers or raises a band by itself", () => {
    const idk = run({ living_situation: A("unsheltered"), natural_support: A("yes"), months_homeless_3yr: { state: "unknown" } });
    expect(idk.housingSupportNeed.affectedByMissingItems).toContain("months_homeless_3yr");
    expect(idk.housingSupportNeed.status).toBe("provisional");
    const named = run({ living_situation: A("unsheltered"), natural_support: A("yes"), months_homeless_3yr: NAMED });
    expect(named.housingSupportNeed.affectedByMissingItems).not.toContain("months_homeless_3yr");
  });
});
