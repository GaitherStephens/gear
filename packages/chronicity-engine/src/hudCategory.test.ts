import { describe, expect, it } from "vitest";
import { evaluateHudCategory, type HudCategoryInput } from "./hudCategory.js";

/** The three-element default is MISSING for both new elements, which is the
    honest default: nothing about them is on the record until it is asked. */
function base(overrides: Partial<HudCategoryInput>): HudCategoryInput {
  return {
    currentSituation: "unknown",
    institutionalStay: "missing",
    priorQualifying: "missing",
    imminentLoss: "missing",
    fleeingViolence: "missing",
    leaveHelp: "missing",
    otherSafeResidence: "missing",
    resourcesForOtherHousing: "missing",
    doubledUp: false,
    childrenPresent: null,
    ...overrides
  };
}

/** The two elements 0.32.0-pilot added, in the state that satisfies them:
    no other safe residence, and no resources to obtain other housing. */
const ELEMENTS_MET = { otherSafeResidence: "no", resourcesForOtherHousing: "no" } as const;

describe("evaluateHudCategory", () => {
  it("street or shelter is Category 1, not sensitive", () => {
    const r = evaluateHudCategory(base({ currentSituation: "qualifying" }));
    expect(r.value).toBe("category_1_literal");
    expect(r.status).toBe("determined");
    expect(r.sensitive).toBe(false);
  });

  /* 0.30.0-pilot, IR-25. 24 CFR 578.3 "homeless" (1)(ii) names transitional
     housing inside the shelter paragraph, so this is Category 1 and it is not
     close. Its own rule id, because the chronicity engine reaches the opposite
     conclusion about the same answer (CH-R8b) and a reader auditing the two
     traces has to be able to see that both were deliberate. */
  it("transitional housing is Category 1, under its own rule id", () => {
    const r = evaluateHudCategory(base({ currentSituation: "transitional" }));
    expect(r.value).toBe("category_1_literal");
    expect(r.sensitive).toBe(false);
    expect(r.reasoning.map((x) => x.ruleId)).toEqual(["HC-R1b"]);
    expect(r.reasoning[0]!.statement).toMatch(/does not count toward chronic homelessness/);
  });

  it("Category 1 wins over Category 4 and is still reachable from transitional housing", () => {
    const r = evaluateHudCategory(base({ currentSituation: "transitional", fleeingViolence: "yes", ...ELEMENTS_MET }));
    expect(r.value).toBe("category_1_literal");
    expect(r.sensitive).toBe(false);
    expect(`${r.reasoning.map((x) => x.statement).join(" ")} ${r.notes.join(" ")}`)
      .not.toMatch(/flee|violence|unsafe/i);
  });

  it("imminent loss never downgrades transitional housing to a possible Category 2", () => {
    expect(evaluateHudCategory(base({ currentSituation: "transitional", imminentLoss: "yes" })).value)
      .toBe("category_1_literal");
  });

  /* -------------------------------------------------------------------------
     THE THREE ELEMENTS OF 24 CFR 578.3 "homeless" (4), which are conjunctive.
       (i)   is fleeing, or is attempting to flee;
       (ii)  has no other residence; and
       (iii) lacks the resources or support networks to obtain other permanent
             housing.
     Until 0.32.0-pilot HEAT read (i) and PRINTED a sentence asserting (ii) and
     (iii). Every case below is one of those three elements, alone.
  ------------------------------------------------------------------------- */
  it("all three elements: Category 4, sensitive, and the label says it needs verification", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", ...ELEMENTS_MET }));
    expect(r.value).toBe("category_4_safety");
    expect(r.status).toBe("determined");
    expect(r.sensitive).toBe(true);
    const s = r.reasoning.find((x) => x.ruleId === "HC-R3")!.statement;
    expect(s).toMatch(/no other residence/i);
    expect(s).toMatch(/resources or support networks/i);
    expect(s).toMatch(/confidential verification/i);
    expect(s).toMatch(/self-certification is sufficient/i);
  });

  it("element (ii) fails: fled, but there is another safe place to stay, so not Category 4", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "non_qualifying", fleeingViolence: "yes",
      otherSafeResidence: "yes", resourcesForOtherHousing: "no", imminentLoss: "no"
    }));
    expect(r.value).not.toBe("category_4_safety");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("HC-R3b");
    // The reasoning names an element, so the RESULT is still sensitive: the
    // sentence says somebody reported fleeing and must not print.
    expect(r.sensitive).toBe(true);
  });

  it("element (iii) fails: fled, but reports the means to obtain other housing", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "non_qualifying", fleeingViolence: "yes",
      otherSafeResidence: "no", resourcesForOtherHousing: "yes", imminentLoss: "no"
    }));
    expect(r.value).not.toBe("category_4_safety");
    expect(r.reasoning.find((x) => x.ruleId === "HC-R3b")!.statement).toMatch(/element \(iii\)/);
  });

  it("an element missing is unable_to_determine, never Category 4 and never a clean no", () => {
    for (const over of [
      { otherSafeResidence: "missing", resourcesForOtherHousing: "no" },
      { otherSafeResidence: "no", resourcesForOtherHousing: "missing" },
      { otherSafeResidence: "missing", resourcesForOtherHousing: "missing" }
    ] as const) {
      const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", imminentLoss: "no", ...over }));
      expect(r.value, JSON.stringify(over)).toBe("unable_to_determine");
      expect(r.status).toBe("unable_to_determine");
      expect(r.sensitive).toBe(true);
      expect(r.reasoning.find((x) => x.ruleId === "HC-R3a")!.statement).toMatch(/conjunctive/);
    }
  });

  it("abuse reported without fleeing (an explicit 'not right now') is not Category 4", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp: "no",
      imminentLoss: "no", ...ELEMENTS_MET
    }));
    expect(r.value).toBe("not_hud_homeless");
    expect(r.status).toBe("determined");
    expect(r.sensitive).toBe(false);
    expect(`${r.reasoning.map((x) => x.statement).join(" ")} ${r.notes.join(" ")}`)
      .not.toMatch(/flee|violence|unsafe/i);
  });

  it("wanting help to leave, or being unsure, is 'attempting to flee': element (i) holds", () => {
    for (const leaveHelp of ["yes", "not_sure", "missing"] as const) {
      const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp, ...ELEMENTS_MET }));
      expect(r.value, `leaveHelp=${leaveHelp}`).toBe("category_4_safety");
      expect(r.sensitive).toBe(true);
    }
  });

  it("declining to say whether help is wanted never removes Category 4 (missing is not 'no')", () => {
    const withNo = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp: "no", imminentLoss: "no", ...ELEMENTS_MET }));
    const withMissing = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp: "missing", imminentLoss: "no", ...ELEMENTS_MET }));
    expect(withNo.value).not.toBe("category_4_safety");
    expect(withMissing.value).toBe("category_4_safety");
  });

  it("HC-R3 statement explains the attempting-to-flee reading and the respected decline", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp: "not_sure", ...ELEMENTS_MET }));
    const rule = r.reasoning.find((x) => x.ruleId === "HC-R3")!;
    expect(rule.statement).toMatch(/attempting to flee/i);
    expect(rule.statement).toMatch(/unsure/i);
    expect(rule.statement).toMatch(/not right now/i);
    expect(rule.itemIds).toContain("safety_leave_help");
    expect(rule.itemIds).toContain("natural_support");
    expect(rule.itemIds).toContain("safety_other_housing_resources");
  });

  it("Category 1 outranks Category 4 in the primary value (already literally homeless)", () => {
    const r = evaluateHudCategory(base({ currentSituation: "qualifying", fleeingViolence: "yes", ...ELEMENTS_MET }));
    expect(r.value).toBe("category_1_literal");
    expect(r.sensitive).toBe(false);
  });

  /* -----------------------------------------------------------------------
     DECLINING IS NEVER SCORED AS ABSENCE (fix 4, CPD-17-01 autonomy).
  ----------------------------------------------------------------------- */
  it("a declined, unknown or unasked violence answer is never a clean 'not HUD-homeless'", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", imminentLoss: "no", fleeingViolence: "missing" }));
    expect(r.value).toBe("unable_to_determine");
    expect(r.status).toBe("unable_to_determine");
    const s = r.reasoning.find((x) => x.ruleId === "HC-R6")!.statement;
    expect(s).toMatch(/Category 4/);
    expect(s).toMatch(/declined, not known, or not asked/);
    expect(s).toMatch(/never recorded as an absence/);
  });

  it("a missing imminent-loss answer is also named rather than assumed", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", imminentLoss: "missing", fleeingViolence: "no" }));
    expect(r.value).toBe("unable_to_determine");
    expect(r.reasoning.find((x) => x.ruleId === "HC-R6")!.statement).toMatch(/14 days/);
  });

  it("in a facility, a missing violence answer blocks the not-homeless ruling too", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "institution", institutionalStay: "ninety_plus", fleeingViolence: "missing"
    }));
    expect(r.value).toBe("unable_to_determine");
    expect(r.reasoning.map((x) => x.ruleId)).toContain("HC-R6");
  });

  it("imminent loss without literal homelessness is a PROVISIONAL possible Category 2", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", imminentLoss: "yes", fleeingViolence: "no" }));
    expect(r.value).toBe("possible_category_2_imminent");
    expect(r.status).toBe("provisional");
    expect(r.reasoning[0]!.statement).toMatch(/no subsequent residence/);
  });

  it("housed with both questions answered no is not HUD-homeless, and determined", () => {
    const r = evaluateHudCategory(base({ currentSituation: "non_qualifying", imminentLoss: "no", fleeingViolence: "no" }));
    expect(r.value).toBe("not_hud_homeless");
    expect(r.status).toBe("determined");
  });

  it("doubled up with children carries the McKinney-Vento education note regardless of HUD outcome", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "non_qualifying", imminentLoss: "no", fleeingViolence: "no",
      doubledUp: true, childrenPresent: true
    }));
    expect(r.value).toBe("not_hud_homeless");
    expect(r.notes.join(" ")).toMatch(/McKinney-Vento/);
  });

  it("institution with missing details and unknown situations yield unable_to_determine", () => {
    expect(evaluateHudCategory(base({ currentSituation: "institution" })).value).toBe("unable_to_determine");
    expect(evaluateHudCategory(base({})).value).toBe("unable_to_determine");
    expect(evaluateHudCategory(base({})).status).toBe("unable_to_determine");
  });

  it("institution under 90 days from street stays Category 1 (HC-R2a)", () => {
    const r = evaluateHudCategory(base({ currentSituation: "institution", institutionalStay: "under_90", priorQualifying: "yes" }));
    expect(r.value).toBe("category_1_literal");
    expect(r.status).toBe("determined");
  });

  it("institution 90+ days or entered housed is not literally homeless (HC-R2b)", () => {
    expect(evaluateHudCategory(base({ currentSituation: "institution", institutionalStay: "ninety_plus", fleeingViolence: "no" })).value).toBe("not_hud_homeless");
    expect(evaluateHudCategory(base({ currentSituation: "institution", institutionalStay: "under_90", priorQualifying: "no", fleeingViolence: "no" })).value).toBe("not_hud_homeless");
  });

  it("an institutional stay plus a DV disclosure still reaches Category 4 when the elements hold", () => {
    const r = evaluateHudCategory(base({
      currentSituation: "institution", institutionalStay: "ninety_plus",
      fleeingViolence: "yes", leaveHelp: "yes", ...ELEMENTS_MET
    }));
    expect(r.value).toBe("category_4_safety");
    expect(r.sensitive).toBe(true);
  });
});

