/* ---------------------------------------------------------------------------
   THE ANSWER SWEEP: one deterministic session per answer a person can give.

   Built for the 2026-08-28 honest-answer sweep (owner ruling; trigger flag
   #225), and kept because the question it answers comes up on every
   instrument change: WHICH SESSIONS DID THIS CHANGE?

   The method. Take one complete session. Vary ONE thing at a time across the
   whole answer space of every item (every option, several numbers including
   both bounds, several dates, and the three non-answers), plus the one
   two-item matrix whose combination opens and closes a gate. Run the real
   pipeline over each, canonicalize the payload, hash it. The result is a map
   of case id to digest that changes if and only if a payload changes.

   The digests for the EXISTING answer vocabulary are committed as a fixture
   (sweep-baseline.json), generated from the build BEFORE the honest-answer
   options existed. honestAnswers.test.ts holds the current build to them, so
   "byte-identical for every answer anyone could already give" is a proof
   rather than a claim, and any future change that moves an old payload has to
   say so out loud by regenerating the fixture.

   Two properties this file must keep, or the proof stops being one:
     1. CASES(), and the base session it builds from, only ever use answer
        values that existed when the baseline was taken. New answers belong in
        the NEW_ANSWER_CASES list in honestAnswers.test.ts, never here.
     2. The enumeration is ordered and total. Sorted case ids, every item read
        from the instrument rather than listed, so an item added without a
        sweep case is impossible.

   Regenerate the fixture with: node tools/sweep-baseline.mjs
--------------------------------------------------------------------------- */
import type { AssessmentInput, AnswerState, AnswerValue } from "@heat/assessment-engine";
import { InstrumentSpecSchema, type InstrumentSpec, type Item } from "@heat/instrument-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";

export const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
export const SWEEP_ASOF = "2026-07-15";

const ALL_ITEMS: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

/** A complete, internally consistent session: unsheltered adult, long history,
    every module opened that can be opened at once. Every branch below is a
    one-answer edit of this. */
export const SWEEP_BASE: Record<string, AnswerValue> = {
  safety_danger_now: "no",
  safety_medical_now: "no",
  safety_fleeing_violence: "no",
  natural_support: "no",
  age_category: "45_54",
  household_adults: 1,
  household_children: 0,
  children_elsewhere: "no",
  living_situation: "unsheltered",
  housing_trajectory: "own_housing_eviction",
  months_since_permanent_housing: 30,
  episode_start: "2025-06",
  occasions_3yr: 2,
  months_homeless_3yr: 14,
  income_any: "no",
  housing_worked_before: "yes",
  functional_support_need: "yes",
  crisis_contacts_12mo: 5,
  health_cold_injury: "no",
  health_heat_injury: "no",
  health_overdose_year: "no",
  health_suicide_attempt_year: "no",
  barrier_missing_id: "yes",
  pets_any: "yes",
  // Module items. A closed gate prunes its own answers, so carrying all of
  // them makes every branch below legal without a second base session.
  pet_paperwork: "no",
  military_service: "no",
  barrier_active_eviction: "no",
  disabling_condition: "yes",
  inst_stay_length: "two_to_90_days",
  inst_prior_situation: "yes",
  inst_discharge_soon: "no",
  safety_leave_help: "yes",
  dv_provider_pref: "yes",
  housing_worked_factor: "services",
  housing_worked_when: "longer_ago",
  imminent_housing_loss: "no",
  support_types_needed: ["health"]
};

/** The three ways an answer can be absent. Each is a distinct state and none
    of them is a value, so each gets its own sweep case on every item. */
const ABSENT = ["unknown", "declined", "not_asked"] as const;

/** Dates worth sweeping: this month, the continuous-pathway boundaries either
    side of 12 months, and one far enough back to saturate the window. */
const DATES = ["2026-07", "2025-08", "2025-07", "2024-07", "2016-07"];

/** Numbers worth sweeping on an integer item: both bounds, the values the
    thresholds turn on (1, 3, 4, 6, 12), and the two ceilings the instrument
    has ever used (36, 600), all clipped to the item's own range.

    The fixed list matters to the proof. If the sweep only took the item's
    CURRENT maximum, raising a maximum would delete the case that covered the
    old one, and the baseline would lose a row instead of gaining one: exactly
    the shape of change a byte-identical claim has to be able to see. Every
    number that has ever been a bound stays in the list. */
const THRESHOLD_NUMBERS = [1, 3, 4, 6, 12, 36, 600];

