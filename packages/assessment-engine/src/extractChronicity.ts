import { CORE, SHELTER_EQUIVALENT_SITUATIONS, institutionalStayMonths, isUnderNinetyDayStay } from "@heat/instrument-schema";
import type { ChronicityInput, HudCategoryInput } from "@heat/chronicity-engine";
import { type AssessmentInput, getAnswer, isMissing, answeredNumber, answeredValue, answeredEquals, answeredBoundedNumber } from "./answers.js";

const isShelterEquivalent = (v: unknown): boolean =>
  typeof v === "string" && (SHELTER_EQUIVALENT_SITUATIONS as readonly string[]).includes(v);

/** Distills living_situation into the policy engines' qualification enum. */
export function distillSituation(input: AssessmentInput): ChronicityInput["currentSituation"] {
  const a = getAnswer(input, CORE.livingSituation);
  const v = answeredValue(a);
  /* SHELTER_EQUIVALENT_SITUATIONS is emergency_shelter plus the two answers
     added in 0.30.0-pilot that the regulation treats the same way: a safe
     haven, named directly in 24 CFR 578.3 "chronically homeless" (1)(i), and a
     motel or hotel paid for by a program or a charity, which (1)(ii) folds into
     the shelter paragraph. Both are Category 1 now and both are qualifying time
     for the chronic clock, exactly like an emergency shelter. */
  if (v === "unsheltered" || isShelterEquivalent(v)) return "qualifying";
  /* Transitional housing is Category 1 and is NOT chronic-qualifying, so it
     gets its own value and each engine says what its own paragraph says. */
  if (v === "transitional_housing") return "transitional";
  if (v === "institution") return "institution";
  if (v === "doubled_up" || v === "own_housing") return "non_qualifying";
  return "unknown"; // "other", declined, unknown, not asked
}

/* ---------------------------------------------------------------------------
   THE FACILITY STAY, DISTILLED TWICE FROM ONE ANSWER.

   inst_stay_length asks a LENGTH in bands (0.32.0-pilot). Two different rules
   read it and they need two different things out of it:

     the 90-day line   whether 24 CFR 578.3 treats the stay as a break. Every
                       band except ninety_plus is under 90 days.
     the months        how much of the stay the 12-month total may include,
                       which is the half of the clause HEAT could not answer
                       before, because a two-way question has no length in it.

   Both come from the same map in @heat/instrument-schema, which the instrument
   parse checks against the item's own options in both directions, so the three
   layers cannot drift.
--------------------------------------------------------------------------- */
export function distillInstitution(input: AssessmentInput): {
  institutionalStay: "under_90" | "ninety_plus" | "missing";
  institutionalStayMonths: number | null;
  priorQualifying: "yes" | "no" | "missing";
} {
  const stayA = getAnswer(input, "inst_stay_length");
  const stayV = answeredValue(stayA);
  const priorA = getAnswer(input, "inst_prior_situation");
  return {
    institutionalStay: stayV === "ninety_plus" ? "ninety_plus" : isUnderNinetyDayStay(stayV) ? "under_90" : "missing",
    institutionalStayMonths: institutionalStayMonths(stayV),
    priorQualifying: priorA.state === "answered" ? (answeredEquals(priorA, "yes") ? "yes" : "no") : "missing"
  };
}

export function extractHudCategoryInput(input: AssessmentInput): HudCategoryInput {
  const tri = (id: string): "yes" | "no" | "missing" => {
    const a = getAnswer(input, id);
    if (a.state !== "answered") return "missing";
    return answeredEquals(a, "yes") ? "yes" : "no";
  };
  const kids = answeredNumber(getAnswer(input, CORE.householdChildren));
  // safety_leave_help is a safety_routing module item (asked only when
  // safety_fleeing_violence === "yes"), so it is read by id like the other
  // module items the policy engines need.
  const leaveA = getAnswer(input, "safety_leave_help");
  const leaveHelp: HudCategoryInput["leaveHelp"] =
    leaveA.state !== "answered"
      ? "missing"
      : answeredEquals(leaveA, "yes")
        ? "yes"
        : answeredEquals(leaveA, "no")
          ? "no"
          : "not_sure";
  /* The two further elements of 24 CFR 578.3 "homeless" (4). Element (ii) is
     read from natural_support, which the diversion path already asks: someone
     the person could SAFELY stay with tonight is another residence. Element
     (iii) is safety_other_housing_resources, a safety_routing item asked only
     on the DV path. distillInstitution is spread AFTER them so the object
     literal reads in element order; neither touches the other's keys. */
  const { institutionalStayMonths: _stayMonths, ...institution } = distillInstitution(input);
  return {
    currentSituation: distillSituation(input),
    ...institution,
    imminentLoss: tri(CORE.imminentHousingLoss),
    fleeingViolence: tri(CORE.safetyFleeingViolence),
    leaveHelp,
    otherSafeResidence: tri(CORE.naturalSupport),
    resourcesForOtherHousing: tri("safety_other_housing_resources"),
    doubledUp: answeredEquals(getAnswer(input, CORE.livingSituation), "doubled_up"),
    childrenPresent: kids === null ? null : kids >= 1
  };
}

/**
 * Whether the disabling-condition question was put to the person: answered,
 * declined, or "I do not know". not_asked and not_applicable are not. The one
 * reader of this for the engines, so the checklist (chronicity engine) and the
 * PSH open item (discussion set) cannot disagree about it (decision D-200).
 * Read it on PRUNED input (runAssessment prunes at entry), where an answer to
 * the chronicity module with its gate closed has already become not_asked.
 */
export function disabilityQuestionPut(input: AssessmentInput): boolean {
  const s = getAnswer(input, CORE.disablingCondition).state;
  return s === "answered" || s === "declined" || s === "unknown";
}

