import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOUSED_SITUATIONS, InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { checkConsistency, evalCondition, pruneUnaskedAnswers, runAssessment, type AnswerState, type AssessmentInput } from "@heat/assessment-engine";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

/**
 * Simulated-client regression sweep (medical-device-style release gate).
 * Every release runs a panel of fictional people through the full pipeline and
 * asserts INVARIANTS (never exact snapshots, which rot). If a persona's
 * outcome class changes unexpectedly after a rule edit, a failure here forces
 * the change to be justified in the commit. Add personas liberally; each is a
 * person the system must never mishandle.
 */

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;

const allItemIds = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)].map((i) => i.id);

function input(
  values: Record<string, string | number | boolean | string[]>,
  states: Record<string, "declined" | "unknown"> = {}
): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value }, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "assessor_administered", asOf: "2026-07-15", answers };
}

const CALM_BASE: Record<string, string | number> = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  household_adults: 1, household_children: 0, children_elsewhere: "no",
  military_service: "no", income_any: "no", housing_worked_before: "no",
  natural_support: "no", functional_support_need: "no",
  health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
  crisis_contacts_12mo: 0, barrier_active_eviction: "no", barrier_missing_id: "no",
  imminent_housing_loss: "no", age_category: "35_44"
};

describe("simulated-client panel", () => {
  it("fleeing survivor (trafficking coercion): routed to safety, all three Category 4 elements, sensitive", () => {
    const r = runAssessment(input({
      ...CALM_BASE, safety_fleeing_violence: "yes", living_situation: "doubled_up",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 1,
      episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1, dv_provider_pref: "yes",
      /* CALM_BASE answers natural_support "no", which is element (ii): no other
         safe residence. This is element (iii), added in 0.32.0-pilot. */
      safety_other_housing_resources: "no"
    }), instrument, localConfig);
    expect(r.immediateAction.value).toBe("urgent_same_day");
    expect(r.hudCategory.value).toBe("category_4_safety");
    expect(r.hudCategory.status).toBe("determined");
    expect(r.hudCategory.sensitive).toBe(true);
    /* WHERE "NEVER PRINTED" IS ACTUALLY PROVED. This test used to be titled
       "Cat 4 sensitive, never printed" and asserted only the flag, which is
       the machine-readable half: a payload cannot be printed and a vitest
       process has no print stylesheet, so nothing here could ever have caught
       the leak the 2026-09-04 verification found (the noprint class was on the
       drawer body while the verdict chip sits on its summary, so the chip
       printed in both views for a whole release). The printing claim is proved
       by assurance/print-safety.mjs, which walks this same session in a real
       browser, opens every drawer, emulates print media, and fails the release
       on a single DV or Category 4 string surviving into either view. What is
       asserted HERE is exactly what that gate reads: the category is marked
       sensitive, and the immediate-action rule that names the disclosure is
       marked sensitive so the audit trail can drop it from the printed list. */
    expect(r.reasoningTrace.find((t) => t.ruleId === "IA-R2")?.sensitive).toBe(true);
    expect(r.reasoningTrace.filter((t) => t.sensitive === true).length).toBeGreaterThan(0);
  });

  /* -----------------------------------------------------------------------
     THE REGRESSION CASES FOR THE CONJUNCTIVE READING (0.32.0-pilot).
     24 CFR 578.3 "homeless" (4) has three elements and GEAR read one. Each
     case below is a person the old reading handled wrongly in one direction
     or the other, and in every one of them the SAFETY response is identical,
     because safety routing keys on the fleeing answer and never on a category.
  ----------------------------------------------------------------------- */
  it("abuse reported but not fleeing: no Category 4, and the same urgent routing", () => {
    const r = runAssessment(input({
      ...CALM_BASE, safety_fleeing_violence: "yes", safety_leave_help: "no",
      living_situation: "doubled_up", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 1, episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1
    }), instrument, localConfig);
    expect(r.hudCategory.value).not.toBe("category_4_safety");
    expect(r.immediateAction.value).toBe("urgent_same_day");
  });

  it("fled, but there is a safe place to stay: element (ii) fails, routing unchanged", () => {
    const r = runAssessment(input({
      ...CALM_BASE, safety_fleeing_violence: "yes", natural_support: "yes",
      safety_other_housing_resources: "no", living_situation: "doubled_up",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 1,
      episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1
    }), instrument, localConfig);
    expect(r.hudCategory.value).not.toBe("category_4_safety");
    expect(r.hudCategory.reasoning.map((x) => x.ruleId)).toContain("HC-R3b");
    expect(r.immediateAction.value).toBe("urgent_same_day");
  });

  it("declined the DV screen: the category is unable to determine, never a clean 'not homeless'", () => {
    const r = runAssessment(input({
      ...CALM_BASE, living_situation: "doubled_up", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 1, episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1
    }, { safety_fleeing_violence: "declined" }), instrument, localConfig);
    expect(r.hudCategory.value).toBe("unable_to_determine");
    expect(r.hudCategory.status).toBe("unable_to_determine");
    expect(r.hudCategory.reasoning.map((x) => x.ruleId)).toContain("HC-R6");
    // Declining the safety screen never resolves the safety screen either.
    expect(r.immediateAction.status).toBe("provisional");
  });

  it("a facility stay plus a DV disclosure: Category 1 through the stay, and nothing discloses", () => {
    const r = runAssessment(input({
      ...CALM_BASE, safety_fleeing_violence: "yes", safety_other_housing_resources: "no",
      living_situation: "institution", housing_trajectory: "institutional_discharge",
      months_since_permanent_housing: 40, episode_start: "2025-05", occasions_3yr: 1,
      months_homeless_3yr: 14, inst_stay_length: "two_to_90_days", inst_prior_situation: "yes",
      disabling_condition: "yes"
    }), instrument, localConfig);
    expect(r.hudCategory.value).toBe("category_1_literal");
    expect(r.hudCategory.sensitive).toBe(false);
    expect(r.hudCategory.reasoning.map((x) => x.statement).join(" ")).not.toMatch(/flee|violence|unsafe/i);
  });

  /* REVERSED ON 2026-09-04, and the reversal is the point of the release.

     This test used to assert that a proxy session reached the SAME Category 4
     as an assessor-administered one, and read as a fairness property: the same
     answers should produce the same result whoever typed them. It is not a
     fairness property, it is the defect. 24 CFR 576.500(e)(5) makes Category 4
     evidence an oral statement by the individual or head of household seeking
     assistance, and a person who is not in the room has not made one; VAWA
     (34 U.S.C. 12291(b)(2), 24 CFR 578.103(b), CPD-17-01 II.B.10) makes
     survivor-directed confidential access the rule, and a safety status
     established through an unknown third party is what that rule exists to
     stop. So the same answers now produce a DIFFERENT record, and the
     difference is that the proxy record concludes nothing.
     See docs/PROXY_MODE_POLICY.md. */
  it("a proxy session never establishes Category 4, whatever was entered", () => {
    const answers = {
      ...CALM_BASE, safety_fleeing_violence: "yes", safety_other_housing_resources: "no",
      living_situation: "doubled_up", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 1, episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1
    };
    const assessor = runAssessment(input(answers), instrument, localConfig);
    const proxy = runAssessment({ ...input(answers), mode: "proxy_administered" }, instrument, localConfig);
    // The assessor session still reaches it: nothing about the engines moved.
    expect(assessor.hudCategory.value).toBe("category_4_safety");
    expect(assessor.hudCategory.sensitive).toBe(true);
    // The proxy session carries no category, no reasoning, and no disclosure.
    expect(proxy.hudCategory.status).toBe("not_determined_proxy");
    expect(proxy.hudCategory.value).toBeNull();
    expect(proxy.hudCategory.sensitive).toBe(false);
    expect(proxy.hudCategory.reasoning).toEqual([]);
    expect(proxy.hudCategory.notes).toEqual([]);
    expect(JSON.stringify(proxy)).not.toMatch(/category_4/);
  });

  it("released from jail yesterday, street before entry, 89-day stay: chronic status preserved", () => {
    const r = runAssessment(input({
      ...CALM_BASE, living_situation: "institution", housing_trajectory: "institutional_discharge",
      months_since_permanent_housing: 40, episode_start: "2025-05", occasions_3yr: 1,
      months_homeless_3yr: 14, inst_stay_length: "two_to_90_days", inst_prior_situation: "yes",
      disabling_condition: "yes"
    }), instrument, localConfig);
    expect(r.hudCategory.value).toBe("category_1_literal");
    expect(r.chronicity.value).toBe("meets_on_entered_information");
  });

  it("hospital-discharge persona gets respite + transition supports and a discharge trigger", () => {
    const r = runAssessment(input({
      ...CALM_BASE, living_situation: "unsheltered", housing_trajectory: "institutional_discharge",
      months_since_permanent_housing: 3, episode_start: "2026-05", occasions_3yr: 1, months_homeless_3yr: 2
    }), instrument, localConfig);
    expect(r.softSupports.some((s) => s.id === "medical_respite")).toBe(true);
    expect(r.softSupports.some((s) => s.id === "transition_support")).toBe(true);
  });

  it("elderly unsheltered person: at least high service coordination", () => {
    const r = runAssessment(input({
      ...CALM_BASE, age_category: "62_plus", living_situation: "unsheltered",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 4,
      episode_start: "2026-03", occasions_3yr: 1, months_homeless_3yr: 4
    }), instrument, localConfig);
    expect(["high", "very_high"]).toContain(r.housingSupportNeed.value);
  });

  it("veteran youth: veteran soft support and veteran discussion option present", () => {
    const r = runAssessment(input({
      ...CALM_BASE, age_category: "18_24", military_service: "yes",
      living_situation: "emergency_shelter", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 2, episode_start: "2026-06", occasions_3yr: 1, months_homeless_3yr: 1
    }), instrument, localConfig);
    expect(r.softSupports.some((s) => s.id === "veteran_services")).toBe(true);
    // Demo CoC does not offer TH; the invariant is that the
    // veteran pathway is either discussed or suppressed WITH a documented reason,
    // never silently dropped.
    const kept = r.interventionDiscussion.options.some((o) => o.projectType === "th");
    const suppressed = r.interventionDiscussion.suppressed.find((s) => s.projectType === "th");
    expect(kept || (suppressed !== undefined && suppressed.reason.length > 0)).toBe(true);
  });

  it("recent overdose while sheltered: support raised, naloxone offered, nothing else gated", () => {
    const base = {
      ...CALM_BASE, living_situation: "emergency_shelter", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 2, episode_start: "2026-06", occasions_3yr: 1, months_homeless_3yr: 1
    };
    const withOd = runAssessment(input({ ...base, health_overdose_year: "yes" }), instrument, localConfig);
    const without = runAssessment(input(base), instrument, localConfig);
    expect(withOd.softSupports.some((s) => s.id === "naloxone_kit")).toBe(true);
    expect(withOd.hudCategory.value).toBe(without.hudCategory.value);
    expect(withOd.chronicity.value).toBe(without.chronicity.value);
    expect(withOd.immediateAction.value).toBe(without.immediateAction.value);
  });

  it("family doubled up with children: education-definition note surfaces, family supports offered", () => {
    const r = runAssessment(input({
      ...CALM_BASE, household_adults: 2, household_children: 2, living_situation: "doubled_up",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 2,
      episode_start: "2026-06", occasions_3yr: 1, months_homeless_3yr: 2
    }), instrument, localConfig);
    expect(r.hudCategory.notes.some((n) => /education definition|McKinney/i.test(n))).toBe(true);
    expect(r.softSupports.some((s) => s.id === "family_supports")).toBe(true);
  });
});

