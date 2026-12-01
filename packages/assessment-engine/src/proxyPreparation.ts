import type {
  AssessmentResultPayload,
  ChronicityResult,
  DiscussionSetResult,
  HudCategoryResult,
  SupportNeedResult
} from "@heat/output-schema";

/* ---------------------------------------------------------------------------
   PROXY MODE IS PREPARATION-ONLY. THE SUPPRESSION IS THE STANDARD'S, NOT A
   SCREEN'S.

   A proxy session is one where a helper answers and the person being assessed
   is not there. HEAT runs its engines on that session and then refuses to
   publish four of the five conclusions they reached. The reasoning, with its
   citations, is docs/PROXY_MODE_POLICY.md; the four load-bearing constraints
   are:

     - 24 CFR 576.500(e)(5). Category 4 evidence is an ORAL STATEMENT BY THE
       INDIVIDUAL OR HEAD OF HOUSEHOLD SEEKING ASSISTANCE. A person who is not
       in the room has not given one, so a proxy cannot establish Category 4.
     - HMIS FY2026 element 4.19. "Data Collected About" is the head of
       household, and Assessment Type offers Phone, Virtual and In Person and
       nothing else. There is no row a proxy session fits, so recording one as
       an assessment misstates the record rather than documenting it.
     - CPD-17-01 II.B.11 and II.B.12(b). The participant may refuse any
       question and controls what is disclosed. Neither right can be exercised
       by somebody else, so an answer a proxy gives is not a waiver of either.
     - VAWA 34 U.S.C. 12291(b)(2), 24 CFR 578.103(b), CPD-17-01 II.B.10.
       Survivor-directed confidential access. A safety status routed through an
       unknown third party is the exact disclosure those rules exist to stop.

   Collateral information is not banned by any of that, and HEAT does not ban
   it: 24 CFR 578.103(a)(4)(iv)(A) contemplates an oral referral RECORDED BY
   THE INTAKE WORKER, and 576.500(b) sets out an evidence hierarchy that
   third-party documentation sits inside. What none of them contemplates is
   collateral information as THE INTERVIEW. So the collecting survives here and
   the concluding does not.

   WHY IT LIVES IN THE ENGINE. A rule enforced by a render function is enforced
   for exactly one renderer. The payload is the artifact that travels (into a
   download, an HMIS import, a partner client), so the suppression is applied
   to the payload, once, before it is assembled, and every consumer gets it.

   WHAT SURVIVES, AND WHY EACH ONE IS NOT A CONCLUSION.
     - immediateAction. NOT suppressed. It is safety triage, it routes to 911
       and 988, and a helper who has just learned somebody is in danger is
       exactly the person who needs it. It concludes nothing about eligibility.
     - chronicity.documentationChecklist. A list of what a file will need. It
       is the whole point of a preparation session.
     - chronicity.arithmetic and chronicity.reasoning. What was entered and
       what was read. Kept because the "one answer away" prompt is derived from
       them (chronicityGap.ts), and because a preparation session that cannot
       say what is still missing prepares nothing.
     - completeness, flags, softSupports, reassessment. None is a determination
       about eligibility or level of need.

   WHAT DOES NOT SURVIVE.
     - The four values, replaced by null, with the status saying why.
     - hudCategory.reasoning and hudCategory.notes, emptied. This is stricter
       than the other three and deliberately so: this is the field that can
       carry Category 4, and a reasoning line naming the safety path would
       re-disclose exactly what the VAWA rule above protects.
     - housingSupportNeed.reasoning, emptied: each line states the basis for a
       band that no longer exists.
     - interventionDiscussion, emptied both lists. A discussion set is a set of
       options to raise WITH A PERSON, and raising them with somebody else is
       the thing this mode must not do.

   DETERMINISM. Every function here is pure and total: same payload in, same
   payload out, no clocks, no ordering choices. The suppressed payload
   canonicalizes exactly like any other.
--------------------------------------------------------------------------- */

export const PROXY_STATUS = "not_determined_proxy" as const;

export function suppressChronicity(c: ChronicityResult): ChronicityResult {
  return { ...c, status: PROXY_STATUS, value: null };
}

export function suppressHudCategory(h: HudCategoryResult): HudCategoryResult {
  return { ...h, status: PROXY_STATUS, value: null, sensitive: false, notes: [], reasoning: [] };
}

export function suppressSupportNeed(s: SupportNeedResult): SupportNeedResult {
  /* The IR-48 floor goes with the value and the reasoning, and for the same
     reason: "at least moderate" is a conclusion about the person, reached from
     answers somebody else gave. A preparation session concludes nothing, and a
     floor is not an exception to that because it is smaller. */
  const { indeterminateFloor: _floor, ...rest } = s;
  return { ...rest, status: PROXY_STATUS, value: null, reasoning: [] };
}

export function suppressDiscussionSet(d: DiscussionSetResult): DiscussionSetResult {
  return { ...d, status: PROXY_STATUS, options: [], suppressed: [] };
}

/** True when this payload carries no determinations because a proxy answered.
    One reader for every surface, so "is this a preparation session" is never
    re-derived from the mode in one place and from a status in another. */
export function isPreparationOnly(p: AssessmentResultPayload): boolean {
  return p.chronicity.status === PROXY_STATUS;
}
