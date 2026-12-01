/* ---------------------------------------------------------------------------
   THE MISSINGNESS GATE (owner ruling, 2026-08-28; simulation study 2026-09-02,
   docs/VALIDATION_PLAN.md section 13).

   WHAT WENT WRONG. chronicity_documentation, the module that holds the
   disabling-condition question, opened only when a duration ANSWER pointed at
   chronic homelessness: twelve months in three years, four separate times, or
   twelve months since a permanent place. Every one of those is a threshold on
   a number, and a missing answer is not a number, so the gate stayed shut for
   exactly the person whose record was already incomplete. The determination
   then came back "unable to determine" with TWO gaps in it instead of one, and
   the second gap was manufactured by the first: nobody had asked.

   In the simulation study's local population, 141 profiles that were chronic
   by construction were never asked the disability question at all. The two
   load-bearing items in 24 CFR 578.3 are the current living situation and the
   disabling condition, and a missing timeline answer was silently deleting one
   of them.

   THE FIX, stated exactly. The gate gains a fourth branch, ORed with the three
   it had:

     living_situation is one of unsheltered, emergency_shelter, institution,
     other
     AND at least one of months_homeless_3yr, occasions_3yr,
     months_since_permanent_housing is missing (declined, not known, or not
     asked)

   Three properties of that sentence are deliberate and are tested below.

   1. It is AFFIRMATIVE on the situation. A gate that opened on a missing
      living_situation would be open at the top of every session, before the
      question is reached, and the queue would shrink under the person as they
      answered. So the situation must be on the record, and the honest cost is
      stated in the results file rather than hidden: a person whose situation
      answer is itself missing still is not asked.

   2. It names three items, not four. episode_start is the fourth duration
      input and it is deliberately absent, because the schema forbids a module
      gate from reading a conditionally-asked core item (no gate chains, which
      is what keeps pruneUnaskedAnswers a one-pass proof) and episode_start
      carries an askWhen.

   3. It cannot raise the question cap. The cap is the worst ASKED path, and
      the worst path answers everything, so no "missing" branch can fire on it.
      chronicity_documentation was already entered on that path through the
      duration thresholds.

   WHAT THIS FILE PROVES. The sweep in honestAnswers.test.ts proves that no
   session anyone could already have had changed, and it passes untouched:
   its base session answers all three duration items above their thresholds, so
   the old gate was already open in every one of its cases. That means the
   sweep does not COVER this change, and a baseline that did not move is not
   evidence about a branch it never reaches.

   So the change is justified mechanically here instead: build the instrument
   as it was BEFORE the fix (the same JSON with the fourth branch removed), run
   both instruments over a full matrix of living situations crossed with every
   present/absent combination of the three duration items, and require that
   every session whose canonical payload moved is a session that satisfies the
   new branch, and that every session that satisfies the new branch moved or is
   accounted for. The justification is arithmetic, not trust.
--------------------------------------------------------------------------- */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canonicalize, evalCondition, runAssessment, resolvingItemsForChronicity,
  type AnswerState, type AssessmentInput
} from "@heat/assessment-engine";
import { InstrumentSpecSchema, type ConditionNode, type InstrumentSpec } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";
import { SWEEP_ASOF, SWEEP_BASE, digestSubject, instrument, sweepInput } from "./sweep.js";

const localConfig = localConfigJson as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

/** The three duration items the gate's new branch reads. */
const GATE_DURATION_ITEMS = ["months_homeless_3yr", "occasions_3yr", "months_since_permanent_housing"] as const;
/** The living situations that open it. */
/* 0.30.0-pilot (IR-25) added a safe haven and a program-paid motel, which 24
   CFR 578.3 counts exactly as it counts an emergency shelter, so they open this
   gate for the same reason emergency_shelter does. Transitional housing is
   deliberately NOT here: a person in one cannot meet the chronic definition
   while they are in it (CH-R8b), which is the same reason the two housed
   answers have never been here. */
const GATE_SITUATIONS = ["unsheltered", "emergency_shelter", "safe_haven", "motel_paid", "institution", "other"] as const;

const CHRONICITY_MODULE = "chronicity_documentation";

/** The instrument as it stood before this change: the same file with the
    fourth branch of the chronicity gate removed. Parsed through the real
    schema, so a "before" that the schema would refuse cannot be used. */
