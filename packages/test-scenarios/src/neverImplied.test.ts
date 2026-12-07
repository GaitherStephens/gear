/* ---------------------------------------------------------------------------
   RESULTS NEVER IMPLY AN ANSWER THAT WAS NOT GIVEN (decision D-200,
   Gaither, 2026-12-07, from feedback flag 581).

   A visitor said the results mentioned things that were not relevant or not
   asked about. Five fixes came out of it, and this file pins each one from
   the engines' side (the payload) and, where the wording lives on the page,
   from the app source, the way readability.test.ts reads it:

     (1) the disability documentation line and the PSH open item appear only
         when the question was put (eligibilityBoundary.test.ts pins both
         sides of the engine; the page half is here);
     (2) a skipped or unknown income answer reads as not answered, never as
         no income (decline-semantics.test.ts holds the engine half);
     (3) still housed and not fleeing violence: rapid re-housing is
         "consider", not first; fleeing violence keeps it as before;
     (4) the medical respite offer still fires on any facility exit, and its
         reason says the facility answer brought it up;
     (5) the reassessment line speaks of a return and earlier episodes only
         to someone who reported a history.

   The last block is the hostile inputs: an empty session, a declined living
   situation, and values of the wrong type, none of which may throw or be
   read as a housed answer.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema } from "@heat/instrument-schema";
import { runAssessment, type AnswerState, type AssessmentInput } from "@heat/assessment-engine";
import type { LocalConfig } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

const instrument = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

const BASE: Record<string, unknown> = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  household_adults: 1, household_children: 0, children_elsewhere: "no",
  income_any: "yes", housing_worked_before: "no", natural_support: "no",
  functional_support_need: "no", health_cold_injury: "no", health_heat_injury: "no",
  health_overdose_year: "no", health_suicide_attempt_year: "no", crisis_contacts_12mo: 0,
  age_category: "35_44", living_situation: "unsheltered", housing_trajectory: "unsheltered",
  months_since_permanent_housing: 6, imminent_housing_loss: "no",
  episode_start: "2026-06", occasions_3yr: 1, months_homeless_3yr: 6
};

function run(over: Record<string, unknown> = {}, states: Record<string, AnswerState["state"]> = {}, base = BASE) {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries({ ...base, ...over })) {
    if (value === undefined) continue;
    answers[itemId] = { itemId, answer: { state: "answered", value } as AnswerState, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } as AnswerState, provenance: "participant_reported" };
  }
  return runAssessment({ instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered", asOf: "2026-12-03", answers },
    instrument, localConfig);
}
const opt = (p: ReturnType<typeof run>, t: string) => p.interventionDiscussion.options.find((o) => o.projectType === t)!;
const respite = (p: ReturnType<typeof run>) => p.softSupports.find((s) => s.ruleId === "SS-R17");
const ra2 = (p: ReturnType<typeof run>) => p.reassessment.triggers.find((t) => t.ruleId === "RA-R2");

describe("D-200 (3): rapid re-housing for someone who still has a place to stay", () => {
  it("staying with family or friends, or in their own place: RRH is consider, with the if-they-lose-it reason", () => {
    for (const living of ["doubled_up", "own_housing"]) {
      for (const need of ["no", "yes"]) {
        const p = run({ living_situation: living, functional_support_need: need });
        const r = opt(p, "rrh");
        expect(r.disposition, `${living}/${need}`).toBe("consider");
        expect(r.reasons[0]!.statement).toMatch(/^Has a place to stay for now; rapid re-housing is for people who are literally homeless or fleeing violence/);
        expect(r.reasons[0]!.itemIds).toContain("living_situation");
      }
    }
  });

  it("fleeing violence keeps RRH exactly as before, wherever they sleep", () => {
    for (const living of ["doubled_up", "own_housing"]) {
      const fleeing = run({ living_situation: living, safety_fleeing_violence: "yes" });
      const street = run({ living_situation: "unsheltered", safety_fleeing_violence: "yes" });
      expect(opt(fleeing, "rrh").reasons[0]!.statement).not.toMatch(/Has a place to stay/);
      expect(opt(fleeing, "rrh").disposition).toBe(opt(street, "rrh").disposition);
    }
  });

  it("literally homeless: the RRH disposition does not depend on this change", () => {
    const p = run({ functional_support_need: "yes" });
    expect(opt(p, "rrh").reasons[0]!.statement).not.toMatch(/Has a place to stay/);
  });
});

describe("D-200 (4): the medical respite offer and the facility answer", () => {
  it("fired by the facility answer alone, the reason says so", () => {
    const p = run({ housing_trajectory: "institutional_discharge" });
    const s = respite(p)!;
    expect(s.why).toMatch(/^The facility answer brought this up/);
    expect(s.why).toMatch(/only if they are still healing/);
    expect(s.sensitive).toBe(true);
  });
  it("a health event keeps the health-event reason, with or without a facility exit", () => {
    for (const over of [{ health_cold_injury: "yes" }, { health_overdose_year: "yes", housing_trajectory: "institutional_discharge" }]) {
      expect(respite(run(over))!.why, JSON.stringify(over)).toMatch(/^A recent health event or facility exit was reported/);
    }
  });
  it("neither: no offer", () => {
    expect(respite(run())).toBeUndefined();
  });
});

describe("D-200 (5): the reassessment line and the history the person gave", () => {
  const housed = { living_situation: "doubled_up", housing_trajectory: "doubled_up" };
  it("a reported history: return and earlier episodes", () => {
    expect(ra2(run({ ...housed, occasions_3yr: 2, months_homeless_3yr: 5 }))!.statement).toMatch(/^If they return .*earlier episodes still count/);
    // A floor ("more than a year") is a history too.
    expect(ra2(run({ ...housed, occasions_3yr: 1, months_homeless_3yr: "more_than_12" }))!.statement).toMatch(/^If they return .*earlier episodes still count/);
  });
  it("reported none: no return, no earlier episodes", () => {
    for (const over of [{ occasions_3yr: 0, months_homeless_3yr: 0 }, { occasions_3yr: 0, months_homeless_3yr: undefined }]) {
      const t = ra2(run({ ...housed, ...over }))!.statement;
      expect(t, JSON.stringify(over)).toBe("If they end up staying on the street or in a shelter, reassess right away.");
    }
  });
  it("not answered: says to ask, never claims a history or none", () => {
    const t = ra2(run({ ...housed, occasions_3yr: undefined, months_homeless_3yr: undefined }, { occasions_3yr: "declined", months_homeless_3yr: "unknown" }))!.statement;
    expect(t).toMatch(/ask about it then/);
    expect(t).not.toMatch(/return|earlier episodes still count/);
  });
});

describe("D-200 (1) and the open questions, on the page", () => {
  it("the disability fold says what the answer was, and opens only beside a disability line", () => {
    expect(appSource).toContain("The answer to the long-lasting condition question was no.");
    expect(appSource).toContain("The long-lasting condition question was asked and not answered.");
    // The yes sentence survives, and is the only place "was reported" is said.
    expect(appSource).toContain("GEAR records that a long-lasting condition was reported.");
    expect(appSource).toMatch(/gatedYes\("disabling_condition"\)\s*\n\s*\? "GEAR records that a long-lasting condition was reported\./);
    expect(appSource).toMatch(/if \(docsCollect\.some\(\(d\) => \/\^Disability documentation\/\.test\(d\)\)\) dc\.append\(disFold\);/);
  });
  it("a consider option's open items are not listed as decision blockers", () => {
    const at = appSource.indexOf("for (const o of payload.interventionDiscussion.options) {\n      /* D-200");
    expect(at).toBeGreaterThan(0);
    const block = appSource.slice(at, at + 700);
    expect(block).toMatch(/if \(o\.disposition === "consider"\) continue;/);
    expect(block.indexOf('if (o.disposition === "consider") continue;'))
      .toBeLessThan(block.indexOf("for (const u of o.unresolvedEligibility)"));
  });
});

describe("D-200: hostile inputs", () => {
  it("an empty session does not throw, and income reads as not answered", () => {
    const p = run({}, {}, {});
    expect(opt(p, "rrh").reasons[0]!.statement).toMatch(/not answered/);
    expect(p.chronicity.documentationChecklist.some((d) => /^Disability documentation/.test(d))).toBe(false);
  });
  it("a declined living situation is not treated as housed", () => {
    const p = run({ income_any: "no", living_situation: undefined }, { living_situation: "declined" });
    expect(opt(p, "rrh").reasons[0]!.statement).toMatch(/income supports would need development/);
    expect(opt(p, "rrh").reasons[0]!.statement).not.toMatch(/Has a place to stay/);
  });
  it("values of the wrong type do not throw and are never read as housed or as a history", () => {
    const p = run({ living_situation: 42, income_any: ["yes"], occasions_3yr: "zero", months_homeless_3yr: -1, housing_trajectory: "institutional_discharge" });
    expect(opt(p, "rrh").reasons[0]!.statement).not.toMatch(/Has a place to stay/);
    expect(respite(p)!.why).toMatch(/^The facility answer brought this up/);
  });
});
