import { CORE } from "@heat/instrument-schema";
import type { FlagId } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, answeredEquals, answeredNumber } from "./answers.js";

/**
 * Case-worker flags (spec v4 §7). Pure, deterministic, derived only from
 * answered facts: a missing answer never creates OR suppresses a flag by
 * being treated as an answer. Safety information is deliberately NOT a flag:
 * it surfaces only through the Immediate Action determination so it never
 * sits casually on a printed card (spec v4 §7.1).
 */
export function deriveFlags(input: AssessmentInput): FlagId[] {
  const flags: FlagId[] = [];
  const num = (id: string) => answeredNumber(getAnswer(input, id));
  const eq = (id: string, v: string) => answeredEquals(getAnswer(input, id), v);

  if (eq(CORE.militaryService, "yes")) flags.push("veteran");
  const children = num(CORE.householdChildren);
  if (children !== null && children >= 1) flags.push("family_with_children");
  if (eq(CORE.childrenElsewhere, "yes")) flags.push("children_elsewhere");
  // Routing, never a determination: a minor belongs in a youth coordinated
  // entry pathway, and this preview is designed for adults. The flag carries
  // that fact to the worker; no rule anywhere reads it.
  if (eq(CORE.ageCategory, "under_18")) flags.push("minor");
  if (eq(CORE.ageCategory, "18_24")) flags.push("youth_18_24");
  // Two bands sit above the age-60 mortality threshold; the 62 split exists
  // because communities fund against it, and no rule keys on 62 itself.
  if (eq(CORE.ageCategory, "60_61") || eq(CORE.ageCategory, "62_plus")) flags.push("older_adult");
  if (eq(CORE.incomeAny, "no")) flags.push("zero_income");
  if (eq(CORE.livingSituation, "unsheltered")) flags.push("unsheltered");
  const occasions = num(CORE.occasions3yr);
  if (occasions === 1) flags.push("first_time_homeless");
  const crisis = num(CORE.crisisContacts12mo);
  if (crisis !== null && crisis >= 4) flags.push("high_utilizer");
  if (eq(CORE.imminentHousingLoss, "yes")) flags.push("imminent_housing_loss");
  if (eq(CORE.barrierMissingId, "no")) flags.push("id_documents_missing");
  if (eq(CORE.barrierActiveEviction, "yes")) flags.push("active_eviction");
  if (eq(CORE.naturalSupport, "yes")) flags.push("diversion_candidate");
  // Context, not a barrier: a pet is a housing-match fact (and an offer of help
  // with an assistance-animal letter), never anything a determination reads.
  if (eq(CORE.petsAny, "yes")) flags.push("pet_household");

  return flags;
}
