import { describe, expect, it } from "vitest";
import { evaluateChronicity, monthsBetween, type ChronicityInput } from "./index.js";

const ASOF = "2026-07-15";

function base(overrides: Partial<ChronicityInput>): ChronicityInput {
  return {
    disablingCondition: "yes",
    currentSituation: "qualifying",
    institutionalStay: "missing",
    institutionalStayMonths: null,
    priorQualifying: "missing",
    episodeStartMonth: null,
    occasions: null,
    cumulativeMonths: null,
    missingItems: [],
    ...overrides
  };
}

describe("monthsBetween", () => {
  it("computes whole months", () => {
    expect(monthsBetween("2025-06", "2026-07-15")).toBe(13);
    expect(monthsBetween("2026-07", "2026-07-15")).toBe(0);
  });
  it("returns null on missing, malformed, or future starts", () => {
    expect(monthsBetween(null, ASOF)).toBeNull();
    expect(monthsBetween("June 2025", ASOF)).toBeNull();
    expect(monthsBetween("2027-01", ASOF)).toBeNull();
  });
});

describe("evaluateChronicity (skeleton rules)", () => {
  it("meets via continuous pathway (12+ months, disability yes)", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("meets_on_entered_information");
    expect(r.arithmetic.pathway).toBe("continuous_12_months");
    expect(r.rulesVersion).toContain("24CFR578.3");
  });

  it("meets via episodic pathway (4+ occasions, 12+ cumulative months)", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2026-05", occasions: 5, cumulativeMonths: 14 }),
      ASOF
    );
    expect(r.value).toBe("meets_on_entered_information");
    expect(r.arithmetic.pathway).toBe("episodic_4_in_3yr_12mo");
  });

  it("3 occasions totaling 12 months does NOT meet the episodic pathway", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2026-01", occasions: 3, cumulativeMonths: 12 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
  });

  it("no disabling condition rules out regardless of duration", () => {
    const r = evaluateChronicity(
      base({ disablingCondition: "no", episodeStartMonth: "2024-01", occasions: 6, cumulativeMonths: 30 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
  });

  it("duration clearly not met rules out even when disability is missing", () => {
    const r = evaluateChronicity(
      base({
        disablingCondition: "missing",
        episodeStartMonth: "2026-06",
        occasions: 1,
        cumulativeMonths: 1
      }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
    expect(r.status).toBe("determined");
  });

  it("duration met but disability missing: unable to determine, never assumed", () => {
    const r = evaluateChronicity(
      base({ disablingCondition: "missing", episodeStartMonth: "2025-01", occasions: 1, cumulativeMonths: 18 }),
      ASOF
    );
    expect(r.value).toBe("unable_to_determine");
  });

  it("cumulative months met with occasions missing: unable, matching HMIS missing-occasions handling (r0.4.0 owner ruling)", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2026-02", occasions: null, cumulativeMonths: 14 }),
      ASOF
    );
    expect(r.value).toBe("unable_to_determine");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("CH-R5");
  });

  it("easy-arithmetic contradiction: reconcile in session, nothing silently corrected", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2023-01", occasions: 2, cumulativeMonths: 6 }),
      ASOF
    );
    expect(r.value).toBe("unable_to_determine");
    expect(r.contradictions).toHaveLength(1);
    expect(r.contradictions[0]!.resolution).toBe("reconcile_in_session");
  });

  it("no duration information at all: unable to determine", () => {
    const r = evaluateChronicity(base({}), ASOF);
    expect(r.value).toBe("unable_to_determine");
  });

  it("currently doubled-up rules out regardless of qualifying history (578.3(1)(i) present tense)", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "non_qualifying", episodeStartMonth: "2025-06", occasions: 5, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("CH-R8");
  });

  it("institution with stay details missing: unable to determine, checklist asks for them", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "institution", episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("unable_to_determine");
    expect(r.documentationChecklist.join(" ")).toMatch(/90 days/);
  });

  it("institution under 90 days entered from street: episode continues, meets (CH-R9a)", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "institution", institutionalStay: "under_90", institutionalStayMonths: 2, priorQualifying: "yes",
             episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("meets_on_entered_information");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("CH-R9a");
  });

  it("institution 90+ days: does not currently meet, reassess at discharge (CH-R9b)", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "institution", institutionalStay: "ninety_plus", priorQualifying: "yes",
             episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
  });

  it("institution under 90 entered from housed situation: does not currently meet (CH-R9c)", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "institution", institutionalStay: "under_90", priorQualifying: "no",
             episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
  });

  it("duration met but situation unknown: likely meets pending verification", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "unknown", episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.value).toBe("likely_meets_documentation_incomplete");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("CH-R10");
  });

  it("short duration rules out even when currently in an institution (order: duration before situation)", () => {
    const r = evaluateChronicity(
      base({ currentSituation: "institution", episodeStartMonth: "2026-06", occasions: 1, cumulativeMonths: 1 }),
      ASOF
    );
    expect(r.value).toBe("does_not_currently_appear_to_meet");
  });

  it("always emits the documentation checklist and never claims certification", () => {
    const r = evaluateChronicity(
      base({ episodeStartMonth: "2025-06", occasions: 1, cumulativeMonths: 13 }),
      ASOF
    );
    expect(r.documentationChecklist.length).toBeGreaterThan(0);
    // The checklist may discuss self-certification rules, but the result must
    // never claim HUD itself certified or approved anything.
    expect(JSON.stringify(r)).not.toMatch(/HUD[- ]certified|certified by HUD|HUD approved/i);
  });
});
