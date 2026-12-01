import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { readFileSync } from "node:fs";
import { HOUSED_SITUATIONS, PAUSED_EPISODE_SITUATIONS, InstrumentSpecSchema, PHASES, PROHIBITED_SCORING_TERMS, resolveVariant, type InstrumentSpec, type Item, type VariantContext } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { canonicalize, checkConsistency, distillSituation, evalCondition, extractChronicityInput, pruneUnaskedAnswers, runAssessment, type AssessmentInput, type AnswerState } from "@heat/assessment-engine";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const allItems = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

describe("instrument guards", () => {
  it("placeholder instrument parses against the schema (fail-closed)", () => {
    expect(instrument.standard).toBe("HEAT");
    expect(instrument.status).toBe("placeholder");
  });

  it("rejects duplicate item IDs", () => {
    const dup = structuredCloneJson(instrumentJson);
    dup.core.push({ ...dup.core[0] });
    expect(() => InstrumentSpecSchema.parse(dup)).toThrow();
  });

  it("enforces the question cap against the worst-case asked path", () => {
    // The cap bounds what one person can be ASKED, not the instrument's raw
    // item total. Some modules are mutually exclusive (institutional_stay and
    // housing_risk both key on living_situation), so summing every module
    // over-counts a path nobody can walk. Others are entered by most, but not
    // all, values of a gating item (adult_context: every age band except under
    // 18). Worst case is therefore swept over the full cross product of the
    // gating items every module gate reads, filling everything else with the
    // answer most likely to open a module, and counted the way the UI builds
    // its queue: core + every module whose gate actually passes.
    const gatingIds = ["living_situation", "age_category"];
    const gatingOptions = gatingIds.map(
      (id) => instrument.core.find((i) => i.id === id)!.options!.map((o) => o.value)
    );
    const combos = gatingOptions.reduce<string[][]>(
      (acc, values) => acc.flatMap((prefix) => values.map((v) => [...prefix, v])),
      [[]]
    );
    let worst = 0;
    for (const combo of combos) {
      const fixed = Object.fromEntries(gatingIds.map((id, i) => [id, combo[i]!]));
      const answers: AssessmentInput["answers"] = {};
      for (const item of allItems) {
        const value: string | number =
          fixed[item.id] !== undefined ? fixed[item.id]!
            : item.responseType === "integer_count" ? (item.max ?? 36)
              : item.responseType === "year_month_approx" ? "2020-01"
                : item.options?.some((o) => o.value === "yes") ? "yes"
                  : item.options?.[0]?.value ?? "";
        answers[item.id] = { itemId: item.id, answer: { state: "answered", value } };
      }
      const input: AssessmentInput = {
        instrumentVersion: instrument.instrumentVersion,
        mode: "self_administered",
        asOf: "2026-07-15",
        answers
      };
      /* Core items can carry their own gate now (askWhen), so the core is
         counted the way the queue builds it rather than as a length. Filling
         every integer with its max opens episode_start's gate on every path,
         which is correct for a WORST case: the cap has to cover the person who
         is asked the most, not the person who is skipped. */
      const askedCore = instrument.core.filter(
        (i) => i.askWhen === undefined || evalCondition(i.askWhen, input)
      ).length;
      const asked = askedCore + instrument.modules
        .filter((m) => evalCondition(m.entryCondition, input))
        .reduce((n, m) => n + m.items.length, 0);
      worst = Math.max(worst, asked);
    }
    expect(worst).toBeLessThanOrEqual(instrument.questionCap);
    // The cap is the worst case exactly: no slack to hide question creep in.
    expect(instrument.questionCap).toBe(worst);
  });

  /* -------------------------------------------------------------------------
     HOW MANY SAFETY SCREENS LAND IN A ROW (0.37.0-pilot, IR-55).

     IR-55 moved the follow-up that asks what a person wants to happen about a
     disclosure of violence out of the tail of the assessment and up beside the
     disclosure. That is what domestic violence screening practice asks for: a
     disclosure is answered, not filed, and the offer is made while the person
     is still in the part of the conversation they opened and while the screen
     is still as private as it is going to get.

     It has a cost and this is the test that holds the cost down. Moving all
     THREE follow-ups (option (a) in the register) would have put five of the
     most sensitive screens in the instrument into the first six questions,
     before the person has any sense of what the tool does, and a person who
     has just disclosed is the last person who should meet five safety screens
     without a breath. Moving one puts four in a row: danger now, a medical
     emergency, the violence question, and then an OFFER rather than another
     probe. Four is the ceiling, and it is asserted rather than remembered.

     The two planning questions stay at the end, so the Safety phase still
     appears twice. That is not new (it has been true since the module existed)
     and it is the correct trade: what a person wants to happen next is not the
     same conversation as what money or people they could fall back on.
  ------------------------------------------------------------------------- */
  it("a disclosure is answered next, and no more than four safety screens land in a row", () => {
    const answers: AssessmentInput["answers"] = {};
    for (const item of allItems) {
      const value = item.responseType === "single_select"
        ? (item.id === "safety_fleeing_violence" ? "yes" : item.options![0]!.value)
        : item.responseType === "multi_select" ? [item.options![0]!.value]
        : item.responseType === "year_month_approx" ? "2025-06"
        : (item.max ?? 1);
      answers[item.id] = { itemId: item.id, answer: { state: "answered", value } };
    }
    const input: AssessmentInput = {
      instrumentVersion: instrument.instrumentVersion,
      mode: "self_administered", asOf: "2026-07-15", answers
    };
    /* The reference client's queue, rebuilt from the instrument: core in
       order, each open module's items sitting after the core item it names or,
       with no anchor, at the end. buildQueue() in apps/web/src/app.ts is the
       shape this mirrors, and personas.test.ts and landing.test.ts mirror it
       too; the order-invariance proof above is why a display order can be
       rebuilt in a test without the test becoming a second source of truth. */
    const open = instrument.modules.filter((m) => evalCondition(m.entryCondition, input));
    const queue: { id: string; phase: string | undefined }[] = [];
    for (const item of instrument.core) {
      if (item.askWhen === undefined || evalCondition(item.askWhen, input)) {
        queue.push({ id: item.id, phase: item.phase });
      }
      for (const m of open) if (m.insertAfter === item.id) {
        for (const i of m.items) queue.push({ id: i.id, phase: m.phase });
      }
    }
    for (const m of open) if (m.insertAfter === undefined) {
      for (const i of m.items) queue.push({ id: i.id, phase: m.phase });
    }
    // 1. The offer follows the disclosure. Not near it: next.
    const at = queue.findIndex((q) => q.id === "safety_fleeing_violence");
    expect(at).toBeGreaterThanOrEqual(0);
    expect(queue[at + 1]?.id, "the follow-up to a disclosure is the screen after it").toBe("safety_leave_help");

    // 2. And no run of safety screens is longer than four.
    let run = 0, worstRun = 0, worstAt = "";
    for (const q of queue) {
      if (q.phase === "Safety") { run += 1; if (run > worstRun) { worstRun = run; worstAt = q.id; } }
      else run = 0;
    }
    expect(worstRun, `longest run of Safety screens ends at ${worstAt}`).toBeLessThanOrEqual(4);

    // 3. The planning half is still at the end, where it costs nobody a breath.
    const tail = queue.slice(at + 2).map((q) => q.id);
    expect(tail).toContain("safety_other_housing_resources");
    expect(tail).toContain("dv_provider_pref");
  });

  it("nobody under 18 is asked about military service (HUD skip-logic example)", () => {
    // The gate lives in the instrument, so it holds for every surface at once:
    // the UI queue, the completeness count, and every engine that reads the
    // pruned answers. A skipped item is missing, never a no.
    const mod = instrument.modules.find((m) => m.id === "adult_context")!;
    expect(mod.items.map((i) => i.id)).toEqual(["military_service", "barrier_active_eviction"]);
    expect(instrument.core.some((i) => i.id === "military_service")).toBe(false);
    const age = instrument.core.find((i) => i.id === "age_category")!;
    for (const band of age.options!.map((o) => o.value)) {
      const input: AssessmentInput = {
        instrumentVersion: instrument.instrumentVersion,
        mode: "self_administered",
        asOf: "2026-07-15",
        answers: { age_category: { itemId: "age_category", answer: { state: "answered", value: band } } }
      };
      expect(evalCondition(mod.entryCondition, input), band).toBe(band !== "under_18");
    }
    /* An unanswered, unknown, or declined age DOES open it (0.29.0-pilot).

       This is the reverse of what the gate did until v0.63.0, and the reversal
       is the same finding as the chronicity gate's: an affirmative-only gate
       closes hardest on the person whose record is already thin. Age was
       missing and the veteran question was therefore never asked, so an adult
       veteran lost the veteran flag, the SSVF/HUD-VASH/HCHV offer and the
       veteran discussion option, all of it on the strength of a question about
       their age. The subgroup study measured it at 24 sessions per 10,000 in
       population A and 12 in population B.

       The cost of the other direction is bounded and it was checked rather
       than assumed: the two items in this module reach flags and soft supports
       and nothing else (screeningOut.test.ts holds a minor's payload
       byte-identical to an adult's apart from exactly those), so a minor whose
       age is missing is asked two questions that cannot move a determination
       about them. Missing information does not become a reason to stop asking.
       Proven case by case in adultContextGate.test.ts. */
    for (const state of ["unknown", "declined", "not_asked"] as const) {
      const input: AssessmentInput = {
        instrumentVersion: instrument.instrumentVersion,
        mode: "self_administered",
        asOf: "2026-07-15",
        answers: { age_category: { itemId: "age_category", answer: { state } } }
      };
      expect(evalCondition(mod.entryCondition, input), state).toBe(true);
    }
  });

  it("institutional_stay and housing_risk can never both be entered (mutually exclusive gates)", () => {
    const living = instrument.core.find((i) => i.id === "living_situation")!;
    for (const lv of living.options!.map((o) => o.value)) {
      const input: AssessmentInput = {
        instrumentVersion: instrument.instrumentVersion,
        mode: "self_administered",
        asOf: "2026-07-15",
        answers: { living_situation: { itemId: "living_situation", answer: { state: "answered", value: lv } } }
      };
      const entered = instrument.modules
        .filter((m) => evalCondition(m.entryCondition, input))
        .map((m) => m.id);
      expect(entered.includes("institutional_stay") && entered.includes("housing_risk"), lv).toBe(false);
    }
  });

  /* ---------------------------------------------------------------------
     ORDER IS DISPLAY, NEVER LOGIC.

     The 2026-08-11 review round moved four questions to the front of the core
     and pulled two module questions in beside the items they belong with
     (public register items 12 and 14). A reorder is only safe if it is
     provably inert, and "we ran the suite and nothing changed" proves it for
     the scenarios the suite happens to hold. This proves it for the shape of
     the thing: feed the SAME answers through instruments whose item order is
     reversed and rotated, and the canonical payload must be byte-identical.
     If a rule ever starts reading position, this fails on the next run.
  --------------------------------------------------------------------- */
  it("core item order changes no determination (byte-identical payloads)", () => {
    const answers: AssessmentInput["answers"] = {};
    for (const item of allItems) {
      const value: string | number | string[] =
        item.responseType === "integer_count" ? 13
          : item.responseType === "year_month_approx" ? "2024-06"
            : item.responseType === "multi_select" ? (item.options ?? []).map((o) => o.value)
              : item.options?.some((o) => o.value === "yes") ? "yes"
                : item.options?.[0]?.value ?? "";
      answers[item.id] = { itemId: item.id, answer: { state: "answered", value } };
    }
    const input: AssessmentInput = {
      instrumentVersion: instrument.instrumentVersion,
      mode: "assessor_administered",
      asOf: "2026-07-15",
      answers
    };
    const reference = canonicalize(runAssessment(input, instrument, localConfig));
    const permutations = [
      [...instrument.core].reverse(),
      [...instrument.core.slice(7), ...instrument.core.slice(0, 7)]
    ];
    for (const core of permutations) {
      const moved = InstrumentSpecSchema.parse({ ...instrumentJson, core, questionCap: instrument.questionCap });
      expect(canonicalize(runAssessment(input, moved, localConfig))).toBe(reference);
    }
    // Module order too: the modules carry the two questions that moved.
    const modules = [...instrument.modules].reverse();
    const remoduled = InstrumentSpecSchema.parse({ ...instrumentJson, modules });
    expect(canonicalize(runAssessment(input, remoduled, localConfig))).toBe(reference);
  });

  it("every insertAfter names a core item, so an anchored module can never fall out of the queue", () => {
    const coreIds = new Set(instrument.core.map((i) => i.id));
    for (const m of instrument.modules) {
      if (m.insertAfter === undefined) continue;
      expect(coreIds.has(m.insertAfter), `${m.id} insertAfter=${m.insertAfter}`).toBe(true);
    }
    // The two anchored today, named so a silent removal shows up here.
    const anchored = instrument.modules.filter((m) => m.insertAfter).map((m) => `${m.id}@${m.insertAfter}`);
    expect(anchored).toEqual([
      "chronicity_documentation@housing_worked_before",
      /* IR-55, 0.37.0-pilot. The follow-up that asks what the person wants to
         happen about the disclosure they just made is asked beside it, not
         twenty-six questions later. The other two safety follow-ups are
         planning and stay where they were. */
      "safety_leaving@safety_fleeing_violence",
      "support_kinds@functional_support_need"
    ]);
  });

  it("every item allows unknown and decline (participant autonomy, CPD-17-01)", () => {
    for (const item of allItems) {
      expect(item.allowUnknown).toBe(true);
      expect(item.allowDecline).toBe(true);
    }
  });

  it("no protected characteristic appears in any item id or wording (lexical guard)", () => {
    for (const item of allItems) {
      const haystack = `${item.id} ${item.wording} ${item.wordingProxy ?? ""}`.toLowerCase();
      for (const term of PROHIBITED_SCORING_TERMS) {
        const word = term.replace(/_/g, " ");
        expect(haystack, `item ${item.id} contains prohibited term "${term}"`).not.toMatch(
          new RegExp(`\\b${word}\\b`)
        );
      }
    }
  });

  it("high-sensitivity items are never telemetry-eligible", () => {
    for (const item of allItems) {
      if (item.sensitivity === "high") expect(item.telemetryEligible).toBe(false);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE PHASE MAP LIVES IN THE INSTRUMENT (0.35.0-pilot).

   It used to be two tables inside apps/web/src/app.ts, keyed by item id and by
   module id. That is a reviewable fact about the QUESTIONS kept in the one
   file no reviewer of the questions opens, and it drifted the obvious way: an
   item moved between blocks in core.json kept its old label until somebody
   remembered the UI. These hold the new arrangement in place, in both
   directions.
--------------------------------------------------------------------------- */
describe("phases", () => {
  const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

  it("every core item names a phase, and every module does", () => {
    for (const item of instrument.core) {
      expect(item.phase, `core item ${item.id} has no phase`).toBeDefined();
    }
    for (const m of instrument.modules) {
      expect(m.phase, `module ${m.id} has no phase`).toBeDefined();
    }
  });

  it("every phase named anywhere is in the closed set", () => {
    const named = [
      ...allItems.map((i) => i.phase),
      ...instrument.modules.map((m) => m.phase)
    ].filter((p): p is NonNullable<typeof p> => p !== undefined);
    for (const p of named) expect(PHASES).toContain(p);
  });

  it("the app resolves item first, then module, then the fallback", () => {
    /* The three branches, asserted on the source because phaseFor is inside
       the bundle rather than importable. The ORDER is the whole rule: one
       module item overrides its module today (barrier_active_eviction is a
       practical need sitting in the module that asks who the person is), and
       an override that lost to its module would silently relabel it. */
    expect(appSource).toMatch(/return core\.phase \?\? PHASE_DEFAULT;/);
    expect(appSource).toMatch(/return item\.phase \?\? m\.phase;/);
    expect(appSource, "app.ts still carries a hand-maintained phase table")
      .not.toMatch(/PHASE_BY_ITEM|PHASE_BY_MODULE/);
  });

  it("the override that exists is the one the instrument declares", () => {
    const overrides = instrument.modules
      .flatMap((m) => m.items.map((i) => [i.id, i.phase, m.phase] as const))
      .filter(([, p]) => p !== undefined);
    expect(overrides).toEqual([["barrier_active_eviction", "Practical needs", "Who this is about"]]);
  });

  it("the app can translate every phase the instrument can name", () => {
    /* PHASE_NAMES in app.ts is where tools/build-i18n.mjs finds these strings,
       so a phase in the instrument that is missing from that list is a phase
       with no translation key: a Spanish reader would meet it in English and
       no other gate would notice. The lists are one fact in two files, so they
       are checked against each other in both directions. */
    const decl = appSource.slice(appSource.indexOf("const PHASE_NAMES"));
    const listed = [...decl.slice(0, decl.indexOf("];")).matchAll(/"((?:[^"\\]|\\.)*)"/g)]
      .map((m) => m[1]!.replace(/\\'/g, "'"));
    expect([...listed].sort()).toEqual([...PHASES].sort());
  });
});

describe("engine properties (fast-check)", () => {
  const answerArb = (itemId: string): fc.Arbitrary<AnswerState> => {
    const item = allItems.find((i) => i.id === itemId)!;
    const answeredArb: fc.Arbitrary<AnswerState> =
      item.responseType === "single_select"
        ? fc.constantFrom(...(item.options ?? []).map((o) => o.value)).map((v) => ({ state: "answered" as const, value: v }))
        : item.responseType === "multi_select"
          ? fc.subarray((item.options ?? []).map((o) => o.value), { minLength: 1 })
            .map((v) => ({ state: "answered" as const, value: v }))
        : item.responseType === "integer_count"
          ? fc.nat({ max: 48 }).map((n) => ({ state: "answered" as const, value: n }))
          : fc.constantFrom("2023-01", "2024-06", "2025-06", "2026-06").map((v) => ({ state: "answered" as const, value: v }));
    return fc.oneof(
      answeredArb,
      fc.constant<AnswerState>({ state: "declined" }),
      fc.constant<AnswerState>({ state: "unknown" }),
      fc.constant<AnswerState>({ state: "not_asked" })
    );
  };

  const inputArb: fc.Arbitrary<AssessmentInput> = fc
    .record(Object.fromEntries(allItems.map((i) => [i.id, answerArb(i.id)])))
    .map((answers) => ({
      instrumentVersion: instrument.instrumentVersion,
      mode: "self_administered" as const,
      asOf: "2026-07-15",
      answers: Object.fromEntries(
        Object.entries(answers).map(([itemId, answer]) => [itemId, { itemId, answer }])
      )
    }));

  it("never throws, always deterministic, always requires human review", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const a = runAssessment(input, instrument, localConfig);
        const b = runAssessment(input, instrument, localConfig);
        expect(canonicalize(a)).toBe(canonicalize(b));
        expect(a.humanReviewRequired).toBe(true);
        expect(["determined", "provisional", "unable_to_determine"]).toContain(a.chronicity.status);
      }),
      { numRuns: 200 }
    );
  });

  it("emergency routing requires an affirmative safety answer (decline can never trigger or suppress it)", () => {
    fc.assert(
      fc.property(inputArb, (input) => {
        const result = runAssessment(input, instrument, localConfig);
        if (result.immediateAction.value === "emergency_response_now") {
          const danger = input.answers["safety_danger_now"]?.answer;
          const medical = input.answers["safety_medical_now"]?.answer;
          const dangerYes = danger?.state === "answered" && danger.value === "yes";
          const medicalYes = medical?.state === "answered" && medical.value === "yes";
          expect(dangerYes || medicalYes).toBe(true);
        }
      }),
      { numRuns: 200 }
    );
  });
});

function structuredCloneJson<T>(v: T): any {
  return JSON.parse(JSON.stringify(v));
}

/* ---------------------------------------------------------------------------
   POINT-OF-ENTRY GUARDS ARE DISPLAY STATE.

   The whole cross-check mechanism is a message on a screen. It is allowed to
   ask someone to look again at two numbers; it is not allowed to withhold a
   determination, to punish a missing answer, or to leave a fingerprint in the
   record. That has been true by construction (checkConsistency is a separate
   pure function runAssessment never calls) and by construction is exactly the
   kind of true that stops being true during a refactor, so it is asserted.
--------------------------------------------------------------------------- */
describe("cross-checks never touch a determination", () => {
  const base = (over: Record<string, string | number>): AssessmentInput => {
    const values: Record<string, string | number> = {
      safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
      natural_support: "no", age_category: "35_44", household_adults: 1,
      household_children: 0, children_elsewhere: "no", living_situation: "unsheltered",
      housing_trajectory: "own_housing_eviction", income_any: "no",
      housing_worked_before: "no", functional_support_need: "no", crisis_contacts_12mo: 0,
      health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
      health_suicide_attempt_year: "no", barrier_missing_id: "no", pets_any: "no",
      ...over
    };
    const answers: AssessmentInput["answers"] = {};
    for (const [itemId, value] of Object.entries(values)) {
      answers[itemId] = { itemId, answer: { state: "answered", value } };
    }
    return { instrumentVersion: instrument.instrumentVersion, mode: "self_administered", asOf: "2026-07-15", answers };
  };

  /** One conflicting answer set per new rule, plus one the old rules catch. */
  const conflicting: Record<string, Record<string, string | number>> = {
    "XC-R1": { episode_start: "2024-02", occasions_3yr: 2, months_homeless_3yr: 4, months_since_permanent_housing: 40 },
    "XC-R6": { living_situation: "doubled_up", occasions_3yr: 0, months_homeless_3yr: 8, months_since_permanent_housing: 12, episode_start: "2025-11", imminent_housing_loss: "no" },
    "XC-R7": { age_category: "18_24", months_since_permanent_housing: 400, occasions_3yr: 1, months_homeless_3yr: 3, episode_start: "2026-04" },
    "XC-R8": { age_category: "18_24", episode_start: "1996-06", occasions_3yr: 1, months_homeless_3yr: 36, months_since_permanent_housing: 400 }
  };

  it("each scenario really is a conflict at the point of entry", () => {
    for (const [ruleId, over] of Object.entries(conflicting)) {
      const input = base(over);
      const asState = Object.fromEntries(
        Object.entries(input.answers).map(([id, r]) => [id, r.answer])
      );
      // Every answer, fed one at a time as the LAST one entered: the guard is
      // symmetric, so at least one entry order has to surface the rule.
      const seen = new Set<string>();
      for (const id of Object.keys(asState)) {
        const { [id]: candidate, ...rest } = asState;
        for (const c of checkConsistency(id, candidate!, rest, "2026-07-15")) seen.add(c.ruleId);
      }
      expect([...seen], ruleId).toContain(ruleId);
    }
  });

  it("a conflicting session still gets a full, deterministic, reviewable payload", () => {
    for (const [ruleId, over] of Object.entries(conflicting)) {
      const input = base(over);
      const a = runAssessment(input, instrument, localConfig);
      const b = runAssessment(input, instrument, localConfig);
      expect(canonicalize(a), ruleId).toBe(canonicalize(b));
      expect(a.humanReviewRequired, ruleId).toBe(true);
      // No determination is withheld BECAUSE of the message: every construct
      // still reports, with its own honest status.
      expect(["determined", "provisional", "unable_to_determine"], ruleId).toContain(a.chronicity.status);
      expect(a.immediateAction.value, ruleId).toBe("no_immediate_emergency_identified");
    }
  });

  it("no cross-check rule id ever reaches the record", () => {
    for (const [ruleId, over] of Object.entries(conflicting)) {
      const payload = canonicalize(runAssessment(base(over), instrument, localConfig));
      expect(payload, ruleId).not.toMatch(/XC-R\d/);
    }
  });

  it("a conflict changes nothing a clean session would have got from the same answers", () => {
    /* The message is the only difference between running the guard and not.
       Same answers, guard called or not called, byte-identical payload. */
    for (const over of Object.values(conflicting)) {
      const input = base(over);
      const before = canonicalize(runAssessment(input, instrument, localConfig));
      for (const [id, rec] of Object.entries(input.answers)) {
        const { [id]: _drop, ...rest } = Object.fromEntries(
          Object.entries(input.answers).map(([k, r]) => [k, r.answer])
        );
        checkConsistency(id, rec.answer, rest, "2026-07-15");
      }
      expect(canonicalize(runAssessment(input, instrument, localConfig))).toBe(before);
    }
  });
});

/* ---------------------------------------------------------------------------
   A CLOSED GATE MEANS THE QUESTION WAS NEVER ASKED.

   The back-edit path: answer a gating question yes, answer its follow-up, then
   change the gating answer on check-your-answers. The follow-up has to leave
   the PAYLOAD, not only the screen, because the payload is what rules read.
   pruneUnaskedAnswers is the rule; these are its teeth.
--------------------------------------------------------------------------- */
describe("back-edits drop the answers they orphan", () => {
  const inputOf = (values: Record<string, string | number | string[]>): AssessmentInput => {
    const answers: AssessmentInput["answers"] = {};
    for (const [itemId, value] of Object.entries(values)) {
      answers[itemId] = { itemId, answer: { state: "answered", value } };
    }
    return { instrumentVersion: instrument.instrumentVersion, mode: "self_administered", asOf: "2026-07-15", answers };
  };
  const ids = (i: AssessmentInput) => Object.keys(i.answers).sort();

  it("every module gate reads core items only, so one pruning pass is enough", () => {
    const coreIds = new Set(instrument.core.map((i) => i.id));
    const named = (c: import("@heat/instrument-schema").ConditionNode): string[] =>
      c.kind === "item" ? [c.itemId] : c.kind === "not" ? named(c.of) : c.of.flatMap(named);
    for (const m of instrument.modules) {
      for (const id of named(m.entryCondition)) {
        expect(coreIds.has(id), `${m.id} gate reads ${id}, which is not a core item`).toBe(true);
      }
    }
  });

  it("“actually, no” takes the protective-history follow-ups with it", () => {
    const yes = inputOf({ housing_worked_before: "yes", housing_worked_factor: "steady_money", housing_worked_when: "past_3_years" });
    expect(ids(pruneUnaskedAnswers(yes, instrument)))
      .toEqual(["housing_worked_before", "housing_worked_factor", "housing_worked_when"]);
    const no = inputOf({ housing_worked_before: "no", housing_worked_factor: "steady_money", housing_worked_when: "past_3_years" });
    expect(ids(pruneUnaskedAnswers(no, instrument))).toEqual(["housing_worked_before"]);
  });

  it("“actually, no” takes the support-kinds list with it", () => {
    const no = inputOf({ functional_support_need: "no", support_types_needed: ["rides", "health"] });
    expect(ids(pruneUnaskedAnswers(no, instrument))).toEqual(["functional_support_need"]);
  });

  it("changing the age to under 18 drops both adult-context answers", () => {
    const adult = inputOf({ age_category: "25_34", military_service: "yes", barrier_active_eviction: "yes" });
    expect(ids(pruneUnaskedAnswers(adult, instrument))).toHaveLength(3);
    const minor = inputOf({ age_category: "under_18", military_service: "yes", barrier_active_eviction: "yes" });
    expect(ids(pruneUnaskedAnswers(minor, instrument))).toEqual(["age_category"]);
    // ...and the flags follow, so nothing on the page can disagree with itself.
    const r = runAssessment(pruneUnaskedAnswers(minor, instrument), instrument, localConfig);
    expect(r.flags).not.toContain("veteran");
    expect(r.flags).not.toContain("active_eviction");
  });

  it("moving off a housed situation drops the imminent-loss answer", () => {
    const housed = inputOf({ living_situation: "doubled_up", imminent_housing_loss: "yes" });
    expect(ids(pruneUnaskedAnswers(housed, instrument))).toHaveLength(2);
    const street = inputOf({ living_situation: "unsheltered", imminent_housing_loss: "yes" });
    expect(ids(pruneUnaskedAnswers(street, instrument))).toEqual(["living_situation"]);
  });

  it("shortening the timeline drops the disabling-condition answer, and the determination follows", () => {
    /* The one with teeth: disabling_condition is the item a stale answer could
       move a chronic-homelessness determination with. */
    const long = inputOf({
      months_homeless_3yr: 30, occasions_3yr: 1, months_since_permanent_housing: 30,
      episode_start: "2024-01", living_situation: "unsheltered", disabling_condition: "yes"
    });
    expect(ids(pruneUnaskedAnswers(long, instrument))).toContain("disabling_condition");
    expect(runAssessment(pruneUnaskedAnswers(long, instrument), instrument, localConfig).chronicity.value)
      .toBe("meets_on_entered_information");

    const short = inputOf({
      months_homeless_3yr: 2, occasions_3yr: 1, months_since_permanent_housing: 2,
      episode_start: "2026-05", living_situation: "unsheltered", disabling_condition: "yes"
    });
    const pruned = pruneUnaskedAnswers(short, instrument);
    expect(ids(pruned)).not.toContain("disabling_condition");
    // Not asked is missing, never a no and never a lingering yes.
    const r = runAssessment(pruned, instrument, localConfig);
    expect(r.chronicity.affectedByMissingItems).toContain("disabling_condition");
    expect(r.chronicity.value).not.toBe("meets_on_entered_information");
  });

  it("pruning never mutates the caller's input", () => {
    const original = inputOf({ housing_worked_before: "no", housing_worked_factor: "steady_money" });
    const snapshot = ids(original);
    pruneUnaskedAnswers(original, instrument);
    expect(ids(original)).toEqual(snapshot);
  });

  it("pruning is idempotent, and a fully open session loses nothing", () => {
    const open = inputOf({
      pets_any: "yes", pet_paperwork: "no", age_category: "35_44", military_service: "no",
      barrier_active_eviction: "no", housing_worked_before: "yes", housing_worked_factor: "services",
      housing_worked_when: "longer_ago", functional_support_need: "yes", support_types_needed: ["health"],
      living_situation: "doubled_up", imminent_housing_loss: "yes", safety_fleeing_violence: "yes",
      safety_leave_help: "yes", dv_provider_pref: "either", months_homeless_3yr: 20,
      occasions_3yr: 2, months_since_permanent_housing: 24, disabling_condition: "yes"
    });
    const once = pruneUnaskedAnswers(open, instrument);
    expect(ids(once)).toEqual(ids(open));
    expect(ids(pruneUnaskedAnswers(once, instrument))).toEqual(ids(once));
  });

  /* -------------------------------------------------------------------------
     THE GUARANTEE BELONGS TO THE PIPELINE, NOT TO THE CALLER WHO REMEMBERED.

     Until 0.24.0-pilot the only caller that pruned was the reference UI, so
     every other consumer (an HMIS import, a batch re-run, a partner client, a
     test handing over a hand-built answer map) read answers to questions the
     record says were never asked. runAssessment prunes its own input now, and
     this is the test that says so: the same input, pruned or not, canonicalizes
     to the same bytes, and the answers that would have been read are named so
     the assertion cannot pass vacuously.
  ------------------------------------------------------------------------- */
  it("runAssessment prunes its own input: forgetting to prune cannot change a payload", () => {
    const raw = inputOf({
      safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
      natural_support: "yes", age_category: "35_44", household_adults: 1, household_children: 0,
      children_elsewhere: "no", living_situation: "doubled_up",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 2,
      occasions_3yr: 0, months_homeless_3yr: 0, income_any: "yes", housing_worked_before: "no",
      functional_support_need: "no", crisis_contacts_12mo: 0, health_cold_injury: "no",
      health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
      barrier_missing_id: "yes", pets_any: "no", military_service: "no",
      barrier_active_eviction: "no", imminent_housing_loss: "no",
      // A GATED CORE answer: housed tonight with no reported street or shelter
      // time, so episode_start was never on screen (askWhen).
      episode_start: "2026-03",
      // ...and two UNGATED MODULE answers: the chronicity-documentation gate is
      // shut on these numbers, and nobody in a facility is being assessed here.
      disabling_condition: "yes",
      inst_stay_length: "two_to_90_days"
    });
    const pre = pruneUnaskedAnswers(raw, instrument);
    for (const id of ["episode_start", "disabling_condition", "inst_stay_length"]) {
      expect(Object.keys(raw.answers), id).toContain(id);
      expect(Object.keys(pre.answers), id).not.toContain(id);
    }
    expect(canonicalize(runAssessment(raw, instrument, localConfig)))
      .toBe(canonicalize(runAssessment(pre, instrument, localConfig)));

    /* Not vacuous: the raw input really does carry answers the evaluators read
       directly, and one of them is the item that moves a chronic-homelessness
       determination. The payload has to report it missing either way. */
    expect(extractChronicityInput(raw).disablingCondition).toBe("yes");
    expect(runAssessment(raw, instrument, localConfig).chronicity.arithmetic.disablingCondition)
      .toBe("missing");
    expect(runAssessment(raw, instrument, localConfig).chronicity.arithmetic.continuousMonthsFromEpisodeStart)
      .toBeNull();
  });
});

/* ---------------------------------------------------------------------------
   UNDER 18: THE QUESTION HAS TO BE TRUE BEFORE IT CAN BE ANSWERED.

   household_adults said "including you" with a minimum of 1, which is not a
   wording preference: for a minor it asserts something false and then refuses
   the honest answer. These pin the fix at the level it was made, in the
   instrument, so it cannot be quietly undone in the UI.
--------------------------------------------------------------------------- */
describe("minor variants", () => {
  const byId = (id: string) => allItems.find((i) => i.id === id)!;

  it("the household-adults question stops claiming a minor is an adult, and lets them say 0", () => {
    const item = byId("household_adults");
    expect(item.min).toBe(1);
    /* The adult stem has to TELL the answerer they are in the count, because
       the minimum is 1 and a person who does not count themselves answers a
       different question. The phrasing moved on 2026-09-06 with the grade-6
       readability ruling, from "including you" inside the stem to a second
       short sentence after it, so this asserts the instruction rather than
       the old wording. */
    expect(item.wording).toMatch(/count yourself/i);
    expect(item.wordingProxy).toMatch(/include them in the count/i);
    const mv = item.minorVariant!;
    expect(mv.min).toBe(0);
    expect(mv.wording).not.toMatch(/count yourself|including you/i);
    expect(mv.wordingProxy).not.toMatch(/include them|including them/i);
    expect(mv.helpText).toMatch(/\b0\b/);
  });

  it("the parenting-youth note says both answers are ordinary, and never appears after the answer", () => {
    const mv = byId("household_children").minorVariant!;
    // A note, not a challenge: it states the fact and the alternative, and it
    // is help text (rendered above the field), never a range or a message.
    for (const text of [mv.helpText!, mv.helpTextProxy!]) {
      expect(text).toMatch(/under 18 are parents/);
      expect(text).toMatch(/ordinary/);
      expect(text).toMatch(/changes anything about/);
    }
    expect(mv.min).toBeUndefined();
    expect(mv.rangeHint).toBeUndefined();
  });

  it("a minor stem always ships its third-person twin (schema-enforced, asserted anyway)", () => {
    for (const item of allItems) {
      const mv = item.minorVariant;
      if (mv?.wording === undefined) continue;
      expect(mv.wordingProxy, item.id).toBeDefined();
    }
  });

  it("the age question is asked before any item that varies by it", () => {
    const order = instrument.core.map((i) => i.id);
    const ageAt = order.indexOf("age_category");
    expect(ageAt).toBeGreaterThanOrEqual(0);
    for (const item of instrument.core) {
      if (!item.minorVariant) continue;
      expect(order.indexOf(item.id), `${item.id} varies by age but is asked before it`).toBeGreaterThan(ageAt);
    }
    // Module items always follow the whole core block they are anchored to,
    // so a module item with a minor variant would need its own reasoning.
    for (const m of instrument.modules) {
      for (const item of m.items) expect(item.minorVariant, `${item.id}`).toBeUndefined();
    }
  });

  it("no minor variant changes anything a rule reads", () => {
    /* The variants are display. household_adults and household_children are
       the only items carrying one, and household_adults is read by no engine
       at all; household_children only varies its help text. Proven by running
       the full pipeline over both minimum answers and comparing everything
       except the household count itself. */
    const item = byId("household_adults");
    expect(item.construct).toBe("gating");
    const run = (adults: number) => {
      const answers: AssessmentInput["answers"] = {};
      for (const [id, v] of Object.entries({
        safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
        natural_support: "no", age_category: "under_18", household_adults: adults,
        household_children: 0, children_elsewhere: "no", living_situation: "unsheltered",
        housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 4,
        episode_start: "2026-03", occasions_3yr: 1, months_homeless_3yr: 4, income_any: "no",
        housing_worked_before: "no", functional_support_need: "no", crisis_contacts_12mo: 0,
        health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
        health_suicide_attempt_year: "no", barrier_missing_id: "no", pets_any: "no"
      })) answers[id] = { itemId: id, answer: { state: "answered", value: v } };
      return { instrumentVersion: instrument.instrumentVersion, mode: "self_administered" as const, asOf: "2026-07-15", answers };
    };
    const zero = canonicalize(runAssessment(run(0), instrument, localConfig));
    const one = canonicalize(runAssessment(run(1), instrument, localConfig));
    expect(zero).toBe(one);
  });
});

/* ---------------------------------------------------------------------------
   THE REFERENCE UI'S OWN FIELD GUARDS.

   Three of them are enforced in apps/web/src/app.ts, which has no DOM test
   harness, so they are asserted the way voice.test.ts rule 4 asserts its
   invariant: by reading the source. A source assertion is weaker than
   executing the code and much stronger than nothing, and each one below is
   paired with the engine-level consequence of the guard failing, so the pair
   says both "the door is shut" and "here is what walks in if it opens".
--------------------------------------------------------------------------- */
describe("reference UI field guards", () => {
  const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

  it("the month/year field refuses a date in the future", () => {
    expect(appSource).toContain("The date cannot be in the future");
    // The comparison itself, not only the message: a message with no test
    // behind it is the failure mode this assertion exists for.
    expect(appSource).toMatch(/val > localYmd\(\)\.slice\(0, 7\)/);
    /* And "today" is the device's own calendar, never Greenwich's (v0.96.0):
       toISOString() made the current month "in the future" on the morning of
       the 1st east of Greenwich and let next month through on the last
       evening of this one west of it. */
    expect(appSource).not.toMatch(/new Date\(\)\.toISOString\(\)/);
  });

  it("a future episode start would degrade honestly rather than compute a negative", () => {
    /* If the field guard ever came off, or another client omitted it: the
       duration is null, no pathway is claimed on it, and nothing anywhere
       reports a negative number of months. */
    const answers: AssessmentInput["answers"] = {};
    for (const [id, v] of Object.entries({
      safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
      natural_support: "no", age_category: "35_44", household_adults: 1, household_children: 0,
      children_elsewhere: "no", living_situation: "unsheltered",
      housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 30,
      episode_start: "2099-01", occasions_3yr: 4, months_homeless_3yr: 20, income_any: "no",
      housing_worked_before: "no", functional_support_need: "no", crisis_contacts_12mo: 0,
      health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
      health_suicide_attempt_year: "no", barrier_missing_id: "no", pets_any: "no",
      disabling_condition: "yes"
    })) answers[id] = { itemId: id, answer: { state: "answered", value: v } };
    const r = runAssessment(
      { instrumentVersion: instrument.instrumentVersion, mode: "self_administered", asOf: "2026-07-15", answers },
      instrument, localConfig
    );
    expect(r.chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBeNull();
    expect(r.chronicity.arithmetic.pathway).not.toBe("continuous_12_months");
    expect(canonicalize(r)).not.toMatch(/-\d+ months/);
  });

  it("the number field's shape check admits every number the instrument allows", () => {
    /* The old bound was three digits, which rejected any four-digit entry with
       "Enter a whole number using digits, like 3": not true of 1000, and it
       hid the real complaint (out of range) behind a shape complaint. */
    const m = /\/\^\[0-9\]\{1,(\d+)\}\$\//.exec(appSource);
    expect(m, "no integer shape regex found in app.ts").not.toBeNull();
    const digits = Number(m![1]);
    const widest = Math.max(...allItems
      .filter((i) => i.responseType === "integer_count")
      .map((i) => String(i.max ?? 0).length));
    // Strictly wider than the widest legal answer, so an over-range entry
    // reaches the RANGE check and is told the actual limit, instead of being
    // told it is not a whole number in digits when it plainly is.
    expect(digits).toBeGreaterThan(widest);
  });

  it("the app hands its answers through the engine's pruning rule, not a private copy", () => {
    expect(appSource).toMatch(/return pruneUnaskedAnswers\(input, instrument\);/);
    // The old inline loop is gone: two copies of a rule is one copy too many.
    expect(appSource).not.toMatch(/for \(const item of m\.items\) delete input\.answers/);
  });

  /* These two asked the app SOURCE for the fallback chains until v0.74.0, when
     the seven chains became one resolver in @heat/instrument-schema. The claim
     they exist to hold is unchanged and is the same one in both directions: a
     variant the renderer does not read is a variant that does not exist. It is
     now asked of the thing that reads it, and answered by rendering rather
     than by matching source text, which is the stronger question anyway. */
  const variantCtx = (over: Partial<VariantContext>): VariantContext =>
    ({ proxy: false, selfService: false, minor: false, housed: false, simple: false, ...over });

  it("the app reads the minor overrides for wording, help, range and minimum", () => {
    // All four, because a variant that reworded the stem and left the minimum
    // at 1 would not have fixed the thing that was actually broken.
    const item = {
      ...instrument.core.find((i) => i.id === "household_adults")!,
      minorVariant: { wording: "MW", wordingProxy: "MWP", helpText: "MH", rangeHint: "MR", min: 0 }
    } as Item;
    expect(resolveVariant(item, "wording", variantCtx({ minor: true }))).toBe("MW");
    expect(resolveVariant(item, "wording", variantCtx({ minor: true, proxy: true }))).toBe("MWP");
    expect(resolveVariant(item, "helpText", variantCtx({ minor: true }))).toBe("MH");
    expect(resolveVariant(item, "rangeHint", variantCtx({ minor: true }))).toBe("MR");
    expect(appSource).toMatch(/minorFor\(item\)\?\.min\b/);
    // ...and the integer validator uses minFor, not item.min.
    expect(appSource).not.toMatch(/item\.min !== undefined/);
  });

  it("the app reads the housed overrides for wording, help and range", () => {
    const item = {
      ...instrument.core.find((i) => i.id === "episode_start")!,
      housedVariant: { wording: "HW", wordingProxy: "HWP", helpText: "HH", rangeHint: "HR" }
    } as Item;
    expect(resolveVariant(item, "wording", variantCtx({ housed: true }))).toBe("HW");
    expect(resolveVariant(item, "wording", variantCtx({ housed: true, proxy: true }))).toBe("HWP");
    expect(resolveVariant(item, "helpText", variantCtx({ housed: true }))).toBe("HH");
    expect(resolveVariant(item, "rangeHint", variantCtx({ housed: true }))).toBe("HR");
    // ...and the selector is the instrument's own definition of housed, never
    // a second list of situation values kept in the UI.
    expect(appSource).toMatch(/isPausedEpisodeSituation\(a\.value\)/);
  });

  it("the pathway sentence on the card is chosen by the situation, from the table", () => {
    /* Same rule as the question wording, one surface later: a variant the
       renderer does not read is a variant that does not exist. The table is
       parsed by personas.test.ts, so the two cannot drift: this asserts the
       card actually chooses from it. */
    expect(appSource).toMatch(/const TRAJECTORY_PROSE: Record</);
    expect(appSource).toMatch(/pathway\.street/);
    expect(appSource).toMatch(/pathway\.housed\b/);
    expect(appSource).toMatch(/pathway\.housedDated/);
    expect(appSource).toMatch(/!housedNow \? pathway\.street/);
  });

  it("the client card names every situation the instrument calls housed", () => {
    /* own_housing had no branch, so a person in their own housing about to
       lose it was told on their own copy that they "have been in a housing
       crisis". The fallback is for situations the answers do not establish,
       never for one of the two the instrument names. */
    const card = appSource.slice(appSource.indexOf("function buildParticipantCard"));
    const where = card.slice(card.indexOf("const where ="), card.indexOf("const cont ="));
    for (const situation of HOUSED_SITUATIONS) {
      expect(where, situation).toContain(`living === "${situation}"`);
    }
  });

  it("the queue honours a core item's own gate", () => {
    expect(appSource).toMatch(/item\.askWhen === undefined \|\| evalCondition\(item\.askWhen, input\)/);
  });

  it("the results prose reads gate-pruned answers for every module item it names", () => {
    /* factStr/factNum read the raw answer map, which is right for core items
       and stale for module items: an eviction answered as an adult and then
       un-asked by changing the age to under 18 printed on a page whose flags
       had already dropped it. */
    /* Core items with an askWhen join the module items here (0.23.0-pilot):
       episode_start can be un-asked exactly the way a module item can, so a
       raw read of it would print a date on a page whose record says the
       question was never asked. */
    const unaskable = new Set([
      ...instrument.modules.flatMap((m) => m.items).map((i) => i.id),
      ...instrument.core.filter((i) => i.askWhen !== undefined).map((i) => i.id)
    ]);
    const rawReads = [...appSource.matchAll(/fact(?:Str|Num)\("([a-z0-9_]+)"\)/g)].map((x) => x[1]!);
    expect(rawReads.filter((id) => unaskable.has(id))).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------
   THE QUESTION HAS TO BE TRUE OF THE SITUATION BEFORE IT CAN BE ASKED.

   Three timeline questions were written in the present tense of a street or
   shelter period and asked of everyone: "About when did THIS CURRENT PERIOD of
   staying on the streets, in a shelter, or a place not meant for people to
   live in start?", asked of a person who had answered, two questions earlier,
   that last night was spent with family or friends. The shipped family sample
   was the proof: doubled up, doubled up before, and a three-month current
   episode that the neighbouring help text excludes in so many words. Found in
   the 2026-08-11 v0.49 audit.

   The fix has two halves and this block holds both to the fire.

   WORDING (housedVariant): past tense, "if any", and 0 named as an ordinary
   answer, for people whose living situation says they have a place tonight.
   Nobody else's wording moves, including anyone in a facility, where a stay
   under 90 days entered from the street keeps the period running (578.3(2)).

   GATE (askWhen): the start-date question is not asked at all of someone who
   has a place tonight and reports no street or shelter time in the window.
   A skipped question is NOT ASKED: it is never a no, never a zero, and the
   completeness denominator drops with the numerator, or the person would be
   marked incomplete for a question that could not apply to them.

   The last test is the one that makes the change safe to ship: it strips both
   mechanisms out of the instrument and proves that for every respondent whose
   situation can still be a qualifying one, the payload is byte-identical.
--------------------------------------------------------------------------- */
describe("situation-aware timeline questions", () => {
  const byId = (id: string) => allItems.find((i) => i.id === id)!;
  const HOUSED = HOUSED_SITUATIONS as readonly string[];
  /* The list the GATE and the WORDING read: the two housed answers plus
     transitional housing, whose qualifying period also ended (0.30.0-pilot,
     IR-25). HOUSED stays a separate constant above because the two lists
     answer different questions and only one of them is about Category 1. */
  const PAUSED = PAUSED_EPISODE_SITUATIONS as readonly string[];
  const livingOptions = instrument.core.find((i) => i.id === "living_situation")!.options!.map((o) => o.value);

  const SESSION: Record<string, string | number> = {
    safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
    natural_support: "no", age_category: "35_44", household_adults: 1, household_children: 0,
    children_elsewhere: "no", housing_trajectory: "own_housing_eviction",
    months_since_permanent_housing: 8, income_any: "yes", housing_worked_before: "no",
    functional_support_need: "no", crisis_contacts_12mo: 0, health_cold_injury: "no",
    health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
    barrier_missing_id: "no", pets_any: "no", military_service: "no", barrier_active_eviction: "no"
  };
  const session = (
    over: Record<string, string | number>,
    states: Record<string, "declined" | "unknown"> = {}
  ): AssessmentInput => {
    const answers: AssessmentInput["answers"] = {};
    for (const [itemId, value] of Object.entries({ ...SESSION, ...over })) {
      answers[itemId] = { itemId, answer: { state: "answered", value } };
    }
    for (const [itemId, state] of Object.entries(states)) answers[itemId] = { itemId, answer: { state } };
    return { instrumentVersion: instrument.instrumentVersion, mode: "self_administered", asOf: "2026-07-15", answers };
  };
  const asked = (inp: AssessmentInput, id: string): boolean => {
    const item = instrument.core.find((i) => i.id === id)!;
    return item.askWhen === undefined || evalCondition(item.askWhen, inp);
  };

  it("the three timeline items carry a past-tense variant with a third-person twin", () => {
    for (const id of ["episode_start", "occasions_3yr", "months_homeless_3yr"]) {
      const hv = byId(id).housedVariant;
      expect(hv, id).toBeDefined();
      expect(hv!.wording, id).toBeDefined();
      expect(hv!.wordingProxy, id).toBeDefined();
      // The present-tense claims that were false for this reader are gone.
      expect(hv!.wording, id).not.toMatch(/current period|including now|have you stayed|has it been/i);
      expect(hv!.wordingProxy, id).not.toMatch(/current period|including now|have they stayed/i);
    }
    // ...and the two counts say out loud that zero is a real answer.
    for (const id of ["occasions_3yr", "months_homeless_3yr"]) {
      expect(byId(id).housedVariant!.wording, id).toMatch(/0 is an ordinary answer/);
      expect(byId(id).housedVariant!.wordingProxy, id).toMatch(/0 is an ordinary answer/);
    }
  });

  /* -------------------------------------------------------------------------
     THE FOURTH QUESTION, AND WHY IT IS REWORDED RATHER THAN SKIPPED.

     housing_trajectory asked "where were you staying just before this current
     period of homelessness began?" of everyone, and for a person with a place
     tonight there is no such period: the same presupposition the three
     timeline items shed in 0.23.0-pilot, one question earlier in the queue.

     The gate was the wrong tool here and the rules say why. This item is a
     DECIDING ITEM for housing support need (SN-R9 raises the band on an
     institutional exit) and the trigger for three offers (SS-R6 transition
     support, SS-R13 tenancy counselling, SS-R17 medical respite), all of which
     apply to somebody who left a hospital or a jail and is now in a relative's
     spare room. Skipping it for them would not spare them a question, it would
     cost them the answer, and the second test below executes that counterfactual
     rather than asserting it.
  ------------------------------------------------------------------------- */
  it("the pathway question is reworded for a housed reader, in both voices", () => {
    const hv = byId("housing_trajectory").housedVariant;
    expect(hv).toBeDefined();
    for (const text of [hv!.wording, hv!.wordingProxy, hv!.helpText, hv!.helpTextProxy]) {
      expect(text).toBeDefined();
      expect(text, JSON.stringify(text)).not.toMatch(/current period|period of homelessness|this period/i);
    }
    /* The street-tense stem, which is true of everyone else, still presupposes
       a period the person is in. The words changed in 0.25.0-pilot (the
       readability standard: "this current period of homelessness began" is a
       grade-9 clause), the presupposition did not, and it is the
       presupposition this test is about. The words changed again in v0.97.0
       (the out-loud test: "just before this time without housing began" is
       two stacked time clauses around a noun doing a verb's work), and the
       presupposition still did not: the person has no place to live now. */
    expect(byId("housing_trajectory").wording).toMatch(/right before you ended up with no place to live/);
  });

  it("...and is still asked of everyone, in every situation, because the rules read it", () => {
    for (const living of livingOptions) {
      for (const occ of [0, 1, 4]) {
        expect(
          asked(session({ living_situation: living, occasions_3yr: occ }), "housing_trajectory"),
          `${living}/${occ}`
        ).toBe(true);
      }
    }

    /* The counterfactual, run rather than claimed: the same person with the
       answer, and without it. Doubled up after leaving a facility, no street
       or shelter time in the window, a safe support, no crisis contacts, so
       the institutional exit is the only thing SN-R9 can fire on. */
    const discharged = {
      living_situation: "doubled_up", housing_trajectory: "institutional_discharge",
      occasions_3yr: 0, months_homeless_3yr: 0, natural_support: "yes",
      months_since_permanent_housing: 8, imminent_housing_loss: "no"
    };
    const withIt = runAssessment(session(discharged), instrument, localConfig);
    const withoutIt = session(discharged);
    delete withoutIt.answers["housing_trajectory"];
    const skipped = runAssessment(withoutIt, instrument, localConfig);

    expect(withIt.housingSupportNeed.value).toBe("moderate");
    expect(withIt.housingSupportNeed.status).toBe("determined");
    expect(withIt.softSupports.map((s) => s.id)).toContain("transition_support");
    expect(withIt.softSupports.map((s) => s.id)).toContain("medical_respite");

    expect(skipped.housingSupportNeed.value).toBe("lower");
    expect(skipped.housingSupportNeed.status).toBe("provisional");
    expect(skipped.housingSupportNeed.affectedByMissingItems).toContain("housing_trajectory");
    expect(skipped.softSupports.map((s) => s.id)).not.toContain("transition_support");
    expect(skipped.softSupports.map((s) => s.id)).not.toContain("medical_respite");

    // Nothing about the chronic-homelessness determination reads it either way.
    expect(skipped.chronicity.value).toBe(withIt.chronicity.value);
    expect(skipped.chronicity.arithmetic).toEqual(withIt.chronicity.arithmetic);
  });

  it("the street-tense wording is untouched for everyone it is true of", () => {
    /* Each of the three still says the thing its housed variant had to drop:
       episode_start that the period is the one the person is in NOW,
       occasions_3yr that this stay counts as one of them, and
       months_homeless_3yr the present perfect that includes time still
       running. 0.25.0-pilot rewrote all three for reading level; these are the
       plain-language spellings of the same three claims. */
    /* v0.97.0: "This means the time you are in now" became "Count from when
       it started this time". Same claim, the current stretch, said the way a
       person says it. */
    expect(byId("episode_start").wording).toMatch(/Count from when it started this time/);
    expect(byId("occasions_3yr").wording).toMatch(/Count now as one of them/);
    expect(byId("months_homeless_3yr").wording).toMatch(/have you stayed/);
  });

  it("only the start-date question is gated, and only inside the core", () => {
    const gated = instrument.core.filter((i) => i.askWhen !== undefined).map((i) => i.id);
    expect(gated).toEqual(["episode_start"]);
    for (const m of instrument.modules) {
      for (const item of m.items) expect(item.askWhen, item.id).toBeUndefined();
    }
  });

  it("who is asked the start date: the full living-situation by occasions matrix", () => {
    for (const living of livingOptions) {
      const housed = PAUSED.includes(living);
      // No occasion count yet (the queue reaches the start date first).
      expect(asked(session({ living_situation: living }), "episode_start"), `${living}/unanswered`)
        .toBe(!housed);
      for (const occ of [0, 1, 3, 12]) {
        expect(
          asked(session({ living_situation: living, occasions_3yr: occ }), "episode_start"),
          `${living}/${occ}`
        ).toBe(!housed || occ >= 1);
      }
      // A declined or unknown count is not a zero: a housed person who did not
      // answer it is not asked, and is never treated as having said none.
      for (const state of ["declined", "unknown"] as const) {
        expect(
          asked(session({ living_situation: living }, { occasions_3yr: state }), "episode_start"),
          `${living}/${state}`
        ).toBe(!housed);
      }
    }
  });

  it("an unclear living situation keeps the question: nobody loses one on a guess", () => {
    for (const state of ["declined", "unknown"] as const) {
      expect(asked(session({}, { living_situation: state }), "episode_start"), state).toBe(true);
    }
    const noAnswer: AssessmentInput = { ...session({}), answers: {} };
    expect(asked(noAnswer, "episode_start")).toBe(true);
    // "Somewhere else" is not established either way, so it keeps it too.
    expect(asked(session({ living_situation: "other" }), "episode_start")).toBe(true);
    // A facility keeps it: a stay under 90 days entered from the street does
    // not end the period (24 CFR 578.3(2)).
    expect(asked(session({ living_situation: "institution" }), "episode_start")).toBe(true);
  });

  it("the instrument's housed list and the engine's situation distillation agree", () => {
    for (const living of livingOptions) {
      const inp = session({ living_situation: living });
      expect(distillSituation(inp) === "non_qualifying", living).toBe(HOUSED.includes(living));
    }
  });

  /* -------------------------------------------------------------------------
     THE THIRD LIST, and why there are three (0.30.0-pilot, IR-25).

     HOUSED_SITUATIONS is "cannot be HUD Category 1".
     PAUSED_EPISODE_SITUATIONS is "no qualifying period is running tonight".
     SHELTER_EQUIVALENT is "counts exactly as an emergency shelter counts".

     Transitional housing is the answer that separates the first two, and it is
     the reason the second list had to exist rather than the first quietly
     growing a new meaning: a person in a transitional housing program IS
     Category 1 (24 CFR 578.3 "homeless" (1)(ii) names it) and the chronic
     clock at (1)(i) does NOT count their time. One answer, two paragraphs, two
     opposite readings, both correct. This test is where that is stated
     mechanically so a later change cannot merge the lists by accident.
  ------------------------------------------------------------------------- */
  it("the three situation lists say three different things, and transitional housing is why", () => {
    expect(PAUSED.filter((s) => !HOUSED.includes(s))).toEqual(["transitional_housing"]);
    for (const living of livingOptions) {
      const s = distillSituation(session({ living_situation: living }));
      expect(s === "transitional", living).toBe(living === "transitional_housing");
    }
    // Category 1 for the category engine, ruled out for the chronicity engine,
    // on one and the same session.
    const th = runAssessment(
      pruneUnaskedAnswers(session({
        living_situation: "transitional_housing", occasions_3yr: 4,
        months_homeless_3yr: 30, disabling_condition: "yes", episode_start: "2023-01"
      }), instrument), instrument, localConfig);
    expect(th.hudCategory.value).toBe("category_1_literal");
    expect(th.hudCategory.reasoning.map((r) => r.ruleId)).toContain("HC-R1b");
    expect(th.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(th.chronicity.reasoning.map((r) => r.ruleId)).toContain("CH-R8b");
    expect(th.chronicity.arithmetic.pathway).toBe("none");
    expect(th.chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBeNull();
    // A safe haven and a program-paid motel are the opposite case: shelter for
    // both engines, so the same answers reach the definition.
    for (const equivalent of ["safe_haven", "motel_paid"]) {
      const r = runAssessment(
        pruneUnaskedAnswers(session({
          living_situation: equivalent, occasions_3yr: 4,
          months_homeless_3yr: 30, disabling_condition: "yes", episode_start: "2023-01"
        }), instrument), instrument, localConfig);
      expect(r.hudCategory.value, equivalent).toBe("category_1_literal");
      expect(r.chronicity.value, equivalent).toBe("meets_on_entered_information");
    }
  });

  it("no item carries both a minor and a housed variant (declared precedence, unexercised)", () => {
    for (const item of allItems) {
      expect(item.minorVariant !== undefined && item.housedVariant !== undefined, item.id).toBe(false);
    }
  });

  it("no module is gated on, or anchored to, the question that can be skipped", () => {
    const named = (c: import("@heat/instrument-schema").ConditionNode): string[] =>
      c.kind === "item" ? [c.itemId] : c.kind === "not" ? named(c.of) : c.of.flatMap(named);
    for (const m of instrument.modules) {
      expect(named(m.entryCondition), m.id).not.toContain("episode_start");
      expect(m.insertAfter, m.id).not.toBe("episode_start");
    }
    // ...and the gate itself reads core items that are always asked.
    const gate = instrument.core.find((i) => i.id === "episode_start")!.askWhen!;
    for (const id of named(gate)) {
      const item = instrument.core.find((i) => i.id === id);
      expect(item, `${id} is not a core item`).toBeDefined();
      expect(item!.askWhen, id).toBeUndefined();
    }
  });

  it("a back-edit into a housed situation drops the date, and the arithmetic follows", () => {
    const street = session({ living_situation: "unsheltered", occasions_3yr: 1, months_homeless_3yr: 4, episode_start: "2026-03" });
    expect(Object.keys(pruneUnaskedAnswers(street, instrument).answers)).toContain("episode_start");

    const movedIn = session({ living_situation: "doubled_up", occasions_3yr: 0, months_homeless_3yr: 0, episode_start: "2026-03", imminent_housing_loss: "no" });
    const pruned = pruneUnaskedAnswers(movedIn, instrument);
    expect(Object.keys(pruned.answers)).not.toContain("episode_start");
    const r = runAssessment(pruned, instrument, localConfig);
    expect(r.chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBeNull();
    // Not asked is not missing: nothing on the page reports it as an open item.
    expect(r.chronicity.affectedByMissingItems).not.toContain("episode_start");
    expect(r.completeness.missingItems).not.toContain("episode_start");
    expect(r.completeness.level).toBe("sufficient");
  });

  it("the skip costs the person nothing: the same session is complete either way", () => {
    const skipped = runAssessment(
      pruneUnaskedAnswers(session({ living_situation: "doubled_up", occasions_3yr: 0, months_homeless_3yr: 0, imminent_housing_loss: "no" }), instrument),
      instrument, localConfig
    );
    const onTheStreet = runAssessment(
      pruneUnaskedAnswers(session({ living_situation: "unsheltered", occasions_3yr: 1, months_homeless_3yr: 4, episode_start: "2026-03" }), instrument),
      instrument, localConfig
    );
    expect(skipped.completeness.level).toBe("sufficient");
    expect(onTheStreet.completeness.level).toBe("sufficient");
    expect(skipped.chronicity.status).toBe("determined");
    expect(skipped.chronicity.value).toBe("does_not_currently_appear_to_meet");
    // Ruled out on the situation (CH-R8), never on missing information.
    expect(skipped.chronicity.reasoning.map((r) => r.ruleId)).toContain("CH-R8");
  });

  it("a remembered past period is history, not a contradiction", () => {
    /* 42 months since the start of a period that lasted 6: impossible if the
       period is running, ordinary if it ended. The same numbers keep their
       contradiction for a person who is still in it. */
    const numbers = { occasions_3yr: 2, months_homeless_3yr: 6, months_since_permanent_housing: 42, episode_start: "2023-01" };
    const housedNow = runAssessment(
      pruneUnaskedAnswers(session({ ...numbers, living_situation: "doubled_up", imminent_housing_loss: "no" }), instrument),
      instrument, localConfig
    );
    expect(housedNow.chronicity.contradictions).toEqual([]);
    expect(housedNow.chronicity.value).toBe("does_not_currently_appear_to_meet");
    expect(housedNow.chronicity.reasoning.map((r) => r.ruleId)).toContain("CH-R8");

    const stillOut = runAssessment(
      pruneUnaskedAnswers(session({ ...numbers, living_situation: "unsheltered" }), instrument),
      instrument, localConfig
    );
    expect(stillOut.chronicity.contradictions.length).toBeGreaterThan(0);
    expect(stillOut.chronicity.value).toBe("unable_to_determine");
  });

  /* -------------------------------------------------------------------------
     INERTNESS. The corpus check the change had to pass before it could ship.
     Strip askWhen and housedVariant back out of the instrument, run a sweep of
     sessions through both instruments, and require byte-identical canonical
     payloads for every respondent the change was not about. For the ones it
     was about, the difference is confined to the chronicity story: no
     category, no band, no flag, no support and no option moves.
  ------------------------------------------------------------------------- */
  it("byte-identical for every respondent whose situation can still qualify", () => {
    const stripped = structuredCloneJson(instrumentJson);
    for (const item of stripped.core) { delete item.askWhen; delete item.housedVariant; }
    const before: InstrumentSpec = InstrumentSpecSchema.parse(stripped);

    const eps = ["2023-01", "2025-06", "2026-05", "2026-07"];
    const counts: [number, number][] = [[0, 0], [1, 3], [2, 6], [4, 14], [5, 30]];
    let compared = 0;
    for (const living of [...livingOptions, "__missing"]) {
      for (const ep of [...eps, "__none"]) {
        for (const [occ, mo] of counts) {
          for (const disabling of ["yes", "no", "__none"]) {
            const over: Record<string, string | number> = { occasions_3yr: occ, months_homeless_3yr: mo };
            if (living !== "__missing") over["living_situation"] = living;
            if (ep !== "__none") over["episode_start"] = ep;
            if (disabling !== "__none") over["disabling_condition"] = disabling;
            if (living === "institution") { over["inst_stay_length"] = "two_to_90_days"; over["inst_prior_situation"] = "yes"; over["inst_discharge_soon"] = "no"; }
            if (HOUSED.includes(living) || living === "other") over["imminent_housing_loss"] = "no";
            if (living === "transitional_housing") over["disabling_condition"] = disabling === "__none" ? "yes" : disabling;
            const raw = session(over);
            const now = canonicalize(runAssessment(pruneUnaskedAnswers(raw, instrument), instrument, localConfig));
            const then = canonicalize(runAssessment(pruneUnaskedAnswers(raw, before), before, localConfig));
            compared += 1;
            const where = `${living}/${ep}/${occ}-${mo}/${disabling}`;
            if (!PAUSED.includes(living)) {
              expect(now, where).toBe(then);
              continue;
            }
            const a = JSON.parse(now), b = JSON.parse(then);
            for (const block of ["immediateAction", "hudCategory", "housingSupportNeed", "flags", "softSupports", "interventionDiscussion"]) {
              expect(JSON.stringify(a[block]), `${where} ${block}`).toBe(JSON.stringify(b[block]));
            }
          }
        }
      }
    }
    expect(compared).toBeGreaterThan(400);
  });
});