/**
 * Distills raw answers into the chronicity engine's plain input.
 * The chronicity engine never sees the assessment engine's types (policy isolation).
 */
export function extractChronicityInput(input: AssessmentInput): ChronicityInput {
  const missingItems: string[] = [];

  const disabling = getAnswer(input, CORE.disablingCondition);
  let disablingCondition: ChronicityInput["disablingCondition"];
  if (disabling.state === "answered") {
    disablingCondition = disabling.value === "yes" ? "yes" : "no";
  } else {
    disablingCondition = "missing";
    if (isMissing(disabling)) missingItems.push(CORE.disablingCondition);
  }
  /* Put to the person at all? The input here is already pruned, so an answer
     to a module question whose gate did not pass reads not_asked (D-200). */
  const disablingConditionAsked = disabilityQuestionPut(input);

  const currentSituation = distillSituation(input);

  /* -------------------------------------------------------------------------
     THE EPISODE DATE MEANS TWO DIFFERENT THINGS, AND ONLY ONE OF THEM IS AN
     INPUT TO 24 CFR 578.3.

     For someone whose situation can still be a qualifying one, episode_start
     is the start of the period they are IN, and elapsed months since it is the
     continuous-pathway duration. For someone with a place tonight the item
     asks a different question in its housed wording ("about when did you most
     recently start staying on the streets..."), and that period ENDED: elapsed
     months since it started is not a duration of anything. Feeding it in
     anyway produced two false outputs: a continuous-pathway arithmetic line
     for a person who cannot meet the pathway at all, and a CH-R1
     "answers conflict" whenever the remembered period was shorter than the
     time since it began, which is the ordinary case.

     So the date is history for the plan, and the arithmetic sees null. No
     determination moves: a housed respondent is ruled out by CH-R8 on their
     current situation either way (proven in the corpus and by the inertness
     test), and the reasoning that reaches the page is now the true one.

     It is also not reported as MISSING for them. Missing means an input the
     determination wanted and did not get; this determination never wanted it.
  ------------------------------------------------------------------------- */
  const episodeStartAnswer = getAnswer(input, CORE.episodeStart);
  const episodeRaw = answeredValue(episodeStartAnswer);
  /* "transitional" joins "non_qualifying" here for exactly the reason the
     housed answers are here: the qualifying period ENDED when they moved in
     (578.3 "chronically homeless" (1)(i) does not list transitional housing),
     so elapsed months since the date is not the length of anything, and the
     date is history for the plan rather than an input to the arithmetic. */
  const episodeCanApply = currentSituation !== "non_qualifying" && currentSituation !== "transitional";
  const episodeStartMonth =
    episodeCanApply && typeof episodeRaw === "string" && /^\d{4}-\d{2}$/.test(episodeRaw) ? episodeRaw : null;
  /* "I have never stayed in any of those places" is an ANSWER (0.26.0-pilot,
     honest-answer sweep). It gives the arithmetic nothing, exactly as a
     missing answer did, because there is no month to give: the continuous
     pathway reads a date and this person has none. What changes is the
     MISSINGNESS report. Missing means an input the determination wanted and
     did not get; here the determination asked, was told plainly that the thing
     it was asking about never happened, and has no business filing that as a
     gap in the record or as a reason to call the person incomplete.

     Reachable because episode_start.askWhen keeps the question for anyone
     whose situation is not "housed tonight", which includes a facility stay
     and an unclear situation. Someone in a hospital who has never slept
     outside or in a shelter is asked when their current such period began, and
     until now the only way through the screen was to say they did not know. */
  if (episodeCanApply && episodeStartMonth === null && isMissing(episodeStartAnswer)) {
    missingItems.push(CORE.episodeStart);
  }

  const occasionsAnswer = getAnswer(input, CORE.occasions3yr);
  const occasions = answeredNumber(occasionsAnswer);
  if (occasions === null && isMissing(occasionsAnswer)) missingItems.push(CORE.occasions3yr);

  /* -------------------------------------------------------------------------
     THE CUMULATIVE TOTAL CAN BE AN INTERVAL (0.36.0-pilot, IR-46).

     Two answers give a floor rather than a point, and both arrive here: a
     pre-fill from 3.917 Field 5 code 113 ("more than 12 months"), which is an
     interval of 13 to 36 and whose honest point is its bottom; and the
     person's own "More than a year, I am not sure how many months", which is
     the same fact said by the person it is about. answeredBoundedNumber
     resolves both to one shape, so the engine never has to know which one it
     got.

     The FLOOR is what the pathway arithmetic reads, unchanged, because reading
     the bottom of an interval can only ever be conservative: a floor that
     clears the 12-month criterion clears it for every value the interval can
     hold. What changes is that the gate is told the number is a floor, so it
     stops reading a bound as a claim.
  ------------------------------------------------------------------------- */
  const monthsAnswer = getAnswer(input, CORE.monthsHomeless3yr);
  const monthsBounded = answeredBoundedNumber(CORE.monthsHomeless3yr, monthsAnswer);
  const cumulativeMonths = monthsBounded.value;
  const cumulativeMonthsBound = monthsBounded.bound;
  if (cumulativeMonths === null && isMissing(monthsAnswer)) missingItems.push(CORE.monthsHomeless3yr);

  if (currentSituation === "unknown" && isMissing(getAnswer(input, CORE.livingSituation))) {
    missingItems.push(CORE.livingSituation);
  }

  return { disablingCondition, disablingConditionAsked, currentSituation, ...distillInstitution(input), episodeStartMonth, occasions, cumulativeMonths, cumulativeMonthsBound, missingItems };
}