function numbersFor(item: Item): number[] {
  const lo = item.minorVariant?.min ?? item.min ?? 0;
  const hi = item.max ?? lo;
  const wanted = [lo, hi, ...THRESHOLD_NUMBERS];
  return [...new Set(wanted.filter((n) => n >= lo && n <= hi))].sort((a, b) => a - b);
}

/** Every value the item can carry, as answer VALUES (never states). */
function valuesFor(item: Item): AnswerValue[] {
  switch (item.responseType) {
    case "single_select":
      return (item.options ?? []).map((o) => o.value);
    case "multi_select": {
      const opts = (item.options ?? []).map((o) => o.value);
      return opts.length === 0 ? [] : [[opts[0]!], opts];
    }
    case "integer_count":
      return numbersFor(item);
    case "year_month_approx":
      return DATES;
    case "boolean":
      return [true, false];
  }
}

export interface SweepCase {
  id: string;
  answers: Record<string, AnswerState>;
}

function toAnswers(
  values: Record<string, AnswerValue>,
  absent: Record<string, "unknown" | "declined" | "not_asked"> = {}
): Record<string, AnswerState> {
  const out: Record<string, AnswerState> = {};
  for (const [id, value] of Object.entries(values)) out[id] = { state: "answered", value };
  for (const [id, state] of Object.entries(absent)) {
    if (state === "not_asked") delete out[id];
    else out[id] = { state };
  }
  return out;
}

/** A stable, readable rendering of an answer value for the case id. */
function repr(v: AnswerValue): string {
  return Array.isArray(v) ? v.join("+") : String(v);
}

/**
 * Every case, sorted by id. One base case, one per (item, value), one per
 * (item, absent state), and the living-situation by occasions matrix that
 * decides whether the start-date question is asked at all.
 */
