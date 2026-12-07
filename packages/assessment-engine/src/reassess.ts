import { CORE } from "@heat/instrument-schema";
import { monthsBetween } from "@heat/chronicity-engine";
import type { ChronicityResult, CompletenessResult, ImmediateActionResult, ReassessmentResult, SupportNeedResult } from "@heat/output-schema";
import { type AssessmentInput, getAnswer, answeredEquals, answeredNumber, answeredValue, answeredBoundedNumber } from "./answers.js";

/**
 * Reassessment guidance: the clinical "return precautions" + score-driven
 * reassessment clock, made deterministic.
 * - Interval follows the band, like NEWS2: higher need, shorter clock.
 * - Triggers are SPECIFIC and keyed to this person's actual answers (NICE
 *   safety-netting: never "contact us if your situation changes").
 * Rules RA-R1..RA-R8. Guidance only; never feeds any determination.
 */

const INTERVALS: Record<string, number> = {
  emergency: 3, urgent: 3,
  very_high: 14, high: 30, moderate: 60, lower: 90, indeterminate: 14
};

function addDaysIso(iso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function addMonthsYm(ym: string, months: number): string | null {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return null;
  const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + months;
  const y = Math.floor(total / 12);
  const mo = (total % 12) + 1;
  return `${y}-${String(mo).padStart(2, "0")}`;
}

function monthName(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const names = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  return `${names[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

export function buildReassessment(
  input: AssessmentInput,
  immediateAction: ImmediateActionResult,
  chronicity: ChronicityResult,
  supportNeed: SupportNeedResult,
  completeness: CompletenessResult
): ReassessmentResult {
  const triggers: ReassessmentResult["triggers"] = [];
  const add = (ruleId: string, statement: string) => triggers.push({ ruleId, itemIds: [], statement });

  /* A proxy session has no band (preparation only, proxyPreparation.ts), and
     the honest analogue of "no band" is the one the table already has for a
     band that could not be established: indeterminate, 14 days. Reassessment
     is guidance and feeds nothing, so this changes no determination; what it
     avoids is a preparation session quietly inheriting the 90-day default that
     belongs to the LOWEST support band. */
  const bandKey =
    immediateAction.value === "emergency_response_now" ? "emergency" :
    immediateAction.value === "urgent_same_day" ? "urgent" :
    (supportNeed.value ?? "indeterminate");
  const intervalDays = INTERVALS[bandKey] ?? 90;
  const staleAfter = addDaysIso(input.asOf, intervalDays);

  const chronicRules = chronicity.reasoning.map((r) => r.ruleId);
  const ep = answeredValue(getAnswer(input, CORE.episodeStart));
  const cont = monthsBetween(typeof ep === "string" ? ep : null, input.asOf);

  // RA-R1: continuous-pathway horizon (watchful waiting with a date).
  if (
    typeof ep === "string" && cont !== null && cont < 12 &&
    chronicity.value !== "meets_on_entered_information" &&
    chronicity.arithmetic.disablingCondition === "yes" &&
    !chronicRules.includes("CH-R8") && !chronicRules.includes("CH-R9")
  ) {
    const horizon = addMonthsYm(ep, 12);
    if (horizon) {
      add("RA-R1", `If they are still on the street or in a shelter in ${monthName(horizon)}, the 12-month continuous criterion will be met. Reassess then.`);
    }
  }
  // RA-R2: currently non-qualifying; history remains live inside the window.
  if (chronicRules.includes("CH-R8")) {
    /* D-200 (5), from flag 581: "return" and "earlier episodes" were said to
       people who reported none. Same rule, same trigger; the sentence now
       matches what the record holds. A floor ("more than a year") counts as
       history; a number is read as given; nothing answered is said as
       nothing answered, never as a history or as none. */
    const occ = answeredBoundedNumber(CORE.occasions3yr, getAnswer(input, CORE.occasions3yr)).value;
    const mo = answeredBoundedNumber(CORE.monthsHomeless3yr, getAnswer(input, CORE.monthsHomeless3yr)).value;
    const someHistory = (occ !== null && occ > 0) || (mo !== null && mo > 0);
    const reportedNone = !someHistory && (occ === 0 || mo === 0);
    add("RA-R2", someHistory
      ? "If they return to staying on the street or in a shelter, reassess right away: earlier episodes still count inside the 3-year window."
      : reportedNone
        ? "If they end up staying on the street or in a shelter, reassess right away."
        : "If they end up staying on the street or in a shelter, reassess right away: any earlier time there in the past 3 years counts too, so ask about it then.");
  }
  // RA-R3: institutional stay.
  if (chronicRules.includes("CH-R9")) {
    add("RA-R3", "Reassess at discharge from the facility, and connect with the facility's discharge planner before the discharge date so no one leaves to the street. A stay under 90 days, entered from street or shelter, keeps chronic status building.");
  }
  // RA-R8: discharge within days (CMS discharge-planning concept). Urgency
  // flag only; the band deliberately does not change while inside (exposure
  // model integrity; round-3 design review agreed).
  if (answeredEquals(getAnswer(input, CORE.livingSituation), "institution") &&
      answeredEquals(getAnswer(input, "inst_discharge_soon"), "yes")) {
    add("RA-R8", "Discharge is expected within days. Treat this as leaving to the street unless a destination is confirmed: plan now, before discharge, and reassess on day one outside.");
  }

  // RA-R4: one occasion short of the episodic pathway.
  if (answeredNumber(getAnswer(input, CORE.occasions3yr)) === 3) {
    add("RA-R4", "A fourth separate time on the street or in a shelter could meet the episodic criterion. Reassess after any new episode.");
  }
  // RA-R6: imminent loss reported (PRN condition).
  if (answeredEquals(getAnswer(input, CORE.imminentHousingLoss), "yes")) {
    add("RA-R6", "If they actually lose the place they are staying, reassess the same day: the HUD category likely changes.");
  }
  // RA-R7: safety questions unanswered.
  if (immediateAction.status === "provisional") {
    add("RA-R7", "If the safety questions can be discussed later, revisit them first. Nothing declined is held against anyone.");
  }
  // RA-R5: missing information generally.
  if (completeness.level !== "sufficient") {
    add("RA-R5", "Reassess whenever the missing answers become available; several determinations are waiting on them.");
  }

  return { construct: "reassessment", intervalDays, staleAfter, triggers };
}
