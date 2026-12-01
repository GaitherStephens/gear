import { describe, expect, it } from "vitest";
import { CORE } from "@heat/instrument-schema";
import { deriveFlags } from "./deriveFlags.js";
import type { AssessmentInput, AnswerState } from "./answers.js";

function input(values: Record<string, string | number>, states: Record<string, AnswerState["state"]> = {}): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } as AnswerState };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "self_administered", asOf: "2026-07-15", answers };
}

describe("deriveFlags", () => {
  it("derives the full flag set from answered facts", () => {
    const flags = deriveFlags(input({
      [CORE.militaryService]: "yes",
      [CORE.householdChildren]: 2,
      [CORE.childrenElsewhere]: "yes",
      [CORE.ageCategory]: "62_plus",
      [CORE.incomeAny]: "no",
      [CORE.livingSituation]: "unsheltered",
      [CORE.occasions3yr]: 1,
      [CORE.crisisContacts12mo]: 5,
      [CORE.imminentHousingLoss]: "yes",
      [CORE.barrierMissingId]: "no",
      [CORE.barrierActiveEviction]: "yes",
      [CORE.naturalSupport]: "yes",
      [CORE.petsAny]: "yes"
    }));
    expect(flags).toEqual([
      "veteran", "family_with_children", "children_elsewhere", "older_adult",
      "zero_income", "unsheltered", "first_time_homeless", "high_utilizer",
      "imminent_housing_loss", "id_documents_missing", "active_eviction", "diversion_candidate",
      "pet_household"
    ]);
  });

  it("a pet is context, not a barrier: only an answered yes fires it, and the paperwork answer never does", () => {
    expect(deriveFlags(input({ [CORE.petsAny]: "yes" }))).toEqual(["pet_household"]);
    expect(deriveFlags(input({ [CORE.petsAny]: "no" }))).toEqual([]);
    expect(deriveFlags(input({}, { [CORE.petsAny]: "declined" }))).toEqual([]);
    expect(deriveFlags(input({}, { [CORE.petsAny]: "unknown" }))).toEqual([]);
    // Paperwork alone (a stale answer with no pet) can never create the flag.
    expect(deriveFlags(input({ [CORE.petPaperwork]: "no" }))).toEqual([]);
  });

  it("age bands: under 18 routes, both 60+ bands are older adult, the working-age bands flag nothing", () => {
    expect(deriveFlags(input({ [CORE.ageCategory]: "under_18" }))).toEqual(["minor"]);
    expect(deriveFlags(input({ [CORE.ageCategory]: "18_24" }))).toEqual(["youth_18_24"]);
    // The 62 split is a local funding cutoff, not a rule: both bands above 60
    // carry the same flag.
    expect(deriveFlags(input({ [CORE.ageCategory]: "60_61" }))).toEqual(["older_adult"]);
    expect(deriveFlags(input({ [CORE.ageCategory]: "62_plus" }))).toEqual(["older_adult"]);
    for (const band of ["25_34", "35_44", "45_54", "55_59"]) {
      expect(deriveFlags(input({ [CORE.ageCategory]: band }))).toEqual([]);
    }
  });

  it("missing answers never create or suppress flags (decline is not 'no')", () => {
    const flags = deriveFlags(input({}, {
      [CORE.militaryService]: "declined",
      [CORE.incomeAny]: "unknown",
      [CORE.householdChildren]: "declined"
    }));
    expect(flags).toEqual([]);
  });

  it("safety answers never produce a flag (surface via Immediate Action only)", () => {
    const flags = deriveFlags(input({
      [CORE.safetyDangerNow]: "yes",
      [CORE.safetyFleeingViolence]: "yes"
    }));
    expect(flags).toEqual([]);
  });

  it("boundary behavior: 3 emergency room visits in 12 months is not a high utilizer, 4 is; occasions 2 is not first-time", () => {
    expect(deriveFlags(input({ [CORE.crisisContacts12mo]: 3 }))).toEqual([]);
    expect(deriveFlags(input({ [CORE.crisisContacts12mo]: 4 }))).toEqual(["high_utilizer"]);
    expect(deriveFlags(input({ [CORE.occasions3yr]: 2 }))).toEqual([]);
  });
});
