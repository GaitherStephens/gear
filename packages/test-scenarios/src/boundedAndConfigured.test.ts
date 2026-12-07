/* ---------------------------------------------------------------------------
   THE FOUR RULINGS OF 2026-09-07, AS EXECUTABLE CLAIMS.

   IR-46  a 3-year total that arrives as a floor is compared as an interval,
          and is never presented as a figure the person gave.
   IR-48  the floor underneath "indeterminate" is reported, changes nothing,
          and never appears without its missing-item list.
   IR-49  a pre-filled session asks the two Category 4 elements no record
          holds, rather than inheriting their absence, and nothing pre-filled
          is silently trusted.
   Ruling 4  a community's configuration decides which interventions GEAR may
          name, and a type it does not run is recorded rather than dropped.

   The prose reasoning is in docs/CHRONICITY_RULES.md (CH-R1d, CH-R7b),
   docs/SUPPORT_NEED_RULES.md (SN-R10f), docs/HMIS_CROSSWALK.md and
   docs/DEPLOYMENTS.md. This is the half a build can check.
--------------------------------------------------------------------------- */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canonicalize, evalCondition, runAssessment,
  CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD,
  type AnswerState, type AssessmentInput
} from "@heat/assessment-engine";
import { AT_LEAST_ANSWERS, lowerBoundOf, type Item } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import demoConfigJson from "../../../configs/demo-coc/local-config.json";
import publicConfigJson from "../../../configs/beta-public/local-config.json";
import { SWEEP_ASOF, SWEEP_BASE, instrument, sweepInput } from "./sweep.js";

const demoConfig = demoConfigJson as LocalConfig;
const publicConfig = publicConfigJson as LocalConfig;
const ALL_ITEMS: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

function session(over: Record<string, AnswerState>, config: LocalConfig = demoConfig) {
  const answers: Record<string, AnswerState> = {};
  for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
  Object.assign(answers, over);
  return runAssessment(sweepInput(answers), instrument, config);
}
const A = (value: string | number): AnswerState => ({ state: "answered", value });

/* ------------------------------- IR-46 ---------------------------------- */
describe("IR-46: a cumulative-months answer can be a floor, and the gate compares intervals", () => {
  const NAMED = "more_than_12";

  it("the instrument and the engines agree on which answer is a floor, and where the floor is", () => {
    expect(AT_LEAST_ANSWERS.get("months_homeless_3yr")?.get(NAMED)).toBe(13);
    expect(lowerBoundOf("months_homeless_3yr", NAMED)).toBe(13);
    expect(lowerBoundOf("months_homeless_3yr", "14")).toBeNull();
    const item = ALL_ITEMS.find((i) => i.id === "months_homeless_3yr")!;
    const na = item.namedAnswers!.find((x) => x.value === NAMED)!;
    expect(na.order).toBe("at_least");
    expect(na.lowerBound).toBe(13);
  });

  it("the payload says the number is a floor, and reads 13", () => {
    const p = session({ months_homeless_3yr: A(NAMED) });
    expect(p.chronicity.arithmetic.cumulativeMonthsBound).toBe("at_least");
    expect(p.chronicity.arithmetic.cumulativeMonths).toBe(13);
    expect(p.prioritizationFacts.monthsHomelessPast3Years).toEqual({ value: 13, missing: null });
  });

  it("an ordinary number is still a point, and nothing about it moved", () => {
    const p = session({ months_homeless_3yr: A(14) });
    expect(p.chronicity.arithmetic.cumulativeMonthsBound).toBe("exact");
  });

  it("the answer is answered, not missing: the record stops calling the question unanswered", () => {
    const named = session({ months_homeless_3yr: A(NAMED) });
    const idk = session({ months_homeless_3yr: { state: "unknown" } });
    expect(idk.completeness.missingItems).toContain("months_homeless_3yr");
    expect(named.completeness.missingItems).not.toContain("months_homeless_3yr");
    expect(named.chronicity.affectedByMissingItems).not.toContain("months_homeless_3yr");
  });

  it("a gte gate at or below the floor is met, and an lte gate never is", () => {
    const input = sweepInput({ ...Object.fromEntries(Object.entries(SWEEP_BASE)
      .map(([id, v]) => [id, { state: "answered", value: v } as AnswerState])),
      months_homeless_3yr: A(NAMED) });
    for (const n of [0, 6, 12, 13]) {
      expect(evalCondition({ kind: "item", itemId: "months_homeless_3yr", op: "gte", value: n }, input), `gte ${n}`).toBe(true);
    }
    expect(evalCondition({ kind: "item", itemId: "months_homeless_3yr", op: "gte", value: 14 }, input)).toBe(false);
    for (const n of [13, 36, 100]) {
      expect(evalCondition({ kind: "item", itemId: "months_homeless_3yr", op: "lte", value: n }, input), `lte ${n}`).toBe(false);
    }
  });

  it("the session that IR-46 is about: an episode date inside the range is no longer a conflict", () => {
    /* asOf 2026-07-15, episode 2024-07, so the date implies 24 months. Against
       a POINT of 13 that is a hard conflict and the determination is void;
       against a floor of 13, whose top is the 36-month window, it is inside
       the range and the person meets the continuous pathway. */
    const bounded = session({ episode_start: A("2024-07"), months_homeless_3yr: A(NAMED) });
    const point = session({ episode_start: A("2024-07"), months_homeless_3yr: A(13) });
    expect(point.chronicity.value).toBe("unable_to_determine");
    expect(point.chronicity.contradictions.map((c) => c.resolution)).toContain("reconcile_in_session");
    expect(bounded.chronicity.value).toBe("meets_on_entered_information");
    expect(bounded.chronicity.contradictions).toEqual([]);
    expect(bounded.reasoningTrace.map((r) => r.ruleId)).toContain("CH-R1d");
  });

  it("nothing anywhere in the payload prints the floor as a figure the person gave", () => {
    const p = session({ episode_start: A("2024-07"), months_homeless_3yr: A(NAMED) });
    const text = canonicalize(p);
    for (const m of text.matchAll(/(.{0,12})13 (months|cumulative months)/g)) {
      expect(m[1], m[0]).toMatch(/at least $/);
    }
  });

  it("the reference UI renders the bound through one reader, and prints it as a bound", () => {
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    expect(app).toContain("function totalMonthsFigure");
    expect(app).toContain("`at least ${n}`");
    // ...and no surface reads the raw arithmetic field for display any more.
    expect(app).not.toContain("cumulative months in 3 years: ${a.cumulativeMonths");
  });
});

