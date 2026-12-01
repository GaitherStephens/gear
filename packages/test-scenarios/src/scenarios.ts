import type { AssessmentInput, AnswerState } from "@heat/assessment-engine";
import type { DiscussionSetResult, ProjectType } from "@heat/output-schema";

/**
 * Golden scenarios (M1 seed of the regression corpus).
 * Human-readable, engine-independent expectations. M2 grows the chronicity corpus to 100+.
 * Each scenario is a factory: every call returns fresh objects (determinism tests
 * must not share references).
 */

/* ---------------------------------------------------------------------------
   A DETERMINATION VALUE THAT MUST EXIST.

   Since schema 0.7.0 the four determination values are nullable, because a
   PROXY session (a helper answers, the person is not there) is preparation
   only and concludes nothing: see docs/PROXY_MODE_POLICY.md and
   packages/assessment-engine/src/proxyPreparation.ts.

   Every corpus in this suite runs in self- or assessor-administered mode,
   where no determination value can be null. This turns that fact into an
   assertion rather than a `!`, so if a corpus ever starts producing proxy
   sessions the test that orders or labels their values fails loudly instead of
   comparing an empty string or an index of -1.
--------------------------------------------------------------------------- */
export function determined<T>(v: T | null): T {
  if (v === null) {
    throw new Error(
      "a determination value was suppressed (proxy preparation) where this test expects one"
    );
  }
  return v;
}

export interface GoldenScenario {
  id: string;
  description: string;
  build: () => AssessmentInput;
  expect: {
    immediateAction: { value: string; status: string };
    chronicityValue: string;
    supportNeedValue: string;
    completenessLevel: string;
    discussionContains?: { projectType: ProjectType; disposition: string }[];
    discussionExcludes?: ProjectType[];
    suppressedContains?: ProjectType[];
    contradictionResolutions?: string[];
  };
}

function answered(value: string | number | boolean): AnswerState {
  return { state: "answered", value };
}

function input(
  asOf: string,
  values: Record<string, string | number | boolean>,
  states: Record<string, "declined" | "unknown" | "not_asked"> = {}
): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: answered(value), provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "assessor_administered", asOf, answers };
}

const FULLY_HOUSED_BASE = {
  safety_danger_now: "no",
  safety_medical_now: "no",
  safety_fleeing_violence: "no",
  living_situation: "doubled_up",
  housing_trajectory: "own_housing_eviction",
  months_since_permanent_housing: 1,
  episode_start: "2026-06",
  occasions_3yr: 1,
  months_homeless_3yr: 1,
  household_adults: 1,
  household_children: 0,
  children_elsewhere: "no",
  age_category: "35_44",
  military_service: "no",
  income_any: "yes",
  housing_worked_before: "yes",
  natural_support: "yes",
  functional_support_need: "no",
  crisis_contacts_12mo: 0,
  health_cold_injury: "no",
  health_heat_injury: "no",
  health_overdose_year: "no",
  health_suicide_attempt_year: "no",
  barrier_active_eviction: "no",
  barrier_missing_id: "yes",
  imminent_housing_loss: "no",
  pets_any: "no"
} as const;

