import { CORE, isHousedSituation } from "@heat/instrument-schema";
import type {
  ChronicityResult,
  DiscussionSetResult,
  InterventionOption,
  LocalConfig,
  ProjectType,
  RuleRef,
  SupportNeedResult
} from "@heat/output-schema";
import { type AssessmentInput, getAnswer, answeredEquals, answeredValue, isMissing } from "./answers.js";
import { disabilityQuestionPut } from "./extractChronicity.js";

/**
 * Intervention Discussion Set: decision support, never placement.
 * Dispositions: discuss_first | consider | insufficient_information. Never "not_recommended".
 * Locally unavailable interventions are suppressed WITH a documented reason (spec v4 §12).
 * Rules ID-R1..ID-R8. PLACEHOLDER mapping pending validation; contract is final.
 */
export function buildInterventionDiscussionSet(
  input: AssessmentInput,
  chronicity: ChronicityResult,
  supportNeed: SupportNeedResult,
  localConfig: LocalConfig
): DiscussionSetResult {
  const options: InterventionOption[] = [];

  const chronicMet =
    chronicity.value === "meets_on_entered_information" ||
    chronicity.value === "likely_meets_documentation_incomplete";
  const highNeed = supportNeed.value === "high" || supportNeed.value === "very_high";

  // PSH
  if (chronicMet && highNeed) {
    options.push(option("psh", "discuss_first", [
      ref("ID-R1", [CORE.monthsHomeless3yr, CORE.disablingCondition],
        "Chronicity appears met or likely met with high support need; PSH warrants first discussion.")
    ], ["Disability documentation per CoC written standards", "PSH eligibility per project"], []));
  } else if (supportNeed.value === "indeterminate" || chronicity.value === "unable_to_determine") {
    options.push(option("psh", "insufficient_information", [
      ref("ID-R2", [], "Entered information is insufficient to discuss PSH fit; complete missing items first.")
    ], ["Chronicity determination incomplete"], []));
  } else {
    /* D-200 (flag 581): this open item named disability papers on the page of
       people who were never asked about a condition. It stays when the
       question was put (the same test the checklist line reads), and drops
       when it was not, since nothing on the record raises it. */
    const pshOpen = disabilityQuestionPut(input) ? ["Disability-related eligibility documentation"] : [];
    options.push(option("psh", "consider", [
      ref("ID-R3", [], "Current responses do not independently establish a strong PSH-support indication; review functional-support needs and local prioritization policy.")
    ], pshOpen, []));
  }

  // RRH
  const income = getAnswer(input, CORE.incomeAny);
  const hasIncomeSignal = answeredEquals(income, "yes");
  /* D-200 (3), from flag 581: someone staying with family or friends, or in
     their own place, is not literally homeless (Category 1, 24 CFR 578.3
     "homeless" (1)), and rapid re-housing is for people who are, or who are
     fleeing violence (Category 4). The CoC component, 24 CFR 578.37(a)(1)(ii),
     funds rental help to move "a homeless individual or family" into
     permanent housing; that paragraph names no category itself, and the
     Category 1 and Category 4 reading is HUD's (the ESG component says it in
     so many words at 24 CFR 576.104, paragraph (1) or paragraph (4) of the
     576.2 definition). "Raise RRH first" on that page named a program the
     person cannot enter today. It stays on the list as "consider" (it becomes
     the conversation the day the place is lost); it no longer leads.
     Fleeing violence keeps RRH exactly as before, wherever they sleep. */
  const housedTonight =
    isHousedSituation(answeredValue(getAnswer(input, CORE.livingSituation))) &&
    !answeredEquals(getAnswer(input, CORE.safetyFleeingViolence), "yes");
  options.push(option("rrh",
    !housedTonight && (supportNeed.value === "moderate" || (highNeed && !chronicMet)) ? "discuss_first" : "consider",
    [ref("ID-R4", housedTonight ? [CORE.incomeAny, CORE.livingSituation] : [CORE.incomeAny],
      housedTonight
        ? "Has a place to stay for now; rapid re-housing is for people who are literally homeless or fleeing violence, so it becomes the conversation only if this place is lost."
        : hasIncomeSignal
        ? "Income present; time-limited rental assistance fits and is worth discussing, subject to local openings."
        /* D-200 (2): a skipped or unknown income answer is not a "no" (answers.ts:
           declining is never scored as absence), so it must not read as one. */
        : answeredEquals(income, "no")
          ? "RRH remains discussable; income supports would need development."
          : "RRH remains discussable; income was not answered, so ask about it before the RRH talk.")],
    ["Local RRH program eligibility"], []));

  // Emergency shelter
  const unsheltered = answeredEquals(getAnswer(input, CORE.livingSituation), "unsheltered");
  if (unsheltered) {
    options.push(option("emergency_shelter", "discuss_first", [
      ref("ID-R5", [CORE.livingSituation], "Currently unsheltered; low-barrier shelter is the immediate-term option to raise first. Where beds exist, HUD policy bars rationing them by severity (CPD-17-01). Availability is local and never guaranteed by this tool.")
    ], [], []));
  }

  // Prevention / diversion
  const support = getAnswer(input, CORE.naturalSupport);
  const imminent = answeredEquals(getAnswer(input, CORE.imminentHousingLoss), "yes");
  if (answeredEquals(support, "yes") || imminent) {
    options.push(option("prevention_diversion", "discuss_first", [
      ref("ID-R6", [CORE.naturalSupport, CORE.imminentHousingLoss],
        "A safe natural support or imminent-loss situation suggests a diversion/problem-solving conversation before program entry.")
    ], [], []));
  } else if (isMissing(support)) {
    options.push(option("prevention_diversion", "insufficient_information", [
      ref("ID-R7", [CORE.naturalSupport], "Natural support unknown; diversion potential cannot be assessed.")
    ], [], []));
  }

  // TH: population-gated consideration (youth / veteran pathways refine in modules)
  const age = getAnswer(input, CORE.ageCategory);
  const vet = answeredEquals(getAnswer(input, CORE.militaryService), "yes");
  /* -------------------------------------------------------------------------
     ID-R8 AND THE AGE CLIFF AT 18 (0.30.0-pilot, IR-38).

     The youth option used to start at 18. HUD's own youth definition does not:
     YHDP, RHY and Category 3 of the homeless definition are under 25 and name
     unaccompanied minors explicitly, and youth transitional housing is the part
     of the system built for exactly the boundary this rule drew a line at. An
     answered "under 18" matched nothing, so an unaccompanied 17-year-old was
     offered nothing where an 18-year-old with identical answers was offered
     something.

     WHY THIS DOES NOT BREAK THE UNDER-18 GUARANTEE. HEAT's rule is that the
     under-18 answer ROUTES and never DECIDES: every determination on the page
     is identical for a minor and an adult with the same facts. A discussion
     option is not a determination. It is the same class of output as the
     youth-access-point routing SS-R20 already produces for minors, and it is
     strictly additive: it adds a conversation to have, it removes nothing, and
     it cannot narrow what anyone is eligible for. screeningOut.test.ts states
     that contract in those terms rather than deleting the invariant, and still
     proves byte-identity across every determination, flag-stripped payload
     field and prioritization fact.
  ------------------------------------------------------------------------- */
  if (answeredEquals(age, "under_18") || answeredEquals(age, "18_24") || vet) {
    options.push(option("th", "consider", [
      ref("ID-R8", [CORE.ageCategory, CORE.militaryService],
        vet
          ? "Military service reported in the household; veteran-dedicated resources (SSVF, HUD-VASH, HCHV, GPD/TH) serve veteran families and should enter the discussion."
          : "Youth under 25; youth-dedicated TH options (YHDP, RHY, and local youth transitional housing) may apply. This is a conversation to have, never an eligibility finding.")
    ], vet ? ["VA eligibility/discharge status"] : ["Youth program eligibility"],
      ["Timing: 7+ nights in transitional housing pauses chronic-status buildup under HUD rules and can affect some eligibility. Discuss timing before referral."]));
  }

  /* -------------------------------------------------------------------------
     WHAT THIS COMMUNITY OFFERS (0.36.0-pilot; owner ruling 2026-09-07, "why
     recommend shelter if the community doesn't have it?").

     A type the community does not have is not listed as something to discuss,
     because naming it is a conversation a worker cannot have and a person
     cannot be offered. It is not silently dropped either: the suppression goes
     into the reasoning trace saying it was not offered here PER CONFIGURATION,
     so the record says what it did and why, and a community can count how
     often the fitting intervention was one it does not run. That count is
     planning data no assessment otherwise produces, and a silent omission
     destroys it.

     ABSENT MEANS OFFERED. A community that has configured nothing has not said
     anything is missing. Public HEAT configures no type and names them all.

     `localName` and `localNote` ride along on the option for display. No rule
     above reads either one: the dispositions are computed from projectType,
     which is HUD's vocabulary and the only vocabulary a rule may reason in.
  ------------------------------------------------------------------------- */
  const suppressed: DiscussionSetResult["suppressed"] = [];
  const kept: InterventionOption[] = [];
  for (const o of options) {
    const cfg = localConfig.interventions?.[o.projectType];
    if (cfg && cfg.offered === false) {
      suppressed.push({
        projectType: o.projectType,
        reason:
          `${cfg.localName ?? label(o.projectType)}: not offered in ${localConfig.cocName} per configuration ` +
          `(localConfig ${localConfig.localConfigVersion}).` +
          (cfg.localNote ? ` ${cfg.localNote}` : "")
      });
    } else {
      kept.push({
        ...o,
        ...(cfg?.localName === undefined ? {} : { localName: cfg.localName }),
        ...(cfg?.localNote === undefined ? {} : { localNote: cfg.localNote })
      });
    }
  }

  return { construct: "intervention_discussion", status: "determined", options: kept, suppressed };
}

function option(
  projectType: ProjectType,
  disposition: InterventionOption["disposition"],
  reasons: RuleRef[],
  unresolvedEligibility: string[],
  cautions: string[]
): InterventionOption {
  return { projectType, disposition, reasons, unresolvedEligibility, cautions };
}

/** HUD's own name for a project type, used when a community has not given it
    one. Deliberately the plainest spelling: this string reaches a reasoning
    trace and a governance page, not a form field. */
function label(t: ProjectType): string {
  return {
    psh: "Permanent supportive housing",
    rrh: "Rapid re-housing",
    th: "Transitional housing",
    emergency_shelter: "Emergency shelter",
    safe_haven: "Safe haven",
    prevention_diversion: "Prevention and diversion",
    street_outreach: "Street outreach"
  }[t];
}

function ref(ruleId: string, itemIds: string[], statement: string): RuleRef {
  return { ruleId, itemIds, statement };
}
