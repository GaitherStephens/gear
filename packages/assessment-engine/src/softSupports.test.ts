import { describe, expect, it } from "vitest";
import { CORE } from "@heat/instrument-schema";
import { buildSoftSupports } from "./softSupports.js";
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

const ids = (s: ReturnType<typeof buildSoftSupports>) => s.map((x) => x.id);

describe("buildSoftSupports (never-a-barrier leans)", () => {
  it("long-unsheltered person gets a home-setup orientation lean (Gaither's woods example)", () => {
    const s = buildSoftSupports(input({
      [CORE.livingSituation]: "unsheltered",
      [CORE.episodeStart]: "2016-07" // ~10 years
    }));
    expect(ids(s)).toContain("home_setup_orientation");
    expect(s.find((x) => x.id === "home_setup_orientation")!.suggestion).toMatch(/after move-in/);
  });

  it("short episode outside does not get the orientation lean", () => {
    const s = buildSoftSupports(input({
      [CORE.livingSituation]: "unsheltered",
      [CORE.episodeStart]: "2026-01"
    }));
    expect(ids(s)).not.toContain("home_setup_orientation");
  });

  it("no support network leans toward social connection", () => {
    expect(ids(buildSoftSupports(input({ [CORE.naturalSupport]: "no" })))).toContain("social_connection");
  });

  it("missing answers never generate a suggestion (declining reveals nothing)", () => {
    const s = buildSoftSupports(input({}, {
      [CORE.naturalSupport]: "declined",
      [CORE.incomeAny]: "unknown",
      [CORE.barrierMissingId]: "declined",
      [CORE.childrenElsewhere]: "declined"
    }));
    expect(s).toEqual([]);
  });

  it("full sample-persona set: veteran, no income, high ER use, institutional exit, functional need", () => {
    const s = buildSoftSupports(input({
      [CORE.militaryService]: "yes",
      [CORE.incomeAny]: "no",
      [CORE.ageCategory]: "35_44",
      [CORE.crisisContacts12mo]: 5,
      [CORE.housingTrajectory]: "institutional_discharge",
      [CORE.functionalSupportNeed]: "yes",
      [CORE.naturalSupport]: "no"
    }));
    expect(ids(s)).toEqual(expect.arrayContaining([
      "veteran_services", "social_connection", "transition_support",
      "in_home_supports", "employment_training", "benefits_screening", "health_connection"
    ]));
  });

  it("reunification is offer-only wording", () => {
    const s = buildSoftSupports(input({ [CORE.childrenElsewhere]: "yes" }));
    const r = s.find((x) => x.id === "reunification_support")!;
    expect(r.suggestion).toMatch(/If they want it/);
    expect(r.why).toMatch(/their choice/);
  });

  it("SS-R19: a pet with no letter offers help getting one; a pet with a letter adds nothing", () => {
    const noLetter = buildSoftSupports(input({ [CORE.petsAny]: "yes", [CORE.petPaperwork]: "no" }));
    expect(ids(noLetter)).toEqual(["assistance_animal_letter"]);
    expect(noLetter[0]!.ruleId).toBe("SS-R19");
    expect(noLetter[0]!.suggestion).toMatch(/assistance animal letter/);
    expect(noLetter[0]!.why).toMatch(/no letter yet/);
    // Paperwork missing (never asked, unknown, declined) is not a "yes": still offered.
    expect(ids(buildSoftSupports(input({ [CORE.petsAny]: "yes" })))).toEqual(["assistance_animal_letter"]);
    expect(ids(buildSoftSupports(input({ [CORE.petsAny]: "yes" }, { [CORE.petPaperwork]: "declined" }))))
      .toEqual(["assistance_animal_letter"]);
    // Letter already in hand: the fact is on the card, nothing extra is offered.
    expect(buildSoftSupports(input({ [CORE.petsAny]: "yes", [CORE.petPaperwork]: "yes" }))).toEqual([]);
    // No pet, or a missing pet answer: nothing, whatever the paperwork answer says.
    expect(buildSoftSupports(input({ [CORE.petsAny]: "no", [CORE.petPaperwork]: "no" }))).toEqual([]);
    expect(buildSoftSupports(input({ [CORE.petPaperwork]: "no" }, { [CORE.petsAny]: "declined" }))).toEqual([]);
  });

  it("SS-R20: under 18 offers a youth coordinated entry route, and employment training stays working-age", () => {
    const minor = buildSoftSupports(input({ [CORE.ageCategory]: "under_18" }));
    expect(ids(minor)).toEqual(["youth_pathway_routing"]);
    expect(minor[0]!.ruleId).toBe("SS-R20");
    expect(minor[0]!.suggestion).toMatch(/youth access point/);
    expect(minor[0]!.why).toMatch(/designed for adults/);
    for (const band of ["18_24", "25_34", "35_44", "45_54", "55_59"]) {
      expect(ids(buildSoftSupports(input({ [CORE.incomeAny]: "no", [CORE.ageCategory]: band }))))
        .toContain("employment_training");
    }
    // Not offered to a minor, and not offered above the retirement-age bands.
    for (const band of ["under_18", "60_61", "62_plus"]) {
      expect(ids(buildSoftSupports(input({ [CORE.incomeAny]: "no", [CORE.ageCategory]: band }))))
        .not.toContain("employment_training");
    }
  });

  it("SS-R3 reads the veteran resource system at household level", () => {
    const s = buildSoftSupports(input({ [CORE.militaryService]: "yes" }));
    const v = s.find((x) => x.id === "veteran_services")!;
    expect(v.suggestion).toMatch(/veteran in the household/);
    expect(v.why).toMatch(/household/);
  });

  /* -------------------------------------------------------------------------
     THE "WHY" LINE IS RESULT PROSE, and it is read by the same person the
     situation line is read by. Two of these described the reader as being
     inside a period of homelessness (SS-R6 "they came into this period",
     SS-R13 "first period without housing"), which is false for the person who
     left a facility and is now in a relative's spare room, or who lost their
     own place and moved in with a friend. Both of those people fire the rule.
     The OFFER never moves; only the sentence explaining it does.
  ------------------------------------------------------------------------- */
  describe("the reason given for an offer is true of where the person is", () => {
    const PERIOD_CLAIM = /this period|current period|first period/i;
    const why = (s: ReturnType<typeof buildSoftSupports>, id: string) => s.find((x) => x.id === id)!.why;

    it("SS-R6 (institutional exit) drops the period claim for someone with a place tonight", () => {
      const discharge = { [CORE.housingTrajectory]: "institutional_discharge" };
      for (const living of ["doubled_up", "own_housing"]) {
        const s = buildSoftSupports(input({ ...discharge, [CORE.livingSituation]: living }));
        expect(ids(s), living).toContain("transition_support");
        expect(why(s, "transition_support"), living).not.toMatch(PERIOD_CLAIM);
        expect(why(s, "transition_support"), living).toMatch(/institutional setting/);
      }
      for (const living of ["unsheltered", "emergency_shelter", "institution", "other"]) {
        const s = buildSoftSupports(input({ ...discharge, [CORE.livingSituation]: living }));
        expect(ids(s), living).toContain("transition_support");
        expect(why(s, "transition_support"), living)
          .toBe("They came into this period from an institutional setting where the structure was not their own.");
      }
    });

    it("SS-R13 (one period, own place lost) drops the period claim for someone with a place tonight", () => {
      const lease = { [CORE.occasions3yr]: 1, [CORE.housingTrajectory]: "own_housing_eviction" };
      for (const living of ["doubled_up", "own_housing"]) {
        const s = buildSoftSupports(input({ ...lease, [CORE.livingSituation]: living }));
        expect(ids(s), living).toContain("tenancy_counseling");
        expect(why(s, "tenancy_counseling"), living).not.toMatch(PERIOD_CLAIM);
        expect(why(s, "tenancy_counseling"), living).toMatch(/next lease can be defended/);
      }
      const street = buildSoftSupports(input({ ...lease, [CORE.livingSituation]: "unsheltered" }));
      expect(why(street, "tenancy_counseling"))
        .toBe("First period without housing, entered through losing their own place. The next lease can be defended better.");
    });

    it("an unstated situation keeps the street sentence: nothing is reworded on a guess", () => {
      // Same fail-open rule the instrument's housed wording follows.
      for (const states of [{ [CORE.livingSituation]: "declined" }, { [CORE.livingSituation]: "unknown" }]) {
        const s = buildSoftSupports(input({ [CORE.housingTrajectory]: "institutional_discharge" }, states as never));
        expect(why(s, "transition_support")).toMatch(/came into this period/);
      }
      const unasked = buildSoftSupports(input({ [CORE.housingTrajectory]: "institutional_discharge" }));
      expect(why(unasked, "transition_support")).toMatch(/came into this period/);
    });
  });

  it("no suggestion text ever phrases a requirement", () => {
    const s = buildSoftSupports(input({
      [CORE.militaryService]: "yes", [CORE.incomeAny]: "no",
      [CORE.ageCategory]: "35_44", [CORE.naturalSupport]: "no", [CORE.functionalSupportNeed]: "yes",
      [CORE.barrierMissingId]: "no", [CORE.barrierActiveEviction]: "yes",
      [CORE.householdChildren]: 2, [CORE.crisisContacts12mo]: 6
    }));
    for (const x of s) {
      expect(x.suggestion + " " + x.why).not.toMatch(/\b(must|required|requirement|before housing|in order to qualify)\b/i);
    }
  });
});