export function CASES(): SweepCase[] {
  const cases: SweepCase[] = [{ id: "base", answers: toAnswers(SWEEP_BASE) }];

  for (const item of ALL_ITEMS) {
    for (const value of valuesFor(item)) {
      cases.push({
        id: `${item.id}=${repr(value)}`,
        answers: toAnswers({ ...SWEEP_BASE, [item.id]: value })
      });
    }
    for (const state of ABSENT) {
      cases.push({
        id: `${item.id}:${state}`,
        answers: toAnswers(SWEEP_BASE, { [item.id]: state })
      });
    }
  }

  /* The one combination that is not a single-answer edit: living_situation
     decides which modules open AND, with the occasion count, whether
     episode_start is asked. A per-item sweep cannot see a gate that reads two
     items, so the matrix is enumerated whole. */
  const situations = (instrument.core.find((i) => i.id === "living_situation")?.options ?? []).map((o) => o.value);
  for (const situation of situations) {
    for (const occasions of [0, 1, 4]) {
      cases.push({
        id: `matrix:${situation}/occ${occasions}`,
        answers: toAnswers({ ...SWEEP_BASE, living_situation: situation, occasions_3yr: occasions })
      });
    }
  }

  return cases.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/* ---------------------------------------------------------------------------
   WHAT THE DIGEST IS TAKEN OF, and the one thing that is deliberately not in
   it.

   The claim the baseline makes is "the same answers produce the same RESULT".
   The instrument VERSION is not a result: it is a stamp saying which document
   the result was produced from, and it appears twice in every payload (the
   instrumentVersion field, and inside the SN-R12 statement that names the
   instrument when no elevating rule fired). Leaving it in would make every
   digest change on every version bump, which is to say the proof would fail
   on exactly the change it exists to check, every single time, and would then
   be regenerated out of habit until it proved nothing.

   So the version string is replaced with a placeholder before hashing, by
   value rather than by key, which catches both places it appears. Nothing else
   is normalised: every determination, every rule id, every statement, every
   missing-item list and the whole facts object are hashed as written.
--------------------------------------------------------------------------- */
export function digestSubject(canonicalPayload: string): string {
  return canonicalPayload.split(JSON.stringify(instrument.instrumentVersion).slice(1, -1)).join("<instrumentVersion>");
}

/* ---------------------------------------------------------------------------
   THE SHAPE THE COMMITTED BASELINE WAS TAKEN OF (0.32.0-pilot).

   The baseline is a claim about RESULTS: the same answers produce the same
   determinations, statements, rule ids and lists. 0.32.0-pilot adds FIELDS to
   the payload for everybody (a status on the HUD category, three
   institutional-time fields on the chronicity arithmetic, a
   not-for-eligibility flag, a sensitivity flag on trace entries) and moves
   three VERSION STAMPS. Neither is a result:

     - an added key changes every digest without changing a single answer, so
       comparing raw digests would report all 263 baseline cases as moved and
       the only available response would be to regenerate the fixture, which
       proves nothing about what it used to say;
     - a version stamp says which document a result came from, which is
       already why digestSubject normalises the instrument version, and the
       stamps themselves are asserted by name in honestAnswers.test.ts so
       normalising them here cannot hide a stamp that failed to move.

   So this function removes EXACTLY those keys and nothing else, and
   honestAnswers.test.ts proves the "nothing else" mechanically by diffing the
   canonical key set of the full payload against this one. Everything a
   determination consists of is still hashed as written: any real change to any
   session still fails the baseline, which is the whole point.

   This is not a licence to keep adding keys. Each entry below is dated and the
   list is expected to be emptied at the next baseline regeneration.
--------------------------------------------------------------------------- */
export const ADDED_OR_RESTAMPED_KEYS_0_32: readonly string[] = [
  "schemaVersion",
  "chronicityRulesVersion",
  "chronicity.rulesVersion",
  "chronicity.not_for_eligibility_or_prioritization",
  "chronicity.arithmetic.institutionalTime",
  "chronicity.arithmetic.institutionalMonthsCounted",
  "chronicity.arithmetic.cumulativeMonthsForPathway",
  "hudCategory.status",
  "hudCategory.rulesVersion",
  "reasoningTrace[].sensitive",
  /* Added by the proxy-mode release. DiscussionSetResult gained a status so
     that "this session concluded nothing" is a fact the payload carries rather
     than an empty options array a reader has to interpret. Every sweep session
     is assessor-administered (see sweepInput below), so the value is always
     "determined" here and no session's determinations moved: this is a shape
     change and the list exists to say so out loud. */
  "interventionDiscussion.status",
  /* Restamped, not added. Every local config gained a required proxyMode
     setting, so all three configs bumped their localConfigVersion, and the
     stamp is in every payload. Pinned back below for the same reason the other
     three stamps are: a version bump that swamps 261 digests hides everything
     the digests exist to show. */
  "localConfigVersion"
];

/* ---------------------------------------------------------------------------
   THE KEYS v0.76.0 ADDED, on the same terms as the list above.

   Three additive fields and one renamed configuration block. None of them is a
   determination and none of them is read by a rule, which is why they are
   here: leaving them in would report every baseline case as moved and the only
   available response would be to regenerate the fixture, which proves nothing
   about what it used to say.

     chronicity.arithmetic.cumulativeMonthsBound   IR-46. Says whether the
       3-year total is a point or the floor of an interval. Present on every
       payload, "exact" on every session in this sweep, because none of them
       gives a bounded answer: a bounded answer is a NEW answer and a case that
       is new is a case the baseline never held.
     housingSupportNeed.indeterminateFloor         IR-48. The band the answered
       facts already reached, beside an indeterminate one. Non-determinative by
       construction; guards.test.ts proves no engine reads it.
     interventionDiscussion.options[].localName    Ruling 4. The community's
     interventionDiscussion.options[].localNote    own name and note for a
       type it offers. Display only; every rule reads projectType.

   The SUPPRESSION REASON is deliberately NOT here. It is a string a worker
   reads and a community counts, its wording changed on purpose in v0.76.0, and
   the sessions it moved are named one by one in honestAnswers.test.ts with
   both digests. A content change that hides behind a shape allowance is
   exactly what this list must not become.
--------------------------------------------------------------------------- */
export const ADDED_KEYS_0_76: readonly string[] = [
  "chronicity.arithmetic.cumulativeMonthsBound",
  "housingSupportNeed.indeterminateFloor",
  "housingSupportNeed.indeterminateFloor.band",
  "housingSupportNeed.indeterminateFloor.missingItems",
  "interventionDiscussion.options[].localName",
  "interventionDiscussion.options[].localNote",
  /* IR-49. Two work lists, empty on every session in this sweep because none
     of them is a pre-fill: no answer here carries source "record". */
  "recordPrefill",
  "recordPrefill.awaitingConfirmation",
  "recordPrefill.mustAskRatherThanInherit"
];

/* ---------------------------------------------------------------------------
   THE KEY v0.85.0 ADDED, on the same terms as the two lists above.

     softSupports[].sensitive   IR-56. Says that an offer names a health event
       and therefore belongs on the screen and not on paper. It is the same
       flag ReasoningTraceEntry got in 0.32.0-pilot, on the sibling array that
       never had one, and it is declared here for the same reason that one was:
       no engine reads it, no band, gate, threshold, checklist or statement
       moves with it, and leaving it in the digest would report every session
       that reported a health event as MOVED when nothing about the result did.

   The offers themselves are untouched. Which rules fire, in which order, with
   which suggestion and which why, is hashed exactly as it was written: the
   four flagged rules are SS-R14, SS-R15, SS-R16 and SS-R17 and every word of
   all four is still in the digest. What is normalised out is one boolean
   saying where the sentence may be printed, which is a fact about paper.
--------------------------------------------------------------------------- */
export const ADDED_KEYS_0_85: readonly string[] = [
  "softSupports[].sensitive"
];

/** The three policy/schema stamps AS THE COMMITTED BASELINE HOLDS THEM. Pinned
    to the literal strings rather than blanked, because the baseline digests
    were taken over those literals and a placeholder would move every digest
    for the same reason the real bump does. The CURRENT values are asserted by
    name in honestAnswers.test.ts, so a stamp that failed to move still fails a
    test; this constant only stops a stamp that DID move from swamping the
    proof about everything else. */
export const BASELINE_STAMPS = {
  schemaVersion: "0.5.0",
  chronicityRulesVersion: "24CFR578.3-2016.01.15/r0.4.0",
  hudCategoryRulesVersion: "24CFR576.2-homeless/r0.1.0",
  localConfigVersion: "demo-0.1.0"
} as const;

/** The payload as the committed baseline knew it: the keys above removed, the
    version stamps set back to the strings the baseline carries. Structural
    only; no value that any rule computed is touched. */
export function legacyShape(payload: unknown): unknown {
  const p = JSON.parse(JSON.stringify(payload)) as Record<string, any>;
  p["schemaVersion"] = BASELINE_STAMPS.schemaVersion;
  p["chronicityRulesVersion"] = BASELINE_STAMPS.chronicityRulesVersion;
  p["localConfigVersion"] = BASELINE_STAMPS.localConfigVersion;
  if (p["chronicity"] !== undefined) {
    p["chronicity"]["rulesVersion"] = BASELINE_STAMPS.chronicityRulesVersion;
    delete p["chronicity"]["not_for_eligibility_or_prioritization"];
    const a = p["chronicity"]["arithmetic"] as Record<string, unknown> | undefined;
    if (a !== undefined) {
      delete a["institutionalTime"];
      delete a["institutionalMonthsCounted"];
      delete a["cumulativeMonthsForPathway"];
      delete a["cumulativeMonthsBound"];
    }
  }
  delete p["recordPrefill"];
  const sn = p["housingSupportNeed"] as Record<string, unknown> | undefined;
  if (sn !== undefined) delete sn["indeterminateFloor"];
  const disc = p["interventionDiscussion"] as Record<string, any> | undefined;
  for (const o of (disc?.["options"] ?? []) as Record<string, unknown>[]) {
    delete o["localName"];
    delete o["localNote"];
  }
  if (p["hudCategory"] !== undefined) {
    delete p["hudCategory"]["status"];
    p["hudCategory"]["rulesVersion"] = BASELINE_STAMPS.hudCategoryRulesVersion;
  }
  if (p["interventionDiscussion"] !== undefined) delete p["interventionDiscussion"]["status"];
  for (const e of (p["reasoningTrace"] ?? []) as Record<string, unknown>[]) delete e["sensitive"];
  for (const s of (p["softSupports"] ?? []) as Record<string, unknown>[]) delete s["sensitive"];
  return p;
}

export function sweepInput(answers: Record<string, AnswerState>): AssessmentInput {
  const wrapped: AssessmentInput["answers"] = {};
  for (const [itemId, answer] of Object.entries(answers)) {
    wrapped[itemId] = { itemId, answer, provenance: "participant_reported" };
  }
  return {
    instrumentVersion: instrument.instrumentVersion,
    /* ASSESSOR-ADMINISTERED, AND THE PROOF DEPENDS ON IT. Proxy sessions are
       preparation only and carry no determinations at all
       (docs/PROXY_MODE_POLICY.md), so a sweep run in proxy mode would produce
       261 identical suppressed payloads and prove nothing about any rule.
       honestAnswers.test.ts asserts this string, so the mode cannot drift. */
    mode: "assessor_administered",
    asOf: SWEEP_ASOF,
    answers: wrapped
  };
}
