import type { ChronicityResult, Contradiction, RuleRef } from "@heat/output-schema";

/**
 * Chronicity engine SKELETON (M1). Separate policy rules package by design:
 * no dependency on the assessment engine; takes plain extracted input.
 * Encodes 24 CFR 578.3 top-level pathways only. M2 replaces this with
 * decision tables + a 100+ scenario corpus (institutional stays, breaks,
 * household rules) reviewed by CE/HMIS experts.
 *
 * Invariants (final, not placeholder):
 * - never silently reconciles contradictory answers;
 * - easy-arithmetic contradictions -> reconcile_in_session; fuzzy -> documentation_follow_up;
 * - returns unable_to_determine when required inputs are missing;
 * - duration clearly not met rules OUT regardless of disability status;
 * - a preliminary determination NEVER replaces recipient documentation procedures;
 * - stamps the governing rules version;
 * - pure: no clock reads, asOf is an input.
 */

export const CHRONICITY_RULES_VERSION = "24CFR578.3-2016.01.15/r0.5.0";

export * from "./hudCategory.js";

export interface ChronicityInput {
  /** Distilled disabling-condition answer. "missing" covers declined/unknown/not_asked. */
  disablingCondition: "yes" | "no" | "missing";
  /** Whether the disabling-condition question was put at all: true for an
      answer, a decline or an "I do not know"; false when it was never asked
      (the chronicity module did not open, so the thresholds were not reached).
      It tells "missing because declined" from "missing because never asked",
      which disablingCondition cannot. Read for ONE thing, whether the
      disability documentation line belongs on the checklist (decision D-200).
      Optional so a caller that has never heard of it reads the old behavior:
      absent means asked, and the line stays. */
  disablingConditionAsked?: boolean | undefined;
  /** Current living situation, distilled for 578.3 qualification:
      "qualifying" = street / emergency shelter / safe haven / a motel or hotel
      paid for by a program or charity (578.3 "homeless" (1)(ii) treats the
      paid motel as shelter, and the chronic definition at (1)(i) names the
      safe haven directly);
      "transitional" = a transitional housing program. Category 1 homeless
      under (1)(ii), and deliberately OUTSIDE the chronic definition at (1)(i),
      which reads street, safe haven and emergency shelter only: the time does
      not count toward the twelve months and moving in ends the period rather
      than continuing it. Held as its own value because it means Category 1 to
      the HUD-category engine and not-qualifying to this one, and a single
      value that means opposite things to two engines is unauditable;
      "institution" = jail, hospital, treatment (24 CFR 578.3(2): qualifies only
      if under 90 days AND criteria were met before entry, details not yet
      collected, so this yields unable_to_determine);
      "non_qualifying" = doubled up, own housing, other housed situations;
      "unknown" = not answered or ambiguous. */
  currentSituation: "qualifying" | "transitional" | "institution" | "non_qualifying" | "unknown";
  /** For current institutional stays only (module-collected): whether the stay
      is under the regulation's 90-day line. Distilled from the stay-length
      bands, so the engine never has to know what the bands are called. */
  institutionalStay: "under_90" | "ninety_plus" | "missing";
  /** Whole months of the CURRENT facility stay that 24 CFR 578.3 "chronically
      homeless" (1)(ii) allows into the 12-month total, or null when the length
      is not on the record (declined, unknown, not asked, or a stay of 90 days
      or more, which earns no credit at all). Always the band's LOWER bound: an
      approximation that opens a pathway may only ever round down. */
  institutionalStayMonths: number | null;
  /** Situation immediately before entering the institution. */
  priorQualifying: "yes" | "no" | "missing";
  /** Approximate start of current episode, "YYYY-MM", or null if missing. */
  episodeStartMonth: string | null;
  /** Occasions homeless in past 3 years, or null if missing. */
  occasions: number | null;
  /** Cumulative months homeless in past 3 years, or null if missing.
      When cumulativeMonthsBound is "at_least" this is the FLOOR of an
      interval, never a reported total: see below. */
  cumulativeMonths: number | null;
  /* -------------------------------------------------------------------------
     WHETHER THE TOTAL IS A POINT OR A FLOOR (0.36.0-pilot, IR-46).

     "exact"     the number is the answer. Everything before this field
                 existed behaved this way and still does; the field is
                 optional for that reason, and an omitted value means exact.
     "at_least"  the number is the BOTTOM of an interval whose top is not on
                 the record. Two answers produce it: 3.917 Field 5 code 113,
                 "more than 12 months", which is 13 to 36; and the person's
                 own "More than a year, I am not sure how many months".

     The pathway rules read the floor exactly as they read a point, which is
     conservative by construction: a floor that clears the 12-month criterion
     clears it for every value the interval can hold, and a floor that does not
     clear it cannot rule anyone out on its own, because CH-R7 needs the whole
     duration picture. The ONE rule that has to know the difference is CH-R1,
     which compares this figure against the months implied by the episode date
     and, before IR-46, read a floor as a claim.
  ------------------------------------------------------------------------- */
  cumulativeMonthsBound?: "exact" | "at_least" | undefined;
  /** Item IDs that were declined/unknown/not_asked, for missingness reporting. */
  missingItems: string[];
}

