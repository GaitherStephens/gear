/* ---------------------------------------------------------------------------
   THE ADULT-CONTEXT GATE (subgroup gap study, 2026-09-02,
   docs/VALIDATION_PLAN.md section 13.2).

   WHAT WENT WRONG. adult_context, the module holding the military-service
   question and the active-eviction question, opened on an affirmative age
   band: any of the seven adult values of age_category. A declined, unknown or
   never-asked age matched none of them, so the module stayed shut and the
   veteran question was never put on screen. The record then said "not asked"
   about military service, which is correct and is also the end of it: no
   veteran flag, no SSVF / HUD-VASH / HCHV offer, and no veteran option in the
   discussion set, for an adult veteran whose only sin was not answering a
   question about their age.

   It is the same shape as the chronicity gate fixed in v0.62.0 and written up
   in section 13.1: an affirmative-only gate closes hardest on the person whose
   record is already incomplete, and a missing answer silently deletes a second
   fact that nobody ever asked for. The subgroup study measured it at 24
   sessions per 10,000 in the local population and 12 per 10,000 in the
   national one.

   THE FIX, stated exactly. One branch, ORed with the seven that were there:

     age_category IS MISSING (declined, not known, or not asked)

   So the module now closes on exactly one thing: an ANSWERED "under 18". A
   minor is protected by what she said, not by a hole in the record.

   WHY THE OTHER DIRECTION IS SAFE, checked rather than assumed. The two items
   in this module reach flags and soft supports and nothing else. That is not
   an opinion about them; screeningOut.test.ts holds a minor's whole canonical
   payload byte-identical to an adult's apart from flags, soft supports and the
   one asked-or-not fact, and the third test below re-proves it for exactly the
   sessions this change moves. So a minor whose age answer is missing is asked
   two questions that cannot move any determination about her, and an adult
   whose age answer is missing keeps the veteran pathway.

   WHAT THIS FILE PROVES. The same mechanical method missingnessGate.test.ts
   used: build the instrument as it stood BEFORE the change (the same JSON with
   the eighth branch removed), run both over the full matrix of age answers,
   and require that the set of sessions whose canonical payload moved is
   EXACTLY the set of sessions whose age answer is missing. Arithmetic, not
   trust.
--------------------------------------------------------------------------- */
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canonicalize, evalCondition, pruneUnaskedAnswers, runAssessment,
  type AnswerState, type AssessmentInput
} from "@heat/assessment-engine";
import { InstrumentSpecSchema, type ConditionNode, type InstrumentSpec } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";
import { SWEEP_ASOF, SWEEP_BASE, digestSubject, instrument, sweepInput } from "./sweep.js";

const localConfig = localConfigJson as LocalConfig;
const MODULE = "adult_context";
const MODULE_ITEMS = ["military_service", "barrier_active_eviction"] as const;
const ADULT_BANDS = ["18_24", "25_34", "35_44", "45_54", "55_59", "60_61", "62_plus"] as const;
const MISSING_STATES = ["declined", "unknown", "not_asked"] as const;

/** The instrument as it stood before this change: the same file with the
    eighth branch of the adult-context gate removed. Parsed through the real
    schema, so a "before" the schema would refuse cannot be used. */
const beforeInstrument: InstrumentSpec = (() => {
  const raw = JSON.parse(JSON.stringify(instrumentJson)) as {
    modules: { id: string; entryCondition: { kind: string; of: ConditionNode[] } }[];
  };
  const mod = raw.modules.find((m) => m.id === MODULE)!;
  mod.entryCondition = {
    kind: "any",
    of: mod.entryCondition.of.filter((c) => c.kind === "item" && c.op === "eq")
  } as never;
  return InstrumentSpecSchema.parse(raw);
})();

const digest = (input: AssessmentInput, inst: InstrumentSpec) =>
  createHash("sha256").update(digestSubject(canonicalize(runAssessment(input, inst, localConfig))))
    .digest("hex").slice(0, 16);

/** Every age answer a record can carry: the eight bands plus the three ways of
    being absent. The matrix is total by construction, read from the item. */
function ageStates(): Array<{ id: string; state: AnswerState; missing: boolean }> {
  const item = instrument.core.find((i) => i.id === "age_category")!;
  const out = item.options!.map((o) => ({
    id: `age=${o.value}`, state: { state: "answered", value: o.value } as AnswerState, missing: false
  }));
  for (const state of MISSING_STATES) {
    out.push({ id: `age:${state}`, state: { state } as AnswerState, missing: true });
  }
  return out;
}

function sessionFor(state: AnswerState): AssessmentInput {
  const { age_category: _drop, ...rest } = SWEEP_BASE;
  const answers: Record<string, { itemId: string; answer: AnswerState }> = {};
  for (const [itemId, value] of Object.entries(rest)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } };
  }
  answers["age_category"] = { itemId: "age_category", answer: state };
  return { instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered", asOf: SWEEP_ASOF, answers };
}

