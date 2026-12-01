import type {
  ChronicityResult,
  DiscussionSetResult,
  ImmediateActionResult,
  ReasoningTraceEntry,
  SupportNeedResult
} from "@heat/output-schema";

/**
 * Flattens per-construct reasoning into the ordered, plain-language trace.
 * Every entry resolves to a rule ID and source items (audit requirement).
 */
export function buildReasoningTrace(results: {
  immediateAction: ImmediateActionResult;
  chronicity: ChronicityResult;
  housingSupportNeed: SupportNeedResult;
  interventionDiscussion: DiscussionSetResult;
}): ReasoningTraceEntry[] {
  const entries: ReasoningTraceEntry[] = [];
  let order = 0;

  /* `sensitive` travels with the entry. Without it every surface that renders
     the trace has to keep its own list of which rule ids reveal safety or
     health history, and a rule added in one place is a leak in the other. */
  const push = (construct: string, refs: { ruleId: string; itemIds: string[]; statement: string; sensitive?: boolean | undefined }[]) => {
    for (const r of refs) {
      entries.push({
        order: order++, construct, ruleId: r.ruleId, itemIds: r.itemIds, statement: r.statement,
        ...(r.sensitive === true ? { sensitive: true as const } : {})
      });
    }
  };

  push("immediate_action", results.immediateAction.reasoning);
  push("chronicity", results.chronicity.reasoning);
  push("housing_support_need", results.housingSupportNeed.reasoning);
  for (const opt of results.interventionDiscussion.options) {
    push("intervention_discussion", opt.reasons);
  }
  for (const s of results.interventionDiscussion.suppressed) {
    entries.push({
      order: order++,
      construct: "intervention_discussion",
      ruleId: "ID-SUPPRESS",
      itemIds: [],
      statement: `Suppressed ${s.projectType}: ${s.reason}`
    });
  }
  return entries;
}
