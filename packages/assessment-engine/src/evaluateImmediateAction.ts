import { CORE } from "@heat/instrument-schema";
import type { ImmediateActionResult, RuleRef } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, isMissing, answeredEquals } from "./answers.js";

/**
 * Immediate Action: ESI-style workflow routing ONLY. Never allocation.
 * Single safety items MAY trigger urgent routing (the one permitted cliff class).
 * Rules IA-R1..IA-R3.
 */
export function evaluateImmediateAction(input: AssessmentInput): ImmediateActionResult {
  const danger = getAnswer(input, CORE.safetyDangerNow);
  const medical = getAnswer(input, CORE.safetyMedicalNow);
  const fleeing = getAnswer(input, CORE.safetyFleeingViolence);
  const missing: string[] = [];
  if (isMissing(danger)) missing.push(CORE.safetyDangerNow);
  if (isMissing(medical)) missing.push(CORE.safetyMedicalNow);
  if (isMissing(fleeing)) missing.push(CORE.safetyFleeingViolence);

  const reasoning: RuleRef[] = [];

  if (answeredEquals(danger, "yes")) {
    reasoning.push({
      ruleId: "IA-R1",
      itemIds: [CORE.safetyDangerNow],
      statement: "Reported current danger; route to emergency response now."
    });
    return {
      construct: "immediate_action",
      status: "determined",
      value: "emergency_response_now",
      affectedByMissingItems: missing,
      reasoning
    };
  }

  if (answeredEquals(medical, "yes")) {
    reasoning.push({
      ruleId: "IA-R1b",
      itemIds: [CORE.safetyMedicalNow],
      statement: "Reported a serious medical need right now; route to emergency medical response."
    });
    return {
      construct: "immediate_action",
      status: "determined",
      value: "emergency_response_now",
      affectedByMissingItems: missing,
      reasoning
    };
  }

  if (answeredEquals(fleeing, "yes")) {
    reasoning.push({
      ruleId: "IA-R2",
      itemIds: [CORE.safetyFleeingViolence],
      /* The sentence names a disclosure, so it never reaches a printed page in
         any view. The ROUTING it describes is unaffected: safety routing keys
         on this answer alone and is independent of any HUD category. */
      sensitive: true,
      statement: "Currently fleeing violence; route to urgent same-day response and DV-specific process."
    });
    return {
      construct: "immediate_action",
      status: "determined",
      value: "urgent_same_day",
      affectedByMissingItems: missing,
      reasoning
    };
  }

  reasoning.push({
    ruleId: "IA-R3",
    itemIds: [CORE.safetyDangerNow, CORE.safetyMedicalNow, CORE.safetyFleeingViolence],
    statement:
      missing.length > 0
        ? "No immediate emergency identified from entered information; safety items unanswered, treat as provisional."
        : "No immediate emergency identified from entered information."
  });

  // Declined/unknown safety answers are NEVER treated as "no danger": status drops to provisional.
  return {
    construct: "immediate_action",
    status: missing.length > 0 ? "provisional" : "determined",
    value: "no_immediate_emergency_identified",
    affectedByMissingItems: missing,
    reasoning
  };
}
