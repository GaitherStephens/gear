/* ---------------------------------------------------------------------------
   AN ANSWER FOR A KIND OF PLACE THE COMMUNITY DOES NOT HAVE (v0.98.0).

   Register item 17, scoped to one pilot community. The owner's ruling, in
   short: that community has no safe haven, so take the answer out of its
   assessment. The setting is `hiddenOptions` in a deployment's
   local-config.json, and it is DISPLAY: the answer is not drawn on that
   deployment's screens or its questions page, while the instrument, the option
   values, every engine and the HUD mapping stay the same file everywhere.

   What this file proves:

   1. AN ANSWER CAN ONLY BE HIDDEN WHEN IT HAS A TWIN THE ENGINES CANNOT TELL
      APART FROM IT. For every pair in apps/web/src/hideable-options.json, the
      whole answer sweep (every session sweep.ts enumerates) is run twice, once
      with each answer, and every determination is identical. Only the
      recorded value itself differs. So hiding one and recording its twin can
      move no result, which is what lets the staff line under the question say
      "HUD counts them the same" and be true.
   2. The build refuses everything it should refuse.
   3. The demo community hides exactly the safe haven answer, every place-type list in
      the instrument was swept for one, and the public beta and the demo hide
      nothing: housingtriage.org still shows every answer.
   4. The questions page, the governance settings and the line under the
      question say the same thing, in English and Spanish, in both registers.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canonicalize, runAssessment, type AnswerState } from "@heat/assessment-engine";
import type { LocalConfig } from "@heat/output-schema";
// @ts-expect-error plain mjs tool module
import { checkHiddenOptions, governanceReadiness, hideQuestionOptions, renderCommunitySettings } from "../../../tools/build-deployment.mjs";
import { CASES, instrument, sweepInput } from "./sweep.js";
import hideableJson from "../../../apps/web/src/hideable-options.json";
import esInstrument from "../../../instruments/core/0.1.0-pilot/core.es.json";
import uiEs from "../../../apps/web/src/ui.es.json";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const cfg = (name: string) => JSON.parse(read(`../../../configs/${name}/local-config.json`)) as LocalConfig;
const community = cfg("example-community");
const HIDEABLE = (hideableJson as { items: Record<string, Record<string, { instead: string }>> }).items;
const ALL_ITEMS = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

describe("hiddenOptions: only an answer with an indistinguishable twin may be hidden", () => {
  for (const [itemId, entries] of Object.entries(HIDEABLE)) {
    for (const [value, { instead }] of Object.entries(entries)) {
      it(`${itemId}: "${value}" and "${instead}" produce the same result on every sweep session`, () => {
        const item = ALL_ITEMS.find((i) => i.id === itemId);
        expect(item?.options?.map((o) => o.value)).toEqual(expect.arrayContaining([value, instead]));
        const strip = (s: string) => s.replaceAll(`"${value}"`, '"X"').replaceAll(`"${instead}"`, '"X"');
        const cases = CASES();
        expect(cases.length).toBeGreaterThan(250);
        const moved: string[] = [];
        for (const c of cases) {
          const as = (v: string): Record<string, AnswerState> => ({ ...c.answers, [itemId]: { state: "answered", value: v } });
          const a = strip(canonicalize(runAssessment(sweepInput(as(value)), instrument, community)));
          const b = strip(canonicalize(runAssessment(sweepInput(as(instead)), instrument, community)));
          if (a !== b) moved.push(c.id);
        }
        expect(moved).toEqual([]);
      });
    }
  }
});

describe("hiddenOptions: the build refuses what it should", () => {
  const err = (block: unknown, table?: unknown) => () => checkHiddenOptions(block, "test", ...(table ? [table] : []));
  it("absent hides nothing", () => {
    expect(checkHiddenOptions(undefined)).toEqual([]);
  });
  it("an unknown item, an unknown answer, and the two ways out of every question", () => {
    expect(err({ living_place: ["safe_haven"] })).toThrow(/not a question/);
    expect(err({ living_situation: ["safehaven"] })).toThrow(/has no answer "safehaven"/);
    expect(err({ living_situation: ["declined"] })).toThrow(/no configuration may remove them/);
    expect(err({ living_situation: ["unknown"] })).toThrow(/no configuration may remove them/);
    expect(err({ months_homeless_3yr: ["12"] })).toThrow(/no answer list/);
    expect(err({ living_situation: [] })).toThrow(/non-empty array/);
    expect(err({ living_situation: ["safe_haven", "safe_haven"] })).toThrow(/twice/);
  });
  it("an answer the engines read differently from every other one, which would change a result", () => {
    expect(err({ living_situation: ["other"] })).toThrow(/no twin/);
    expect(err({ safety_fleeing_violence: ["yes"] })).toThrow(/no twin/);
  });
  it("hiding the twin as well, and leaving fewer than two answers", () => {
    const table = { living_situation: { safe_haven: { instead: "emergency_shelter" }, emergency_shelter: { instead: "safe_haven" } },
      safety_danger_now: { yes: { instead: "no" } } };
    expect(err({ living_situation: ["safe_haven", "emergency_shelter"] }, table)).toThrow(/leaves nowhere to record it/);
    expect(err({ safety_danger_now: ["yes"] }, table)).toThrow(/fewer than two answers/);
  });
  it("governanceReadiness runs the same check, so a bad block never builds", () => {
    expect(() => governanceReadiness({ ...community, hiddenOptions: { living_situation: ["other"] } }, { scenarioTesting: true }))
      .toThrow(/no twin/);
  });
});

describe("hiddenOptions: what each shipped configuration hides", () => {
  it("the demo community hides the safe haven answer and nothing else", () => {
    expect(community.hiddenOptions).toEqual({ living_situation: ["safe_haven"] });
    expect(community.interventions.safe_haven?.offered).toBe(false);
    const rows = checkHiddenOptions(community.hiddenOptions);
    expect(rows.map((r: { option: { value: string }; twin: { value: string } }) => [r.option.value, r.twin.value]))
      .toEqual([["safe_haven", "emergency_shelter"]]);
  });
  it("every answer list in the instrument was swept: living_situation is the only one naming a safe haven", () => {
    const naming = ALL_ITEMS.flatMap((i) => (i.options ?? [])
      .filter((o) => o.value === "safe_haven" || /safe haven/i.test(o.label) || /safe haven/i.test(o.labelProxy ?? ""))
      .map((o) => `${i.id}=${o.value}`));
    const easy = ALL_ITEMS.flatMap((i) => (i.easyRead?.options ?? [])
      .filter((o) => /safe haven/i.test(o.label)).map((o) => `${i.id}=${o.value}`));
    expect(naming).toEqual(["living_situation=safe_haven"]);
    expect(easy).toEqual(["living_situation=safe_haven"]);
  });
  it("the public beta and the demo hide nothing, so housingtriage.org shows every answer", () => {
    for (const name of ["beta-public", "demo-coc"]) {
      expect(cfg(name).hiddenOptions, name).toBeUndefined();
      expect(checkHiddenOptions(cfg(name).hiddenOptions)).toEqual([]);
    }
    const page = read("../../../apps/web/questions.html");
    expect(hideQuestionOptions(page, cfg("beta-public"))).toBe(page);
    expect(page).toContain('<span class="qopt">A safe haven program</span>');
    expect(page).toContain('<span class="qopt">A safe haven program for people from the street</span>');
  });
});

describe("hiddenOptions: every surface says the same thing", () => {
  const page = read("../../../apps/web/questions.html");
  it("the demo community's questions page drops the answer in every voice and register, and says what to pick", () => {
    const out = hideQuestionOptions(page, community) as string;
    const card = out.slice(out.indexOf('<div class="qitem" id="q-living_situation">'), out.indexOf('<p class="qwhy"><a href="/evidence#living_situation">'));
    expect(card).not.toContain('<span class="qopt">A safe haven program</span>');
    expect(card).not.toContain('<span class="qopt">A safe haven program for people from the street</span>');
    expect(card).toContain('<span class="qopt">An emergency shelter</span>');
    expect(card).toContain("Not shown in this community: “A safe haven program”.");
    expect(card).toContain("pick “An emergency shelter”");
    // Nothing else on the page moved.
    const rest = (h: string) => h.replace(/<div class="qitem" id="q-living_situation">[\s\S]*?<p class="qwhy">/, "");
    expect(rest(out)).toBe(rest(page));
  });
  it("the About page settings list it on the demo community, and the public site has no settings section", () => {
    const lc = renderCommunitySettings(community, { deployment: "example-community", scenarioTesting: true }) as string;
    expect(lc).toContain("<h3>Answer choices hidden here</h3>");
    expect(lc).toContain("The answer “A safe haven program” is not shown here.");
    expect(lc).toContain("recorded as “An emergency shelter”");
    const pub = renderCommunitySettings(cfg("beta-public"), { scenarioTesting: false }) as string;
    expect(pub).toContain("None. Every question here shows every answer it has.");
    /* v0.105.0 (D-178): the public About page carries the empty settings
       markers and nothing between them; only a community build fills them. */
    expect(read("../../../apps/web/about.html")).toContain("<!-- community-settings:start -->\n<!-- community-settings:end -->");
  });
  it("the line under the question names the twin by its own label, in English and in Spanish, in both registers", () => {
    const app = read("../../../apps/web/src/app.ts");
    const body = app.slice(app.indexOf("function hiddenOptionGuidance("), app.indexOf("function hiddenOptionTrace("));
    const en = [...body.matchAll(/t\("([^"]+)"\)/g)].map((m) => m[1]!.replace(/\\n/g, "\n"));
    expect(en.length).toBe(2);
    const es = (uiEs as { strings: Record<string, string> }).strings;
    const item = ALL_ITEMS.find((i) => i.id === "living_situation")!;
    const enLabel = item.options!.find((o) => o.value === "emergency_shelter")!.label;
    const esLabel = (esInstrument as unknown as { items: Record<string, { options: Record<string, { label: string }> }> })
      .items.living_situation!.options.emergency_shelter!.label;
    expect(esLabel).toBe("Un albergue de emergencia");
    for (const s of en) {
      expect(s).toContain(`“${enLabel}”`);
      expect(es[s], s).toBeDefined();
      expect(es[s]).toContain(`“${esLabel}”`);
      expect(s).not.toMatch(/\b(?:you|your|I|my)\b/i); // one voice for every mode
    }
    // Every hideable answer has a branch.
    for (const [itemId, entries] of Object.entries(HIDEABLE)) {
      for (const value of Object.keys(entries)) {
        expect(body).toContain(`item.id === "${itemId}" && hidden.has("${value}")`);
      }
    }
  });
  it("the reasoning trace line says the choice was hidden in this community per configuration", () => {
    const app = read("../../../apps/web/src/app.ts");
    expect(app).toContain("answer choice hidden in this community per configuration");
    expect(app).toContain("withConfigurationNotes(runAssessment(buildInput(), instrument, localConfig))");
    // Drawn through the filter, both list kinds.
    expect(app.match(/shownOptionsFor\(item, item\.options\)\.forEach/g)?.length).toBe(2);
  });
});
