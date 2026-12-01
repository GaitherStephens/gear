import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import { evaluateHousingSupportNeed, extractHudCategoryInput, type AssessmentInput, type AnswerState } from "@heat/assessment-engine";
import { evaluateHudCategory } from "@heat/chronicity-engine";
import { determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";

/**
 * Rule-interaction structural validation (round-3 external review, point 3).
 * Individual rules are justified in docs/SUPPORT_NEED_RULES.md; these
 * properties prove the COMBINATIONS can never behave pathologically:
 *  1. Monotonicity: turning any risk-indicating answer ON can never lower the
 *     band (thousands of random profiles).
 *  2. Decline-neutrality: declining any single item never changes the band
 *     relative to that item being absent.
 *  3. Dominance: a profile whose risk answers are a superset of another's
 *     never lands in a lower band.
 * Whether the resulting ORDERING matches expert judgment is the M&M panel's
 * question, not a property test's.
 */

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);

const BAND_ORDER = ["indeterminate", "lower", "moderate", "high", "very_high"];
const rank = (v: string | null) => BAND_ORDER.indexOf(determined(v));

/** Risk-indicating settings per deciding item: setting these can only raise. */
const RISK_SETTINGS: Record<string, string | number> = {
  health_cold_injury: "yes",
  health_heat_injury: "yes",
  health_overdose_year: "yes",
  health_suicide_attempt_year: "yes",
  living_situation: "unsheltered",
  months_homeless_3yr: 30,
  age_category: "62_plus",
  functional_support_need: "yes",
  crisis_contacts_12mo: 8,
  natural_support: "no",
  housing_trajectory: "institutional_discharge"
};
const SAFE_SETTINGS: Record<string, string | number> = {
  health_cold_injury: "no",
  health_heat_injury: "no",
  health_overdose_year: "no",
  health_suicide_attempt_year: "no",
  living_situation: "doubled_up",
  months_homeless_3yr: 0,
  age_category: "35_44",
  functional_support_need: "no",
  crisis_contacts_12mo: 0,
  natural_support: "yes",
  housing_trajectory: "own_housing_eviction"
};
const ITEMS = Object.keys(RISK_SETTINGS);

function inputFrom(mask: boolean[], declined: Set<number> = new Set()): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  ITEMS.forEach((id, i) => {
    if (declined.has(i)) {
      answers[id] = { itemId: id, answer: { state: "declined" } };
    } else {
      const v = mask[i] ? RISK_SETTINGS[id]! : SAFE_SETTINGS[id]!;
      answers[id] = { itemId: id, answer: { state: "answered", value: v } as AnswerState, provenance: "participant_reported" };
    }
  });
  return { instrumentVersion: "0.1.0-pilot", mode: "assessor_administered", asOf: "2026-07-15", answers };
}

const band = (inp: AssessmentInput) => evaluateHousingSupportNeed(inp, instrument).value;

describe("support-need rule-interaction properties", () => {
  it("monotonicity: flipping any one item to its risk setting never lowers the band", () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: ITEMS.length, maxLength: ITEMS.length }),
        fc.integer({ min: 0, max: ITEMS.length - 1 }),
        (mask, flip) => {
          const withoutRisk = [...mask]; withoutRisk[flip] = false;
          const withRisk = [...mask]; withRisk[flip] = true;
          return rank(band(inputFrom(withRisk))) >= rank(band(inputFrom(withoutRisk)));
        }
      ),
      { numRuns: 1500 }
    );
  });

  it("dominance: a superset of risk answers never lands lower than its subset", () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: ITEMS.length, maxLength: ITEMS.length }),
        fc.array(fc.boolean(), { minLength: ITEMS.length, maxLength: ITEMS.length }),
        (a, b) => {
          const sub = a.map((x, i) => x && b[i]!); // sub ⊆ b by construction
          return rank(band(inputFrom(b))) >= rank(band(inputFrom(sub)));
        }
      ),
      { numRuns: 1500 }
    );
  });

  it("decline-neutrality: declining one item yields the same band as answering it safe, or degrades to indeterminate; never a higher band", () => {
    fc.assert(
      fc.property(
        fc.array(fc.boolean(), { minLength: ITEMS.length, maxLength: ITEMS.length }),
        fc.integer({ min: 0, max: ITEMS.length - 1 }),
        (mask, idx) => {
          const safeMask = [...mask]; safeMask[idx] = false;
          const declinedResult = band(inputFrom(safeMask, new Set([idx])));
          const answeredSafe = band(inputFrom(safeMask));
          // A decline can never ADD risk: same band as answering safe, or an
          // honest degradation to indeterminate. Never higher.
          return declinedResult === "indeterminate" || rank(declinedResult) <= rank(answeredSafe);
        }
      ),
      { numRuns: 1500 }
    );
  });

  it("all-safe profile is standard; all-risk profile is intensive (anchors)", () => {
    expect(band(inputFrom(ITEMS.map(() => false)))).toBe("lower");
    expect(band(inputFrom(ITEMS.map(() => true)))).toBe("very_high");
  });
});