/** The question queue the UI builds: core in order, with each open module's
    items sitting after the core item it names (insertAfter) or, by default, at
    the end. Mirrors buildQueue() in apps/web/src/app.ts. */
function askedQueue(inp: AssessmentInput): string[] {
  const open = instrument.modules.filter((m) => evalCondition(m.entryCondition, inp));
  const q: string[] = [];
  for (const item of instrument.core) {
    // Core items can carry their own gate since 0.23.0-pilot; an anchored
    // module keeps its place either way. Mirrors buildQueue() exactly.
    if (item.askWhen === undefined || evalCondition(item.askWhen, inp)) q.push(item.id);
    for (const m of open) if (m.insertAfter === item.id) q.push(...m.items.map((i) => i.id));
  }
  for (const m of open) if (m.insertAfter === undefined) q.push(...m.items.map((i) => i.id));
  return q;
}

describe("module gating: imminent housing loss is only asked of people who have a place", () => {
  const { imminent_housing_loss: _omit, ...NO_IMMINENT } = CALM_BASE;

  for (const situation of ["unsheltered", "emergency_shelter", "institution"]) {
    it(`${situation}: never asked whether they are about to lose their housing`, () => {
      const inp = input({
        ...NO_IMMINENT, living_situation: situation,
        housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 4,
        episode_start: "2026-03", occasions_3yr: 1, months_homeless_3yr: 4,
        inst_stay_length: "two_to_90_days", inst_prior_situation: "yes"
      });
      expect(askedQueue(inp)).not.toContain("imminent_housing_loss");

      const r = runAssessment(inp, instrument, localConfig);
      // Unanswered means missing, so nothing downstream reads it as a "yes":
      // no Category 2, no imminent-loss flag, no imminent-loss-driven
      // prevention/diversion recommendation, no same-day RA-R6 trigger.
      expect(r.hudCategory.value).not.toBe("possible_category_2_imminent");
      expect(r.flags).not.toContain("imminent_housing_loss");
      expect(r.reassessment.triggers.map((t) => t.ruleId)).not.toContain("RA-R6");
      const pd = r.interventionDiscussion.options.find((o) => o.projectType === "prevention_diversion");
      expect(pd?.disposition).not.toBe("discuss_first");
    });
  }

  for (const situation of ["doubled_up", "own_housing", "other"]) {
    it(`${situation}: still asked, because losing this place is a real risk`, () => {
      const inp = input({
        ...NO_IMMINENT, living_situation: situation,
        housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 1,
        episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1
      });
      expect(askedQueue(inp)).toContain("imminent_housing_loss");
    });
  }
});