/* ------------------------------- IR-48 ---------------------------------- */
describe("IR-48: the support-need floor is reported beside indeterminate and changes nothing", () => {
  const sparse = (): Record<string, AnswerState> => ({
    living_situation: { state: "unknown" },
    functional_support_need: { state: "unknown" },
    crisis_contacts_12mo: { state: "unknown" },
    health_cold_injury: { state: "unknown" }
  });

  it("an indeterminate band carries the floor the answered facts reached, with its missing items", () => {
    const p = session(sparse());
    expect(p.housingSupportNeed.value).toBe("indeterminate");
    expect(p.housingSupportNeed.status).toBe("unable_to_determine");
    const floor = p.housingSupportNeed.indeterminateFloor!;
    expect(floor.band).toBe("moderate");
    expect(floor.missingItems.length).toBeGreaterThanOrEqual(4);
    expect(floor.missingItems).toEqual(p.housingSupportNeed.affectedByMissingItems);
  });

  it("no floor is reported where no elevating rule fired: \"at least lower\" says nothing about anybody", () => {
    const p = session({
      ...sparse(),
      months_homeless_3yr: A(0), natural_support: A("yes"),
      housing_trajectory: { state: "unknown" }
    });
    expect(p.housingSupportNeed.value).toBe("indeterminate");
    expect(p.housingSupportNeed.indeterminateFloor).toBeUndefined();
  });

  it("no rule reads it: deleting the key leaves every other byte of the payload identical", () => {
    const p = session(sparse());
    const without = JSON.parse(JSON.stringify(p));
    delete without.housingSupportNeed.indeterminateFloor;
    const rebuilt = JSON.parse(canonicalize(p));
    delete rebuilt.housingSupportNeed.indeterminateFloor;
    expect(canonicalize(rebuilt)).toBe(canonicalize(without));
    /* And the determination itself is what it was: value, status, reasoning
       and the whole discussion set are untouched by the key's presence. */
    expect(p.housingSupportNeed.reasoning.map((r) => r.ruleId)).toContain("SN-R10");
    expect(p.reasoningTrace.some((r) => r.statement.includes("At least"))).toBe(false);
  });

  it("a proxy session carries no floor: a preparation session concludes nothing, however small", () => {
    const answers: Record<string, AnswerState> = {};
    for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
    Object.assign(answers, sparse());
    const input: AssessmentInput = { ...sweepInput(answers), mode: "proxy_administered" };
    const p = runAssessment(input, instrument, demoConfig);
    expect(p.housingSupportNeed.value).toBeNull();
    expect(p.housingSupportNeed.indeterminateFloor).toBeUndefined();
  });

  it("the reference UI never shows the floor without the missing items beside it", () => {
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    const i = app.indexOf("const snFloor = payload.housingSupportNeed.indeterminateFloor;");
    expect(i).toBeGreaterThan(0);
    const block = app.slice(i, i + 900);
    expect(block).toContain("so this is not a final band");
    expect(block).toContain("snFloor.missingItems");
  });
});

