import { describe, expect, it } from "vitest";
import { CORE, InstrumentSpecSchema } from "@heat/instrument-schema";
import { evaluateImmediateAction } from "./evaluateImmediateAction.js";
import { evaluateHousingSupportNeed } from "./evaluateHousingSupportNeed.js";
import { runAssessment } from "./index.js";
import type { LocalConfig } from "@heat/output-schema";
import localConfigJson from "../../../configs/demo-coc/local-config.json";
import type { AssessmentInput, AnswerState } from "./answers.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";

const instrument = InstrumentSpecSchema.parse(instrumentJson);

function makeInput(overrides: Record<string, AnswerState>): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  const base: Record<string, string | number> = {
    [CORE.safetyDangerNow]: "no",
    [CORE.safetyMedicalNow]: "no",
    [CORE.safetyFleeingViolence]: "no",
    [CORE.monthsHomeless3yr]: 0,
    [CORE.crisisContacts12mo]: 0,
    [CORE.functionalSupportNeed]: "no",
    [CORE.incomeAny]: "yes",
    [CORE.housingTrajectory]: "doubled_up",
    [CORE.naturalSupport]: "yes",
    [CORE.livingSituation]: "doubled_up",
    [CORE.ageCategory]: "35_44",
    [CORE.healthColdInjury]: "no",
    [CORE.healthOverdoseYear]: "no",
    [CORE.healthSuicideAttemptYear]: "no"
  };
  for (const [itemId, value] of Object.entries(base)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } };
  }
  for (const [itemId, answer] of Object.entries(overrides)) {
    answers[itemId] = { itemId, answer };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "self_administered", asOf: "2026-07-15", answers };
}

describe("decline is never coerced to 'no'", () => {
  it("immediate action: answered-no is determined; declined is provisional", () => {
    const answeredNo = evaluateImmediateAction(makeInput({}));
    expect(answeredNo.status).toBe("determined");
    expect(answeredNo.affectedByMissingItems).toEqual([]);

    const declined = evaluateImmediateAction(
      makeInput({
        [CORE.safetyDangerNow]: { state: "declined" },
        [CORE.safetyFleeingViolence]: { state: "declined" }
      })
    );
    expect(declined.value).toBe("no_immediate_emergency_identified");
    expect(declined.status).toBe("provisional");
    expect(declined.affectedByMissingItems).toContain(CORE.safetyDangerNow);
    expect(declined.affectedByMissingItems).toContain(CORE.safetyFleeingViolence);
  });

  it("support need: answered-yes cold injury raises the band; declined never counts as yes or no", () => {
    // Construct v2: income no longer feeds support need at all (equity exclusion).
    const answeredYes = evaluateHousingSupportNeed(
      makeInput({ [CORE.healthColdInjury]: { state: "answered", value: "yes" } }),
      instrument
    );
    const declined = evaluateHousingSupportNeed(
      makeInput({ [CORE.healthColdInjury]: { state: "declined" } }),
      instrument
    );

    expect(answeredYes.reasoning.some((r) => r.ruleId === "SN-R1")).toBe(true);
    expect(answeredYes.value).toBe("high");
    expect(declined.reasoning.some((r) => r.ruleId === "SN-R1")).toBe(false);
    expect(declined.affectedByMissingItems).toContain(CORE.healthColdInjury);
    expect(declined.status).toBe("provisional");
    // Declining must never raise or lower the band relative to answered-no.
    const answeredNo = evaluateHousingSupportNeed(makeInput({}), instrument);
    expect(declined.value).toBe(answeredNo.value);
  });

  it("support need: answered-yes heat illness raises the band; declined never counts as yes or no", () => {
    // SN-R11, the heat counterpart of the cold-injury rule (owner flag, 2026-08-01).
    const answeredYes = evaluateHousingSupportNeed(
      makeInput({ [CORE.healthHeatInjury]: { state: "answered", value: "yes" } }),
      instrument
    );
    const declined = evaluateHousingSupportNeed(
      makeInput({ [CORE.healthHeatInjury]: { state: "declined" } }),
      instrument
    );

    expect(answeredYes.reasoning.some((r) => r.ruleId === "SN-R11")).toBe(true);
    expect(answeredYes.value).toBe("high");
    expect(declined.reasoning.some((r) => r.ruleId === "SN-R11")).toBe(false);
    expect(declined.affectedByMissingItems).toContain(CORE.healthHeatInjury);
    expect(declined.status).toBe("provisional");
    // Declining must never raise or lower the band relative to answered-no.
    const answeredNo = evaluateHousingSupportNeed(makeInput({}), instrument);
    expect(declined.value).toBe(answeredNo.value);
  });

  it("support need: too many declined items yields indeterminate, never a 'lower' label", () => {
    const result = evaluateHousingSupportNeed(
      makeInput({
        [CORE.monthsHomeless3yr]: { state: "declined" },
        [CORE.crisisContacts12mo]: { state: "declined" },
        [CORE.functionalSupportNeed]: { state: "declined" },
        [CORE.livingSituation]: { state: "declined" }
      }),
      instrument
    );
    expect(result.value).toBe("indeterminate");
    expect(result.status).toBe("unable_to_determine");
  });

  /* D-200 (2), from feedback flag 581: the RRH reason said "income supports
     would need development" to everyone without a yes, which read a skipped
     income answer as no income. */
  it("income: a declined, unknown or unasked income never reads as no income", () => {
    const rrhReason = (over: Record<string, AnswerState>) => {
      const p = runAssessment(makeInput({ [CORE.livingSituation]: { state: "answered", value: "unsheltered" }, ...over }),
        instrument, localConfigJson as LocalConfig);
      return p.interventionDiscussion.options.find((o) => o.projectType === "rrh")!.reasons[0]!.statement;
    };
    const no = rrhReason({ [CORE.incomeAny]: { state: "answered", value: "no" } });
    expect(no).toMatch(/income supports would need development/);
    for (const state of ["declined", "unknown", "not_asked"] as const) {
      const r = rrhReason({ [CORE.incomeAny]: { state } });
      expect(r, state).toMatch(/income was not answered/);
      expect(r, state).not.toMatch(/income supports would need development|no income/i);
    }
    const p = runAssessment(makeInput({ [CORE.incomeAny]: { state: "declined" } }), instrument, localConfigJson as LocalConfig);
    expect(p.flags).not.toContain("zero_income");
  });
});