/** Documentation checklist with the real recordkeeping thresholds
    (24 CFR 578.103(a)(4) as added by 80 FR 75791). */
/* THE DISABILITY LINE. The instrument deliberately asks nothing diagnostic
   (CPD-17-01 forbids requiring a diagnosis at assessment), so a yes to
   disabling_condition is a REPORT and never a finding that McKinney-Vento
   401(10) (42 U.S.C. 11360(10)) is satisfied. Any determination resting on that
   yes still needs this documentation. The three statutory pathways the file
   can establish are worker-facing guidance and are written where the worker
   reads the checklist (apps/web/src/app.ts, the Documentation needed card);
   they are not folded into this string, which every consumer of the payload
   has been reading unchanged.

   WHEN IT IS ON THE LIST (decision D-200, 2026-12-07, from feedback flag 581).
   It was unconditional until then, so the checklist named disability papers
   for people who were never asked about a condition, and the page read as if
   one had been reported. It is now on the list when a long-lasting condition
   was reported, or when the question was put at all (the chronicity module
   opens only when the time without housing reaches the chronic thresholds, or
   when the answers that would rule them out are missing). Never asked, never
   listed. See disabilityDocumentationApplies below. */
export const DISABILITY_DOCUMENTATION_LINE =
  "Disability documentation per 24 CFR 578.3 homeless-individual-with-a-disability definition";

/** Whether the disability documentation line belongs on this checklist
    (decision D-200). A reported yes always puts it there; so does a question
    that was put and answered no, declined or not known, because the chronic
    rules were close enough to need it. A question never asked does not. */
export function disabilityDocumentationApplies(
  input: Pick<ChronicityInput, "disablingCondition" | "disablingConditionAsked">
): boolean {
  return input.disablingCondition === "yes" || input.disablingConditionAsked !== false;
}

const BASE_CHECKLIST = [
  DISABILITY_DOCUMENTATION_LINE,
  "Homelessness history evidence in the required order: third-party documentation (HMIS or comparable, outreach worker written observation, provider referral) first, intake worker observation second, self-certification last (24 CFR 578.103(a)(4))",
  "Self-certification may cover at most 3 of the 12 months for most households (at least 9 months third-party for 75% of a project's households in an operating year); breaks between occasions may be fully self-reported",
  "Records of institutional stays: fewer than 90 days with street/shelter immediately before entry counts toward the 12-month total and is not a break; 90 days or more is a break with no credit"
];

/* ---------------------------------------------------------------------------
   THE LARGEST CREDIT ANY UNDER-90-DAY BAND CAN AWARD.

   Declared here rather than imported, because this package deliberately has no
   dependency on the instrument schema (policy isolation: the rules read plain
   extracted input and nothing else). It is the same number as
   MAX_INSTITUTIONAL_CREDIT_MONTHS in @heat/instrument-schema, and
   packages/test-scenarios/src/institutionalMonths.test.ts asserts the two are
   equal, so the duplication is checked rather than trusted.

   It is read for ONE question, and only that one: when the record does not say
   how long a facility stay has been, could the missing months have changed the
   determination? If they could, the answer is "unable to determine" and the
   missing item is named. If they could not, a clean ruling is still honest. */
const MAX_INSTITUTIONAL_CREDIT_MONTHS = 2;

/** The 3-year window, in months. A total may never exceed it. */
const WINDOW_MONTHS = 36;

