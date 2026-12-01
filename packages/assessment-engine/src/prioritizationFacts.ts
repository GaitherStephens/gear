import type {
  ChronicityResult,
  DocumentationFact,
  MissingKind,
  PrioritizationFact,
  PrioritizationFacts
} from "@heat/output-schema";
import { getAnswer, type AssessmentInput } from "./answers.js";

/* Documentation checklist split: documents to COLLECT vs HUD counting rules.
   Unrecognized items default to the collect list, never hidden.

   This lived in the reference UI until 2026-08-28 and is now the standard's,
   because the count is a fact the payload carries and the page merely draws.
   Only the pure how-it-counts rules fold away. "Homelessness history evidence
   in the required order..." names a document to COLLECT, so it stays visible
   even though it carries the order rule. */
export function isCountingRule(s: string): boolean {
  return /Self-certification may cover|is a break with no credit/.test(s);
}

/** Which kind of absent, read from the answer state. not_applicable, and any
    answered-but-unusable value, report as not_asked, the same way the
    reference UI has always reported them: the vocabulary describes the
    interview, and "not asked" is the honest default when nothing else was
    recorded. */
function missingKindOf(input: AssessmentInput, itemId: string): MissingKind {
  const a = getAnswer(input, itemId);
  if (a.state === "declined") return "declined";
  if (a.state === "unknown") return "unknown";
  return "not_asked";
}

function fact<T>(input: AssessmentInput, itemId: string, value: T | null): PrioritizationFact<T> {
  return value === null
    ? { value: null, missing: missingKindOf(input, itemId) }
    : { value, missing: null };
}

/**
 * The typed Assessment/Policy boundary (see the block comment on
 * PrioritizationFacts in @heat/output-schema).
 *
 * EVERY value here is read from something the pipeline has ALREADY computed,
 * or from the already-pruned input. Nothing is derived twice, nothing new is
 * inferred, and no determination depends on this object: it is the last thing
 * the pipeline builds and nothing reads it back. That is deliberate. A facts
 * object that could move a determination would be a policy engine wearing a
 * data structure's name.
 *
 * `input` must be the PRUNED input (runAssessment prunes at its entry), so a
 * module answer whose gate no longer passes reports as "not asked" rather than
 * as a lingering value.
 */
export function buildPrioritizationFacts(
  input: AssessmentInput,
  chronicity: ChronicityResult
): PrioritizationFacts {
  const a = chronicity.arithmetic;

  const outstandingCount = chronicity.documentationChecklist.filter((d) => !isCountingRule(d)).length;
  const documentation: DocumentationFact = {
    value: outstandingCount === 0,
    missing: null,
    outstandingCount
  };

  const living = getAnswer(input, "living_situation");
  const livingValue = living.state === "answered" && typeof living.value === "string" ? living.value : null;

  const vet = getAnswer(input, "military_service");
  const vetValue: "yes" | "no" | null =
    vet.state === "answered" && (vet.value === "yes" || vet.value === "no") ? vet.value : null;

  return {
    /* Normally always determined: the chronicity engine resolves to a value
       in every case, including "unable_to_determine", which is itself a
       determination. The one exception is a proxy session, where the value was
       suppressed before this ran (proxyPreparation.ts), and the facts object
       has to say the same thing the construct says or the payload contradicts
       itself in the one place a policy engine would read. "not_determined_proxy"
       is a fourth KIND of absent, next to declined, unknown and not asked:
       nobody withheld it and nobody failed to ask, the session was the wrong
       kind of session to conclude from. */
    chronicHomelessness: chronicity.value === null
      ? { value: null, missing: "not_determined_proxy" }
      : { value: chronicity.value, missing: null },
    chronicDocumentationComplete: documentation,
    monthsHomelessPast3Years: fact(input, "months_homeless_3yr", a.cumulativeMonths),
    episodesPast3Years: fact(input, "occasions_3yr", a.occasions),
    currentLivingSituation: fact(input, "living_situation", livingValue),
    veteranHousehold: fact(input, "military_service", vetValue),
    disablingCondition: fact(
      input,
      "disabling_condition",
      a.disablingCondition === "missing" ? null : a.disablingCondition
    )
  };
}
