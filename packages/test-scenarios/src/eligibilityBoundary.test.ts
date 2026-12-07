/* ---------------------------------------------------------------------------
   WHAT A CHRONIC-HOMELESSNESS RESULT IS, AND WHAT IT IS NOT.

   GEAR asks ONE non-diagnostic yes/no about a long-lasting condition, because
   HUD Notice CPD-17-01 forbids requiring a diagnosis at assessment. That
   question is correct and this file does not touch it. What was wrong, and what
   this file pins, is everything the product SAID after it:

     - the determination was labelled "Meets, based on entered information",
       which reads as a finding that all three criteria of 24 CFR 578.3 were
       established, when what was established is the duration test plus a
       SELF-REPORT on the disability element;
     - the worker card was headed "HUD chronic homelessness status", which
       reads as a verdict on eligibility, which GEAR is not entitled to reach;
     - the four statutory elements of the disability definition appeared
       nowhere a worker would meet them, so a yes could be read as filing
       nothing further;
     - and a machine reading the payload had no way to learn any of it, because
       the boundary lived only in prose on a page.

   Every assertion below is one of those. The app source is read rather than
   rendered for the same reason readability.test.ts reads it: this is a
   statement about the copy, and the copy is written in the source.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import { runAssessment, type AnswerState, type AssessmentInput } from "@heat/assessment-engine";
import type { LocalConfig } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

const CHRONIC = {
  safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  household_adults: 1, household_children: 0, children_elsewhere: "no",
  military_service: "no", income_any: "no", housing_worked_before: "no",
  natural_support: "no", functional_support_need: "no",
  health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
  health_suicide_attempt_year: "no", crisis_contacts_12mo: 0,
  barrier_active_eviction: "no", barrier_missing_id: "no", age_category: "45_54",
  living_situation: "unsheltered", housing_trajectory: "unsheltered",
  months_since_permanent_housing: 40, imminent_housing_loss: "no",
  episode_start: "2025-06", occasions_3yr: 1, months_homeless_3yr: 14,
  disabling_condition: "yes"
} as const;

function run(over: Record<string, string | number> = {}, drop: string[] = []) {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries({ ...CHRONIC, ...over })) {
    if (drop.includes(itemId)) continue;
    answers[itemId] = { itemId, answer: { state: "answered", value } as AnswerState, provenance: "participant_reported" };
  }
  return runAssessment({
    instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered",
    asOf: "2026-07-15", answers
  }, instrument, localConfig);
}
/** The chronic base with some items in a non-answer state instead. */
function runStates(states: Record<string, "declined" | "unknown">) {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(CHRONIC)) {
    answers[itemId] = { itemId, answer: { state: "answered", value } as AnswerState, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) answers[itemId] = { itemId, answer: { state }, provenance: "participant_reported" };
  return runAssessment({
    instrumentVersion: instrument.instrumentVersion, mode: "assessor_administered",
    asOf: "2026-07-15", answers
  }, instrument, localConfig);
}

describe("the payload says what it is not for", () => {
  it("every chronicity result carries not_for_eligibility_or_prioritization", () => {
    for (const over of [
      {}, { disabling_condition: "no" }, { months_homeless_3yr: 1, occasions_3yr: 1, episode_start: "2026-07" },
      { living_situation: "doubled_up" }, { living_situation: "other" }
    ]) {
      const r = run(over);
      expect(r.chronicity.not_for_eligibility_or_prioritization, JSON.stringify(over)).toBe(true);
    }
  });

  it("the worker-facing sentence is on the result page, in the words the boundary needs", () => {
    /* Split into short sentences to clear the tier-2 reading gate; every term
       the boundary names survives the split and is asserted here so a future
       rewrite cannot quietly drop one. */
    expect(appSource).toMatch(/A GEAR result is never a reason to give someone less\./);
    for (const term of ["access", "a referral", "an eligibility review", "prioritization"]) {
      expect(appSource, term).toContain(term);
    }
    expect(appSource).toMatch(/That holds when the result is missing, when it was declined, and when it is a no\./);
  });

  it("the same sentence is in the downloaded record's notice", () => {
    /* The notice now OPENS with the HUD non-endorsement, so the anchor is the
       key rather than the first sentence: a download is the one artifact that
       leaves this browser, and the first thing whoever opens it reads should be
       that nobody at HUD approved any of it. */
    const notice = /notice: "[^"]*"/.exec(appSource)?.[0] ?? "";
    expect(notice).toMatch(/GEAR is not approved or endorsed by HUD/);
    expect(notice).toMatch(/Each community decides how to use it/);
    expect(notice).toMatch(/Unsigned self-generated record/);
    expect(notice).toMatch(/never a reason to give someone less/);
    expect(notice).toMatch(/eligibility review/);
    expect(notice).toMatch(/prioritization/);
  });
});

