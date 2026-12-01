import { type InstrumentSpec } from "@heat/instrument-schema";
import type { CompletenessResult } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, isMissing } from "./answers.js";
import { evalCondition } from "./conditions.js";

/**
 * Completeness over the universal core. No one gets a low-confidence "low need" label:
 * the level here gates how other outputs may be presented.
 * Thresholds are placeholder pending pilot data; contract is final.
 */
export function evaluateCompleteness(
  input: AssessmentInput,
  instrument: InstrumentSpec
): CompletenessResult {
  /* A CONDITIONAL CORE ITEM THAT WAS NOT ASKED IS NOT MISSING.

     askWhen (0.23.0-pilot) put the first gate inside the core, and a gate the
     instrument closed is not information the person withheld. Both the
     numerator and the DENOMINATOR drop, or a doubled-up person who was never
     asked when their current street period started would score as less
     complete than an identical session on the street, purely for a question
     that could not apply to them. Module items have always been outside this
     count for the same reason. */
  const asked = instrument.core.filter(
    (item) => item.askWhen === undefined || evalCondition(item.askWhen, input)
  );
  const missingItems = asked
    .map((item) => item.id)
    .filter((id) => isMissing(getAnswer(input, id)));

  const coreCount = asked.length;
  const ratio = coreCount === 0 ? 0 : missingItems.length / coreCount;

  const level: CompletenessResult["level"] =
    missingItems.length === 0 ? "sufficient" : ratio <= 0.25 ? "some_missing" : "insufficient";

  const affectedOutputs: string[] = [];
  if (missingItems.length > 0) {
    affectedOutputs.push("housing_support_need");
    if (missingItems.some((id) => id.startsWith("safety_"))) affectedOutputs.push("immediate_action");
    if (
      missingItems.some((id) =>
        ["episode_start", "occasions_3yr", "months_homeless_3yr", "disabling_condition"].includes(id)
      )
    ) {
      affectedOutputs.push("chronicity");
    }
    affectedOutputs.push("intervention_discussion");
  }

  return { level, missingItems, affectedOutputs };
}
