import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { AssessmentResultPayload, LocalConfig, MissingKind } from "@heat/output-schema";
import { canonicalize, pruneUnaskedAnswers, runAssessment, type AssessmentInput } from "@heat/assessment-engine";
import { SCENARIOS, determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

/* ---------------------------------------------------------------------------
   THE ASSESSMENT / POLICY BOUNDARY IS A TYPE, AND IT DID NOT MOVE ANYTHING.

   payload.prioritizationFacts (2026-08-28) gives the facts a CE prioritization
   policy commonly reads ONE derivation, in the engine, instead of two: one in
   the engine and one rebuilt by the worker card out of scattered payload
   fields and the reference UI's own answer map. Two derivations of one thing
   drift, and the place they would drift is the single most consequential
   surface GEAR draws.

   This file is the proof that the rewire changed nothing a reader sees. Every
   assertion below re-implements the card's PREVIOUS derivation, verbatim from
   app.ts as it stood at v0.57.0, and demands the new typed field agree with
   it, over the golden corpus plus a 750-case grid that walks every living
   situation against every state of veteran status and disabling condition
   against five timelines. It was written and made to pass BEFORE the card was
   rewired, which is the only order in which it proves anything.

   It also guards the boundary itself: the facts object is built last and read
   back by nothing, so no determination can ever depend on it. A facts object
   that could move a determination would be a policy engine wearing a data
   structure's name.
--------------------------------------------------------------------------- */

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;

/* ---------- app.ts at v0.57.0, copied, so this file can disagree with it ----------
   Reading the real functions would make the test a mirror that agrees with
   itself. These three are the card's own previous logic, transcribed. */

/** isCountingRule() as it stood in app.ts before the move into the engine. */
const isCountingRule_v0570 = (s: string) => /Self-certification may cover|is a break with no credit/.test(s);

/** missingKindOf() as it stood in app.ts: the GATE-PRUNED view, so a module
    answer whose gate later closed reads as "not asked", never as a decline. */
function missingKindOf_v0570(pruned: AssessmentInput, itemId: string): MissingKind {
  const a = pruned.answers[itemId]?.answer;
  if (a?.state === "declined") return "declined";
  if (a?.state === "unknown") return "unknown";
  return "not_asked";
}

/** gatedStr() / factStr(): the pruned and the raw string reads. */
function gatedStr_v0570(pruned: AssessmentInput, itemId: string): string | null {
  const a = pruned.answers[itemId]?.answer;
  return a?.state === "answered" && typeof a.value === "string" ? a.value : null;
}
function factStr_v0570(raw: AssessmentInput, itemId: string): string | null {
  const a = raw.answers[itemId]?.answer;
  return a?.state === "answered" && typeof a.value === "string" ? a.value : null;
}

/* ---------- the corpus ---------- */

const CALM_BASE: Record<string, string | number> = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  household_adults: 1, household_children: 0, children_elsewhere: "no",
  military_service: "no", income_any: "no", housing_worked_before: "no",
  natural_support: "no", functional_support_need: "no",
  health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
  health_suicide_attempt_year: "no", crisis_contacts_12mo: 0,
  barrier_active_eviction: "no", barrier_missing_id: "no",
  imminent_housing_loss: "no", age_category: "35_44"
};

function input(
  values: Record<string, string | number>,
  states: Record<string, "declined" | "unknown"> = {}
): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value }, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "assessor_administered", asOf: "2026-07-15", answers };
}

const SITUATIONS = ["unsheltered", "emergency_shelter", "doubled_up", "institution", "own_housing", "other"];
const THREE_WAY = ["yes", "no", "declined", "unknown", "absent"] as const;
const TIMELINES: [number | null, number | null, string][] = [
  [13, 1, "2025-06"], [12, 4, "2026-05"], [1, 1, "2026-07"], [null, null, "2025-06"], [24, 5, "2024-07"]
];

/** Every case is (id, the input as the caller hands it over). */
function corpus(): { id: string; build: () => AssessmentInput }[] {
  const cases: { id: string; build: () => AssessmentInput }[] =
    SCENARIOS.map((s) => ({ id: `golden:${s.id}`, build: s.build }));
  for (const sit of SITUATIONS) {
    for (const vet of THREE_WAY) {
      for (const dis of THREE_WAY) {
        for (const [cum, occ, ep] of TIMELINES) {
          cases.push({
            id: `grid:${sit}|vet=${vet}|dis=${dis}|${cum}/${occ}/${ep}`,
            build: () => {
              const values: Record<string, string | number> = {
                ...CALM_BASE, living_situation: sit,
                housing_trajectory: "own_housing_eviction",
                months_since_permanent_housing: 1, episode_start: ep
              };
              const states: Record<string, "declined" | "unknown"> = {};
              if (cum !== null) values["months_homeless_3yr"] = cum; else states["months_homeless_3yr"] = "declined";
              if (occ !== null) values["occasions_3yr"] = occ; else states["occasions_3yr"] = "unknown";
              delete values["military_service"];
              if (vet === "yes" || vet === "no") values["military_service"] = vet;
              else if (vet !== "absent") states["military_service"] = vet;
              if (dis === "yes" || dis === "no") values["disabling_condition"] = dis;
              else if (dis !== "absent") states["disabling_condition"] = dis;
              return input(values, states);
            }
          });
        }
      }
    }
  }
  return cases;
}