/* ------------------------------- IR-49 ---------------------------------- */
describe("IR-49: a pre-filled session asks the two Category 4 elements rather than inheriting an absence", () => {
  it("the two elements are the ones an HMIS record does not hold at project start", () => {
    expect([...CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD])
      .toEqual(["natural_support", "safety_other_housing_resources"]);
  });

  const prefilled = (over: Record<string, AnswerState>): AssessmentInput => {
    const answers: Record<string, AnswerState> = {};
    for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
    Object.assign(answers, { safety_fleeing_violence: A("yes") }, over);
    const input = sweepInput(answers);
    for (const id of ["living_situation", "months_homeless_3yr", "occasions_3yr", ...Object.keys(over)]) {
      const rec = input.answers[id];
      if (rec) input.answers[id] = { ...rec, source: "record" };
    }
    return input;
  };

  it("a record-sourced absence on those elements is named, and dropped rather than read", () => {
    /* Doubled up, not unsheltered: Category 1 wins wherever it applies, which
       is why about 13,000 of the study's 18,000 fleeing reports never reached the Category 4 test at all. This is the 5,000 or so that did. */
    const input = prefilled({
      living_situation: A("doubled_up"),
      natural_support: { state: "not_asked" },
      safety_other_housing_resources: { state: "not_asked" }
    });
    const p = runAssessment(input, instrument, demoConfig);
    expect(p.recordPrefill.mustAskRatherThanInherit)
      .toEqual(["natural_support", "safety_other_housing_resources"]);
    /* Dropped means unanswered, which is what it already was: the category is
       still unable to determine under HC-R3a, naming the elements. Nothing is
       invented and no answer is put in anybody's mouth. */
    expect(p.hudCategory.value).toBe("unable_to_determine");
    expect(p.hudCategory.reasoning.map((r) => r.ruleId)).toContain("HC-R3a");
    expect(p.hudCategory.sensitive).toBe(true);
  });

  it("nothing is inherited when there is no fleeing report: the rule is about that paragraph only", () => {
    const input = prefilled({
      safety_fleeing_violence: A("no"),
      natural_support: { state: "not_asked" }
    });
    expect(runAssessment(input, instrument, demoConfig).recordPrefill.mustAskRatherThanInherit).toEqual([]);
  });

  it("an answer from a record is listed for confirmation before it counts", () => {
    const input = prefilled({});
    const p = runAssessment(input, instrument, demoConfig);
    expect(p.recordPrefill.awaitingConfirmation).toContain("living_situation");
    expect(p.recordPrefill.awaitingConfirmation).toContain("months_homeless_3yr");
  });

  it("an ordinary session carries two empty lists and is otherwise untouched", () => {
    const p = session({});
    expect(p.recordPrefill).toEqual({ awaitingConfirmation: [], mustAskRatherThanInherit: [] });
  });

  it("both elements are optional, and the skip on them reads as unable rather than as no", () => {
    for (const id of CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD) {
      const item = ALL_ITEMS.find((i) => i.id === id)!;
      expect(item.allowDecline, id).toBe(true);
      expect(item.allowUnknown, id).toBe(true);
      const help = [item.helpText, item.helpTextProxy, item.helpTextSelf, item.easyRead?.helpText]
        .filter((s): s is string => typeof s === "string");
      expect(help.length, id).toBeGreaterThan(0);
      for (const h of help) expect(h, `${id}: ${h}`).toMatch(/never written down as a no/);
    }
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    expect(app).toContain('CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD.includes(item.id) ? t("Skip this one")');
    expect(app).toContain("From the record. Confirm it or change it before the results.");
  });

  /* 4.12 reads the study's record mapping, which only a tree that carries the
     study harness has. Where it is absent the test is reported as skipped,
     with the reason in its name, rather than passing as if it had checked. */
  const MAPPING = new URL("../../../tools/simulate/hmis/mapToHeat.ts", import.meta.url);
  it.skipIf(!existsSync(MAPPING))("4.12 Dependent C is still not mapped onto natural_support (NR-14 stands; skipped where the study harness is not present)", () => {
    const mapping = readFileSync(MAPPING, "utf8");
    /* The only write of natural_support from a record is inside the labelled
       sensitivity variant, which is off in the base mapping. */
    const base = mapping.slice(0, mapping.indexOf("if (opts.useCurrentLivingSituationDependents)"));
    expect(base).toContain('put("natural_support", NOT_ASKED)');
    expect(base).not.toContain("clsSubsequentResidence");
  });

  /* D-202 (2026-12-07). The study's base mapping reads 4.12 Dependent D into
     safety_other_housing_resources: Dependent D asks element (iii) of 24 CFR
     578.3 "homeless" (4) in the regulation's own words. Dependent C stays out
     (NR-14, above). This pins the mapping by running it, not by reading it:
     a record, through the mapper, through the real engine. The live rule
     above is untouched: the study's sessions carry no record source, and a
     live pre-fill still asks both elements rather than inherit an absence. */
  it.skipIf(!existsSync(MAPPING))("4.12 Dependent D is read into element (iii) in the study's base mapping, and decides only what it can (D-202; skipped where the study harness is not present)", async () => {
    const m = await import(/* @vite-ignore */ MAPPING.href);
    const row = (over: Record<string, unknown>) => ({
      person: 0, household: 0, projectType: 4, entryDays: 20400, relationshipToHoH: 1,
      livingSituation: 335, lengthOfStay: 2, losUnderThreshold: null, previousStreetESSH: null,
      dateToStreetESSHDays: null, timesHomeless: 1, monthsHomeless: 101, disablingCondition: 0,
      exitDays: null, destination: null, dvSurvivor: 1, currentlyFleeing: 1, incomeAnySource: 0,
      clsLeave14Days: null, clsSubsequentResidence: null, clsResourcesToObtain: null,
      hhAdults: 1, hhChildren: 0, hhUnknownAge: 0, ageAtEntry: 30, veteranHousehold: 0,
      raceGroup: "", sex: null, inScope: true, ...over
    });
    const mapped = (over: Record<string, unknown>, variant = false) =>
      m.mapEnrollment(row(over), { useCurrentLivingSituationDependents: variant }).input.answers;
    const run = (over: Record<string, unknown>) => {
      const input = m.mapEnrollment(row(over)).input;
      return runAssessment({ ...input, instrumentVersion: instrument.instrumentVersion }, instrument, demoConfig);
    };

    /* The mapping itself, every code the dictionary allows and the blank. */
    expect(mapped({ clsResourcesToObtain: 1 }).safety_other_housing_resources.answer).toEqual({ state: "answered", value: "yes" });
    expect(mapped({ clsResourcesToObtain: 0 }).safety_other_housing_resources.answer).toEqual({ state: "answered", value: "no" });
    expect(mapped({ clsResourcesToObtain: 8 }).safety_other_housing_resources.answer).toEqual({ state: "unknown" });
    expect(mapped({ clsResourcesToObtain: 9 }).safety_other_housing_resources.answer).toEqual({ state: "declined" });
    expect(mapped({ clsResourcesToObtain: 99 }).safety_other_housing_resources.answer).toEqual({ state: "not_asked" });
    expect(mapped({}).safety_other_housing_resources.answer).toEqual({ state: "not_asked" });
    /* A code the dictionary does not list is not a yes or a no. */
    expect(mapped({ clsResourcesToObtain: 2 }).safety_other_housing_resources.answer.state).not.toBe("answered");
    /* Dependent C is never read in the base mapping, even when it says yes;
       the labelled variant still reads it. */
    expect(mapped({ clsSubsequentResidence: 1, clsResourcesToObtain: 1 }).natural_support.answer).toEqual({ state: "not_asked" });
    expect(mapped({ clsSubsequentResidence: 1 }, true).natural_support.answer).toEqual({ state: "answered", value: "yes" });

    /* Through the engine. Fleeing, doubled up, so Category 1 does not win and
       the Category 4 test is reached. */
    const ids = (p: ReturnType<typeof run>) => p.hudCategory.reasoning.map((r) => r.ruleId);
    /* Dependent D yes: they have the resources, element (iii) is not met, so
       Category 4 is ruled out (HC-R3b), never recorded. */
    const has = run({ clsResourcesToObtain: 1 });
    expect(ids(has)).toContain("HC-R3b");
    expect(ids(has)).not.toContain("HC-R3a");
    expect(has.hudCategory.value).not.toBe("category_4_safety");
    /* Dependent D no: element (iii) is met, and element (ii) is still not on
       any record, so it stays unable to determine, naming only (ii). */
    const lacks = run({ clsResourcesToObtain: 0 });
    expect(lacks.hudCategory.value).toBe("unable_to_determine");
    expect(ids(lacks)).toContain("HC-R3a");
    const r3a = lacks.hudCategory.reasoning.find((r) => r.ruleId === "HC-R3a")!.statement;
    expect(r3a).toContain("natural_support");
    expect(r3a).not.toContain("safety_other_housing_resources");
    /* No 4.12 record: both elements missing, as before D-202. */
    const none = run({});
    expect(none.hudCategory.value).toBe("unable_to_determine");
    expect(none.hudCategory.reasoning.find((r) => r.ruleId === "HC-R3a")!.statement).toContain("safety_other_housing_resources");
    /* No answer from the study mapping ever reaches Category 4: element (ii)
       has no HMIS home. */
    for (const d of [0, 1, 8, 9, 99, null]) expect(run({ clsResourcesToObtain: d }).hudCategory.value).not.toBe("category_4_safety");
  });
});

