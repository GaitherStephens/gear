import type { DeterminationStatus, HudCategoryResult, HudCategoryValue, RuleRef } from "@heat/output-schema";

/**
 * HUD homeless definition category (24 CFR 576.2 / 578.3 "homeless"):
 *  Category 1: literally homeless (street, emergency shelter, safe haven,
 *              or exiting an institution after a short stay from those).
 *  Category 2: imminently losing housing within 14 days, no subsequent
 *              residence, no resources or support networks to obtain housing.
 *  Category 3: unaccompanied youth / families homeless under other federal
 *              statutes (rarely usable; informational only here).
 *  Category 4: fleeing or attempting to flee domestic violence, WITH the two
 *              further elements the paragraph makes conjunctive.
 *
 * Also notes the EDUCATION definition (McKinney-Vento via ED): children who
 * are doubled up DO count as homeless for school rights even when HUD
 * Category 1 does not apply.
 *
 * Sensitivity: any statement that reveals DV status makes the whole result
 * `sensitive: true`, and `sensitive` means the UI must keep the section OFF
 * the printed page in EVERY view, worker and participant alike.
 * Rules HC-R1..HC-R7. Same policy package versioning as chronicity.
 */

export const HUD_CATEGORY_RULES_VERSION = "24CFR576.2-homeless/r0.2.0";

export type { HudCategoryValue, HudCategoryResult };

export interface HudCategoryInput {
  currentSituation: "qualifying" | "transitional" | "institution" | "non_qualifying" | "unknown";
  institutionalStay: "under_90" | "ninety_plus" | "missing";
  priorQualifying: "yes" | "no" | "missing";
  imminentLoss: "yes" | "no" | "missing";
  fleeingViolence: "yes" | "no" | "missing";
  /** Wanting help to leave, or being unsure, is the "attempting to flee" half
      of Category 4's first element. An explicit "no" ("not right now") is
      respected: the first element is not satisfied, while safety routing and
      supports still fire on fleeingViolence === "yes". Missing keeps the
      element open (never a silent no). */
  leaveHelp: "yes" | "no" | "not_sure" | "missing";
  /* -------------------------------------------------------------------------
     THE OTHER TWO ELEMENTS OF CATEGORY 4, which are not optional.

     24 CFR 578.3 "homeless" (4) reads, conjunctively: "(i) Is fleeing, or is
     attempting to flee, domestic violence...; (ii) Has no other residence; and
     (iii) Lacks the resources or support networks... to obtain other permanent
     housing." Until 0.32.0-pilot HEAT read (i) and asserted (ii) and (iii) in
     the sentence it printed, which is the tool putting words in a regulation's
     mouth about facts nobody had collected.

     (ii) is read from natural_support, the question the diversion path already
     asks: somebody the person could SAFELY stay with tonight is an other
     residence, and a yes there means element (ii) is not satisfied. (iii) is a
     new question on the DV path, safety_other_housing_resources, because
     nothing in the instrument asked it and there was nothing honest to read.

     Both are three-valued, and a missing value never becomes a no. A missing
     element yields unable_to_determine, never Category 4 and never a clean
     ruling that the person is not homeless.
  ------------------------------------------------------------------------- */
  /** natural_support: "yes" means there IS another safe residence tonight. */
  otherSafeResidence: "yes" | "no" | "missing";
  /** safety_other_housing_resources: "yes" means they HAVE the money or the
      people to obtain other permanent housing, so element (iii) is not met. */
  resourcesForOtherHousing: "yes" | "no" | "missing";
  doubledUp: boolean;
  childrenPresent: boolean | null;
}