describe("module gating: military service is never asked of a minor (HUD skip-logic example)", () => {
  const { military_service: _omitMilitary, ...NO_MILITARY } = CALM_BASE;
  const situation = {
    living_situation: "unsheltered", housing_trajectory: "own_housing_eviction",
    months_since_permanent_housing: 4, episode_start: "2026-03",
    occasions_3yr: 1, months_homeless_3yr: 4
  };

  it("under 18: the military-service question never enters the queue", () => {
    const inp = input({ ...NO_MILITARY, ...situation, age_category: "under_18" });
    expect(askedQueue(inp)).not.toContain("military_service");
    // Missing means missing: no veteran flag, and none denied.
    const r = runAssessment(inp, instrument, localConfig);
    expect(r.flags).not.toContain("veteran");
    expect(r.flags).toContain("minor");
  });

  for (const band of ["18_24", "25_34", "35_44", "45_54", "55_59", "60_61", "62_plus"]) {
    it(`${band}: still asked, because the veteran resource system serves this household`, () => {
      expect(askedQueue(input({ ...NO_MILITARY, ...situation, age_category: band })))
        .toContain("military_service");
    });
  }

  /* An unanswered age OPENS the adult module (0.29.0-pilot). Only an answered
     "under 18" closes it. A minor is protected by what she SAID, never by what
     the record failed to record about her, and an adult veteran no longer
     loses the veteran pathway because the age question went unanswered. Full
     justification and the enumeration of exactly which sessions moved are in
     adultContextGate.test.ts. */
  it("an unanswered age opens the adult module; only an answered under-18 closes it, and a minor's queue is two questions shorter (military + eviction)", () => {
    const { age_category: _omitAge, ...NO_AGE } = NO_MILITARY;
    for (const state of ["declined", "unknown"] as const) {
      expect(askedQueue(input({ ...NO_AGE, ...situation }, { age_category: state })))
        .toContain("military_service");
    }
    const minor = askedQueue(input({ ...NO_MILITARY, ...situation, age_category: "under_18" }));
    const adult = askedQueue(input({ ...NO_MILITARY, ...situation, age_category: "35_44" }));
    expect(adult.length - minor.length).toBe(2);
  });
});

