import type { InstrumentSpec } from "@heat/instrument-schema";
import {
  SCHEMA_VERSION,
  type AssessmentResultPayload,
  type LocalConfig
} from "@heat/output-schema";
import type { AssessmentInput } from "./answers.js";
import { pruneUnaskedAnswers } from "./conditions.js";
import { evaluateImmediateAction } from "./evaluateImmediateAction.js";
import { evaluateHousingSupportNeed } from "./evaluateHousingSupportNeed.js";
import { buildInterventionDiscussionSet } from "./buildInterventionDiscussionSet.js";
import { evaluateCompleteness } from "./evaluateCompleteness.js";
import { buildReasoningTrace } from "./buildReasoningTrace.js";
import { extractChronicityInput, extractHudCategoryInput } from "./extractChronicity.js";
import { evaluateChronicity, evaluateHudCategory, CHRONICITY_RULES_VERSION } from "@heat/chronicity-engine";
import { deriveFlags } from "./deriveFlags.js";
import { buildSoftSupports } from "./softSupports.js";
import { buildReassessment } from "./reassess.js";
import { buildPrioritizationFacts } from "./prioritizationFacts.js";
import { buildRecordPrefillReport, dropInheritedAbsences } from "./recordPrefill.js";
import {
  isPreparationOnly,
  suppressChronicity,
  suppressDiscussionSet,
  suppressHudCategory,
  suppressSupportNeed
} from "./proxyPreparation.js";

export * from "./answers.js";
export * from "./canonicalize.js";
export * from "./conditions.js";
export { resolvingItemsForChronicity } from "./chronicityGap.js";
export { evaluateImmediateAction } from "./evaluateImmediateAction.js";
export { evaluateHousingSupportNeed } from "./evaluateHousingSupportNeed.js";
export { buildInterventionDiscussionSet } from "./buildInterventionDiscussionSet.js";
export { evaluateCompleteness } from "./evaluateCompleteness.js";
export { buildReasoningTrace } from "./buildReasoningTrace.js";
export { extractChronicityInput, extractHudCategoryInput, distillSituation } from "./extractChronicity.js";
export { checkConsistency, type CrossCheckConflict, type ConflictVoice } from "./crossChecks.js";
export { deriveFlags } from "./deriveFlags.js";
export { buildSoftSupports } from "./softSupports.js";
export { buildReassessment } from "./reassess.js";
export { buildPrioritizationFacts, isCountingRule } from "./prioritizationFacts.js";
export {
  buildRecordPrefillReport, dropInheritedAbsences, sourceOf,
  CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD, type AnswerSource
} from "./recordPrefill.js";
export {
  PROXY_STATUS,
  isPreparationOnly,
  suppressChronicity,
  suppressDiscussionSet,
  suppressHudCategory,
  suppressSupportNeed
} from "./proxyPreparation.js";

/**
 * Full deterministic pipeline. Pure: no clocks, no randomness, no IO.
 * Identical (input, instrument, localConfig) → byte-identical canonical payload.
 *
 * ---------------------------------------------------------------------------
 * EVERY CONSUMER GETS THE PRUNING GUARANTEE, not only the one that remembered.
 *
 * pruneUnaskedAnswers is a rule of the standard: an answer to a question the
 * record says was never asked is not data, and a rule that reads it is reading
 * a session that could not have happened. Until now the rule was applied by
 * the reference UI's buildInput() and by nothing else, so the guarantee held
 * for exactly one caller. An HMIS import, a batch re-run, a partner client, or
 * a test that hands over a hand-built answer map got the unpruned behaviour,
 * and the difference is not cosmetic: disabling_condition read outside its
 * gate moves a chronic-homelessness determination, and an episode date left
 * behind by a back-edit into a housed situation is a current-period length for
 * someone who has a place tonight.
 *
 * So the pipeline prunes its own input, once, at the entry. It is idempotent
 * by construction, which is what makes the double call from the reference UI
 * free: pruning only ever deletes module items and gated core items, and the
 * schema refuses to let any gate read either of those (no chains), so the
 * second pass sees exactly the gates the first pass saw and deletes nothing
 * more. Callers that already pruned are byte-identical; callers that never did
 * now match them.
 * ---------------------------------------------------------------------------
 */