const beforeInstrument: InstrumentSpec = (() => {
  const raw = JSON.parse(JSON.stringify(instrumentJson)) as {
    modules: { id: string; entryCondition: { kind: string; of: ConditionNode[] } }[];
  };
  const mod = raw.modules.find((m) => m.id === CHRONICITY_MODULE)!;
  mod.entryCondition = { kind: "any", of: mod.entryCondition.of.filter((c) => c.kind === "item") } as never;
  return InstrumentSpecSchema.parse(raw);
})();

const digest = (input: AssessmentInput, inst: InstrumentSpec) =>
  createHash("sha256").update(digestSubject(canonicalize(runAssessment(input, inst, localConfig))))
    .digest("hex").slice(0, 16);

describe("the gate, before and after", () => {
  it("the before instrument really is the old three-branch gate", () => {
    const before = beforeInstrument.modules.find((m) => m.id === CHRONICITY_MODULE)!.entryCondition;
    const after = instrument.modules.find((m) => m.id === CHRONICITY_MODULE)!.entryCondition;
    expect(before.kind).toBe("any");
    expect(after.kind).toBe("any");
    if (before.kind !== "any" || after.kind !== "any") throw new Error("gate shape changed");
    expect(before.of).toHaveLength(3);
    expect(after.of).toHaveLength(4);
    expect(after.of.slice(0, 3)).toEqual(before.of);
    // The fourth branch, written out, so a silent edit to it fails here.
    expect(after.of[3]).toEqual({
      kind: "all",
      of: [
        { kind: "item", itemId: "living_situation", op: "in", value: [...GATE_SITUATIONS] },
        { kind: "any", of: GATE_DURATION_ITEMS.map((itemId) => ({ kind: "item", itemId, op: "missing" })) }
      ]
    });
  });

  it("no module gate reads a conditionally-asked core item, so one pruning pass is still enough", () => {
    const named = (c: ConditionNode): string[] =>
      c.kind === "item" ? [c.itemId] : c.kind === "not" ? named(c.of) : c.of.flatMap(named);
    const gated = new Set(instrument.core.filter((i) => i.askWhen !== undefined).map((i) => i.id));
    for (const m of instrument.modules) {
      for (const id of named(m.entryCondition)) expect(gated.has(id), `${m.id} reads ${id}`).toBe(false);
    }
  });

  it("the question cap is unchanged: no missing branch can fire on a fully answered path", () => {
    /* The claim is that THIS gate raised nothing, and it is the first line:
       the instrument and the same instrument with the fourth branch removed
       have the same cap. The literal is the current worst-case asked path and
       moves when an item is added elsewhere; it was 36 and is 37 since
       0.32.0-pilot added the third Category 4 element to the DV path. */
    expect(instrument.questionCap).toBe(beforeInstrument.questionCap);
    expect(instrument.questionCap).toBe(37);
  });
});

/* ---------------------------------------------------------------------------
   THE MATRIX. Every living situation the item offers plus the three ways an
   answer can be absent, crossed with all eight present/absent combinations of
   the three duration items, in both directions of absence that a person can
   choose (declined and not known) and the one the queue produces (not asked).
--------------------------------------------------------------------------- */
const SITUATION_STATES: AnswerState[] = [
  ...(instrument.core.find((i) => i.id === "living_situation")!.options ?? [])
    .map((o) => ({ state: "answered", value: o.value }) as AnswerState),
  { state: "declined" }, { state: "unknown" }, { state: "not_asked" }
];
const ABSENCES = ["declined", "unknown", "not_asked"] as const;

interface Session { id: string; input: AssessmentInput; situation: AnswerState; absent: string[] }

function matrix(): Session[] {
  const out: Session[] = [];
  for (const situation of SITUATION_STATES) {
    for (let mask = 0; mask < 8; mask++) {
      const absentItems = GATE_DURATION_ITEMS.filter((_, i) => (mask & (1 << i)) !== 0);
      for (const absence of absentItems.length === 0 ? (["declined"] as const) : ABSENCES) {
        const answers: Record<string, AnswerState> = {};
        for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
        answers["living_situation"] = situation;
        for (const id of absentItems) {
          if (absence === "not_asked") delete answers[id];
          else answers[id] = { state: absence };
        }
        const sit = situation.state === "answered" ? String(situation.value) : situation.state;
        out.push({
          id: `${sit}/${absentItems.join("+") || "none"}/${absence}`,
          input: sweepInput(answers),
          situation,
          absent: [...absentItems]
        });
      }
    }
  }
  return out;
}

