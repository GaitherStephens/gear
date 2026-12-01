import { isAboveEveryNumber, type ConditionNode, type InstrumentSpec } from "@heat/instrument-schema";
import { type AssessmentInput, getAnswer, isMissing, answeredNumber, answeredValue, answeredEquals, answeredBoundedNumber } from "./answers.js";

/**
 * Deterministic condition evaluation over answers.
 * Missing answers make item-conditions FALSE (except op "missing"),
 * so a decline can never satisfy a scoring condition as if it were an answer.
 */
export function evalCondition(cond: ConditionNode, input: AssessmentInput): boolean {
  switch (cond.kind) {
    case "all":
      return cond.of.every((c) => evalCondition(c, input));
    case "any":
      return cond.of.some((c) => evalCondition(c, input));
    case "not":
      return !evalCondition(cond.of, input);
    case "item": {
      const a = getAnswer(input, cond.itemId);
      switch (cond.op) {
        case "answered":
          return a.state === "answered";
        case "missing":
          return isMissing(a);
        case "eq":
          return cond.value !== undefined && answeredEquals(a, cond.value as never);
        case "neq":
          return a.state === "answered" && cond.value !== undefined && !answeredEquals(a, cond.value as never);
        /* ORDER COMPARISONS AND THE ANSWER THAT IS NOT A NUMBER.

           "I have never had a permanent place" is an answer, not a gap, and it
           is MORE time since a permanent place than any number the box holds.
           A gate asking "12 months or more?" has to say yes to it, or the one
           person whose answer is the least ambiguous version of the thing the
           gate is looking for is the one person the gate skips, purely for
           having said it in words instead of digits. The instrument declares
           which answers carry that order (ItemSchema.namedAnswers) and
           ABOVE_EVERY_NUMBER is the copy the evaluator reads; the schema
           refuses to parse an instrument where the two disagree.

           Every OTHER non-numeric answer stays false in both directions, which
           is what a missing answer already did, so nothing an honest answer
           does here can be worse than saying nothing (the honesty floor). */
        /* AND THE ANSWER THAT IS A FLOOR (0.36.0-pilot, IR-46). "More than a
           year, I am not sure how many months" is an interval whose bottom is
           13. A gte gate at or below 13 is MET by it, because every value the
           interval can hold clears the threshold; an lte gate is never met,
           because the top of the interval is not on the record and answering
           yes would be the evaluator inventing the ceiling the person just
           said they did not have. Both readings match what the honesty floor
           requires: gte can only OPEN a gate a missing answer left shut, and
           lte behaves exactly as a missing answer did. */
        case "gte": {
          if (isAboveEveryNumber(cond.itemId, answeredValue(a))) return true;
          const n = answeredBoundedNumber(cond.itemId, a).value;
          return n !== null && typeof cond.value === "number" && n >= cond.value;
        }
        case "lte": {
          if (isAboveEveryNumber(cond.itemId, answeredValue(a))) return false;
          const b = answeredBoundedNumber(cond.itemId, a);
          if (b.bound === "at_least") return false;
          return b.value !== null && typeof cond.value === "number" && b.value <= cond.value;
        }
        case "in": {
          if (a.state !== "answered" || !Array.isArray(cond.value)) return false;
          return typeof a.value === "string" && (cond.value as string[]).includes(a.value);
        }
      }
    }
  }
}

/* ---------------------------------------------------------------------------
   A CLOSED GATE MEANS THE QUESTION WAS NEVER ASKED.

   Someone answers "yes, housing worked for me before", answers the follow-up,
   then goes back on the check-your-answers screen and changes the first answer
   to "no". The follow-up is now an answer to a question that, on the record as
   it stands, was never asked. It has to leave, and not only from the screen:
   an answer that survives in the payload is an answer some rule can read, and
   disabling_condition (gated on the timeline questions) is exactly the item
   where that would move a chronic-homelessness determination.

   This lived in the reference UI's buildInput() as a private loop. It is a
   rule of the STANDARD, not a habit of one client, so it lives here, is
   exported, and is tested directly instead of through a copy in a test file.

   One pass is enough because every module gate in the instrument reads core
   items only; a test asserts that, so a gate that ever reads a module item
   fails the build rather than silently needing a second pass.
--------------------------------------------------------------------------- */
export function pruneUnaskedAnswers(input: AssessmentInput, instrument: InstrumentSpec): AssessmentInput {
  const answers = { ...input.answers };
  const out: AssessmentInput = { ...input, answers };
  for (const m of instrument.modules) {
    if (evalCondition(m.entryCondition, input)) continue;
    for (const item of m.items) delete answers[item.id];
  }
  /* Core items can be conditional too since 0.23.0-pilot (ItemSchema.askWhen).
     Same rule, same reason, and the stakes are higher here: episode_start
     drives the continuous-pathway arithmetic, so a date answered while
     unsheltered and left behind by a change to "staying with family" would be
     a current-episode length for someone who has a place tonight. Every gate
     is evaluated against the ORIGINAL input, exactly as the module loop is, so
     the order of the two loops cannot matter; the schema refuses gate chains,
     which is what keeps one pass enough. */
  for (const item of instrument.core) {
    if (item.askWhen === undefined) continue;
    if (evalCondition(item.askWhen, input)) continue;
    delete answers[item.id];
  }
  return out;
}