export function runAssessment(
  rawInput: AssessmentInput,
  instrument: InstrumentSpec,
  localConfig: LocalConfig
): AssessmentResultPayload {
  /* An absence that arrived with a record is not an answer, and the two
     Category 4 elements an HMIS record does not hold at project start are
     dropped back to unanswered
     before anything reads them (IR-49). Applied here, at the pipeline entry
     and beside the pruning rule, so every consumer gets it rather than only
     the client that remembered. Idempotent: it deletes, it never writes. */
  const input = dropInheritedAbsences(pruneUnaskedAnswers(rawInput, instrument));
  const immediateAction = evaluateImmediateAction(input);
  const rawChronicity = evaluateChronicity(extractChronicityInput(input), input.asOf);
  const rawHudCategory = evaluateHudCategory(extractHudCategoryInput(input));
  const rawSupportNeed = evaluateHousingSupportNeed(input, instrument);
  /* The discussion set is built from the UNSUPPRESSED chronicity and support
     need, so that the suppression below is a single decision applied at one
     point rather than a behaviour the engines have to know about. Every engine
     above is written as though every session concluded; exactly one place
     decides that a proxy session does not. */
  const rawDiscussion = buildInterventionDiscussionSet(
    input,
    rawChronicity,
    rawSupportNeed,
    localConfig
  );

  /* -------------------------------------------------------------------------
     PROXY MODE IS PREPARATION-ONLY (docs/PROXY_MODE_POLICY.md).

     The engines ran. Four of their five conclusions are withheld, with the
     status saying why, because a session where the person is not present is
     not a session HUD's own rules let anything be concluded from. See
     proxyPreparation.ts for the citations and for what deliberately survives.

     Applied HERE, before the trace and the facts object are built, so that
     everything downstream is derived from the suppressed values and the
     payload cannot contradict itself. --------------------------------- */
  const preparationOnly = input.mode === "proxy_administered";
  const chronicity = preparationOnly ? suppressChronicity(rawChronicity) : rawChronicity;
  const hudCategory = preparationOnly ? suppressHudCategory(rawHudCategory) : rawHudCategory;
  const housingSupportNeed = preparationOnly ? suppressSupportNeed(rawSupportNeed) : rawSupportNeed;
  const interventionDiscussion = preparationOnly ? suppressDiscussionSet(rawDiscussion) : rawDiscussion;

  const completeness = evaluateCompleteness(input, instrument);
  const reasoningTrace = buildReasoningTrace({
    immediateAction,
    chronicity,
    housingSupportNeed,
    interventionDiscussion
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    instrumentVersion: instrument.instrumentVersion,
    chronicityRulesVersion: CHRONICITY_RULES_VERSION,
    localConfigVersion: localConfig.localConfigVersion,
    mode: input.mode,
    flags: deriveFlags(input),
    immediateAction,
    chronicity,
    hudCategory,
    housingSupportNeed,
    interventionDiscussion,
    softSupports: buildSoftSupports(input),
    reassessment: buildReassessment(input, immediateAction, chronicity, housingSupportNeed, completeness),
    completeness,
    reasoningTrace,
    /* The typed Assessment/Policy boundary, built LAST and read back by
       nothing: no determination above depends on it. Adding it is additive by
       construction, which is what makes the corpus proof possible (every other
       key is byte-identical to the build that had no facts object at all). */
    prioritizationFacts: buildPrioritizationFacts(input, chronicity),
    /* Built from rawInput, not the pruned-and-dropped input: the whole point
       of the second list is to name the items this pipeline just dropped. */
    recordPrefill: buildRecordPrefillReport(pruneUnaskedAnswers(rawInput, instrument)),
    humanReviewRequired: true
  };
}

/* Re-exported so a consumer can ask the payload rather than the input.
   isPreparationOnly reads the STATUS, not the mode: a payload that arrived
   from somewhere else still answers correctly. */
export { isPreparationOnly as payloadIsPreparationOnly };