export function evaluateChronicity(input: ChronicityInput, asOf: string): ChronicityResult {
  const reasoning: RuleRef[] = [];
  const contradictions: Contradiction[] = [];

  const continuous = monthsBetween(input.episodeStartMonth, asOf);
  /* This record's own checklist: the base lines, less the disability line
     when the question was never put (D-200). Every return below reads it. */
  const checklist = disabilityDocumentationApplies(input)
    ? BASE_CHECKLIST
    : BASE_CHECKLIST.filter((d) => d !== DISABILITY_DOCUMENTATION_LINE);

  /* -------------------------------------------------------------------------
     INSTITUTIONAL TIME, 24 CFR 578.3 "chronically homeless" (1)(ii).

     "...including any time living or residing in an institutional care
     facility for fewer than 90 days, as long as the individual was living or
     residing in a place not meant for human habitation, a safe haven, or an
     emergency shelter immediately before entering the institutional care
     facility." The clause has TWO halves and until 0.32.0-pilot HEAT
     implemented one of them: a stay of fewer than 90 days did not BREAK the
     episode, and the time in it was never INCLUDED in the total, because the
     instrument asked whether the stay was under 90 days and never asked how
     long it actually was. A person eleven months out with a two-month hospital
     stay entered from the street came back as not meeting a definition they
     met, and no line of the record said why.

     WHICH FIGURE GETS THE CREDIT, and why not both. The continuous figure is
     elapsed months since the episode date, and the instrument tells the person
     that a facility stay under 90 days does not restart the period, so that
     figure ALREADY spans the stay: adding the months again would count them
     twice. The person's own 3-year total is the figure that does not include
     them, because the three history questions ask about street, shelter and
     safe-haven time by name. So the credit lands on the cumulative figure, and
     the ordinary consequence is that the two figures stop disagreeing, which
     is the same defect seen from the other side (CH-R1b below).

     WHEN THE CREDIT APPLIES. Only when the regulation's own condition is met:
     the stay is under 90 days AND the person was on the street, in a safe
     haven or in an emergency shelter immediately before entering. A stay of 90
     days or more is a break with no credit (80 FR 75791 p.75802). Entry from a
     housed situation is not a continuation at all.

     WHEN IT IS UNAVAILABLE, nothing is guessed. The credit is the band's LOWER
     bound, so an approximation can only ever round against the pathway; and
     where the band is not on the record at all, the engine asks whether the
     missing months could have changed the answer and returns "unable to
     determine" when they could, rather than proceeding on the lower figure.
  ------------------------------------------------------------------------- */
  const inInstitution = input.currentSituation === "institution";
  const stayQualifies =
    inInstitution && input.institutionalStay === "under_90" && input.priorQualifying === "yes";
  const stayExcluded =
    inInstitution &&
    (input.institutionalStay === "ninety_plus" ||
      (input.institutionalStay === "under_90" && input.priorQualifying === "no"));
  const credit = stayQualifies ? input.institutionalStayMonths : null;
  const institutionalTime: ChronicityResult["arithmetic"]["institutionalTime"] =
    !inInstitution ? "not_applicable"
      : stayExcluded ? "excluded"
        : stayQualifies && credit !== null ? "included"
          : "unavailable";
  const institutionalMonthsCounted = institutionalTime === "included" ? credit : null;
  /* The total the pathway rules read. Capped at the window: three years is
     three years, and a stay that straddles the boundary cannot push a 3-year
     total past 36 months. */
  const cumulativeForPathway =
    input.cumulativeMonths === null
      ? null
      : Math.min(WINDOW_MONTHS, input.cumulativeMonths + (institutionalMonthsCounted ?? 0));
  /* A floor plus qualifying institutional months is still a floor: adding a
     known quantity to the bottom of an interval moves the bottom and says
     nothing about the top, which stays the edge of the window. */
  const cumulativeIsFloor = input.cumulativeMonthsBound === "at_least";
  const cumulativeUpperBound =
    cumulativeForPathway === null ? null : cumulativeIsFloor ? WINDOW_MONTHS : cumulativeForPathway;

  /* -------------------------------------------------------------------------
     CH-R1: THE CONTRADICTION GATE, AND THE BAND INSIDE IT (0.30.0-pilot, IR-36).

     The gate compares two answers about the same three years: the months
     implied by the episode date, capped at 36 because the window is three
     years wide, and the person's own cumulative estimate WITH any qualifying
     institutional time already added (0.32.0-pilot: comparing a figure that
     spans the facility stay against one that does not was manufacturing a
     conflict out of the regulation's own arithmetic). A real disagreement
     between them is not something this engine may silently reconcile, so it
     ends the session with no determination at all.

     What the subgroup gap study of 2026-09-02 measured is that the gate was
     also catching arithmetic that is not a disagreement. 132 profiles per
     10,000 in population A and 178 in population B were chronic on a COMPLETE
     record, every answer present, and came back unable to determine for this
     reason alone. In 114 of the 132 the two numbers were 2 to 4 months apart,
     and 25 sat inside a saturated window, where the person has been homeless
     longer than three years and 36 is a ceiling rather than a claim.

     THE BAND, pre-registered here and in docs/CHRONICITY_RULES.md before any
     pilot data exists. Two cases are soft. Everything else still voids the
     determination exactly as before.

       (a) RECALL BAND. The two figures are 3 months or less apart.
       (b) SATURATED WINDOW. The first figure is the 36-month ceiling AND the
           person's own estimate is itself 12 months or more, so the two answers
           agree about every threshold the rule actually reads and disagree only
           about a number neither of them uses. "Longer than three years" and
           "about 30 of the past 36 months" are two true statements about one
           life. A saturated window with an estimate BELOW 12 months is not this
           case and stays hard: 36 against 6 is a disagreement about the
           criterion itself, and corpus row x01 pins it.

     A soft conflict is recorded as an "answers conflict" note on the record and
     the determination PROCEEDS on the LOWER of the two figures, which is always
     the person's own estimate.

     WHAT A SOFT CONFLICT MAY NEVER DO (0.32.0-pilot, CH-R1c). It may never
     produce a definite negative. A tolerance is a statement that the engine
     does not know which of two numbers is right; collapsing to the lower one
     and then ruling the person out on it turns "we are not sure" into "no",
     which is the one conversion this whole rule exists to prevent. So when the
     lower figure fails a threshold the higher figure passes, the answer is
     "unable to determine" with the conflict named, and the worker reconciles
     two numbers instead of reading a determination neither of them supports.

     WHY 3 MONTHS. It is derived from the arithmetic rather than chosen for
     effect. The instrument asks for an approximate month ("An estimate is
     fine"), so the episode date alone carries up to one month of rounding at
     each end; a partial month counts as a whole month in the cumulative answer
     (HMIS Data Standards 3.917), which can add another; and the two answers are
     collected on different screens about different quantities. Two months is
     therefore inside the instrument's own stated precision and the third is the
     tolerance for it. The previous value of one month was the rounding of a
     single date and never covered the pair.

     WHY THE CEILING IS ITS OWN CASE. At 36 the first figure has stopped being a
     computation and become the edge of the window. "Longer than three years"
     and "about 30 of the past 36 months" are two true statements about the same
     life, not two claims that disagree.

     WHAT IS NOT SOFTENED. The conflict is still recorded, still printed, and
     still shown to the worker; nothing is silently corrected, which is the
     invariant CH-R1 exists for.
  ------------------------------------------------------------------------- */
  /** "13" or "at least 13". Every statement below that names the 3-year total
      goes through here, so a bounded record cannot read as a claim in one
      sentence and as a bound in the next. */
  const total = (n: number): string => (cumulativeIsFloor ? `at least ${n}` : String(n));

  const RECALL_TOLERANCE_MONTHS = 3;
  let softConflict = false;
  let softLower: number | null = null;
  let softHigher: number | null = null;
  /* Set when a bound is what stops a conflict being raised. The record says so
     out loud (CH-R1d below) rather than simply falling silent, because "these
     two answers were compared as an interval and they overlap" is a step in
     the reasoning and a reader who cannot see it cannot check it. */
  let boundedReconciled = false;
  if (continuous !== null && cumulativeForPathway !== null && cumulativeUpperBound !== null) {
    const expectedMin = Math.min(continuous, WINDOW_MONTHS);
    /* -----------------------------------------------------------------------
       CH-R1d: THE GATE COMPARES INTERVALS, NOT POINTS (0.36.0-pilot, IR-46).

       The comparison is between the months the episode date implies and what
       the person's own 3-year answer can hold. When that answer is a point,
       what it can hold is that point and the arithmetic below is exactly what
       it always was. When it is a floor, what it can hold runs from the floor
       to the edge of the window, and an episode figure anywhere inside that
       range is not a disagreement: "at least 13 months" and "about 20 months"
       are two true statements about one life, in the same way the saturated
       window at CH-R1b is.

       The defect this removes was a unit-of-measure error wearing a
       contradiction's clothes. A pre-fill has to pass a point, the honest
       point is the bottom of the interval, and the gate then read that bottom
       as a claim: about 17,000 of about 39,000 hard conflicts in the 2026-09-07 HMIS
       retrospective involved 3.917 Field 5 code 113 and nothing else.
    ----------------------------------------------------------------------- */
    const gap = expectedMin - cumulativeUpperBound;
    if (cumulativeIsFloor && expectedMin - cumulativeForPathway > 1 && gap <= 1) boundedReconciled = true;
    if (gap > 1) {
      const withinBand =
        gap <= RECALL_TOLERANCE_MONTHS ||
        (expectedMin === WINDOW_MONTHS && cumulativeForPathway >= 12);
      const c: Contradiction = {
        itemIds: ["episode_start", "months_homeless_3yr"],
        description: withinBand
          ? `Episode start implies about ${expectedMin} months homeless in the past 3 years, and cumulative months entered is ${total(cumulativeForPathway)}. ${expectedMin === WINDOW_MONTHS ? "The first figure is the 3-year ceiling, not a claim about a length." : "The difference is within the recall tolerance these two questions carry."} Recorded as an answers conflict; the determination below uses the lower figure, ${cumulativeForPathway}, unless doing so would turn an unresolved difference into a definite no.`
          : `Episode start implies at least ${expectedMin} months homeless in the past 3 years, but cumulative months entered is ${total(cumulativeForPathway)}.`,
        resolution: withinBand ? "documentation_follow_up" : "reconcile_in_session"
      };
      contradictions.push(c);
      if (withinBand) {
        softConflict = true;
        softLower = Math.min(expectedMin, cumulativeForPathway);
        softHigher = Math.max(expectedMin, cumulativeForPathway);
      }
    }
  }

  const arithmetic: ChronicityResult["arithmetic"] = {
    disablingCondition: input.disablingCondition,
    continuousMonthsFromEpisodeStart: continuous,
    occasions: input.occasions,
    cumulativeMonths: input.cumulativeMonths,
    /* Carried into the payload so that EVERY surface renders the same claim.
       A number beside "at_least" is a floor; a number beside "exact" is what
       the person said. Without this field a downstream reader has a 13 and no
       way to know which of those it is, which is the presentational risk IR-46
       names and the one thing this change must not get wrong. */
    cumulativeMonthsBound: cumulativeIsFloor ? "at_least" : "exact",
    institutionalTime,
    institutionalMonthsCounted,
    cumulativeMonthsForPathway: cumulativeForPathway,
    pathway: "indeterminate"
  };


  const base = {
    construct: "chronicity" as const,
    rulesVersion: CHRONICITY_RULES_VERSION,
    contradictions,
    documentationChecklist: checklist,
    affectedByMissingItems: input.missingItems,
    not_for_eligibility_or_prioritization: true as const
  };

  if (contradictions.length > 0 && !softConflict) {
    reasoning.push({
      ruleId: "CH-R1",
      itemIds: contradictions.flatMap((c) => c.itemIds),
      statement:
        "Entered information is internally contradictory; no determination without reconciliation. Nothing was silently corrected."
    });
    return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
  }

  /* CH-R1d, pushed before any determination rule so it reads in the order it
     happened: the comparison came first, and it is the reason no conflict is
     recorded on a record where the point arithmetic would have raised one. */
  if (boundedReconciled && continuous !== null && cumulativeForPathway !== null) {
    reasoning.push({
      ruleId: "CH-R1d",
      itemIds: ["episode_start", "months_homeless_3yr"],
      statement:
        `The 3-year total on this record is a floor, not a total: at least ${cumulativeForPathway} months, with no top figure on the record. The episode date implies about ${Math.min(continuous, WINDOW_MONTHS)} months, which is inside that range, so the two answers do not disagree and nothing needs reconciling. The determination below runs on the bottom of that range, at least ${cumulativeForPathway} months, because an approximation may only ever count in the direction that asks for more evidence.`
    });
  }

  if (input.disablingCondition === "no") {
    reasoning.push({
      ruleId: "CH-R2",
      itemIds: ["disabling_condition"],
      statement: "No disabling condition entered; chronic homelessness under 24 CFR 578.3 requires one."
    });
    arithmetic.pathway = "none";
    return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
  }

  /* THE CONSERVATIVE READING, and the only place softConflict changes a number.
     When the two answers disagree inside the band, the pathway arithmetic runs
     on the LOWER figure, which is always the person's own cumulative estimate.
     Reported separately from arithmetic.continuousMonthsFromEpisodeStart, which
     still says what the date says: one number is what was entered and the other
     is what the rule used, and collapsing them would hide the reconciliation
     this rule is careful to declare. */
  const continuousForPathway =
    softConflict && softLower !== null ? softLower : continuous;
  if (softConflict) {
    reasoning.push({
      ruleId: "CH-R1b",
      itemIds: ["episode_start", "months_homeless_3yr"],
      statement:
        `The two timeline answers do not match exactly. The difference is inside the recall tolerance these questions carry, or the first figure is the 3-year ceiling rather than a claim, so the determination proceeds on the lower of the two, ${softLower} months, wherever that does not turn an unresolved difference into a definite no. Nothing was silently corrected: the conflict is recorded above and both numbers are shown.`
    });
  }
  const continuousMet = continuousForPathway !== null && continuousForPathway >= 12;
  const episodicMet =
    input.occasions !== null && input.occasions >= 4 &&
    cumulativeForPathway !== null && cumulativeForPathway >= 12;

  if (continuousMet) arithmetic.pathway = "continuous_12_months";
  else if (episodicMet) arithmetic.pathway = "episodic_4_in_3yr_12mo";

  /* CH-R1c: A TOLERANCE MAY NOT MANUFACTURE A DEFINITE NEGATIVE.
     The band above collapsed two disagreeing figures to the lower one. Where
     that collapse is what fails the 12-month test, and the higher figure would
     have passed it, the record does not support "no" and does not support
     "yes": it supports "these two answers have to be reconciled". Returning
     the negative was the engine spending its own uncertainty against the
     person, which no tolerance rule is entitled to do. */
  if (softConflict && !continuousMet && !episodicMet &&
      softLower !== null && softHigher !== null && softLower < 12 && softHigher >= 12) {
    reasoning.push({
      ruleId: "CH-R1c",
      itemIds: ["episode_start", "months_homeless_3yr"],
      statement:
        `The two timeline answers disagree: one implies ${softHigher} months in the past 3 years and the other ${softLower}. The higher figure reaches the 12-month criterion and the lower does not, so the difference decides the determination and no determination can be made until it is reconciled. The lower figure is not treated as the answer: a recall tolerance says the engine does not know which number is right, and that is never a reason to rule someone out.`
    });
    return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
  }

  /* -------------------------------------------------------------------------
     THE FACILITY BRANCH, EVALUATED BEFORE CH-R7 CAN RULE ANYONE OUT.

     Until 0.32.0-pilot CH-R7 ran first, so a person in a facility whose
     ENTERED duration fell short was ruled out before the engine ever looked at
     whether 578.3(1)(ii) had months to add to that duration. CH-R9a, the rule
     that says a qualifying short stay counts toward the twelve months, could
     therefore never fire in the one situation it was written for. The branch
     moves above CH-R7 and the short-duration ruling below it now reads the
     credited total.
  ------------------------------------------------------------------------- */
  const cumulativeAtBestCredit =
    input.cumulativeMonths === null
      ? null
      : Math.min(WINDOW_MONTHS, input.cumulativeMonths + MAX_INSTITUTIONAL_CREDIT_MONTHS);
  /* Could months this record does not carry still change the answer? Only the
     episodic pathway reads the cumulative total, so only it can move. */
  const episodicCouldMeetWithCredit =
    input.occasions !== null && input.occasions >= 4 &&
    cumulativeAtBestCredit !== null && cumulativeAtBestCredit >= 12;
  /* -------------------------------------------------------------------------
     CH-R7b: A FLOOR THAT HAS NOT CLEARED THE THRESHOLD IS NOT A COMPLETE
     DURATION PICTURE (0.36.0-pilot, IR-46).

     CH-R7 rules a person OUT when the duration data is complete and neither
     pathway is met, and "complete" has always meant three answers present. A
     bounded total is present and it is not complete: "at least 6 months" with
     four separate occasions could be six months or it could be twenty, and
     only one of those two readings rules the person out. Collapsing to the
     floor and then ruling them out on it is the same conversion CH-R1c exists
     to prevent, arriving through a bound instead of through a tolerance.

     Narrow on purpose. It applies only where the interval could actually reach
     the criterion AND the episodic pathway is otherwise open, because only the
     episodic pathway reads this total. Where the occasion count cannot carry
     the pathway, the top of the interval changes nothing and a clean no is
     still honest, which is the same question CH-R9d asks about a facility stay
     of unknown length.
  ------------------------------------------------------------------------- */
  const boundedTotalCouldStillMeet =
    cumulativeIsFloor && cumulativeForPathway !== null && cumulativeForPathway < 12 &&
    input.occasions !== null && input.occasions >= 4;
  const durationCouldStillMeet =
    continuousMet || episodicMet || episodicCouldMeetWithCredit || boundedTotalCouldStillMeet ||
    continuous === null || input.occasions === null || input.cumulativeMonths === null;

  if (inInstitution) {
    if (input.institutionalStay === "ninety_plus") {
      reasoning.push({
        ruleId: "CH-R9b",
        itemIds: ["inst_stay_length"],
        statement:
          "The current institutional stay is 90 days or more. Under 24 CFR 578.3 only stays of fewer than 90 days can qualify, so the time in it is a break with no credit and they do not currently meet the definition. This can change after discharge."
      });
      arithmetic.pathway = "none";
      return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
    }
    if (input.institutionalStay === "under_90" && input.priorQualifying === "no") {
      reasoning.push({
        ruleId: "CH-R9c",
        itemIds: ["inst_prior_situation"],
        statement:
          "They entered the facility from a housed situation, so the stay does not continue a qualifying episode and none of its time is included (24 CFR 578.3 requires street, shelter, or safe haven immediately before entry)."
      });
      arithmetic.pathway = "none";
      return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
    }
    if (stayQualifies) {
      // Qualifying continuation: the stay counts toward the total and does not
      // break the episode. Fall through to the duration pathways.
      reasoning.push({
        ruleId: "CH-R9a",
        itemIds: ["inst_stay_length", "inst_prior_situation"],
        statement:
          institutionalMonthsCounted === null
            ? "Current institutional stay is under 90 days, entered from a qualifying situation, so it does not break the episode (24 CFR 578.3). How long the stay has been is not on the record, so no months from it were included in the 3-year total."
            : `Current institutional stay is under 90 days, entered from a qualifying situation: it does not break the episode and ${institutionalMonthsCounted} month${institutionalMonthsCounted === 1 ? "" : "s"} of it ${institutionalMonthsCounted === 1 ? "is" : "are"} included in the 3-year total (24 CFR 578.3). The continuous figure already spans the stay, because a stay under 90 days does not restart the period.`
      });
      if (institutionalTime === "unavailable" && !continuousMet && !episodicMet && episodicCouldMeetWithCredit) {
        reasoning.push({
          ruleId: "CH-R9d",
          itemIds: ["inst_stay_length", "months_homeless_3yr"],
          statement:
            "How long the current facility stay has been is not on the record, and the months it would add are exactly what decides the 12-month total here. Collect the length of the stay rather than proceeding on the shorter figure."
        });
        return {
          ...base,
          documentationChecklist: [...checklist, "Length of the current institutional stay (the months it adds decide the 12-month total)"],
          status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning
        };
      }
    } else if (durationCouldStillMeet) {
      reasoning.push({
        ruleId: "CH-R9",
        itemIds: ["inst_stay_length", "inst_prior_situation"],
        statement:
          "They are currently in an institutional setting, but the stay length or the situation immediately before entry is missing, so no determination is possible (24 CFR 578.3)."
      });
      return {
        ...base,
        documentationChecklist: [...checklist, "Institutional stay length (fewer than 90 days?) and living situation immediately before entry"],
        status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning
      };
    }
    /* Stay details missing AND the duration cannot reach either pathway even
       with the largest credit any band awards: the missing months cannot
       change the answer, so CH-R7 below still gives a clean, honest no. */
  }

  // Neither pathway met with complete duration data rules OUT regardless of
  // situation or disability (evaluated after the facility branch above, so a
  // qualifying short stay has already been added to the total).
  // "Complete" requires a PARSEABLE episode start (continuous !== null):
  // a malformed or future date is missing information, never a clean ruling.
  const durationCompleteEarly =
    continuousForPathway !== null && input.occasions !== null && input.cumulativeMonths !== null &&
    !boundedTotalCouldStillMeet;
  if (!continuousMet && !episodicMet && boundedTotalCouldStillMeet && continuous !== null) {
    reasoning.push({
      ruleId: "CH-R7b",
      itemIds: ["months_homeless_3yr", "occasions_3yr"],
      statement:
        `The 3-year total on this record is a floor of at least ${cumulativeForPathway} months, with no top figure, and there are ${input.occasions} separate occasions. The episodic pathway needs four or more occasions and twelve months, so a total anywhere above ${cumulativeForPathway} would meet it and a total at ${cumulativeForPathway} would not. The difference decides the determination, so no determination can be made until the number of months is on the record. The floor is not treated as the answer: ruling someone out on the bottom of a range the record never closed would spend the engine's own uncertainty against them.`
    });
    return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
  }
  if (!continuousMet && !episodicMet && durationCompleteEarly) {
    reasoning.push({
      ruleId: "CH-R7",
      itemIds: ["episode_start", "occasions_3yr", "months_homeless_3yr"],
      statement: "Entered duration information does not meet either the continuous or episodic pathway."
    });
    arithmetic.pathway = "none";
    return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
  }

  // 578.3(1)(i): the person must CURRENTLY live in a place not meant for human
  // habitation, a safe haven, or an emergency shelter.
  if (input.currentSituation === "non_qualifying") {
    reasoning.push({
      ruleId: "CH-R8",
      itemIds: ["living_situation"],
      statement:
        "Their current situation (housed or staying with others) is not one of the qualifying situations (street, emergency shelter, safe haven), so they do not currently meet the definition regardless of history. This can change the day their situation changes."
    });
    arithmetic.pathway = arithmetic.pathway === "indeterminate" ? "none" : arithmetic.pathway;
    return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
  }
  /* 578.3 "chronically homeless" (1)(i) lists a place not meant for human
     habitation, a safe haven, and an emergency shelter. Transitional housing
     is absent from that list and present in the HOMELESS definition at
     (1)(ii), which is exactly the split this branch exists to hold: the person
     is literally homeless (the HUD-category engine says so) and the chronic
     clock is not running for them tonight. Kept separate from CH-R8 because
     CH-R8's sentence says "housed or staying with others", which is false
     about this person and would be the instrument telling them something
     untrue about their own situation. */
  if (input.currentSituation === "transitional") {
    reasoning.push({
      ruleId: "CH-R8b",
      itemIds: ["living_situation"],
      statement:
        "They are in a transitional housing program. That is a HUD homeless situation, but the chronic homelessness definition (24 CFR 578.3) counts only the street, a safe haven, and an emergency shelter, so transitional housing time neither counts toward the 12 months nor continues an earlier period. They do not currently meet the definition. This can change the day their situation changes."
    });
    /* "none", not the preserved pathway CH-R8 keeps for a housed respondent.
       A pathway line saying "continuous_12_months" next to a determination of
       does-not-meet would be the record claiming transitional-housing time
       reached a total the regulation excludes from it, which is precisely the
       rollback condition IR-25 names. The extractor already sends null for the
       episode date here; this is the engine saying the same thing on its own,
       so a direct caller cannot get a different answer than the pipeline. */
    arithmetic.pathway = "none";
    return { ...base, status: "determined", value: "does_not_currently_appear_to_meet", arithmetic, reasoning };
  }

  const situationSatisfied = input.currentSituation === "qualifying" || stayQualifies;

  if (continuousMet || episodicMet) {
    if (input.disablingCondition === "yes") {
      if (!situationSatisfied && input.currentSituation === "unknown") {
        reasoning.push({
          ruleId: "CH-R10",
          itemIds: ["living_situation"],
          statement:
            "Duration and disability criteria appear met, but the current living situation is not confirmed as street, emergency shelter, or safe haven; likely meets pending that verification."
        });
        return { ...base, status: "provisional", value: "likely_meets_documentation_incomplete", arithmetic, reasoning };
      }
      reasoning.push({
        ruleId: "CH-R4",
        itemIds: continuousMet ? ["episode_start"] : ["occasions_3yr", "months_homeless_3yr"],
        statement: continuousMet
          ? (softConflict
            ? `Continuous pathway: the lower of the two timeline answers is ${continuousForPathway} months, meeting the 12-continuous-month criterion.`
            : `Continuous pathway: episode start implies ${continuous} months, meeting the 12-continuous-month criterion.`)
          : (institutionalTime === "included" && (institutionalMonthsCounted ?? 0) > 0
            ? `Episodic pathway: ${input.occasions} occasions and ${total(cumulativeForPathway ?? 0)} cumulative months (${total(input.cumulativeMonths ?? 0)} entered plus ${institutionalMonthsCounted} from the current facility stay, 24 CFR 578.3) meet the 4-occasions/12-months criterion.`
            : `Episodic pathway: ${input.occasions} occasions and ${total(cumulativeForPathway ?? 0)} cumulative months meet the 4-occasions/12-months criterion.`)
      });
      return { ...base, status: "determined", value: "meets_on_entered_information", arithmetic, reasoning };
    }
    // Duration met, disability missing: the required criterion has no entered information.
    reasoning.push({
      ruleId: "CH-R3",
      itemIds: ["disabling_condition"],
      statement:
        "Duration criteria appear met, but disabling-condition status is missing; the disability criterion cannot be evaluated from entered information."
    });
    return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
  }

  // Partial duration evidence: cumulative months meet but occasions missing (episodic incomplete).
  // r0.4.0 (owner ruling 2026-07-27, aligning with the HMIS Reporting Glossary
  // CH decision table, which returns "missing" when times-homeless is missing
  // regardless of months): no determination without the occasion count. With
  // 12+ cumulative months, 1 occasion meets (continuous) and 4+ meets
  // (episodic); only exactly 2-3 occasions misses, so the count decides.
  if (
    input.disablingCondition === "yes" &&
    cumulativeForPathway !== null &&
    cumulativeForPathway >= 12 &&
    input.occasions === null
  ) {
    reasoning.push({
      ruleId: "CH-R5",
      itemIds: ["months_homeless_3yr", "occasions_3yr"],
      statement:
        (cumulativeIsFloor
          ? `The 3-year total is a floor of at least ${cumulativeForPathway} months, which meets the 12-month threshold, but the occasion count is missing; no determination without it`
          : "Cumulative months meet the 12-month threshold but the occasion count is missing; no determination without it") +
        " (matches HMIS chronic-status handling of a missing occasion count). Collect the number of separate occasions: one continuous occasion meets, four or more meet, only exactly two or three do not."
    });
    return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
  }

  reasoning.push({
    ruleId: "CH-R6",
    itemIds: ["episode_start", "occasions_3yr", "months_homeless_3yr", "disabling_condition"],
    statement:
      "Entered information is insufficient to establish or rule out chronic homelessness."
  });
  return { ...base, status: "unable_to_determine", value: "unable_to_determine", arithmetic, reasoning };
}


/** Whole months between "YYYY-MM" and "YYYY-MM(-DD)". Null on missing/malformed/negative. Pure arithmetic, no Date, no clock. */
export function monthsBetween(startYearMonth: string | null, asOf: string): number | null {
  if (startYearMonth === null) return null;
  const s = /^(\d{4})-(\d{2})$/.exec(startYearMonth);
  const e = /^(\d{4})-(\d{2})/.exec(asOf);
  if (!s || !e) return null;
  const months = (Number(e[1]) - Number(s[1])) * 12 + (Number(e[2]) - Number(s[2]));
  return months >= 0 ? months : null;
}
