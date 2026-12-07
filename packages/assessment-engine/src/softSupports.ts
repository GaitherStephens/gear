import { CORE, isHousedSituation } from "@heat/instrument-schema";
import { monthsBetween } from "@heat/chronicity-engine";
import type { SoftSupport } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, answeredEquals, answeredNumber, answeredValue } from "./answers.js";

/**
 * Soft supports: person-shaped leans toward what someone might welcome,
 * derived only from answered facts. Rules SS-R1..SS-R19.
 *
 * Hard invariants (Housing First; spec v4 §7 report philosophy):
 * - NEVER an eligibility factor, a condition of housing, or a barrier;
 * - phrased as offers ("worth offering"), never prescriptions;
 * - missing answers never generate a suggestion (declining reveals nothing);
 * - nothing here feeds any determination, priority, or discussion disposition.
 */
export function buildSoftSupports(input: AssessmentInput): SoftSupport[] {
  const out: SoftSupport[] = [];
  const eq = (id: string, v: string) => answeredEquals(getAnswer(input, id), v);
  const num = (id: string) => answeredNumber(getAnswer(input, id));
  const str = (id: string) => {
    const v = answeredValue(getAnswer(input, id));
    return typeof v === "string" ? v : null;
  };
  const add = (id: string, ruleId: string, suggestion: string, why: string) =>
    out.push({ id, ruleId, suggestion, why });
  /* ---------------------------------------------------------------------------
     AN OFFER THAT IS ONLY HERE BECAUSE A HEALTH EVENT WAS DISCLOSED (IR-56).

     Same flag, same meaning and same handling as the one the support-need and
     HUD-category engines already put on their reasoning: the line stays on the
     screen, it is kept off every printed copy in both views, and it leaves the
     downloaded record unless a worker ticks the sensitive-fields box. What
     makes these four different from every other offer is that their own TEXT
     is the disclosure. "A naloxone kit", "where and how to reach treatment",
     "after a suicide attempt", "a medical respite bed": a reader of the sheet
     learns the health event from the offer, without ever seeing the answer.

     WHICH ONES, AND WHY NOT THE OTHERS. The line is drawn at an offer whose
     text names a health event or the use of health care. SS-R12 (a regular
     health care connection, on four or more emergency room contacts) is
     deliberately NOT flagged: the count it reads is a prioritization fact that
     already prints on the facts card under the same tick, and flagging the
     offer while the number beside it stays would be a rule that reads as care
     and measures as nothing. SS-R7 (in-home supports) reads the daily-help
     answer, which IS the support-need band and prints as the band. SS-R6
     (transition support) reads a housing-history answer, not a health one.
     Over-redaction has a real cost, named in IR-56's rollback condition: a
     protective instruction a worker needed and did not get on paper.
  --------------------------------------------------------------------------- */
  const addSensitive = (id: string, ruleId: string, suggestion: string, why: string) =>
    out.push({ id, ruleId, suggestion, why, sensitive: true });

  const cont = monthsBetween(str(CORE.episodeStart), input.asOf);
  const age = str(CORE.ageCategory);
  /* WHICH SENTENCE IS TRUE OF THEM. Two of the "why" lines below described the
     person as being inside a period of homelessness, because until now every
     reader of them was. Someone who left a facility and is now in a relative's
     spare room fires the same rules and is not in any period, so the offer
     stays and the sentence changes; nothing about which rules fire moves with
     it. Same fact the instrument rewords its questions on. */
  const housedNow = isHousedSituation(str(CORE.livingSituation));

  if (eq(CORE.barrierMissingId, "no")) {
    add("document_recovery", "SS-R1",
      "Help recovering ID and vital documents, early.",
      "No ID documents at hand, and most programs and leases need them. Fixing this first unblocks everything else.");
  }
  if (eq(CORE.barrierActiveEviction, "yes")) {
    add("legal_aid", "SS-R2",
      "Legal aid for the active eviction case.",
      "An eviction case is in court now, and outcomes are often better with representation.");
  }
  if (eq(CORE.militaryService, "yes")) {
    add("veteran_services", "SS-R3",
      "Veteran-specific services (SSVF, HUD-VASH, HCHV) alongside CoC options, and a Veterans Service Office visit where the veteran in the household can check service-connected or non-service-connected disability benefits.",
      "Military service was reported in the household; veteran programs are a parallel resource system with their own doors in, and SSVF serves the whole veteran family, not only the veteran.");
  }
  if (eq(CORE.naturalSupport, "no")) {
    add("social_connection", "SS-R4",
      "Support rebuilding social connections: peer groups, community activities, whatever fits them.",
      "No safe support network was reported. Isolation can make housing harder to keep; connection helps.");
  }
  if (eq(CORE.livingSituation, "unsheltered") && cont !== null && cont >= 24) {
    add("home_setup_orientation", "SS-R5",
      "A gentle home-setup orientation after move-in: utilities, appliances, mail, neighbors.",
      "After a long stretch outside, home routines can feel unfamiliar at first. That is normal and it passes.");
  }
  if (eq(CORE.housingTrajectory, "institutional_discharge")) {
    add("transition_support", "SS-R6",
      "Transition support after institutional living: building their own routines and community again.",
      housedNow
        ? "They came to where they are staying now from an institutional setting where the structure was not their own."
        : "They came into this period from an institutional setting where the structure was not their own.");
  }
  if (eq(CORE.functionalSupportNeed, "yes")) {
    add("in_home_supports", "SS-R7",
      "In-home supports after housing: ongoing case management and help with daily tasks.",
      "They said keeping housing would take regular help from another person. Plan for it from day one.");
  }
  const WORKING_AGE = new Set(["18_24", "25_34", "35_44", "45_54", "55_59"]);
  if (eq(CORE.incomeAny, "no") && age !== null && WORKING_AGE.has(age)) {
    add("employment_training", "SS-R8",
      "Employment and training services, when they are ready.",
      "No income reported. Earned income strengthens housing stability; readiness comes first.");
  }
  if (eq(CORE.incomeAny, "no")) {
    add("benefits_screening", "SS-R9",
      "A full benefits screening (SNAP, Medicaid, and SOAR help with disability benefits where relevant).",
      "No income was reported; unclaimed benefits are common and worth checking eligibility for.");
  }
  const kids = num(CORE.householdChildren);
  if (kids !== null && kids >= 1) {
    add("family_supports", "SS-R10",
      "Family supports: childcare help and school enrollment through the district's McKinney-Vento liaison.",
      "Children are in the household; school stability is protective for the whole family.");
  }
  if (eq(CORE.childrenElsewhere, "yes")) {
    add("reunification_support", "SS-R11",
      "If they want it, family reunification support once housing is stable.",
      "They have children not currently with them. Offer only; entirely their choice, never assumed.");
  }
  const crisis = num(CORE.crisisContacts12mo);
  if (crisis !== null && crisis >= 4) {
    add("health_connection", "SS-R12",
      "A regular health care connection (community health center) to replace emergency room visits.",
      "Frequent emergency room visits may indicate that no ordinary front door to care exists yet.");
  }
  if (num(CORE.occasions3yr) === 1 && eq(CORE.housingTrajectory, "own_housing_eviction")) {
    add("tenancy_counseling", "SS-R13",
      "Tenant rights and financial counseling to protect the next lease.",
      housedNow
        ? "One period without housing in the past three years, and the place they lost before this one was their own. The next lease can be defended better."
        : "First period without housing, entered through losing their own place. The next lease can be defended better.");
  }

  // Government clinical guidance additions (concepts, never conditions):
  // SAMHSA Overdose Prevention Toolkit: naloxone offered proactively.
  // The item counts a drinking emergency as well as a drug one, so the offer
  // says plainly what naloxone does not do (owner ruling, v0.99.2). The rule
  // and when it fires are unchanged.
  if (eq(CORE.healthOverdoseYear, "yes")) {
    addSensitive("naloxone_kit", "SS-R14",
      "A naloxone kit and two-minute training, for them or anyone around them. Naloxone works for opioid overdoses. It does not work for alcohol.",
      "A drug- or alcohol-related emergency happened in the past year. Naloxone in reach saves lives; carrying it changes nothing about housing.");
    // SAMHSA SBIRT: unconditional access information, decoupled from readiness.
    addSensitive("treatment_access_info", "SS-R15",
      "Information on where and how to reach treatment, ready whenever they want it.",
      "Offered as information only. Wanting it, declining it, or waiting changes nothing about any housing option.");
  }
  // SAMHSA SAFE-T concept: pair risk history with protective connection and a
  // concrete follow-up, not only a hotline.
  if (eq(CORE.healthSuicideAttemptYear, "yes")) {
    addSensitive("crisis_followup", "SS-R16",
      "A scheduled follow-up contact within days, and help reconnecting with one person they trust.",
      "After a suicide attempt, a named person and a concrete follow-up protect better than a number alone. 988 works any hour as well.");
  }
  // HRSA-funded medical respite standard: too ill for the street, not sick
  // enough for a hospital bed.
  const healthEvent = eq(CORE.healthColdInjury, "yes") || eq(CORE.healthOverdoseYear, "yes");
  if (healthEvent || eq(CORE.housingTrajectory, "institutional_discharge")) {
    addSensitive("medical_respite", "SS-R17",
      "A medical respite bed, where the community has one: a place to recover that is not the street.",
      /* D-200 (4), from flag 581: the offer still fires on any facility exit
         (the rule did not change), but that answer lumps a hospital with a
         jail, a treatment program and foster care, and has no date. Fired on
         it alone, the reason says plainly that the facility answer brought it
         up and leaves the judgement to the worker. */
      healthEvent
        ? "A recent health event or facility exit was reported. Recovery housing while healing, where available; never a requirement."
        : "The facility answer brought this up: right before losing housing, they were in a hospital, jail, treatment program or foster care. It fits only if they are still healing from an illness or injury; never a requirement.");
  }

  // Protective factor (strengths-based; the plan starts from what worked).
  if (eq(CORE.housingWorkedBefore, "yes")) {
    add("build_on_what_worked", "SS-R18",
      "Start the housing plan from what worked in their last stable housing.",
      "They had housing that worked for six months or more. The ingredients of that success are the best available blueprint.");
  }

  // Fair Housing Act, 42 U.S.C. 3604(f)(3)(B) (and Section 504 for federally
  // assisted housing): an assistance animal is a reasonable accommodation a
  // housing provider has to consider. HUD's explanation of how to assess such
  // a request, FHEO Notice 2020-01, was WITHDRAWN on 2025-09-17, so the offer
  // names the statute rather than the guidance; the duty is statutory and did
  // not move with the guidance. A letter in hand before the housing search
  // removes a common delay. Offer only; a pet never affects any determination,
  // and no letter is ever required of anyone.
  if (eq(CORE.petsAny, "yes") && !eq(CORE.petPaperwork, "yes")) {
    add("assistance_animal_letter", "SS-R19",
      "Help getting an assistance animal letter (an emotional support or service animal letter). Under the Fair Housing Act, housing providers have to consider assistance animals as a reasonable accommodation; a letter ready in advance removes a common delay.",
      "They have an animal that stays with them and no letter yet. People turn down housing rather than leave an animal, so settle this before the housing search, not after a unit is found.");
  }

  // Routing, not a determination. A minor answering here is in the wrong door,
  // and saying so is the only honest output: youth coordinated entry exists,
  // and nothing about this answer changes any determination on the page.
  if (eq(CORE.ageCategory, "under_18")) {
    add("youth_pathway_routing", "SS-R20",
      "Connect through a youth coordinated entry pathway: a YHDP youth access point, the school district's McKinney-Vento liaison, or a youth-serving provider.",
      "They are under 18. Youth-specific coordinated entry pathways apply for minors, and this preview is designed for adults, so a youth provider should carry the assessment. Nothing on this page is a determination about them.");
  }

  return out;
}
