import { CORE, SHELTER_EQUIVALENT_SITUATIONS, isUnderNinetyDayStay, type InstrumentSpec } from "@heat/instrument-schema";
import type { RuleRef, SupportNeedResult } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, isMissing, answeredNumber, answeredBoundedNumber, answeredEquals, answeredValue } from "./answers.js";

/**
 * Housing Support Need, CONSTRUCT v2 (mortality-anchored, rule-based).
 *
 * Design (Gaither's ratified purpose): vulnerability = mortality risk. The band
 * is derived from named rules over event-history binaries and exposure facts,
 * never from an arithmetic total. Evidence anchors (conceptual, encoded as
 * rules, not scores):
 *  - Hwang 1998 (JAMA): cold-injury history strongly associated with mortality
 *    (OR ~8); overdose and suicide-attempt event history likewise elevated.
 *  - Roncarati 2018 (JAMA Int Med): Boston unsheltered cohort, all-cause SMR 9.8 vs
 *    Massachusetts adults and 2.7 vs a sheltered cohort (see SN-R5 below).
 *  - LA CESTTRR: binaries outperform counts; VI-SPDAT AUC 0.54 cautionary.
 * Equity rules (HUD CE Equity Initiative): income and employment are EXCLUDED
 * from this construct, they are program-fit facts (RRH discussion), not
 * vulnerability, and carry differential-disclosure bias. Missing or declined
 * answers never lower a band; they degrade status (provisional/indeterminate).
 * A mortality-event binary MAY set a high floor by itself; that intentionally
 * replaces the old no-cliff placeholder comment, because the event IS the
 * evidence (binaries beat counts). Sensitive reasoning statements carry
 * sensitive:true and are never printed. Rules SN-R1..SN-R11 (SN-R11 is the heat counterpart of the cold-injury rule, added 2026-08-01 from an owner flag). Validation still
 * pending; band names are workflow language, never deservingness.
 */

const BAND_ORDER = ["lower", "moderate", "high", "very_high"] as const;
type Band = (typeof BAND_ORDER)[number];

const DECIDING_ITEMS = [
  CORE.healthColdInjury,
  CORE.healthHeatInjury,
  CORE.healthOverdoseYear,
  CORE.healthSuicideAttemptYear,
  CORE.livingSituation,
  CORE.monthsHomeless3yr,
  CORE.ageCategory,
  CORE.functionalSupportNeed,
  CORE.crisisContacts12mo,
  CORE.naturalSupport,
  CORE.housingTrajectory
] as const;

const INDETERMINATE_THRESHOLD = 4;

/** Defaults if the instrument does not carry thresholds; rationale for each
    value (and the nearby alternatives considered) in docs/SUPPORT_NEED_RULES.md. */
const DEFAULT_THRESHOLDS = { crisisContactsHigh: 4, monthsLongExposure: 12, monthsModerate: 6 };