/* ---------------------------------------------------------------------------
   THE WHOLE INPUT SPACE, TWICE.

   evaluateHudCategory is a pure function of a finite input, so the proof about
   a change to it is the enumeration rather than a handful of examples. The
   reference below is the behaviour that SHIPPED at v0.68.0, including the
   v0.63.0 fix that made Category 4 reachable from a facility bed (a hospital
   bed, a jail bunk and a treatment bed are none of them a residence, so a
   facility stay answers none of the paragraph's three questions).

   Two claims about the 0.32.0-pilot change, and they are the whole of it:

     1. THE CATEGORY 4 SET ONLY EVER SHRINKS. No input moves INTO Category 4.
        The paragraph is conjunctive and HEAT used to read one element of the
        three, so every move away from Category 4 is a record that does not
        contain what the paragraph requires. Safety routing is untouched: it
        keys on the fleeing answer alone and never on the category.
     2. A MISSING INPUT NEVER PRODUCES A CLEAN NEGATIVE. Every move into
        not_hud_homeless is impossible, and every move OUT of not_hud_homeless
        goes to unable_to_determine.

   Category 1 must still win wherever it applies, because both are homeless and
   Category 1 is the one that can be printed without disclosing that somebody
   is fleeing.
--------------------------------------------------------------------------- */
function shippedAtV068(i: HudCategoryInput): string {
  const cat4 = i.fleeingViolence === "yes" && i.leaveHelp !== "no";
  if (i.currentSituation === "qualifying") return "category_1_literal";
  if (i.currentSituation === "transitional") return "category_1_literal";
  if (i.currentSituation === "institution") {
    if (i.institutionalStay === "under_90" && i.priorQualifying === "yes") return "category_1_literal";
    if (cat4) return "category_4_safety";
    if (i.institutionalStay === "ninety_plus" || i.priorQualifying === "no") return "not_hud_homeless";
    return "unable_to_determine";
  }
  if (cat4) return "category_4_safety";
  if (i.imminentLoss === "yes") return "possible_category_2_imminent";
  if (i.currentSituation === "non_qualifying") return "not_hud_homeless";
  return "unable_to_determine";
}

