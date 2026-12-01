/* ---------------------------------------------------------------------------
   THE HALF OF 24 CFR 578.3 (1)(ii) THAT GEAR DID NOT IMPLEMENT.

   The clause, in full: a person is chronically homeless if they have been
   homeless continuously for at least 12 months, "including any time living or
   residing in an institutional care facility for fewer than 90 days, as long
   as the individual was living or residing in a place not meant for human
   habitation, a safe haven, or an emergency shelter immediately before
   entering the institutional care facility."

   TWO OBLIGATIONS, and until 0.32.0-pilot GEAR met one:

     the BREAK half        a short qualifying stay does not end the episode.
                           Implemented since the institutional module shipped.
     the INCLUSION half    the time IN the stay counts toward the 12 months.
                           Never implemented, and not implementable, because
                           inst_stay_length was a two-way bin (under 90 days /
                           90 or more) with no length in it, and because CH-R7
                           ruled a person out on the entered duration BEFORE
                           the facility branch was ever evaluated, so CH-R9a
                           could not fire in the one situation it was for.

   The external review's Run A is the person this cost: eleven months
   unsheltered by their own count, a 60-day hospital stay entered from the
   street, and a determination of "does not currently appear to meet" produced
   by collapsing a two-month gap between two answers that were both telling the
   truth about different things. That case is pinned first, and everything
   after it is a boundary of the same arithmetic.

   Nothing here is a display test. The engine's own corpus rows are in
   packages/chronicity-engine/src/corpus.test.ts (the j-series); these run the
   whole pipeline, from instrument answers, because the defect lived across
   three layers and a test in one of them would have missed it.
--------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, INSTITUTIONAL_STAY_MONTHS, MAX_INSTITUTIONAL_CREDIT_MONTHS,
  institutionalStayMonths, isUnderNinetyDayStay, type InstrumentSpec } from "@heat/instrument-schema";
import { runAssessment, type AnswerState, type AssessmentInput } from "@heat/assessment-engine";
import type { LocalConfig } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const ASOF = "2026-07-15";

function input(values: Record<string, string | number>, states: Record<string, "declined" | "unknown"> = {}): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } as AnswerState, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } as AnswerState };
  }
  return { instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered", asOf: ASOF, answers };
}

/** A person in a facility, with everything a determination needs except the
    parts each test varies. Calm on every safety item, so nothing else moves. */
const IN_FACILITY = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  household_adults: 1, household_children: 0, children_elsewhere: "no",
  military_service: "no", income_any: "no", housing_worked_before: "no",
  natural_support: "no", functional_support_need: "no",
  health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
  health_suicide_attempt_year: "no", crisis_contacts_12mo: 0,
  barrier_active_eviction: "no", barrier_missing_id: "no", age_category: "35_44",
  living_situation: "institution", housing_trajectory: "institutional_discharge",
  months_since_permanent_housing: 40, inst_discharge_soon: "no",
  disabling_condition: "yes", inst_prior_situation: "yes"
} as const;

const run = (over: Record<string, string | number>, states: Record<string, "declined" | "unknown"> = {}) =>
  runAssessment(input({ ...IN_FACILITY, ...over }, states), instrument, localConfig);

describe("the bands and the months table are one fact in two packages", () => {
  it("every option the instrument offers is priced, and every priced value is offered", () => {
    const item = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]
      .find((i) => i.id === "inst_stay_length")!;
    const offered = (item.options ?? []).map((o) => o.value).sort();
    expect(offered).toEqual([...INSTITUTIONAL_STAY_MONTHS.keys()].sort());
  });

  it("the credit is a band's LOWER bound, and 90-days-or-more earns none at all", () => {
    expect(institutionalStayMonths("under_1_month")).toBe(0);
    expect(institutionalStayMonths("one_to_two_months")).toBe(1);
    expect(institutionalStayMonths("two_to_90_days")).toBe(2);
    /* null, not 0: "excluded by the regulation" and "rounds to nothing" are
       two different facts about a record and the trace reports them apart. */
    expect(institutionalStayMonths("ninety_plus")).toBeNull();
    expect(institutionalStayMonths("something_else")).toBeNull();
  });

  it("every band except ninety_plus is under the 90-day line, so the break rule is unmoved", () => {
    for (const v of INSTITUTIONAL_STAY_MONTHS.keys()) {
      expect(isUnderNinetyDayStay(v), v).toBe(v !== "ninety_plus");
    }
    expect(isUnderNinetyDayStay("missing")).toBe(false);
  });

  it("the chronicity engine's local copy of the largest credit matches the table", () => {
    /* The engine deliberately does not import the instrument schema (policy
       isolation), so it declares the number. This is the check that makes the
       duplication safe rather than a place for the two to drift. */
    expect(MAX_INSTITUTIONAL_CREDIT_MONTHS).toBe(2);
    const j05 = run({ episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 10 },
      { inst_stay_length: "unknown" });
    // 10 + the largest credit reaches 12, so the missing length decides it.
    expect(j05.chronicity.value).toBe("unable_to_determine");
    const j06 = run({ episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 2 },
      { inst_stay_length: "unknown" });
    // 2 + the largest credit cannot reach 12, so a clean no is still honest.
    expect(j06.chronicity.value).toBe("does_not_currently_appear_to_meet");
  });
});