describe("phase order: the diversion question follows the safety questions (HUD Core Elements III.C)", () => {
  it("natural_support is asked directly after the last safety question, before housing history", () => {
    const core = instrument.core.map((i) => i.id);
    expect(core.indexOf("natural_support")).toBe(core.indexOf("safety_fleeing_violence") + 1);
    expect(core.indexOf("natural_support")).toBeLessThan(core.indexOf("living_situation"));
  });
});

/* ---------------------------------------------------------------------------
   ORDER, FROM THE 2026-08-11 REVIEW ROUND.

   Two practitioners read the age question where it used to sit, straight after
   the two children questions, and took it to be asking about a child; the
   first-option walkthrough produced a results page describing a person under
   18 with four children (public register item 12). A third asked for the
   long-lasting-condition question to sit beside the daily-help question
   (item 14). Both are pure moves: the assertions here pin the sequence so a
   later edit cannot quietly undo the comprehension fix, and the order-
   invariance proof in guards.test.ts is what makes moving them safe.
--------------------------------------------------------------------------- */
describe("phase order: who the person is comes first, and reads as being about them", () => {
  const core = () => instrument.core.map((i) => i.id);

  it("the identity block sits directly after the diversion question, age first", () => {
    expect(core().slice(0, 8)).toEqual([
      "safety_danger_now", "safety_medical_now", "safety_fleeing_violence",
      "natural_support",
      "age_category", "household_adults", "household_children", "children_elsewhere"
    ]);
  });

  it("age is never asked after a question about children", () => {
    const c = core();
    expect(c.indexOf("age_category")).toBeLessThan(c.indexOf("household_children"));
    expect(c.indexOf("age_category")).toBeLessThan(c.indexOf("children_elsewhere"));
  });

  it("the whole identity block is asked before the housing history", () => {
    const c = core();
    for (const id of ["age_category", "household_adults", "household_children", "children_elsewhere"]) {
      expect(c.indexOf(id), id).toBeLessThan(c.indexOf("living_situation"));
    }
  });

  it("the age question names its own subject in every mode", () => {
    const age = instrument.core.find((i) => i.id === "age_category")!;
    expect(age.wording).toMatch(/^About you:/);
    expect(age.wordingProxy).toMatch(/^About them:/);
  });
});

describe("phase order: the condition question is asked next to the daily-help question", () => {
  const CHRONIC = {
    ...CALM_BASE, living_situation: "unsheltered", housing_trajectory: "own_housing_eviction",
    months_since_permanent_housing: 30, episode_start: "2025-01", occasions_3yr: 1,
    months_homeless_3yr: 30
  };

  it("disabling_condition immediately precedes functional_support_need when it is asked", () => {
    const q = askedQueue(input(CHRONIC));
    expect(q).toContain("disabling_condition");
    expect(q.indexOf("disabling_condition")).toBe(q.indexOf("functional_support_need") - 1);
  });

  it("the support-kinds follow-up is asked immediately after the daily-help question, and only on a yes", () => {
    const yes = askedQueue(input({ ...CHRONIC, functional_support_need: "yes" }));
    expect(yes.indexOf("support_types_needed")).toBe(yes.indexOf("functional_support_need") + 1);
    expect(askedQueue(input({ ...CHRONIC, functional_support_need: "no" }))).not.toContain("support_types_needed");
    // states are applied after values in input(), so these replace the "no".
    for (const state of ["declined", "unknown"] as const) {
      expect(askedQueue(input(CHRONIC, { functional_support_need: state }))).not.toContain("support_types_needed");
    }
  });

  it("a short housing history never opens the condition question at all", () => {
    const brief = askedQueue(input({
      ...CALM_BASE, living_situation: "emergency_shelter", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 2, episode_start: "2026-06", occasions_3yr: 1, months_homeless_3yr: 2
    }));
    expect(brief).not.toContain("disabling_condition");
  });

  it("the recency follow-up is asked only of people who had stable housing before", () => {
    const base = {
      ...CALM_BASE, living_situation: "unsheltered", housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 4, episode_start: "2026-03", occasions_3yr: 1, months_homeless_3yr: 4
    };
    const yes = askedQueue(input({ ...base, housing_worked_before: "yes" }));
    expect(yes).toContain("housing_worked_when");
    expect(yes.indexOf("housing_worked_when")).toBe(yes.indexOf("housing_worked_factor") + 1);
    expect(askedQueue(input({ ...base, housing_worked_before: "no" }))).not.toContain("housing_worked_when");
  });
});