/** The new branch, evaluated directly from the instrument rather than
    restated: whether THIS session is one the fix was written for. */
function newBranchOpens(s: Session): boolean {
  const gate = instrument.modules.find((m) => m.id === CHRONICITY_MODULE)!.entryCondition;
  if (gate.kind !== "any") throw new Error("gate shape changed");
  return evalCondition(gate.of[3]!, s.input);
}

describe("every session whose result moved is one the fix was written for", () => {
  const sessions = matrix();

  it("the matrix is the size it claims and covers every situation", () => {
    // 12 situations x (1 all-present case + 7 absent masks x 3 absence kinds).
    expect(sessions).toHaveLength(12 * (1 + 7 * 3));
    expect(new Set(sessions.map((s) => s.id)).size).toBe(sessions.length);
  });

  it("no session with every duration answer present changed", () => {
    for (const s of sessions.filter((x) => x.absent.length === 0)) {
      expect(digest(s.input, instrument), s.id).toBe(digest(s.input, beforeInstrument));
    }
  });

  it("every changed session is a named living situation with a missing duration answer", () => {
    const moved = sessions.filter((s) => digest(s.input, instrument) !== digest(s.input, beforeInstrument));
    expect(moved.length, "the fix changed nothing, which cannot be right").toBeGreaterThan(0);
    for (const s of moved) {
      expect(s.situation.state, s.id).toBe("answered");
      expect(GATE_SITUATIONS as readonly string[], s.id).toContain(String((s.situation as { value: unknown }).value));
      expect(s.absent.length, s.id).toBeGreaterThan(0);
      expect(newBranchOpens(s), s.id).toBe(true);
    }
  });

  it("no housed or unstated living situation changed, in either direction", () => {
    for (const s of sessions) {
      const named = s.situation.state === "answered" ? String((s.situation as { value: unknown }).value) : null;
      if (named !== null && (GATE_SITUATIONS as readonly string[]).includes(named)) continue;
      expect(digest(s.input, instrument), s.id).toBe(digest(s.input, beforeInstrument));
    }
  });

  it("the only sessions the new branch opens and does not move are ones the old gate already opened", () => {
    for (const s of sessions.filter(newBranchOpens)) {
      if (digest(s.input, instrument) !== digest(s.input, beforeInstrument)) continue;
      const gate = beforeInstrument.modules.find((m) => m.id === CHRONICITY_MODULE)!.entryCondition;
      expect(evalCondition(gate, s.input), s.id).toBe(true);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE PROTECTED CONSTRAINTS. Asking is never a penalty, missing never lowers,
   declining is never a no. The gate now opens on an absence, which is exactly
   the shape of change that could break all three, so all three are checked on
   the sessions the change reaches rather than on one example.
--------------------------------------------------------------------------- */
const BAND_ORDER = ["indeterminate", "lower", "moderate", "high", "very_high"];

describe("opening a gate on an absence penalises nobody", () => {
  const sessions = matrix().filter(newBranchOpens);

  it("no support-need band is lower after the fix than before it", () => {
    for (const s of sessions) {
      const before = runAssessment(s.input, beforeInstrument, localConfig).housingSupportNeed.value;
      const after = runAssessment(s.input, instrument, localConfig).housingSupportNeed.value;
      expect(BAND_ORDER.indexOf(determined(after)), s.id)
        .toBeGreaterThanOrEqual(BAND_ORDER.indexOf(determined(before)));
    }
  });

  it("a declined disability answer is never read as a no", () => {
    for (const s of sessions) {
      for (const state of ["declined", "unknown"] as const) {
        const answers = { ...s.input.answers, disabling_condition: { itemId: "disabling_condition", answer: { state } } };
        const p = runAssessment({ ...s.input, answers }, instrument, localConfig);
        const no = { ...s.input.answers, disabling_condition: { itemId: "disabling_condition", answer: { state: "answered" as const, value: "no" } } };
        const pn = runAssessment({ ...s.input, answers: no }, instrument, localConfig);
        expect(p.chronicity.arithmetic.disablingCondition, s.id).toBe("missing");
        expect(pn.chronicity.arithmetic.disablingCondition, s.id).toBe("no");
        expect(p.chronicity.value === pn.chronicity.value && pn.chronicity.status === "determined", s.id).toBe(false);
      }
    }
  });

  it("nobody is asked more than the cap, on any session in the matrix", () => {
    for (const s of matrix()) {
      const asked = instrument.core.filter((i) => i.askWhen === undefined || evalCondition(i.askWhen, s.input)).length
        + instrument.modules.filter((m) => evalCondition(m.entryCondition, s.input)).reduce((n, m) => n + m.items.length, 0);
      expect(asked, s.id).toBeLessThanOrEqual(instrument.questionCap);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE ONE ANSWER AWAY. Display only, derived from the chronicity engine's own
   terminal rule and its own missing-input list.
--------------------------------------------------------------------------- */
describe("the resolving-item report", () => {
  const run = (over: Record<string, AnswerState>) => {
    const answers: Record<string, AnswerState> = {};
    for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
    for (const [id, a] of Object.entries(over)) {
      if (a.state === "not_asked") delete answers[id];
      else answers[id] = a;
    }
    return runAssessment(sweepInput(answers), instrument, localConfig);
  };

  it("says nothing at all when the determination was reached", () => {
    const p = run({});
    expect(p.chronicity.status).not.toBe("unable_to_determine");
    expect(resolvingItemsForChronicity(p.chronicity)).toEqual([]);
  });

  it("names the occasion count and nothing else, where the count is what decides", () => {
    /* CH-R5: twelve cumulative months are on the record and the occasion count
       is not, so the count decides (one occasion meets, four or more meet,
       only two or three miss). The episode date is missing too, and is NOT
       named, because the rule that gave up was not reading it: the report says
       what would settle THIS determination, not everything that is absent. */
    const p = run({ occasions_3yr: { state: "unknown" }, episode_start: { state: "unknown" } });
    expect(p.chronicity.status).toBe("unable_to_determine");
    expect(p.chronicity.affectedByMissingItems).toContain("episode_start");
    expect(resolvingItemsForChronicity(p.chronicity)).toEqual(["occasions_3yr"]);
  });

  it("names the disability answer when the duration criteria are met without it", () => {
    const p = run({ disabling_condition: { state: "declined" } });
    expect(p.chronicity.status).toBe("unable_to_determine");
    expect(resolvingItemsForChronicity(p.chronicity)).toEqual(["disabling_condition"]);
  });

  it("names only items the engine itself reported as missing", () => {
    for (const s of matrix()) {
      const p = runAssessment(s.input, instrument, localConfig);
      const named = resolvingItemsForChronicity(p.chronicity);
      for (const id of named) expect(p.chronicity.affectedByMissingItems, s.id).toContain(id);
      const last = p.chronicity.reasoning[p.chronicity.reasoning.length - 1];
      for (const id of named) expect(last!.itemIds, s.id).toContain(id);
      if (p.chronicity.status !== "unable_to_determine") expect(named, s.id).toEqual([]);
    }
  });

  it("changes no determination: the payload is identical whether it is called or not", () => {
    for (const s of matrix().slice(0, 40)) {
      const a = canonicalize(runAssessment(s.input, instrument, localConfig));
      resolvingItemsForChronicity(runAssessment(s.input, instrument, localConfig).chronicity);
      const b = canonicalize(runAssessment(s.input, instrument, localConfig));
      expect(a, s.id).toBe(b);
    }
  });

  it("the reference UI has a plain-language name for every item that can be named", () => {
    const app = appSource;
    const namable = new Set<string>();
    for (const s of matrix()) {
      for (const id of resolvingItemsForChronicity(runAssessment(s.input, instrument, localConfig).chronicity)) {
        namable.add(id);
      }
    }
    expect(namable.size).toBeGreaterThan(0);
    const block = app.slice(app.indexOf("const GAP_ITEM_NAMES"), app.indexOf("function chronicityGapClientLines("));
    for (const id of namable) expect(block, `no client-voice name for ${id}`).toContain(`${id}: {`);
  });
});

/** asOf is fixed by the sweep, so nothing here reads a clock. */
expect(SWEEP_ASOF).toBe("2026-07-15");