describe("Run A: eleven months unsheltered and a 60-day hospital stay from the street", () => {
  /* The verification's own case. The person counts their street months (11)
     and does not count the hospital; the episode date is thirteen months back
     because 578.3 does not restart a period for a stay under 90 days, so the
     elapsed figure spans the stay and the entered figure does not. Before
     0.32.0-pilot that two-month difference was collapsed to the lower number
     and the person was ruled out at 11 of the 12 months they had. */
  const r = run({
    episode_start: "2025-06", occasions_3yr: 1, months_homeless_3yr: 11,
    inst_stay_length: "two_to_90_days", inst_prior_situation: "yes"
  });

  it("reaches twelve months", () => {
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBeGreaterThanOrEqual(12);
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(13);
  });

  it("meets, on the continuous pathway, with a facility stay that preserved the episode", () => {
    expect(r.chronicity.value).toBe("meets_on_entered_information");
    expect(r.chronicity.status).toBe("determined");
    expect(r.chronicity.arithmetic.pathway).toBe("continuous_12_months");
  });

  it("says out loud that institutional time was included, and how much", () => {
    expect(r.chronicity.arithmetic.institutionalTime).toBe("included");
    expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBe(2);
    // The entered figure is still reported as entered: one number is what was
    // said and the other is what the rule used.
    expect(r.chronicity.arithmetic.cumulativeMonths).toBe(11);
    expect(r.chronicity.reasoning.find((x) => x.ruleId === "CH-R9a")!.statement)
      .toMatch(/included in the 3-year total/);
  });

  it("the two answers no longer read as a conflict, because they no longer disagree", () => {
    expect(r.chronicity.contradictions).toEqual([]);
  });

  it("and the person is Category 1 through the stay, as they always were", () => {
    expect(r.hudCategory.value).toBe("category_1_literal");
  });
});