describe("safety routing: 'do you want help leaving' (HUD Category 4 attempting-to-flee)", () => {
  const FLEEING = {
    ...CALM_BASE, safety_fleeing_violence: "yes", living_situation: "doubled_up",
    housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 1,
    episode_start: "2026-07", occasions_3yr: 1, months_homeless_3yr: 1,
    /* Elements (ii) and (iii) of 24 CFR 578.3 "homeless" (4) are held constant
       and satisfied across this block, because the block is about element (i):
       CALM_BASE answers natural_support "no", and this is the new item. */
    safety_other_housing_resources: "no"
  };

  it("the resources question is asked only on the DV path, and only there", () => {
    const q = askedQueue(input(FLEEING));
    expect(q).toContain("safety_other_housing_resources");
    expect(askedQueue(input({ ...FLEEING, safety_fleeing_violence: "no" })))
      .not.toContain("safety_other_housing_resources");
    // +1 question on this path, and on no other.
    expect(q.length).toBe(askedQueue(input({ ...FLEEING, safety_fleeing_violence: "no" })).length + 3);
  });

  it("the leave-help question is asked only after a yes on the violence question", () => {
    expect(askedQueue(input(FLEEING))).toContain("safety_leave_help");
    expect(askedQueue(input({ ...FLEEING, safety_fleeing_violence: "no" }))).not.toContain("safety_leave_help");
    // It leads the module: it comes before the provider-preference question.
    const q = askedQueue(input(FLEEING));
    expect(q.indexOf("safety_leave_help")).toBeLessThan(q.indexOf("dv_provider_pref"));
  });

  it("yes, unsure, or unanswered all keep Category 4", () => {
    for (const v of ["yes", "not_sure"]) {
      expect(runAssessment(input({ ...FLEEING, safety_leave_help: v }), instrument, localConfig).hudCategory.value)
        .toBe("category_4_safety");
    }
    expect(runAssessment(input(FLEEING), instrument, localConfig).hudCategory.value).toBe("category_4_safety");
    expect(runAssessment(input(FLEEING, { safety_leave_help: "declined" }), instrument, localConfig).hudCategory.value)
      .toBe("category_4_safety");
  });

  it("'not right now' removes Category 4 but never the safety routing or the supports", () => {
    const r = runAssessment(input({ ...FLEEING, safety_leave_help: "no", dv_provider_pref: "yes" }), instrument, localConfig);
    expect(r.hudCategory.value).not.toBe("category_4_safety");
    // Everything that keys on the violence answer itself still fires.
    expect(r.immediateAction.value).toBe("urgent_same_day");
    expect(askedQueue(input({ ...FLEEING, safety_leave_help: "no" }))).toContain("dv_provider_pref");
  });
});