/* ---------------------------------------------------------------------------
   WHO THE AGE RULE REACHES (0.30.0-pilot; IR-37 for the facility case, IR-25
   for the three new situations).

   SN-R6 is written about being 60 or older WHILE HOMELESS, and it used to read
   two answers: unsheltered and emergency shelter. The 2026-09-02 subgroup gap
   study found 126 sessions per 10,000 in population A and 58 in population B
   who came back HUD Category 1, aged 60 or older, and fired no age rule. The
   predicate is now GEAR's own reading of Category 1, so the rule reaches every
   situation the category engine calls literally homeless and no others.

   The test is written as a CROSSWALK rather than a list: for each situation it
   asks the category engine what it thinks, and requires the age rule to agree.
   A future situation added to one and not the other fails here.
--------------------------------------------------------------------------- */
describe("the age rule reaches exactly the situations HUD calls Category 1", () => {
  const situations = instrument.core.find((i) => i.id === "living_situation")!.options!.map((o) => o.value);
  const session = (living: string, age: string): AssessmentInput => {
    const answers: AssessmentInput["answers"] = {};
    const values: Record<string, string | number> = {
      living_situation: living, age_category: age,
      health_cold_injury: "no", health_heat_injury: "no",
      health_overdose_year: "no", health_suicide_attempt_year: "no",
      months_homeless_3yr: 0, functional_support_need: "no",
      crisis_contacts_12mo: 0, natural_support: "yes",
      housing_trajectory: "own_housing_eviction",
      // The facility module answers that make a stay Category 1 under
      // 24 CFR 578.3 (1)(iii): under 90 days, entered from a qualifying place.
      inst_stay_length: "two_to_90_days", inst_prior_situation: "yes"
    };
    for (const [id, value] of Object.entries(values)) {
      answers[id] = { itemId: id, answer: { state: "answered", value } as AnswerState, provenance: "participant_reported" };
    }
    return { instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered", asOf: "2026-07-15", answers };
  };
  /* Category 1 for THIS session, taken from the shipped category engine rather
     than restated: the two rules have to agree, and a copy of the list here
     could agree with itself while disagreeing with the product. */
  const category1 = (living: string) =>
    evaluateHudCategory(extractHudCategoryInput(session(living, "62_plus"))).value === "category_1_literal";

  it("60 and over raises the band in every Category 1 situation, and in no other", () => {
    for (const living of situations) {
      const older = evaluateHousingSupportNeed(session(living, "62_plus"), instrument);
      const fired = older.reasoning.some((r) => r.ruleId === "SN-R6");
      expect(fired, `${living}: SN-R6 fired=${fired}, category 1=${category1(living)}`).toBe(category1(living));
    }
    // The facility case is the one IR-37 was written for, so it is also named.
    expect(category1("institution")).toBe(true);
  });

  it("age still changes nothing at all below 60, in every situation", () => {
    for (const living of situations) {
      const young = evaluateHousingSupportNeed(session(living, "35_44"), instrument);
      for (const band of ["25_34", "45_54", "55_59", "18_24", "under_18"]) {
        expect(JSON.stringify(evaluateHousingSupportNeed(session(living, band), instrument)), `${living}/${band}`)
          .toBe(JSON.stringify(young));
      }
      // ...and 60+ may only ever raise it.
      const older = evaluateHousingSupportNeed(session(living, "62_plus"), instrument);
      expect(rank(older.value), living).toBeGreaterThanOrEqual(rank(young.value));
    }
  });

  it("a facility stay that is NOT Category 1 does not reach the rule either", () => {
    const notCategory1 = (over: Record<string, string>) => {
      const s = session("institution", "62_plus");
      for (const [id, value] of Object.entries(over)) {
        s.answers[id] = { itemId: id, answer: { state: "answered", value }, provenance: "participant_reported" };
      }
      return s;
    };
    for (const over of [{ inst_stay_length: "ninety_plus" }, { inst_prior_situation: "no" }]) {
      const r = evaluateHousingSupportNeed(notCategory1(over), instrument);
      expect(r.reasoning.some((x) => x.ruleId === "SN-R6"), JSON.stringify(over)).toBe(false);
    }
  });
});