export const SCENARIOS: GoldenScenario[] = [
  {
    id: "single_adult_chronic",
    description:
      "Single adult, unsheltered 13 continuous months, institutional pathway, disabling condition, high utilization, no income or support.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        living_situation: "unsheltered",
        housing_trajectory: "institutional_discharge",
        months_since_permanent_housing: 14,
        episode_start: "2025-06",
        months_homeless_3yr: 13,
        income_any: "no",
        employment_any: "no",
        natural_support: "no",
        functional_support_need: "yes",
        crisis_contacts_12mo: 5,
        barrier_missing_id: "no",
        disabling_condition: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "meets_on_entered_information",
      supportNeedValue: "very_high",
      completenessLevel: "sufficient",
      discussionContains: [
        { projectType: "psh", disposition: "discuss_first" },
        { projectType: "emergency_shelter", disposition: "discuss_first" },
        { projectType: "rrh", disposition: "consider" }
      ]
    }
  },
  {
    id: "family_diversion",
    description:
      "Parent with three children, first month homeless after eviction, working, safe natural support: diversion conversation first, chronicity ruled out on entered duration data alone.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        household_children: 3,
        barrier_active_eviction: "yes",
        imminent_housing_loss: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "does_not_currently_appear_to_meet",
      supportNeedValue: "lower",
      completenessLevel: "sufficient",
      discussionContains: [{ projectType: "prevention_diversion", disposition: "discuss_first" }]
    }
  },
  {
    id: "declined_safety",
    description:
      "Safety questions declined: decline is never scored as 'no'; immediate action goes provisional, not determined.",
    build: () =>
      input(
        "2026-07-15",
        { ...FULLY_HOUSED_BASE },
        { safety_danger_now: "declined", safety_medical_now: "declined", safety_fleeing_violence: "declined" }
      ),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "provisional" },
      chronicityValue: "does_not_currently_appear_to_meet",
      supportNeedValue: "lower",
      completenessLevel: "some_missing"
    }
  },
  {
    id: "contradiction_dates",
    description:
      "Episode start implies 42 months but cumulative months entered is 6: easy-arithmetic contradiction, reconcile in session, nothing silently corrected. " +
      "The person is UNSHELTERED, which is what makes the two numbers comparable at all: elapsed time since the start of a period only measures that " +
      "period while it is still running. Until 0.23.0-pilot this scenario was built on the doubled-up base, and it was itself an instance of the defect " +
      "the situation-aware wording fixed: a person with a place tonight, answering a 42-month current street episode.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        living_situation: "unsheltered",
        episode_start: "2023-01",
        months_since_permanent_housing: 42,
        months_homeless_3yr: 6,
        occasions_3yr: 2,
        disabling_condition: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "unable_to_determine",
      supportNeedValue: "moderate",
      completenessLevel: "sufficient",
      contradictionResolutions: ["reconcile_in_session"]
    }
  },
  {
    id: "housed_with_a_past_street_period",
    description:
      "Staying with family or friends tonight, with one street period earlier in the window that started 42 months ago and lasted 6 months. " +
      "Every number is honest and none of them conflict: the date is the start of a period that ENDED, so it is history for the plan and not a " +
      "duration. Ruled out on the current situation (CH-R8), never on a manufactured contradiction, and no continuous-pathway arithmetic is claimed.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        episode_start: "2023-01",
        months_since_permanent_housing: 42,
        months_homeless_3yr: 6,
        occasions_3yr: 2,
        disabling_condition: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "does_not_currently_appear_to_meet",
      supportNeedValue: "moderate",
      completenessLevel: "sufficient"
    }
  },
  {
    id: "institution_under90_from_street",
    description:
      "Person in jail 60 days, entered from the street, 13-month episode, disabling condition: episode continues (CH-R9a), still chronic and still Category 1.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        living_situation: "institution",
        housing_trajectory: "institutional_discharge",
        months_since_permanent_housing: 30,
        episode_start: "2025-06",
        months_homeless_3yr: 13,
        income_any: "no",
        employment_any: "no",
        natural_support: "no",
        functional_support_need: "yes",
        disabling_condition: "yes",
        inst_stay_length: "two_to_90_days",
        inst_prior_situation: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "meets_on_entered_information",
      // Construct v2: while in a facility the person is not unsheltered, so the
      // highest mortality-exposure rules do not fire; reassessment at discharge
      // (RA trigger) governs the step-up. Review artifact: Gaither can dispute.
      supportNeedValue: "high",
      completenessLevel: "sufficient",
      discussionContains: [{ projectType: "psh", disposition: "discuss_first" }]
    }
  },
  {
    id: "institution_90plus",
    description: "Same history but 90+ days in the facility: not currently chronic, not literally homeless; reassess at discharge.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        living_situation: "institution",
        episode_start: "2025-06",
        months_homeless_3yr: 13,
        occasions_3yr: 1,
        disabling_condition: "yes",
        inst_stay_length: "ninety_plus",
        inst_prior_situation: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "does_not_currently_appear_to_meet",
      supportNeedValue: "moderate",
      completenessLevel: "sufficient"
    }
  },
  {
    id: "veteran_gate",
    description:
      "Military service opens the veteran pathway (SSVF/HUD-VASH/HCHV); demo CoC does not offer TH, so TH is suppressed with a documented reason.",
    build: () =>
      input("2026-07-15", {
        ...FULLY_HOUSED_BASE,
        military_service: "yes"
      }),
    expect: {
      immediateAction: { value: "no_immediate_emergency_identified", status: "determined" },
      chronicityValue: "does_not_currently_appear_to_meet",
      supportNeedValue: "lower",
      completenessLevel: "sufficient",
      discussionExcludes: ["th"],
      suppressedContains: ["th"]
    }
  }
];

export function findOption(set: DiscussionSetResult, projectType: ProjectType) {
  return set.options.find((o) => o.projectType === projectType);
}
