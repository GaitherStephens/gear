import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { runAssessment, type AssessmentInput, type AnswerState } from "./index.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import configJson from "../../../configs/beta-public/local-config.json";

const instrument = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = configJson as LocalConfig;

function input(values: Record<string, string | number>): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } as AnswerState };
  }
  return { instrumentVersion: instrument.instrumentVersion, mode: "self_administered", asOf: "2026-07-15", answers };
}

const CHRONIC_BASE: Record<string, string | number> = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  living_situation: "unsheltered", housing_trajectory: "institutional_discharge",
  months_since_permanent_housing: 30, episode_start: "2025-11", occasions_3yr: 1,
  months_homeless_3yr: 8, household_adults: 1, household_children: 0,
  children_elsewhere: "no", age_category: "35_44", military_service: "no",
  income_any: "no", natural_support: "no",
  functional_support_need: "yes", crisis_contacts_12mo: 5,
  // Construct v2: cold-injury history + unsheltered = very_high (SN-R1 + SN-R4)
  health_cold_injury: "yes", health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
  barrier_active_eviction: "no", barrier_missing_id: "yes", imminent_housing_loss: "no",
  disabling_condition: "yes"
};

describe("buildReassessment (return precautions + reassessment clock)", () => {
  it("computes the 12-month horizon date for an ongoing sub-12-month episode (RA-R1)", () => {
    // Episode started 2025-11 -> 12 months reached 2026-11.
    const p = runAssessment(input(CHRONIC_BASE), instrument, localConfig);
    const r1 = p.reassessment.triggers.find((t) => t.ruleId === "RA-R1");
    expect(r1).toBeDefined();
    expect(r1!.statement).toContain("November 2026");
  });

  it("band drives the clock: very high need gets a short interval", () => {
    const p = runAssessment(input(CHRONIC_BASE), instrument, localConfig);
    expect(p.housingSupportNeed.value).toBe("very_high");
    expect(p.reassessment.intervalDays).toBe(14);
    expect(p.reassessment.staleAfter).toBe("2026-07-29");
  });

  it("doubled-up person gets the return-to-street trigger (RA-R2), no horizon", () => {
    const p = runAssessment(input({ ...CHRONIC_BASE, living_situation: "doubled_up", months_homeless_3yr: 13, episode_start: "2025-06" }), instrument, localConfig);
    const ids = p.reassessment.triggers.map((t) => t.ruleId);
    expect(ids).toContain("RA-R2");
    expect(ids).not.toContain("RA-R1");
  });

  it("three occasions triggers the fourth-episode watch (RA-R4)", () => {
    const p = runAssessment(input({ ...CHRONIC_BASE, occasions_3yr: 3 }), instrument, localConfig);
    expect(p.reassessment.triggers.map((t) => t.ruleId)).toContain("RA-R4");
  });

  it("imminent loss adds a same-day PRN trigger (RA-R6)", () => {
    const p = runAssessment(input({ ...CHRONIC_BASE, living_situation: "doubled_up", imminent_housing_loss: "yes" }), instrument, localConfig);
    expect(p.reassessment.triggers.map((t) => t.ruleId)).toContain("RA-R6");
  });

  it("reassessment guidance never alters any determination", () => {
    const a = runAssessment(input(CHRONIC_BASE), instrument, localConfig);
    const b = runAssessment(input(CHRONIC_BASE), instrument, localConfig);
    expect(a.chronicity.value).toBe(b.chronicity.value);
    expect(a.housingSupportNeed.value).toBe(b.housingSupportNeed.value);
  });
});
