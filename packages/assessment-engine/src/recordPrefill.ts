import { CORE } from "@heat/instrument-schema";
import type { RecordPrefillReport } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, answeredEquals } from "./answers.js";

/* ---------------------------------------------------------------------------
   PRE-FILL, AND THE TWO RULES THAT MAKE IT PERSON-CENTRED (0.36.0-pilot, IR-49).

   HEAT's phase-3 mode confirms what a record already holds instead of asking
   for it again, and the reason to want that is real: a person in a housing
   crisis should not have to recite their own history to the third worker in a
   week. The reason to be careful about it is equally real, and the HMIS
   retrospective of 2026-09-07 measured it. about 18,000 sessions carried a report of
   currently fleeing violence. About 5,000 of them reached the Category 4 test and
   returned unable to determine under HC-R3a, on elements (ii) "has no other
   residence" and (iii) "lacks the resources or support networks to obtain
   other permanent housing". Nothing collected at project start holds either
   one. (ii) has no FY2026 HMIS element at all. (iii) is asked in the same
   words by 4.12 Current Living Situation Dependent D, but only at a contact,
   only for someone in a non-homeless situation who must leave within 14 days,
   and so almost never for this population: re-measured 2026-12-07 (D-202),
   fewer than 100 of the about 5,000 carried it. The
   record had nothing to say, and the session inherited that nothing as though
   it were a finished answer: 27.1 percent of every fleeing report in the
   study, on the one paragraph of the definition written for survivors.

   So two rules, and neither is optional.

   1. NOTHING PRE-FILLED IS SILENTLY TRUSTED. An answer that arrived from a
      record is marked `source: "record"`, and it is shown to the worker as
      "from the record, confirm or change" before the session treats it as the
      person's answer. A record is a report of what somebody wrote down on some
      earlier day; the person is in the room now, and they are the authority on
      their own life. `awaitingConfirmation` is the work list that makes that a
      screen rather than an intention.

   2. AN ABSENCE IS NEVER INHERITED ON THE ELEMENTS NO RECORD HOLDS. Where the
      session carries a report of fleeing, the two remaining elements of
      24 CFR 578.3 "homeless" (4) are ASKED. A record that is silent about them
      is silent because the question was never on the form, which is a fact
      about the form and not about the person, and reading it as "not asked,
      leave it" is how about 5,000 sessions ended in a shrug. Both questions are
      optional and safe to skip: the instrument says so in its own help text,
      the skip control on those two screens says "Skip this one", and a skip is
      recorded as declined, which every engine already treats as an absence and
      never as a no.

   WHAT THIS DELIBERATELY DOES NOT DO. It does not map 4.12 Current Living
   Situation Dependent C onto `natural_support`. Dependent C asks whether a
   SUBSEQUENT RESIDENCE HAS BEEN IDENTIFIED; HEAT asks whether there is someone
   the person could SAFELY STAY WITH TONIGHT. They are near neighbours and they
   are not the same question, and this is the one element that decides whether
   a fleeing report is recorded as Category 4 at all. Mapping one onto the
   other would put an answer in the person's mouth on exactly the question
   where doing so is least defensible. Recorded as non-recommendation NR-14 and as a labelled sensitivity variant in the study; the non-recommendation stands.
--------------------------------------------------------------------------- */

/** Where an answer came from. Absent means "asked", which is what every
    session that is not a pre-fill has always been. */
export type AnswerSource = "asked" | "record";

/** The two elements of 24 CFR 578.3 "homeless" (4) that an HMIS record does not
    hold at project start, and that a pre-filled session therefore asks rather
    than inherits whenever a report of fleeing is on the record. (The name is
    older than D-202: element (iii) can arrive from a 4.12 Dependent D answer
    on a contact record, and then it is an answer from a record, shown for
    confirmation like any other. What this list stops is an ABSENCE being
    inherited, and that is unchanged.) */
export const CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD: readonly string[] = [
  CORE.naturalSupport,
  "safety_other_housing_resources"
];

export function sourceOf(input: AssessmentInput, itemId: string): AnswerSource {
  return input.answers[itemId]?.source ?? "asked";
}

/**
 * The pre-fill report. Empty on every session that is not a pre-fill, which is
 * every session HEAT runs today, so the shape is stable and the arrays say
 * exactly what happened.
 */
export function buildRecordPrefillReport(input: AssessmentInput): RecordPrefillReport {
  const awaitingConfirmation = Object.keys(input.answers)
    .filter((id) => input.answers[id]?.source === "record" && input.answers[id]?.answer.state === "answered")
    .sort();

  /* The fleeing report itself may have come from a record or from the person;
     either way it is what opens this. HC-R3a fires on element (i) alone, so
     this is exactly the population the study measured. */
  const fleeing = answeredEquals(getAnswer(input, CORE.safetyFleeingViolence), "yes");
  const mustAskRatherThanInherit = !fleeing
    ? []
    : CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD.filter((id) => {
      const a = getAnswer(input, id);
      /* An answer the person gave in this session needs nothing. An answer
         from a record needs confirming, and is already on the list above. What
         is named here is the ABSENCE that arrived with the record: nothing
         collected at project start carries these two, so a pre-filled session
         reaches them with nothing, and nothing is not an answer. */
      return a.state !== "answered" && sourceOf(input, id) === "record";
    });

  return { awaitingConfirmation, mustAskRatherThanInherit };
}

/**
 * Strips a record-sourced ABSENCE on the two Category 4 elements, so that no
 * consumer can read one as a settled state. It is a deletion, not a rewrite:
 * the item goes back to being unanswered, the client asks it, and every engine
 * sees what it saw before, which is nothing. Applied by runAssessment at its
 * entry so the guarantee belongs to the standard rather than to one client.
 */
export function dropInheritedAbsences(input: AssessmentInput): AssessmentInput {
  const report = buildRecordPrefillReport(input);
  if (report.mustAskRatherThanInherit.length === 0) return input;
  const answers = { ...input.answers };
  for (const id of report.mustAskRatherThanInherit) delete answers[id];
  return { ...input, answers };
}