describe("the disability element is explicit in what the worker reads", () => {
  it("the determination label names the duration test and the self-report, not a finding", () => {
    expect(appSource).toContain('meets_on_entered_information: "Meets the duration test; disabling condition reported, documentation needed"');
  });

  it("the worker card is headed as a documentation screen, not an eligibility decision", () => {
    expect(appSource).toContain('dsection("Chronic homelessness documentation screen (not an eligibility or prioritization decision)"');
  });

  it("the precise determination label stays underneath the heading, for the worker", () => {
    /* The heading was widened; the chip that carries the exact value must not
       have been replaced by it. Both are on the same drawer. The chip gained
       its output mark in v0.81.0 (two uniform cyan determinations sat side by
       side and read as one thing), so the family and the VALUE are what is
       pinned here rather than the exact argument list. */
    const idx = appSource.indexOf('dsection("Chronic homelessness documentation screen');
    expect(idx).toBeGreaterThan(0);
    const head = appSource.slice(idx, idx + 400);
    expect(head).toContain("chip(label(payload.chronicity.value), DETERMINATION_CHIP");
    expect(head, "the drawer's verdict chip must stay the uniform determination family")
      .not.toMatch(/chip\(label\(payload\.chronicity\.value\), [^D]/);
  });

  it("the three statutory pathways, and the four tests of the first, are on the documentation card", () => {
    for (const element of [
      "expected to last a long time",
      "substantially limits their ability to live on their own",
      "Better housing could improve their ability to live on their own",
      "It is an impairment: physical, mental, or emotional"
    ]) {
      expect(appSource, element).toContain(element);
    }
    /* 42 U.S.C. 11360(10)(A)(ii) and (iii) are ALTERNATIVES to the four tests
       of (A)(i), not examples of its fourth one (outside review 2026-10). */
    expect(appSource).toContain("Or a developmental disability. The four tests above do not apply to it.");
    expect(appSource).toContain("Or HIV or AIDS, or a condition that comes from it. The four tests above do not apply to it either.");
    expect(appSource).not.toContain("it has to show all four of these");
    // Paragraph (10) since Pub. L. 116-260 (2020); 578.3 still prints the old (9).
    expect(appSource).toContain("McKinney-Vento section 401(10), 42 U.S.C. 11360(10)");
    expect(appSource).not.toContain("McKinney-Vento 401(9) and 401(10)(A)");
    // And they are guidance for the worker, never a question for the person.
    const items = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
    for (const i of items) {
      const strings = [i.wording, i.wordingProxy, i.helpText, i.helpTextProxy, i.helpTextSelf].filter(Boolean).join(" ");
      expect(strings, i.id).not.toMatch(/substantially|indefinite duration|impairment/i);
    }
  });

  /* TEST CHANGED BY DECISION D-200 (Gaither, 2026-12-07, from feedback flag
     581). Until v0.106.0 this pinned the disability line as UNCONDITIONAL:
     on every checklist, whatever the outcome. A visitor read it on a page
     where no condition had been asked about, as if one had been reported.
     The decided behaviour: the line (and the PSH open item that cites it)
     appears when a long-lasting condition was reported, or when the
     question was put at all, which happens only once the chronic thresholds
     are reached or cannot be ruled out. Never asked, never listed. Both
     sides are pinned below. */
  const DIS = /^Disability documentation/;
  const pshOpen = (r: ReturnType<typeof run>) =>
    r.interventionDiscussion.options.find((o) => o.projectType === "psh")!.unresolvedEligibility;

  it("D-200: the disability documentation line is listed whenever the question was put", () => {
    for (const over of [
      {}, { disabling_condition: "no" }, { months_homeless_3yr: 1, occasions_3yr: 1, episode_start: "2026-07" },
      { living_situation: "institution", inst_stay_length: "two_to_90_days", inst_prior_situation: "yes" }
    ]) {
      const r = run(over);
      expect(r.chronicity.documentationChecklist.some((d) => DIS.test(d)), JSON.stringify(over)).toBe(true);
    }
    // Asked and not answered: a decline or an "I do not know" is still a question put.
    for (const state of ["declined", "unknown"] as const) {
      const r = runStates({ disabling_condition: state });
      expect(r.chronicity.documentationChecklist.some((d) => DIS.test(d)), state).toBe(true);
    }
  });

  it("D-200: asked and answered yes, the line is listed and leads; asked and no, the PSH open item still names it", () => {
    const yes = run();
    expect(yes.chronicity.documentationChecklist[0]).toMatch(DIS);
    const no = run({ disabling_condition: "no" });
    expect(no.interventionDiscussion.options.find((o) => o.projectType === "psh")!.disposition).toBe("consider");
    expect(pshOpen(no)).toContain("Disability-related eligibility documentation");
  });

  it("D-200: never asked, there is no disability line and no PSH disability open item", () => {
    // A short history while staying with family: the chronicity module never
    // opens, so the question is never put.
    const short = { living_situation: "doubled_up", housing_trajectory: "doubled_up",
      months_since_permanent_housing: 2, months_homeless_3yr: 0, occasions_3yr: 0, episode_start: "2026-06" };
    const never = run(short, ["disabling_condition"]);
    expect(never.chronicity.documentationChecklist.some((d) => DIS.test(d))).toBe(false);
    expect(never.chronicity.documentationChecklist.length).toBeGreaterThan(0);
    expect(pshOpen(never)).not.toContain("Disability-related eligibility documentation");
    expect(JSON.stringify(never)).not.toMatch(/Disability documentation|Disability-related eligibility/);
    // An answer left over from a module whose gate has closed is pruned to
    // never-asked by the engine, so a stale yes cannot bring the line back.
    const stale = run(short);
    expect(stale.chronicity.documentationChecklist.some((d) => DIS.test(d))).toBe(false);
    // Thresholds reached but the question not put (the session stopped):
    // still never asked, still not listed, and the determination names the
    // question as the one that would settle it rather than assuming an answer.
    const notPut = run({}, ["disabling_condition"]);
    expect(notPut.chronicity.value).toBe("unable_to_determine");
    expect(notPut.chronicity.documentationChecklist.some((d) => DIS.test(d))).toBe(false);
  });

  it("a determination resting on a self-reported yes still has the documentation outstanding", () => {
    const r = run();
    expect(r.chronicity.value).toBe("meets_on_entered_information");
    expect(r.prioritizationFacts.chronicDocumentationComplete.value).toBe(false);
    expect(r.prioritizationFacts.chronicDocumentationComplete.outstandingCount).toBeGreaterThan(0);
  });
});

describe("the proxy privacy hint", () => {
  it("proxy mode gets privacy guidance on a sensitive item, not only the assessor", () => {
    const at = appSource.indexOf('} else if (mode === "proxy_administered") {');
    expect(at).toBeGreaterThan(0);
    const block = appSource.slice(at, at + 1800);
    expect(block).toContain('item.sensitivity === "high"');
    expect(block).toMatch(/never within earshot of others/);
  });

  it("the hint says something true of an ABSENT subject, not a copy of the assessor line", () => {
    expect(appSource).toMatch(/sensitive information about someone who is not here/);
    // The assessor line is still its own sentence and is unchanged.
    expect(appSource).toContain("Ask this privately, never within earshot of others. Asking directly is safe and recommended. They can skip it.");
  });
});