export function evaluateHudCategory(input: HudCategoryInput): HudCategoryResult {
  const reasoning: RuleRef[] = [];
  const notes: string[] = [];

  /** Every return goes through here, so `sensitive` is derived from what the
      trace actually says rather than set by hand at nine call sites. A result
      is sensitive when ANY statement in it reveals that someone reported
      violence, whatever category the person ends up in. */
  const done = (value: HudCategoryValue, status: DeterminationStatus): HudCategoryResult => ({
    rulesVersion: HUD_CATEGORY_RULES_VERSION,
    notes,
    reasoning,
    status,
    value,
    sensitive: reasoning.some((r) => r.sensitive === true)
  });

  /* CATEGORY 4 DOES NOT DEPEND ON WHERE SOMEONE SLEPT LAST NIGHT.

     A hospital bed, a jail bunk and a treatment bed are none of them a
     residence, so a facility stay does not answer any of the three elements,
     and the paragraph stays available. Until v0.63.0 the facility branch below
     returned before this test was ever reached, so a person who had just said
     they were fleeing violence was told they do not meet a HUD homeless
     category, or that the category could not be determined, on the strength of
     a question about how long they had been in the building. Measured at 30
     sessions per 10,000 in population A and 33 in population B
     (the 2026-09-02 subgroup study on synthetic populations). Category 1 still wins where it applies:
     both are homeless, and Category 1 is the one that can be printed without
     disclosing that someone is fleeing.

     Held as ONE function, not two branches, so the two call sites below return
     the SAME rule references with the same statements. A rule id that means
     two things is a reasoning trace nobody can audit. */
  const fleeingElement = input.fleeingViolence === "yes" && input.leaveHelp !== "no";

  /** Returns a finished result when Category 4 decides the outcome, and null
      when it does not, in which case any note it left stands in the trace. */
  const category4 = (): HudCategoryResult | null => {
    if (!fleeingElement) return null;
    const noOtherResidence = input.otherSafeResidence === "no";
    const lacksResources = input.resourcesForOtherHousing === "no";

    if (noOtherResidence && lacksResources) {
      reasoning.push({
        ruleId: "HC-R3",
        itemIds: ["safety_fleeing_violence", "safety_leave_help", "natural_support", "safety_other_housing_resources"],
        sensitive: true,
        statement:
          "All three elements of 24 CFR 578.3 “homeless” (4) are reported: fleeing or attempting to flee an unsafe situation; no other residence; and no resources or support networks to obtain other permanent housing. Wanting help to leave, or being unsure, is treated as attempting to flee, and so is leaving that question unanswered. An explicit “not right now” is respected. This is a POSSIBLE Category 4 that needs confidential verification through the DV-specific process: self-certification is sufficient and no proof may be demanded (VAWA), and the verification is about recording the category, never about testing the person's word."
      });
      return done("category_4_safety", "determined");
    }

    if (input.otherSafeResidence === "yes" || input.resourcesForOtherHousing === "yes") {
      reasoning.push({
        ruleId: "HC-R3b",
        itemIds: ["safety_fleeing_violence", "natural_support", "safety_other_housing_resources"],
        sensitive: true,
        statement:
          input.otherSafeResidence === "yes"
            ? "Fleeing or attempting to flee was reported, and another safe place to stay was also reported, so element (ii) of 24 CFR 578.3 “homeless” (4) (no other residence) is not met and Category 4 does not apply on these answers. Safety routing and supports are unchanged: they never depended on the category."
            : "Fleeing or attempting to flee was reported, and the resources or support networks to obtain other permanent housing were also reported, so element (iii) of 24 CFR 578.3 “homeless” (4) is not met and Category 4 does not apply on these answers. Safety routing and supports are unchanged: they never depended on the category."
      });
      return null;
    }

    const missing = [
      ...(input.otherSafeResidence === "missing" ? ["whether there is another safe place to stay (natural_support)"] : []),
      ...(input.resourcesForOtherHousing === "missing" ? ["whether there are resources or people who could obtain other permanent housing (safety_other_housing_resources)"] : [])
    ];
    reasoning.push({
      ruleId: "HC-R3a",
      itemIds: ["safety_fleeing_violence", "natural_support", "safety_other_housing_resources"],
      sensitive: true,
      statement:
        `Fleeing or attempting to flee was reported, which is element (i) of 24 CFR 578.3 “homeless” (4). The paragraph is conjunctive and ${missing.join(" and ")} is not on the record, so the category cannot be determined. It is not recorded as Category 4 on an element nobody answered, and a missing answer is never read as an absence: safety routing and supports continue either way.`
    });
    return done("unable_to_determine", "unable_to_determine");
  };

  // Education-definition note applies regardless of the HUD outcome.
  if (input.doubledUp && input.childrenPresent === true) {
    notes.push(
      "The children likely count as homeless under the education definition (McKinney-Vento): school enrollment, transportation, and liaison rights apply even where HUD Category 1 does not."
    );
  }

  if (input.currentSituation === "qualifying") {
    reasoning.push({
      ruleId: "HC-R1",
      itemIds: ["living_situation"],
      statement: "Currently on the street or in emergency shelter: Category 1, literally homeless."
    });
    return done("category_1_literal", "determined");
  }

  /* 24 CFR 578.3 "homeless" (1)(ii) covers "a publicly or privately operated
     shelter designated to provide temporary living arrangements (including
     congregate shelters, transitional housing, and hotels and motels paid for
     by charitable organizations...)". Transitional housing is named in the
     regulation, so it is Category 1 here and nothing about that is close.
     Its own rule id, not HC-R1, because the chronicity engine reaches the
     OPPOSITE conclusion about the same answer (CH-R8b) and a reader auditing
     the two traces has to be able to see that both were deliberate. */
  if (input.currentSituation === "transitional") {
    reasoning.push({
      ruleId: "HC-R1b",
      itemIds: ["living_situation"],
      statement:
        "Currently in a transitional housing program: Category 1, literally homeless (24 CFR 578.3 names transitional housing in the homeless definition). Separately, transitional housing time does not count toward chronic homelessness, and entering it ends an earlier street or shelter period."
    });
    return done("category_1_literal", "determined");
  }

  if (input.currentSituation === "institution") {
    if (input.institutionalStay === "under_90" && input.priorQualifying === "yes") {
      reasoning.push({
        ruleId: "HC-R2a",
        itemIds: ["inst_stay_length", "inst_prior_situation"],
        statement:
          "In a facility under 90 days after being literally homeless at entry: still Category 1, literally homeless."
      });
      return done("category_1_literal", "determined");
    }
    /* Not Category 1 through this stay. Before ruling the person out of the
       definition entirely, ask the question that does not depend on the stay. */
    const c4 = category4();
    if (c4 !== null) return c4;
    if (input.institutionalStay === "ninety_plus" || input.priorQualifying === "no") {
      /* A category is not ruled out on an answer nobody gave. Where the safety
         question was declined, unknown, or never asked, Category 4 was never
         actually tested, and printing "does not meet a HUD homeless category"
         would be the record turning a person's silence into a finding. */
      if (input.fleeingViolence === "missing") {
        reasoning.push({
          ruleId: "HC-R6",
          itemIds: ["safety_fleeing_violence", "inst_stay_length", "inst_prior_situation"],
          statement:
            "Category 1 does not apply through this facility stay, and the safety question that decides Category 4 was not answered (declined, not known, or not asked). Declining is never recorded as an absence, so the category cannot be determined on this record. Ask again when it is safe to; nothing about the record changes if it is never answered."
        });
        return done("unable_to_determine", "unable_to_determine");
      }
      reasoning.push({
        ruleId: "HC-R2b",
        itemIds: ["inst_stay_length", "inst_prior_situation"],
        statement:
          input.institutionalStay === "ninety_plus"
            ? "An institutional stay of 90 days or more does not preserve literal homelessness. Reassess at discharge."
            : "They entered the facility from a housed situation, so Category 1 does not apply through this stay."
      });
      return done("not_hud_homeless", "determined");
    }
    reasoning.push({
      ruleId: "HC-R2",
      itemIds: ["inst_stay_length", "inst_prior_situation"],
      statement:
        "Currently in an institutional setting; the stay length or prior situation is missing, so the category cannot be determined."
    });
    return done("unable_to_determine", "unable_to_determine");
  }

  const c4 = category4();
  if (c4 !== null) return c4;

  if (input.imminentLoss === "yes") {
    reasoning.push({
      ruleId: "HC-R4",
      itemIds: ["imminent_housing_loss"],
      statement:
        "Housing loss within 14 days was reported: possibly Category 2. Verify the two remaining conditions: no subsequent residence identified, and no resources or support networks to obtain other permanent housing."
    });
    /* Provisional, not determined: the sentence itself names two conditions
       nobody has verified, and a status of "determined" beside it would be the
       record disagreeing with its own reasoning. */
    return done("possible_category_2_imminent", "provisional");
  }

  if (input.currentSituation === "non_qualifying") {
    /* THE AFFIRMATIVE SENTENCE NEEDS AFFIRMATIVE ANSWERS.
       "Does not meet a HUD homeless category right now" is a claim about two
       categories this person could still be in. It may only be made when both
       questions were actually answered. */
    const unanswered = [
      ...(input.fleeingViolence === "missing" ? ["the safety question that decides Category 4"] : []),
      ...(input.imminentLoss === "missing" ? ["the question about losing housing within 14 days, which decides Category 2"] : [])
    ];
    if (unanswered.length > 0) {
      reasoning.push({
        ruleId: "HC-R6",
        itemIds: ["living_situation", "safety_fleeing_violence", "imminent_housing_loss"],
        statement:
          `They are housed or staying with others tonight, so Category 1 does not apply. ${unanswered.join(" and ")} ${unanswered.length > 1 ? "were" : "was"} not answered (declined, not known, or not asked), so the record cannot say that no HUD homeless category applies. Declining is never recorded as an absence and never reduces access, referral, eligibility review, or prioritization.`
      });
      return done("unable_to_determine", "unable_to_determine");
    }
    reasoning.push({
      ruleId: "HC-R5",
      itemIds: ["living_situation"],
      statement:
        "Currently housed or staying with others without imminent loss reported: does not meet a HUD homeless category right now."
    });
    return done("not_hud_homeless", "determined");
  }

  reasoning.push({
    ruleId: "HC-R7",
    itemIds: ["living_situation"],
    statement: "Current living situation was not answered clearly enough to determine a HUD category."
  });
  return done("unable_to_determine", "unable_to_determine");
}