const SITUATIONS: HudCategoryInput["currentSituation"][] = ["qualifying", "transitional", "institution", "non_qualifying", "unknown"];
const STAYS: HudCategoryInput["institutionalStay"][] = ["under_90", "ninety_plus", "missing"];
const TRIS: Array<"yes" | "no" | "missing"> = ["yes", "no", "missing"];
const LEAVES: HudCategoryInput["leaveHelp"][] = ["yes", "no", "not_sure", "missing"];

function everyInput(): HudCategoryInput[] {
  const out: HudCategoryInput[] = [];
  for (const currentSituation of SITUATIONS)
    for (const institutionalStay of STAYS)
      for (const priorQualifying of TRIS)
        for (const imminentLoss of TRIS)
          for (const fleeingViolence of TRIS)
            for (const leaveHelp of LEAVES)
              for (const otherSafeResidence of TRIS)
                for (const resourcesForOtherHousing of TRIS)
                  for (const doubledUp of [false, true])
                    for (const childrenPresent of [null, false, true])
                      out.push({
                        currentSituation, institutionalStay, priorQualifying, imminentLoss,
                        fleeingViolence, leaveHelp, otherSafeResidence, resourcesForOtherHousing,
                        doubledUp, childrenPresent
                      });
  return out;
}

describe("Category 4 requires all three statutory elements (0.32.0-pilot)", () => {
  const all = everyInput();

  it("the enumeration really is the whole input space", () => {
    expect(all).toHaveLength(5 * 3 * 3 * 3 * 3 * 4 * 3 * 3 * 2 * 3);
    expect(new Set(all.map((i) => JSON.stringify(i))).size).toBe(all.length);
  });

  it("no input moves INTO Category 4: the category can only ever narrow", () => {
    for (const i of all) {
      if (shippedAtV068(i) !== "category_4_safety") {
        expect(evaluateHudCategory(i).value, JSON.stringify(i)).not.toBe("category_4_safety");
      }
    }
  });

  it("Category 4 survives exactly where all three elements are on the record", () => {
    let kept = 0;
    for (const i of all) {
      const now = evaluateHudCategory(i).value;
      const elementsMet = i.otherSafeResidence === "no" && i.resourcesForOtherHousing === "no";
      if (shippedAtV068(i) === "category_4_safety") {
        expect(now === "category_4_safety", JSON.stringify(i)).toBe(elementsMet);
        if (now === "category_4_safety") kept++;
      }
    }
    expect(kept).toBeGreaterThan(0);
  });

  it("a Category 4 that no longer holds becomes unable_to_determine, unless an element was answered NO", () => {
    for (const i of all) {
      if (shippedAtV068(i) !== "category_4_safety") continue;
      const now = evaluateHudCategory(i).value;
      if (now === "category_4_safety") continue;
      const anElementFails = i.otherSafeResidence === "yes" || i.resourcesForOtherHousing === "yes";
      if (anElementFails) {
        // The paragraph does not apply; some other paragraph may. Never a
        // Category 4, and the fall-through result is whatever the record says.
        expect(now, JSON.stringify(i)).not.toBe("category_4_safety");
      } else {
        expect(now, JSON.stringify(i)).toBe("unable_to_determine");
      }
    }
  });

  it("a new clean 'not HUD-homeless' only ever rests on an element answered YES", () => {
    /* One direction of movement is legitimate and it is narrow. Somebody
       fleeing who reports another safe residence AND the means to obtain
       permanent housing does not satisfy 24 CFR 578.3 "homeless" (4), and if
       no other paragraph applies to them either, the honest answer is that no
       category applies right now. What may never happen is that ruling
       arriving on an element nobody answered, which is what the next test
       pins from the other side. */
    for (const i of all) {
      const now = evaluateHudCategory(i).value;
      if (now !== "not_hud_homeless" || shippedAtV068(i) === "not_hud_homeless") continue;
      expect(shippedAtV068(i), JSON.stringify(i)).toBe("category_4_safety");
      expect(i.otherSafeResidence === "yes" || i.resourcesForOtherHousing === "yes", JSON.stringify(i)).toBe(true);
    }
  });

  it("no clean 'not HUD-homeless' rests on a missing element, anywhere in the space", () => {
    for (const i of all) {
      if (evaluateHudCategory(i).value !== "not_hud_homeless") continue;
      /* The two questions that decide whether a person is in Category 2 or
         Category 4 must both be answered before the record may say that no
         category applies. The two Category 4 sub-elements only have to be
         answered when element (i) put the paragraph in play. */
      expect(i.fleeingViolence, JSON.stringify(i)).not.toBe("missing");
      expect(i.imminentLoss === "missing" && i.currentSituation === "non_qualifying", JSON.stringify(i)).toBe(false);
      if (i.fleeingViolence === "yes" && i.leaveHelp !== "no") {
        expect(i.otherSafeResidence === "yes" || i.resourcesForOtherHousing === "yes", JSON.stringify(i)).toBe(true);
      }
    }
  });

  it("every move out of 'not HUD-homeless' goes to unable_to_determine, and only on a missing input", () => {
    for (const i of all) {
      if (shippedAtV068(i) !== "not_hud_homeless") continue;
      const now = evaluateHudCategory(i).value;
      if (now === "not_hud_homeless") continue;
      expect(now, JSON.stringify(i)).toBe("unable_to_determine");
      expect(i.fleeingViolence === "missing" || i.imminentLoss === "missing", JSON.stringify(i)).toBe(true);
    }
  });

  it("Category 1 still wins wherever it applies, so nothing newly discloses that someone is fleeing", () => {
    for (const i of all) {
      const literal = i.currentSituation === "qualifying" || i.currentSituation === "transitional" ||
        (i.currentSituation === "institution" && i.institutionalStay === "under_90" && i.priorQualifying === "yes");
      if (!literal) continue;
      const r = evaluateHudCategory(i);
      expect(r.value, JSON.stringify(i)).toBe("category_1_literal");
      expect(r.sensitive).toBe(false);
    }
  });

  it("every value carries a status, and unable_to_determine always carries the matching one", () => {
    for (const i of all) {
      const r = evaluateHudCategory(i);
      expect(["determined", "provisional", "unable_to_determine"], JSON.stringify(i)).toContain(r.status);
      if (r.value === "unable_to_determine") expect(r.status).toBe("unable_to_determine");
      if (r.value === "possible_category_2_imminent") expect(r.status).toBe("provisional");
    }
  });

  it("a sensitive result is exactly one whose reasoning names the disclosure", () => {
    for (const i of all) {
      const r = evaluateHudCategory(i);
      expect(r.sensitive, JSON.stringify(i)).toBe(r.reasoning.some((x) => x.sensitive === true));
      if (!r.sensitive) {
        expect(r.reasoning.map((x) => x.statement).join(" "), JSON.stringify(i))
          .not.toMatch(/flee|violence|unsafe/i);
      }
    }
  });

  it("one rule id, one statement: HC-R3 reads the same from both call sites", () => {
    const fromFacility = evaluateHudCategory(base({
      currentSituation: "institution", institutionalStay: "ninety_plus",
      fleeingViolence: "yes", leaveHelp: "yes", ...ELEMENTS_MET
    }));
    const fromElsewhere = evaluateHudCategory(base({
      currentSituation: "non_qualifying", fleeingViolence: "yes", leaveHelp: "yes", ...ELEMENTS_MET
    }));
    expect(fromFacility.value).toBe("category_4_safety");
    expect(fromElsewhere.value).toBe("category_4_safety");
    expect(fromFacility.reasoning).toEqual(fromElsewhere.reasoning);
    expect(fromFacility.sensitive).toBe(true);
  });

  it("an explicit “not right now” is still respected inside a facility", () => {
    expect(evaluateHudCategory(base({
      currentSituation: "institution", institutionalStay: "ninety_plus",
      fleeingViolence: "yes", leaveHelp: "no", ...ELEMENTS_MET
    })).value).toBe("not_hud_homeless");
  });
});