/* ----------------------------- ruling 4 --------------------------------- */
describe("a community's configuration decides which interventions GEAR may name", () => {
  it("a type the community does not run is not offered, and is recorded with the reason", () => {
    const p = session({ age_category: A("18_24") });
    expect(p.interventionDiscussion.options.map((o) => o.projectType)).not.toContain("th");
    const s = p.interventionDiscussion.suppressed.find((x) => x.projectType === "th")!;
    expect(s.reason).toContain("not offered in Demo CoC per configuration");
    expect(s.reason).toContain("Demo CoC runs no transitional housing");
    expect(p.reasoningTrace.some((r) => r.ruleId === "ID-SUPPRESS" && r.statement.includes("not offered"))).toBe(true);
  });

  it("a community's own name and note ride along on a type it does offer, and no rule reads either", () => {
    const p = session({});
    const rrh = p.interventionDiscussion.options.find((o) => o.projectType === "rrh")!;
    expect(rrh.localName).toBe("Rapid Re-Housing (Demo CoC)");
    expect(rrh.localNote).toBe("Waitlist through the CE lead.");
    const engine = readFileSync(
      new URL("../../assessment-engine/src/buildInterventionDiscussionSet.ts", import.meta.url), "utf8");
    const rules = engine.slice(0, engine.indexOf("WHAT THIS COMMUNITY OFFERS"));
    expect(rules).not.toContain("localName");
    expect(rules).not.toContain("localNote");
  });

  it("public GEAR configures no community, so it names everything", () => {
    const p = session({ age_category: A("18_24") }, publicConfig);
    expect(p.interventionDiscussion.suppressed).toEqual([]);
    expect(p.interventionDiscussion.options.map((o) => o.projectType)).toContain("th");
  });

  it("absent means offered: a configuration that names no type hides nothing", () => {
    const bare: LocalConfig = { ...publicConfig, interventions: {} };
    const p = session({ age_category: A("18_24") }, bare);
    expect(p.interventionDiscussion.suppressed).toEqual([]);
  });

  it("the worker view says how many types the configuration hides, and links to the settings", () => {
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    expect(app).toContain("This community's configuration hides ");
    expect(app).toContain("/about#community-settings");
  });

  it("the demo community names an appeals contact, as a role to fill in", () => {
    const low = JSON.parse(readFileSync(
      new URL("../../../configs/example-community/local-config.json", import.meta.url), "utf8"));
    /* A role, never a person: a copy of GEAR must not carry anybody's name
       or address as the place to send an appeal. */
    expect(low.appealsContact).toContain("appeals contact");
    expect(low.appealsContact).toContain("set this before use");
    expect(low.appealsContact).not.toMatch(/@|\bGaither\b/);
    /* Written standards stay unset on purpose: the CoC has not adopted any
       for GEAR, the build warns about it, and that warning is correct. */
    expect(low.writtenStandards).toBeUndefined();
  });
});