describe("the boundaries of the 90-day line", () => {
  const eleven = { episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 10, inst_prior_situation: "yes" };

  it("89 days (the two-to-90 band) credits two months and reaches the episodic pathway", () => {
    const r = run({ ...eleven, inst_stay_length: "two_to_90_days" });
    expect(r.chronicity.value).toBe("meets_on_entered_information");
    expect(r.chronicity.arithmetic.pathway).toBe("episodic_4_in_3yr_12mo");
    expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBe(2);
  });

  it("90 days is a break with no credit at all, and the same person does not meet", () => {
    const r = run({ ...eleven, inst_stay_length: "ninety_plus" });
    expect(r.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(r.chronicity.arithmetic.institutionalTime).toBe("excluded");
    expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBeNull();
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(10);
    expect(r.chronicity.reasoning.map((x) => x.ruleId)).toContain("CH-R9b");
  });

  it("entering from a housed situation earns no credit either, however short the stay", () => {
    const r = run({ ...eleven, inst_stay_length: "two_to_90_days", inst_prior_situation: "no" });
    expect(r.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(r.chronicity.arithmetic.institutionalTime).toBe("excluded");
    expect(r.chronicity.reasoning.map((x) => x.ruleId)).toContain("CH-R9c");
  });

  it("the shortest band credits nothing and still does not break the episode", () => {
    const r = run({ episode_start: "2025-06", occasions_3yr: 1, months_homeless_3yr: 13, inst_stay_length: "under_1_month" });
    expect(r.chronicity.arithmetic.institutionalTime).toBe("included");
    expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBe(0);
    expect(r.chronicity.value).toBe("meets_on_entered_information");
  });
});

describe("what happens when the length is not on the record", () => {
  for (const [name, states] of [
    ["declined", { inst_stay_length: "declined" }],
    ["not known", { inst_stay_length: "unknown" }]
  ] as const) {
    it(`${name}: unable to determine, never the lower figure, and the trace says unavailable`, () => {
      const r = run({ episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 10, inst_prior_situation: "yes" },
        states as Record<string, "declined" | "unknown">);
      expect(r.chronicity.value).toBe("unable_to_determine");
      expect(r.chronicity.arithmetic.institutionalTime).toBe("unavailable");
      expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBeNull();
      expect(r.chronicity.documentationChecklist.join(" ")).toMatch(/Length of the current institutional stay|Institutional stay length/);
    });
  }

  it("a stay nobody asked about is still unavailable, not a zero", () => {
    const r = run({ episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 10, inst_prior_situation: "yes" },
      { inst_stay_length: "declined" });
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(10);
    expect(r.chronicity.value).not.toBe("does_not_currently_appear_to_meet");
  });
});

describe("the three-year window is a ceiling that a facility stay cannot lift", () => {
  it("a stay crossing the boundary cannot push the total past 36 months", () => {
    const r = run({ episode_start: "2016-07", occasions_3yr: 4, months_homeless_3yr: 35, inst_stay_length: "two_to_90_days" });
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(36);
    expect(r.chronicity.value).toBe("meets_on_entered_information");
  });

  it("36 entered months plus a credited stay is still 36", () => {
    const r = run({ episode_start: "2023-07", occasions_3yr: 4, months_homeless_3yr: 36, inst_stay_length: "two_to_90_days" });
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(36);
  });
});

describe("more than one short stay in three years", () => {
  /* The instrument collects the CURRENT stay only, and it always has. Earlier
     short stays live inside the person's own 3-year total, which is why the
     help text on months_homeless_3yr now says so in as many words and tells
     them not to count the stay they are in (the engine adds that one). This is
     the seam between the two, checked so a future change to either side has to
     look at it. */
  const item = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]
    .find((i) => i.id === "months_homeless_3yr")!;

  it("the months question tells people that past short stays count", () => {
    for (const text of [item.helpText!, item.housedVariant!.helpText!, item.housedVariant!.helpTextProxy!]) {
      expect(text).toMatch(/jail, a hospital, or a treatment center counts too/);
      expect(text).toMatch(/under 90 days/);
      expect(text).toMatch(/outside or in a shelter/);
    }
  });

  it("the months question tells people NOT to count the stay they are in, so nothing is counted twice", () => {
    expect(item.helpText!).toMatch(/still going on does not need to be counted/);
  });

  it("the occasions question tells people a short stay does not start a new time", () => {
    const occ = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]
      .find((i) => i.id === "occasions_3yr")!;
    for (const text of [occ.helpText!, occ.housedVariant!.helpText!, occ.housedVariant!.helpTextProxy!]) {
      expect(text).toMatch(/does not start a new time/);
    }
  });

  it("two earlier short stays inside the entered total, plus a credited current one, add up once", () => {
    /* The person counts 9 street months plus two earlier six-week facility
       stays that the help now tells them to include, which is 12 by their own
       arithmetic; here they report 10 and the current stay adds 2. The engine
       adds the CURRENT stay and nothing else, which is what the assertion on
       institutionalMonthsCounted pins. */
    const r = run({ episode_start: "2026-05", occasions_3yr: 4, months_homeless_3yr: 10, inst_stay_length: "one_to_two_months" });
    expect(r.chronicity.arithmetic.institutionalMonthsCounted).toBe(1);
    expect(r.chronicity.arithmetic.cumulativeMonthsForPathway).toBe(11);
    expect(r.chronicity.value).toBe("does_not_currently_appear_to_meet");
  });
});