describe("impossible-user edge sweep", () => {
  it("answers everything yes (where possible): pipeline completes, safety dominates, no crash", () => {
    const vals: Record<string, string | number | string[]> = {};
    for (const item of [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]) {
      if (item.responseType === "multi_select") vals[item.id] = (item.options ?? []).map((o) => o.value);
      else if (item.responseType === "single_select" && item.options?.some((o) => o.value === "yes")) vals[item.id] = "yes";
      else if (item.responseType === "integer_count") vals[item.id] = item.max ?? 10;
      else if (item.responseType === "year_month_approx") vals[item.id] = "2024-01";
      else if (item.options?.[0]) vals[item.id] = item.options[0].value;
    }
    const r = runAssessment(input(vals), instrument, localConfig);
    expect(r.immediateAction.value).toBe("emergency_response_now");
    expect(r.humanReviewRequired).toBe(true);
  });

  it("refuses every question: nothing is determined, nothing is denied, every output degrades honestly", () => {
    const states = Object.fromEntries(allItemIds.map((id) => [id, "declined" as const]));
    const r = runAssessment(input({}, states), instrument, localConfig);
    expect(r.immediateAction.status).toBe("provisional");
    expect(r.immediateAction.value).toBe("no_immediate_emergency_identified");
    expect(r.chronicity.value).toBe("unable_to_determine");
    expect(r.housingSupportNeed.value).toBe("indeterminate");
    // Declining everything must never produce a soft-support suggestion
    // (declining reveals nothing).
    expect(r.softSupports).toEqual([]);
  });

  it("answers everything unknown: same honest degradation as declining", () => {
    const states = Object.fromEntries(allItemIds.map((id) => [id, "unknown" as const]));
    const r = runAssessment(input({}, states), instrument, localConfig);
    expect(r.chronicity.value).toBe("unable_to_determine");
    expect(r.housingSupportNeed.value).toBe("indeterminate");
    expect(r.softSupports).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------
   PARENTING YOUTH. Uncommon, completely real, and a population HUD names.

   The 2026-08-11 illogic audit asked what happens when someone answers under
   18 and then enters children, because that is the combination a naive
   consistency check would "helpfully" query. Nothing queries it, nothing
   blocks it, and every downstream output has to treat it as the ordinary
   answer it is: both the youth routing and the family supports, in every
   administration mode.
--------------------------------------------------------------------------- */
describe("a parenting minor walks the whole path without being questioned", () => {
  // The adult-context items are never asked of a minor, so a coherent session
  // does not carry them.
  const { military_service: _m, barrier_active_eviction: _e, ...NO_ADULT_CONTEXT } = CALM_BASE;
  const MINOR: Record<string, string | number> = {
    ...NO_ADULT_CONTEXT, age_category: "under_18", household_adults: 0, household_children: 2,
    living_situation: "emergency_shelter", housing_trajectory: "doubled_up",
    months_since_permanent_housing: 6, episode_start: "2026-04",
    occasions_3yr: 1, months_homeless_3yr: 3
  };

  it("the queue is the minor's queue and nothing extra is asked about the children", () => {
    const q = askedQueue(input(MINOR));
    expect(q).not.toContain("military_service");
    expect(q).toContain("household_children");
    // No confirmation question, no "are you sure" item, anywhere.
    expect(q.filter((id) => /confirm|verify|sure/.test(id))).toEqual([]);
  });

  it("both truths are carried: youth routing AND family supports", () => {
    const r = runAssessment(input(MINOR), instrument, localConfig);
    expect(r.flags).toContain("minor");
    expect(r.flags).toContain("family_with_children");
    expect(r.softSupports.map((s) => s.id)).toContain("youth_pathway_routing");
    expect(r.softSupports.map((s) => s.id)).toContain("family_supports");
  });

  it("nothing is withheld, denied, or downgraded for being under 18 with children", () => {
    const minor = runAssessment(input(MINOR), instrument, localConfig);
    const adult = runAssessment(input({ ...MINOR, age_category: "25_34" }), instrument, localConfig);
    // Age routes; it never lowers. Every determination class is the adult's.
    expect(minor.immediateAction.value).toBe(adult.immediateAction.value);
    expect(minor.chronicity.value).toBe(adult.chronicity.value);
    expect(minor.hudCategory.value).toBe(adult.hudCategory.value);
    expect(minor.housingSupportNeed.value).toBe(adult.housingSupportNeed.value);
    expect(minor.humanReviewRequired).toBe(true);
  });

  it("zero adults in the household is an ordinary answer, not a missing one", () => {
    const r = runAssessment(input(MINOR), instrument, localConfig);
    expect(r.completeness.missingItems).not.toContain("household_adults");
    // And it changes nothing: no engine reads the adult count.
    const withOne = runAssessment(input({ ...MINOR, household_adults: 1 }), instrument, localConfig);
    expect(r.housingSupportNeed.value).toBe(withOne.housingSupportNeed.value);
    expect(r.flags).toEqual(withOne.flags);
  });

  it("the same session on someone's behalf collects the same facts and concludes nothing", () => {
    const here = runAssessment(input(MINOR), instrument, localConfig);
    const away = runAssessment(
      { ...input(MINOR), mode: "proxy_administered" }, instrument, localConfig
    );
    // What a preparation session is FOR is identical: the same facts, the same
    // documentation checklist, the same list of what is still missing.
    expect(away.flags).toEqual(here.flags);
    expect(away.softSupports.map((s) => s.id)).toEqual(here.softSupports.map((s) => s.id));
    expect(away.chronicity.documentationChecklist).toEqual(here.chronicity.documentationChecklist);
    expect(away.completeness).toEqual(here.completeness);
    // What it is not for is concluding.
    expect(away.chronicity.status).toBe("not_determined_proxy");
    expect(away.chronicity.value).toBeNull();
    expect(here.chronicity.value).toBe("does_not_currently_appear_to_meet");
  });
});

/* ---------------------------------------------------------------------------
   THE FOUR PUBLISHED SAMPLES HAVE TO BE PEOPLE WHO COULD EXIST.

   Anyone can open /assessment#sample and read a whole result page. Those four
   answer sets are the most-read output the tool has, and until 2026-08-11 one
   of them was not internally possible: the family was staying with a friend,
   had been staying with a friend before that, and answered a three-month
   "current period on the streets, in a shelter, or a place not meant for
   people to live in" that the same question's help text excludes in so many
   words ("time staying with family or friends does not count here"). Its
   result page then printed "in month 3 of this period without housing" beside
   the sentence saying they were staying with a friend.

   That was found by reading, not by a test, which is the problem this block
   fixes. The personas live in the reference UI (they are display data, and the
   UI is where the sample lives), so the check reads them out of the source the
   way the other app-source guards do, and then holds them to the same rules a
   real session is held to: every cross-check guard, every core gate, and the
   arithmetic the result page actually prints.
--------------------------------------------------------------------------- */
describe("published sample personas are coherent people", () => {
  const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

  /** The persona answer maps, read out of app.ts. monthsAgo(n) is evaluated
      the way the app evaluates it, against today, so a sample can never go
      stale and this test can never drift from what a reader sees. */
  function personasFromSource(): { id: string; answers: Record<string, string | number | string[]> }[] {
    const start = appSource.indexOf("const SAMPLE_PERSONAS: SamplePersona[] = [");
    expect(start, "SAMPLE_PERSONAS not found in app.ts").toBeGreaterThan(-1);
    const block = appSource.slice(start, appSource.indexOf("\n];", start));
    const out: { id: string; answers: Record<string, string | number | string[]> }[] = [];
    for (const m of block.matchAll(/^ {4}id: "([a-z_]+)",$/gm)) {
      const open = block.indexOf("{", block.indexOf("answers: {", m.index!));
      let depth = 0, end = open;
      for (; end < block.length; end++) {
        if (block[end] === "{") depth += 1;
        else if (block[end] === "}") { depth -= 1; if (depth === 0) break; }
      }
      const json = block.slice(open, end + 1)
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
      out.push({ id: m[1]!, answers: JSON.parse(json) as Record<string, string | number | string[]> });
    }
    return out;
  }

  /* ---------------------------------------------------------------------
     THE SENTENCES THE CARD PRINTS, read out of app.ts the same way the
     personas are. v0.50 proved the ARITHMETIC never claims a period a housed
     person is not in; the prose still did, in so many words ("They entered
     this period after losing their own housing", printed under a situation
     line that says they are staying with a friend). Both halves are checked
     here now: the number, and the sentences derived from the same answers.
  --------------------------------------------------------------------- */
  const PERIOD_CLAIM = /this period|current period|this current|entered this|came into this|first period|no place to live since/i;

  function trajectoryProse(): Record<string, { street: string; housed: string; housedDated?: string }> {
    const start = appSource.indexOf("const TRAJECTORY_PROSE");
    expect(start, "TRAJECTORY_PROSE not found in app.ts").toBeGreaterThan(-1);
    const open = appSource.indexOf("{", appSource.indexOf("= {", start));
    let depth = 0, end = open;
    for (; end < appSource.length; end++) {
      if (appSource[end] === "{") depth += 1;
      else if (appSource[end] === "}") { depth -= 1; if (depth === 0) break; }
    }
    const json = appSource.slice(open, end + 1)
      .replace(/^(\s*)([A-Za-z_][A-Za-z0-9_]*):/gm, '$1"$2":')
      .replace(/,(\s*[}\]])/g, "$1");
    return JSON.parse(json) as Record<string, { street: string; housed: string; housedDated?: string }>;
  }

  /** backgroundProse()'s choice, mirrored: situation picks the column, and the
      months-since-permanent answer picks the dated sentence where there is one. */
  function pathwaySentence(
    answers: Record<string, string | number | string[]>,
    housed: boolean
  ): string | undefined {
    const traj = answers["housing_trajectory"];
    const row = typeof traj === "string" ? trajectoryProse()[traj] : undefined;
    if (!row) return undefined;
    if (!housed) return row.street;
    const since = answers["months_since_permanent_housing"];
    return row.housedDated && typeof since === "number" && since > 0
      ? row.housedDated.replace("{months}", `${since} month${since === 1 ? "" : "s"}`)
      : row.housed;
  }

  const personas = personasFromSource();
  const itemIds = new Set(allItemIds);

  it("all four are found and parsed (the reader of this test can see what they answered)", () => {
    expect(personas.map((p) => p.id)).toEqual(["chronic", "veteran", "youth", "family"]);
  });

  for (const persona of personas) {
    describe(persona.id, () => {
      const inp = () => input(persona.answers);

      it("answers only questions that exist", () => {
        expect(Object.keys(persona.answers).filter((id) => !itemIds.has(id))).toEqual([]);
      });

      it("answers nothing a core gate would have skipped", () => {
        /* Module answers a gate prunes are kept on purpose (the persona reads
           as a whole person, and buildInput drops them exactly as a real
           session does). A CORE gate is different: episode_start is not asked
           of this person at all, so an answer to it is a record of a question
           that was never on screen. This is the assertion the family persona
           would have failed. */
        for (const item of instrument.core) {
          if (item.askWhen === undefined) continue;
          if (evalCondition(item.askWhen, inp())) continue;
          expect(persona.answers[item.id], `${item.id} answered but never asked`).toBeUndefined();
        }
      });

      it("trips no point-of-entry guard, in any entry order", () => {
        const asState = Object.fromEntries(
          Object.entries(persona.answers).map(([id, v]) => [id, { state: "answered", value: v } as AnswerState])
        );
        const asOf = new Date().toISOString().slice(0, 10);
        const seen: string[] = [];
        for (const id of Object.keys(asState)) {
          const { [id]: candidate, ...rest } = asState;
          for (const c of checkConsistency(id, candidate!, rest, asOf)) seen.push(`${id}: ${c.ruleId} ${c.message}`);
        }
        expect(seen).toEqual([]);
      });

      it("the page never claims a period they are not in", () => {
        /* continuousMonthsFromEpisodeStart is what prints "in month N of this
           period without housing" on both the assessment card and the client
           page. For anyone with a place tonight it has to be null, or the
           sentence contradicts the situation line directly above it. */
        const r = runAssessment(
          { ...inp(), asOf: new Date().toISOString().slice(0, 10) },
          instrument, localConfig
        );
        const living = persona.answers["living_situation"];
        const housed = typeof living === "string" && (HOUSED_SITUATIONS as readonly string[]).includes(living);
        if (housed) {
          expect(r.chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBeNull();
        }
        // And nothing about any of them is left hanging as missing core data.
        expect(r.completeness.level).toBe("sufficient");

        /* The PROSE, held to the same rule as the number (0.24.0-pilot). Two
           surfaces derive sentences from these answers: the pathway line on the
           assessment card, and the "why" under every soft support. For a person
           with a place tonight neither may describe them as being inside a
           period of homelessness. */
        const pathway = pathwaySentence(persona.answers, housed);
        if (housed) {
          if (pathway !== undefined) expect(pathway, `${persona.id} pathway sentence`).not.toMatch(PERIOD_CLAIM);
          for (const support of r.softSupports) {
            expect(support.why, `${persona.id} ${support.ruleId} why`).not.toMatch(PERIOD_CLAIM);
          }
        } else if (pathway !== undefined) {
          // ...and the street-tense sentence is what the other three still get.
          expect(pathway).toBe(trajectoryProse()[persona.answers["housing_trajectory"] as string]!.street);
        }
      });
    });
  }

  it("every pathway sentence has a housed twin, and no twin claims a period", () => {
    const prose = trajectoryProse();
    const options = new Set(
      instrument.core.find((i) => i.id === "housing_trajectory")!.options!.map((o) => o.value)
    );
    expect(Object.keys(prose).length).toBeGreaterThan(0);
    for (const [value, row] of Object.entries(prose)) {
      expect(options.has(value), `${value} is not an answer to housing_trajectory`).toBe(true);
      // A pathway that can be printed at all can be printed by a housed
      // reader, so a row with only a street sentence is a row that ships the
      // old defect for a new answer.
      expect(row.housed, `${value} has no housed sentence`).toBeTruthy();
      expect(row.housed, `${value} housed sentence repeats the street one`).not.toBe(row.street);
      for (const text of [row.housed, row.housedDated]) {
        if (text) expect(text, `${value}: ${text}`).not.toMatch(PERIOD_CLAIM);
      }
    }
  });

  /* -------------------------------------------------------------------------
     FOUR SAMPLES ARE FOUR PEOPLE. The rule is about a population, so it is
     swept: every pathway answer, in both housed situations, on both sides of
     the occasion count, through the real pipeline. Both prose surfaces that
     derive a sentence from these answers are held to it, which is what makes
     reverting either half of the fix fail here rather than in review.
  ------------------------------------------------------------------------- */
  it("no sentence a housed respondent can be shown claims a period they are not in", () => {
    const bad: string[] = [];
    const trajectories = instrument.core
      .find((i) => i.id === "housing_trajectory")!.options!.map((o) => o.value);
    for (const living of HOUSED_SITUATIONS) {
      for (const trajectory of trajectories) {
        for (const occ of [0, 1, 2]) {
          const answers: Record<string, string | number> = {
            ...CALM_BASE, living_situation: living, housing_trajectory: trajectory,
            occasions_3yr: occ, months_homeless_3yr: occ === 0 ? 0 : 3,
            months_since_permanent_housing: 8
          };
          if (occ >= 1) answers["episode_start"] = "2026-01";
          const where = `${living}/${trajectory}/${occ}`;
          const r = runAssessment(input(answers), instrument, localConfig);
          for (const support of r.softSupports) {
            if (PERIOD_CLAIM.test(support.why)) bad.push(`${where} ${support.ruleId}: ${support.why}`);
          }
          const sentence = pathwaySentence(answers, true);
          if (sentence && PERIOD_CLAIM.test(sentence)) bad.push(`${where} pathway: ${sentence}`);
          // The number behind "in month N of this period" stays null for them.
          expect(r.chronicity.arithmetic.continuousMonthsFromEpisodeStart, where).toBeNull();
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("...and the same sweep on the street keeps every sentence it always had", () => {
    /* The mirror image, so the fix cannot be "delete the word period". */
    const seen = new Set<string>();
    for (const trajectory of ["institutional_discharge", "own_housing_eviction"]) {
      const r = runAssessment(input({
        ...CALM_BASE, living_situation: "unsheltered", housing_trajectory: trajectory,
        occasions_3yr: 1, months_homeless_3yr: 3, months_since_permanent_housing: 8,
        episode_start: "2026-04"
      }), instrument, localConfig);
      for (const support of r.softSupports) if (PERIOD_CLAIM.test(support.why)) seen.add(support.ruleId);
      expect(pathwaySentence({ housing_trajectory: trajectory }, false))
        .toMatch(/have had no place to live since/);
    }
    expect([...seen].sort()).toEqual(["SS-R13", "SS-R6"]);
  });

  it("the family sample prints the eight-months-ago sentence, not a period they never entered", () => {
    const family = personas.find((p) => p.id === "family")!.answers;
    expect(pathwaySentence(family, true)).toBe("They lost their own housing about 8 months ago.");
    /* The street sentence, which a housed reader must never get. It said "They
       entered this period after losing their own housing" until v0.97.0, when
       the noun phrase gave way to what it meant. */
    expect(trajectoryProse()["own_housing_eviction"]!.street)
      .toBe("They have had no place to live since they lost their own housing.");
  });

  it("the family sample tells one story: doubled up, no street or shelter time, no start date", () => {
    const family = personas.find((p) => p.id === "family")!.answers;
    expect(family["living_situation"]).toBe("doubled_up");
    // They lost their own place; they were not doubled up before being doubled up.
    expect(family["housing_trajectory"]).toBe("own_housing_eviction");
    expect(family["occasions_3yr"]).toBe(0);
    expect(family["months_homeless_3yr"]).toBe(0);
    expect(family["episode_start"]).toBeUndefined();
    // The teaching purpose is intact: imminent loss, so a prevention and
    // diversion conversation, with children in the household.
    expect(family["imminent_housing_loss"]).toBe("yes");
    expect(family["household_children"]).toBe(2);
    const r = runAssessment(pruneUnaskedAnswers(input(family), instrument), instrument, localConfig);
    expect(r.hudCategory.value).toBe("possible_category_2_imminent");
    expect(r.hudCategory.notes.some((n) => /education definition|McKinney/i.test(n))).toBe(true);
    expect(r.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(r.chronicity.reasoning.map((x) => x.ruleId)).toContain("CH-R8");
    expect(r.softSupports.map((s) => s.id)).toContain("family_supports");
  });
});