export function evaluateHousingSupportNeed(
  input: AssessmentInput,
  instrument: InstrumentSpec
): SupportNeedResult {
  const T = instrument.supportNeedThresholds ?? DEFAULT_THRESHOLDS;
  const reasoning: RuleRef[] = [];
  const missing: string[] = [];
  for (const id of DECIDING_ITEMS) {
    if (isMissing(getAnswer(input, id))) missing.push(id);
  }

  const st: { band: Band } = { band: "lower" };
  const raise = (to: Band, ref: RuleRef) => {
    reasoning.push(ref);
    if (BAND_ORDER.indexOf(to) > BAND_ORDER.indexOf(st.band)) st.band = to;
  };

  const yes = (id: string) => answeredEquals(getAnswer(input, id), "yes");
  /* THE 3-YEAR TOTAL IS READ THROUGH THE ONE READER OF A BOUND (v0.105.4).
     "More than a year, I am not sure how many months" is an answered state
     whose value is a phrase, and the instrument says every rule that reads the
     total reads 13 from it, the bottom of the range. Until v0.105.4 this line
     used answeredNumber(), which returns nothing for a phrase, so SN-R4, SN-R5
     and SN-R9 never saw the months: a person who had slept outside for over a
     year came out Standard where a typed 13 came out Intensive, and the page
     still said "Answers complete: yes". The chronicity engine, the condition
     evaluator and the cross-checks already read it this way. The floor is read
     as a floor and nothing more: a threshold above 13 is not met by it.
     boundedParity.test.ts holds the named answer to a typed 13 on every
     profile the suite has. */
  const months = answeredBoundedNumber(CORE.monthsHomeless3yr, getAnswer(input, CORE.monthsHomeless3yr)).value;
  const crisis = answeredNumber(getAnswer(input, CORE.crisisContacts12mo));
  const unsheltered = answeredEquals(getAnswer(input, CORE.livingSituation), "unsheltered");
  /* Emergency shelter and the two answers 578.3 "homeless" (1)(ii) folds into
     the shelter paragraph: a safe haven, and a motel or hotel paid for by a
     program or a charity. */
  const inShelter = (SHELTER_EQUIVALENT_SITUATIONS as readonly string[]).some((v) =>
    answeredEquals(getAnswer(input, CORE.livingSituation), v));
  /* -------------------------------------------------------------------------
     WHO IS HOMELESS TONIGHT FOR THE PURPOSES OF THE AGE RULE (IR-37).

     SN-R6 is written about being old while homeless, and until 0.30.0-pilot it
     could only see two of the answers that mean homeless. The 2026-09-02
     subgroup gap study measured the consequence: 126 sessions per 10,000 in
     population A and 58 in population B came back HUD Category 1, literally
     homeless, aged 60 or older, and fired no age rule. The person was inside
     the definition and outside the rule written for their age.

     So the predicate is now HEAT's own reading of Category 1, which is the
     reading the HUD-category engine already ships: the street, an emergency
     shelter or its equivalents, a transitional housing program (578.3 (1)(ii)),
     and a facility stay of under 90 days entered from a qualifying situation
     (578.3 (1)(iii), which is HC-R2a here).

     WHAT IS DELIBERATELY NOT EXTENDED. SN-R4 and SN-R5 read `unsheltered`
     alone, and they still do. Their anchor is exposure (Roncarati 2018 measured
     an unsheltered cohort), and `inst_prior_situation` records "street OR
     shelter" before the stay, so a facility record cannot establish that this
     person was the unsheltered one. Widening an exposure rule to people whose
     exposure is not established would make every later validation of that band
     inherit a looser definition than the one it was measured on. IR-37 stays
     open for that half, with the item that would settle it named there.
  ------------------------------------------------------------------------- */
  const inFacilityStillCategory1 =
    answeredEquals(getAnswer(input, CORE.livingSituation), "institution") &&
    isUnderNinetyDayStay(answeredValue(getAnswer(input, "inst_stay_length"))) &&
    answeredEquals(getAnswer(input, "inst_prior_situation"), "yes");
  const literallyHomelessNow =
    unsheltered || inShelter ||
    answeredEquals(getAnswer(input, CORE.livingSituation), "transitional_housing") ||
    inFacilityStillCategory1;

  // Mortality-event history: each binary independently sets a floor of "high".
  const mortalityEvent =
    yes(CORE.healthColdInjury) || yes(CORE.healthHeatInjury) ||
    yes(CORE.healthOverdoseYear) || yes(CORE.healthSuicideAttemptYear);
  if (yes(CORE.healthColdInjury)) {
    raise("high", {
      ruleId: "SN-R1",
      itemIds: [CORE.healthColdInjury],
      statement:
        "A past cold injury needing medical care is among the strongest known markers of mortality risk while homeless.",
      sensitive: true
    });
  }
  if (yes(CORE.healthHeatInjury)) {
    raise("high", {
      ruleId: "SN-R11",
      itemIds: [CORE.healthHeatInjury],
      statement:
        "A past heat illness or heavy smoke that needed medical care, like a past cold injury, marks the danger of exposure without housing.",
      sensitive: true
    });
  }
  if (yes(CORE.healthOverdoseYear)) {
    raise("high", {
      ruleId: "SN-R2",
      itemIds: [CORE.healthOverdoseYear],
      statement:
        "A drug- or alcohol-related emergency in the past year marks elevated mortality risk. This raises support, never a barrier.",
      sensitive: true
    });
  }
  if (yes(CORE.healthSuicideAttemptYear)) {
    raise("high", {
      ruleId: "SN-R3",
      itemIds: [CORE.healthSuicideAttemptYear],
      statement:
        "A suicide attempt in the past year marks elevated mortality risk. This raises support, never a barrier.",
      sensitive: true
    });
  }

  // Compounding exposure: a mortality event plus unsheltered status or a year
  // of homelessness is the highest-risk profile short of an active emergency.
  if (mortalityEvent && (unsheltered || (months !== null && months >= T.monthsLongExposure))) {
    raise("very_high", {
      ruleId: "SN-R4",
      itemIds: [CORE.livingSituation, CORE.monthsHomeless3yr],
      statement:
        "A serious health event combined with unsheltered time or a year without housing is the highest-risk profile; intensive stabilization planning applies.",
      sensitive: true
    });
  }

  /* Long unsheltered exposure alone. The evidence is Roncarati et al. 2018
     (JAMA Intern Med 178(9):1242-1248, PMC6142967): 445 adults sleeping
     outside in Boston, street-team patients, followed 2000-2009, all-cause
     SMR 9.8 (95% CI 8.2-11.5) against the Massachusetts adult population and
     2.7 against a sheltered Boston cohort. The study did not test a 12-month
     line; that threshold is HEAT's own, matched to the chronicity boundary.
     Until v0.99.0 the statement said "roughly ten times the mortality of
     housed peers" for anyone past the threshold, which claimed more than the
     study measured, in a population it did not study (outside review
     2026-10, finding 12). Same rule, same band; the sentence says what was
     found and in whom. */
  if (unsheltered && months !== null && months >= T.monthsLongExposure) {
    raise("very_high", {
      ruleId: "SN-R5",
      itemIds: [CORE.livingSituation, CORE.monthsHomeless3yr],
      statement:
        `Living unsheltered with ${T.monthsLongExposure} or more months homeless in three years marks a high risk of death. ` +
        "A Boston study followed 445 adults who slept outside, from 2000 to 2009. " +
        "Their death rate, adjusted for age, was about 10 times that of Massachusetts adults."
    });
  }

  // Older age while currently homeless. The threshold is 60, and the item
  // carries two bands above it (60-61 and 62 or older) because communities
  // fund against a 62 cutoff; the rule reads age 60+, never the funding line.
  const ageAnswer = getAnswer(input, CORE.ageCategory);
  const age60Plus = answeredEquals(ageAnswer, "60_61") || answeredEquals(ageAnswer, "62_plus");
  if (age60Plus && literallyHomelessNow) {
    raise("high", {
      ruleId: "SN-R6",
      itemIds: [CORE.ageCategory, CORE.livingSituation],
      statement: "Age 60 or older while homeless carries sharply elevated health risk."
    });
  }

  // Ongoing in-home support need.
  if (yes(CORE.functionalSupportNeed)) {
    raise("high", {
      ruleId: "SN-R7",
      itemIds: [CORE.functionalSupportNeed],
      statement:
        "Regular help would be needed to keep housing; high service coordination is the honest starting point. This plans support and never limits housing choice: independent housing with supports remains the default."
    });
  }

  // Heavy crisis-system utilization.
  if (crisis !== null && crisis >= T.crisisContactsHigh) {
    raise("high", {
      ruleId: "SN-R8",
      itemIds: [CORE.crisisContacts12mo],
      statement: `${T.crisisContactsHigh} or more emergency room visits in 12 months indicates unmet needs the crisis system is absorbing.`
    });
  }

  // Moderate signals: sustained homelessness, some crisis use, institutional
  // exit, or no safe support tonight.
  if (
    (months !== null && months >= T.monthsModerate) ||
    (crisis !== null && crisis >= 1) ||
    answeredEquals(getAnswer(input, CORE.housingTrajectory), "institutional_discharge") ||
    answeredEquals(getAnswer(input, CORE.naturalSupport), "no")
  ) {
    raise("moderate", {
      ruleId: "SN-R9",
      itemIds: [CORE.monthsHomeless3yr, CORE.crisisContacts12mo, CORE.housingTrajectory, CORE.naturalSupport],
      statement:
        "Sustained homelessness, a recent emergency room visit, an institutional exit, or no safe support indicates enhanced support planning."
    });
  }

  if (missing.length >= INDETERMINATE_THRESHOLD && st.band !== "very_high") {
    reasoning.push({
      ruleId: "SN-R10",
      itemIds: missing,
      statement: "Too many contributing items are missing for a stable determination. Nothing missing counts against anyone."
    });
    /* -----------------------------------------------------------------------
       SN-R10f: THE FLOOR THE ANSWERED FACTS ALREADY REACHED (IR-48).

       Additive, and additive in the strict sense: the band above is unchanged,
       the status is unchanged, the reasoning is unchanged, and no rule in this
       package or any other reads the key this writes. It exists because
       "indeterminate" was being read as "nothing is known", when on a third of
       the records that produce it the rules had already established a floor
       the worker could act on.

       Emitted ONLY when an elevating rule fired. "At least lower" is not a
       statement about anybody: `lower` is what a record with no elevating
       finding produces, so reporting it as a floor would turn the absence of
       findings into a finding. And it is emitted WITH the missing-item list,
       in one object, because a floor separated from its incompleteness is a
       band, and a band is one step from a rank.
    ----------------------------------------------------------------------- */
    const floor: SupportNeedResult["indeterminateFloor"] =
      st.band === "lower" ? undefined : { band: st.band, missingItems: missing };
    return {
      construct: "housing_support_need",
      status: "unable_to_determine",
      value: "indeterminate",
      affectedByMissingItems: missing,
      reasoning,
      ...(floor === undefined ? {} : { indeterminateFloor: floor })
    };
  }

  if (reasoning.length === 0) {
    reasoning.push({
      // SN-R12, not SN-R10. SN-R10 is the INDETERMINATE rule 20 lines
      // above ("too many contributing items are missing"), and the
      // published table in docs/SUPPORT_NEED_RULES.md documents it as
      // exactly that. This is the opposite determination: every rule was
      // evaluated and none fired. Sharing an id made the reasoning trace
      // unauditable, since a reader looking up SN-R10 in the table would
      // be told a record was indeterminate when it was a clean baseline.
      ruleId: "SN-R12",
      itemIds: [...DECIDING_ITEMS],
      statement: `No elevating rule fired on the entered information; standard support planning (instrument ${instrument.instrumentVersion}, status ${instrument.status}).`
    });
  }

  return {
    construct: "housing_support_need",
    status: missing.length > 0 ? "provisional" : "determined",
    value: st.band,
    affectedByMissingItems: missing,
    reasoning
  };
}