describe("the adult-context gate, before and after", () => {
  it("the before instrument really is the old seven-branch gate", () => {
    const before = beforeInstrument.modules.find((m) => m.id === MODULE)!.entryCondition;
    const after = instrument.modules.find((m) => m.id === MODULE)!.entryCondition;
    expect(before.kind).toBe("any");
    expect(after.kind).toBe("any");
    if (before.kind !== "any" || after.kind !== "any") throw new Error("gate shape changed");
    expect(before.of).toHaveLength(7);
    expect(after.of).toHaveLength(8);
    expect(after.of.slice(0, 7)).toEqual(before.of);
    // The eighth branch, written out, so a silent edit to it fails here.
    expect(after.of[7]).toEqual({ kind: "item", itemId: "age_category", op: "missing" });
    // Nothing else in the file moved.
    expect(after.of.slice(0, 7).map((c) => (c.kind === "item" ? c.value : null)))
      .toEqual([...ADULT_BANDS]);
  });

  it("the gate closes on exactly one thing: an ANSWERED under 18", () => {
    for (const a of ageStates()) {
      const input = sessionFor(a.state);
      const expected = !(a.id === "age=under_18");
      expect(evalCondition(instrument.modules.find((m) => m.id === MODULE)!.entryCondition, input), a.id)
        .toBe(expected);
    }
  });

  it("exactly the sessions with a missing age moved, and no others", () => {
    const moved: string[] = [];
    const same: string[] = [];
    for (const a of ageStates()) {
      const input = sessionFor(a.state);
      (digest(input, instrument) === digest(input, beforeInstrument) ? same : moved).push(a.id);
    }
    expect(moved.sort()).toEqual(MISSING_STATES.map((s) => `age:${s}`).sort());
    expect(same).toHaveLength(8);
  });

  it("each moved session gained exactly the two module questions and nothing else", () => {
    for (const state of MISSING_STATES) {
      const input = sessionFor({ state } as AnswerState);
      const after = Object.keys(pruneUnaskedAnswers(input, instrument).answers).sort();
      const before = Object.keys(pruneUnaskedAnswers(input, beforeInstrument).answers).sort();
      expect(after.filter((id) => !before.includes(id)), state).toEqual([...MODULE_ITEMS].sort());
      expect(before.filter((id) => !after.includes(id)), state).toEqual([]);
    }
  });

  it("what moved is routing, never a determination", () => {
    for (const state of MISSING_STATES) {
      const input = sessionFor({ state } as AnswerState);
      const after = runAssessment(input, instrument, localConfig);
      const before = runAssessment(input, beforeInstrument, localConfig);
      // The determinations themselves are byte-identical.
      const strip = (p: typeof after) => canonicalize({
        ...p, flags: [], softSupports: [],
        prioritizationFacts: { ...p.prioritizationFacts, veteranHousehold: null }
      });
      expect(strip(after), state).toBe(strip(before));
      // And the veteran fact is now recorded rather than absent.
      expect(before.prioritizationFacts.veteranHousehold.missing).toBe("not_asked");
      expect(after.prioritizationFacts.veteranHousehold.value).not.toBeNull();
    }
  });

  it("a veteran whose age answer is missing keeps the whole veteran pathway", () => {
    for (const state of MISSING_STATES) {
      const base = sessionFor({ state } as AnswerState);
      const input: AssessmentInput = {
        ...base,
        answers: { ...base.answers, military_service: { itemId: "military_service", answer: { state: "answered", value: "yes" } } }
      };
      const before = runAssessment(input, beforeInstrument, localConfig);
      const after = runAssessment(input, instrument, localConfig);
      expect(before.flags, state).not.toContain("veteran");
      expect(after.flags, state).toContain("veteran");
      expect(before.softSupports.map((s) => s.ruleId), state).not.toContain("SS-R3");
      expect(after.softSupports.map((s) => s.ruleId), state).toContain("SS-R3");
      const th = (p: typeof after) =>
        p.interventionDiscussion.options.some((o) => o.projectType === "th") ||
        p.interventionDiscussion.suppressed.some((o) => o.projectType === "th");
      expect(th(after), state).toBe(true);
    }
  });

  it("a minor is protected by her ANSWER, and the module she skips is still two questions", () => {
    const input = sessionFor({ state: "answered", value: "under_18" });
    const asked = Object.keys(pruneUnaskedAnswers(input, instrument).answers);
    for (const id of MODULE_ITEMS) expect(asked).not.toContain(id);
    expect(instrument.modules.find((m) => m.id === MODULE)!.items).toHaveLength(2);
  });

  it("the change cannot raise the question cap", () => {
    /* The cap is the worst ASKED path and the worst path answers everything,
       so a branch that fires only on a missing answer can never sit on it.
       Checked rather than argued: the longest queue over the whole matrix is
       the same before and after, and is inside the published cap. */
    const longest = (inst: InstrumentSpec) => Math.max(...ageStates().map((a) => {
      const input = sessionFor(a.state);
      let n = 0;
      for (const item of inst.core) if (item.askWhen === undefined || evalCondition(item.askWhen, input)) n++;
      for (const m of inst.modules) if (evalCondition(m.entryCondition, input)) n += m.items.length;
      return n;
    }));
    expect(longest(instrument)).toBe(longest(beforeInstrument));
    expect(longest(instrument)).toBeLessThanOrEqual(instrument.questionCap);
  });
});

/* The sweep in honestAnswers.test.ts covers this change, unlike the chronicity
   gate's, because its base session answers age_category and its three
   non-answer cases for that item are exactly the sessions that moved. Those
   three digests are named there with their old and new values rather than
   quietly regenerated, so the baseline still proves what it proved. */
describe("the sweep names this change rather than absorbing it", () => {
  it("the three moved sweep cases are the three age non-answers", () => {
    for (const state of MISSING_STATES) {
      const answers: Record<string, AnswerState> = {};
      for (const [itemId, value] of Object.entries(SWEEP_BASE)) answers[itemId] = { state: "answered", value };
      answers["age_category"] = { state } as AnswerState;
      const input = sweepInput(answers);
      expect(digest(input, instrument), state).not.toBe(digest(input, beforeInstrument));
    }
  });
});