const CASES = corpus();

function run(raw: AssessmentInput): { payload: AssessmentResultPayload; pruned: AssessmentInput } {
  return { payload: runAssessment(raw, instrument, localConfig), pruned: pruneUnaskedAnswers(raw, instrument) };
}

describe("prioritizationFacts: the typed Assessment/Policy boundary", () => {
  it("the corpus is big enough to mean something", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(750);
  });

  it("every corpus run carries the field, fully populated", () => {
    const KEYS = [
      "chronicHomelessness", "chronicDocumentationComplete", "monthsHomelessPast3Years",
      "episodesPast3Years", "currentLivingSituation", "veteranHousehold", "disablingCondition"
    ];
    for (const c of CASES) {
      const { payload } = run(c.build());
      const f = payload.prioritizationFacts;
      expect(f, `${c.id}: no prioritizationFacts`).toBeDefined();
      expect(Object.keys(f).sort(), `${c.id}: field set changed`).toEqual([...KEYS].sort());
      // missing is set when, and only when, value is null. A blank cell with no
      // stated reason is exactly the defect this vocabulary exists to prevent.
      for (const k of KEYS) {
        const v = (f as unknown as Record<string, { value: unknown; missing: unknown }>)[k]!;
        if (v.value === null) {
          expect(["declined", "unknown", "not_asked"], `${c.id}.${k}`).toContain(v.missing);
        } else {
          expect(v.missing, `${c.id}.${k}: a present value may not also be missing`).toBeNull();
        }
      }
    }
  });

  it("equals the worker card's v0.57.0 derivations, case for case", () => {
    for (const c of CASES) {
      const raw = c.build();
      const { payload, pruned } = run(raw);
      const f = payload.prioritizationFacts;
      const a = payload.chronicity.arithmetic;

      // 1. Chronic homelessness: the determination itself, unaltered.
      expect(f.chronicHomelessness.value, `${c.id}: chronic`).toBe(payload.chronicity.value);
      expect(f.chronicHomelessness.missing).toBeNull();

      // 2. Documentation: the Documentation needed card's own count, through
      //    the same filter. Two numbers for one checklist on one page is how a
      //    worker stops trusting either of them.
      const docs = payload.chronicity.documentationChecklist.filter((d) => !isCountingRule_v0570(d)).length;
      expect(f.chronicDocumentationComplete.outstandingCount, `${c.id}: doc count`).toBe(docs);
      expect(f.chronicDocumentationComplete.value, `${c.id}: doc complete`).toBe(docs === 0);

      // 3 and 4. The two timeline figures, from the chronicity arithmetic, with
      //    the absent case naming WHICH kind of absent.
      expect(f.monthsHomelessPast3Years.value, `${c.id}: months`).toBe(a.cumulativeMonths);
      if (a.cumulativeMonths === null) {
        expect(f.monthsHomelessPast3Years.missing).toBe(missingKindOf_v0570(pruned, "months_homeless_3yr"));
      }
      expect(f.episodesPast3Years.value, `${c.id}: occasions`).toBe(a.occasions);
      if (a.occasions === null) {
        expect(f.episodesPast3Years.missing).toBe(missingKindOf_v0570(pruned, "occasions_3yr"));
      }

      // 5. Where they stayed last night. living_situation is an ungated core
      //    item, so the card's raw read and the engine's pruned read are the
      //    same read, and this asserts it rather than assuming it.
      expect(f.currentLivingSituation.value, `${c.id}: living`).toBe(factStr_v0570(raw, "living_situation"));
      if (f.currentLivingSituation.value === null) {
        expect(f.currentLivingSituation.missing).toBe(missingKindOf_v0570(pruned, "living_situation"));
      }

      // 6. Veteran in the household: the GATE-PRUNED read, yes or no only, and
      //    the row appears only where it was answered.
      const vet = gatedStr_v0570(pruned, "military_service");
      expect(f.veteranHousehold.value, `${c.id}: veteran`).toBe(vet === "yes" || vet === "no" ? vet : null);

      // 7. Disabling condition: the chronicity arithmetic's own three-state
      //    value, with "missing" becoming a null plus a reason.
      expect(f.disablingCondition.value, `${c.id}: disabling`)
        .toBe(a.disablingCondition === "missing" ? null : a.disablingCondition);
    }
  });

  it("the card's rendered rows are unchanged by the rewire", () => {
    // The card renders seven row VALUES. This walks the corpus building each
    // row string twice, once the v0.57.0 way and once from the typed field,
    // and demands the two strings match character for character.
    const MISSING_LABEL: Record<MissingKind, string> = {
      declined: "Chose not to answer", unknown: "Did not know", not_asked: "Not asked",
      not_determined_proxy: "Not determined in this session"
    };
    for (const c of CASES) {
      const raw = c.build();
      const { payload, pruned } = run(raw);
      const f = payload.prioritizationFacts;
      const a = payload.chronicity.arithmetic;

      const oldRows: [string, string][] = [];
      const orAbsent = (v: string | null, id: string) => v ?? MISSING_LABEL[missingKindOf_v0570(pruned, id)];
      const oldDocs = payload.chronicity.documentationChecklist.filter((d) => !isCountingRule_v0570(d)).length;
      oldRows.push(["Chronic homelessness (HUD)", determined(payload.chronicity.value)]);
      oldRows.push(["Chronic homelessness documentation",
        oldDocs === 0 ? "Nothing left on the list" : `${oldDocs} document${oldDocs === 1 ? "" : "s"} still to collect`]);
      oldRows.push(["Months without housing in the past 3 years",
        orAbsent(a.cumulativeMonths !== null ? String(a.cumulativeMonths) : null, "months_homeless_3yr")]);
      oldRows.push(["Separate times without housing in the past 3 years",
        orAbsent(a.occasions !== null ? String(a.occasions) : null, "occasions_3yr")]);
      oldRows.push(["Where they stayed last night",
        orAbsent(factStr_v0570(raw, "living_situation"), "living_situation")]);
      const oldVet = gatedStr_v0570(pruned, "military_service");
      if (oldVet === "yes" || oldVet === "no") oldRows.push(["Veteran in the household", oldVet === "yes" ? "Yes" : "No"]);
      if (a.disablingCondition !== "missing") {
        oldRows.push(["Disabling condition reported", a.disablingCondition === "yes" ? "Yes" : "No"]);
      }

      const show = <T>(x: { value: T | null; missing: MissingKind | null }, render: (v: T) => string): string =>
        x.value === null ? MISSING_LABEL[x.missing ?? "not_asked"] : render(x.value);
      const newRows: [string, string][] = [];
      const n = f.chronicDocumentationComplete.outstandingCount;
      newRows.push(["Chronic homelessness (HUD)", show(f.chronicHomelessness, (v) => v)]);
      newRows.push(["Chronic homelessness documentation",
        f.chronicDocumentationComplete.value === true
          ? "Nothing left on the list"
          : `${n} document${n === 1 ? "" : "s"} still to collect`]);
      newRows.push(["Months without housing in the past 3 years", show(f.monthsHomelessPast3Years, String)]);
      newRows.push(["Separate times without housing in the past 3 years", show(f.episodesPast3Years, String)]);
      newRows.push(["Where they stayed last night", show(f.currentLivingSituation, (v) => v)]);
      if (f.veteranHousehold.value !== null) {
        newRows.push(["Veteran in the household", f.veteranHousehold.value === "yes" ? "Yes" : "No"]);
      }
      if (f.disablingCondition.value !== null) {
        newRows.push(["Disabling condition reported", f.disablingCondition.value === "yes" ? "Yes" : "No"]);
      }

      expect(newRows, `${c.id}: the card's rows drifted`).toEqual(oldRows);
    }
  });

  it("canonicalizes deterministically, with the field inside the canonical form", () => {
    for (const c of CASES.slice(0, 60)) {
      const one = canonicalize(runAssessment(c.build(), instrument, localConfig));
      const two = canonicalize(runAssessment(c.build(), instrument, localConfig));
      expect(one, `${c.id}: not deterministic`).toBe(two);
      expect(one).toContain('"prioritizationFacts":');
      // Sorted keys, so the field's own keys are in one fixed order forever.
      expect(one).toContain('"prioritizationFacts":{"chronicDocumentationComplete"');
    }
  });

  it("nothing in the engine reads the facts back, so no determination can depend on them", () => {
    const dir = new URL("../../assessment-engine/src/", import.meta.url);
    const offenders: string[] = [];
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".ts") || name === "prioritizationFacts.ts" || name === "index.ts") continue;
      if (readFileSync(new URL(name, dir), "utf8").includes("prioritizationFacts")) offenders.push(name);
    }
    expect(offenders, "a determination now reads the facts object: that is a policy engine, not a data structure")
      .toEqual([]);
    // index.ts may only BUILD it, exactly once, and never read it back.
    const idx = readFileSync(new URL("index.ts", dir), "utf8");
    expect(idx.match(/^\s*prioritizationFacts: buildPrioritizationFacts\(/m),
      "index.ts no longer builds the facts at exactly one site").not.toBeNull();
    expect(idx.match(/prioritizationFacts:/g)?.length, "more than one build site").toBe(1);
    expect(idx.includes(".prioritizationFacts"), "index.ts reads the facts back").toBe(false);
  });
});