describe("CH-R1b: a recall tolerance may never manufacture a definite negative", () => {
  const QUALIFYING = {
    safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
    household_adults: 1, household_children: 0, children_elsewhere: "no",
    military_service: "no", income_any: "no", housing_worked_before: "no",
    natural_support: "no", functional_support_need: "no",
    health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
    health_suicide_attempt_year: "no", crisis_contacts_12mo: 0,
    barrier_active_eviction: "no", barrier_missing_id: "no", age_category: "35_44",
    living_situation: "unsheltered", housing_trajectory: "unsheltered",
    months_since_permanent_housing: 40, imminent_housing_loss: "no", disabling_condition: "yes"
  };
  const q = (over: Record<string, string | number>) =>
    runAssessment(input({ ...QUALIFYING, ...over }), instrument, localConfig);

  it("13 against 11, with 12 between them: no determination, and the conflict is named", () => {
    const r = q({ episode_start: "2025-06", occasions_3yr: 1, months_homeless_3yr: 11 });
    expect(r.chronicity.value).toBe("unable_to_determine");
    expect(r.chronicity.status).toBe("unable_to_determine");
    const rule = r.chronicity.reasoning.find((x) => x.ruleId === "CH-R1c")!;
    expect(rule.statement).toMatch(/11/);
    expect(rule.statement).toMatch(/13/);
    expect(rule.statement).toMatch(/never a reason to rule someone out/);
    // The conflict is still RECORDED, which is the invariant CH-R1 exists for.
    expect(r.chronicity.contradictions).toHaveLength(1);
  });

  it("13 against 12: the lower figure passes too, so the band still decides quietly", () => {
    const r = q({ episode_start: "2025-06", occasions_3yr: 1, months_homeless_3yr: 12 });
    expect(r.chronicity.value).toBe("meets_on_entered_information");
  });

  it("4 against 2: both fail the threshold, so a clean no is still honest", () => {
    const r = q({ episode_start: "2026-03", occasions_3yr: 1, months_homeless_3yr: 2 });
    expect(r.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(r.chronicity.reasoning.map((x) => x.ruleId)).not.toContain("CH-R1c");
  });

  it("a disagreement outside the band still voids everything, exactly as before", () => {
    const r = q({ episode_start: "2024-07", occasions_3yr: 1, months_homeless_3yr: 4 });
    expect(r.chronicity.value).toBe("unable_to_determine");
    expect(r.chronicity.reasoning.map((x) => x.ruleId)).toContain("CH-R1");
  });
});

/* ---------------------------------------------------------------------------
   THE LABELS SAY WHAT THE ENGINE COUNTS, AT THE 90-DAY LINE (0.42.0-pilot).

   Outside review 2026-10, finding 4. The third band credits 2 whole months
   and is read by every rule as UNDER 90 days, which is what 24 CFR 578.3 means
   by "fewer than 90 days". It was labelled "About two months, up to 90 days",
   and "up to 90" takes in day 90, which "90 days or more" also takes in. A
   person at exactly 90 days could pick either, and one of the two credited a
   stay the regulation treats as a break. The engine was right and the label
   was not, so the label moved and nothing else did.

   A band question has no day count, so "test at 89, 90 and 91 days" means:
   read the labels the way a person reads them, pick the band each day falls
   in, and check that the engine agrees with the regulation about that band.
--------------------------------------------------------------------------- */
describe("inst_stay_length: the labels and the engine agree at day 89, 90 and 91", () => {
  const item = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]
    .find((i) => i.id === "inst_stay_length")!;
  const labelOf = (v: string) => item.options!.find((o) => o.value === v)!.label;
  /** The band a person at `days` picks, read off the label text alone. */
  const bandFor = (days: number): string => {
    const fits = item.options!.filter((o) => {
      const l = o.label.toLowerCase();
      if (/90 days or more/.test(l)) return days >= 90;
      if (/less than 90 days/.test(l)) return days >= 60 && days < 90;
      if (/one to two months/.test(l)) return days >= 30 && days < 60;
      if (/less than one month/.test(l)) return days < 30;
      throw new Error(`unreadable band label: ${o.label}`);
    });
    expect(fits.map((o) => o.value), `day ${days} fits exactly one band`).toHaveLength(1);
    return fits[0]!.value;
  };

  it("day 89 is the last under-90 band, and the engine credits it as under 90", () => {
    expect(bandFor(89)).toBe("two_to_90_days");
    expect(isUnderNinetyDayStay(bandFor(89))).toBe(true);
    expect(institutionalStayMonths(bandFor(89))).toBe(2);
  });

  it("day 90 and day 91 are 90 days or more: a break, no credit", () => {
    for (const d of [90, 91]) {
      expect(bandFor(d)).toBe("ninety_plus");
      expect(isUnderNinetyDayStay(bandFor(d))).toBe(false);
      expect(institutionalStayMonths(bandFor(d))).toBeNull();
    }
  });

  it("no under-90 band's label can be read as including day 90, in English or Spanish", () => {
    expect(labelOf("two_to_90_days")).toBe("About two months, but less than 90 days");
    for (const [v, months] of INSTITUTIONAL_STAY_MONTHS) {
      if (months === null) continue;
      expect(labelOf(v), v).not.toMatch(/up to 90|90 days or|through 90/i);
    }
    const es = (esInstrumentJson as { items: Record<string, { options?: Record<string, { label: string }> }> })
      .items["inst_stay_length"]!.options!;
    expect(es["two_to_90_days"]!.label).toBe("Como dos meses, pero menos de 90 días");
    expect(es["two_to_90_days"]!.label).not.toMatch(/hasta 90/);
    expect(es["ninety_plus"]!.label).toBe("90 días o más");
  });
});
