import { lowerBoundOf } from "@heat/instrument-schema";

/**
 * Answer semantics (CONSTRUCT_MAP.md §4).
 * declined / unknown / not_asked / not_applicable / answered("no") / answered(0)
 * are DISTINCT and never coerced. Declining is never scored as absence.
 */

export type AnswerValue = string | number | boolean | string[];

/* ---------------------------------------------------------------------------
   AN ANSWER THAT IS A FLOOR RATHER THAN A POINT (0.36.0-pilot, IR-46).

   Some true answers are intervals. A person who has been outside for years
   does not carry a month count, and an HMIS record that says 3.917 Field 5
   code 113, "more than 12 months", is an interval of 13 to 36 rather than a
   number. Until this existed, both had to be passed to the engines as a point,
   the honest point was the bottom of the interval, and the contradiction gate
   then read that floor as a claim: a person whose episode date implied twenty
   months and whose record said "more than twelve" arrived at CH-R1 as "20
   against 13" and was told they had contradicted themselves. They had not. 13
   was a floor.

   So an answered state may declare that its value is a LOWER BOUND. Two rules
   govern it everywhere, and both are absolute:

     1. The number is a floor and may only ever be read as a floor. The
        pathway arithmetic still reads it, because reading the bottom of an
        interval is conservative in the only direction that matters. The gate
        compares intervals.
     2. It may never be presented as what the person said. Every surface that
        renders the value says "at least 13 months" or "more than a year".
        docs/CHRONICITY_RULES.md, CH-R1d, states this as a requirement of the
        rule rather than a preference of the page.

   `bound` is absent on every answer that is a point, so nothing that already
   existed changes shape, and a consumer that has never heard of a bound reads
   the floor, which is the safe reading.
--------------------------------------------------------------------------- */
export type AnswerBound = "at_least";

export type AnswerState =
  | { state: "answered"; value: AnswerValue; bound?: AnswerBound }
  | { state: "declined" }
  | { state: "unknown" }
  | { state: "not_asked" }
  | { state: "not_applicable" };

export const PROVENANCE = [
  "participant_reported",
  "assessor_observed",
  "document_reviewed",
  "hmis_confirmed",
  "external_admin_confirmed"
] as const;
export type Provenance = (typeof PROVENANCE)[number];

export interface AnswerRecord {
  itemId: string;
  answer: AnswerState;
  provenance?: Provenance;
  /* -------------------------------------------------------------------------
     WHERE THE ANSWER CAME FROM, which is not the same question as `provenance`
     (0.36.0-pilot, IR-49).

     `provenance` says what KIND of evidence stands behind the answer: the
     person said it, a worker observed it, a document showed it. `source` says
     how it got into THIS SESSION: somebody asked the question just now, or the
     tool copied it out of a record before anybody said anything.

     They are different because a pre-filled answer needs a different thing
     done to it. It is shown to the worker as "from the record, confirm or
     change" and it does not count as the person's answer until they have seen
     it. Absent means "asked", which is what every session HEAT runs today is.
  ------------------------------------------------------------------------- */
  source?: import("./recordPrefill.js").AnswerSource;
}

export interface AssessmentInput {
  instrumentVersion: string;
  mode: import("@heat/output-schema").AdministrationMode;
  /** Deterministic reference date (YYYY-MM-DD). Passed in, never read from a clock. */
  asOf: string;
  answers: Record<string, AnswerRecord>;
}

export function getAnswer(input: AssessmentInput, itemId: string): AnswerState {
  return input.answers[itemId]?.answer ?? { state: "not_asked" };
}

/** Missing for determination purposes. not_applicable is NOT missing: it is a resolved state. */
export function isMissing(a: AnswerState): boolean {
  return a.state === "declined" || a.state === "unknown" || a.state === "not_asked";
}

export function answeredValue(a: AnswerState): AnswerValue | null {
  return a.state === "answered" ? a.value : null;
}

export function answeredEquals(a: AnswerState, value: AnswerValue): boolean {
  if (a.state !== "answered") return false;
  if (Array.isArray(a.value) && Array.isArray(value)) {
    return a.value.length === value.length && a.value.every((v, i) => v === value[i]);
  }
  return a.value === value;
}

export function answeredNumber(a: AnswerState): number | null {
  return a.state === "answered" && typeof a.value === "number" && Number.isFinite(a.value)
    ? a.value
    : null;
}

/* ---------------------------------------------------------------------------
   THE ONE READER OF A BOUND, so every engine asks the same question.

   Two different things produce a bounded quantity and they arrive in different
   shapes, which is exactly the kind of difference that grows two code paths if
   it is not resolved once:

     a PRE-FILL from a ceiling code    a NUMBER carrying bound: "at_least",
                                       because the record holds a real floor
                                       and nothing else;
     the PERSON'S OWN named answer     a STRING the instrument declares as
                                       order "at_least" with a lowerBound,
                                       because a person picks a phrase off a
                                       screen and does not type a bound.

   Both mean the same thing to every rule, so both come out of here the same
   way. `bound` is "exact" whenever there is no floor to speak of, including
   when there is no number at all, so a caller that ignores the second field
   behaves exactly as it did before bounds existed.
--------------------------------------------------------------------------- */
export interface BoundedNumber {
  /** The number a rule may read. When bound is "at_least" this is the FLOOR
      of an interval whose top is not on the record, never a reported value. */
  value: number | null;
  bound: "exact" | "at_least";
}

export function answeredBoundedNumber(itemId: string, a: AnswerState): BoundedNumber {
  const n = answeredNumber(a);
  if (n !== null) {
    return { value: n, bound: a.state === "answered" && a.bound === "at_least" ? "at_least" : "exact" };
  }
  const floor = a.state === "answered" ? lowerBoundOf(itemId, a.value) : null;
  return floor === null ? { value: null, bound: "exact" } : { value: floor, bound: "at_least" };
}

/** True when this answer carries a floor rather than a point, from either
    source. Read by the surfaces that have to say "at least" instead of a
    number, and by nothing that computes. */
export function isLowerBoundAnswer(itemId: string, a: AnswerState): boolean {
  return answeredBoundedNumber(itemId, a).bound === "at_least";
}
