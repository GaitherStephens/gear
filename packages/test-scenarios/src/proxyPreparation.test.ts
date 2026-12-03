/* ---------------------------------------------------------------------------
   PROXY MODE IS PREPARATION ONLY.

   The policy, with its citations, is docs/PROXY_MODE_POLICY.md. This file is
   the gate on it, and it is deliberately in two halves:

     PAYLOAD. Run the real pipeline over the whole sweep answer space in proxy
     mode and prove that no session, anywhere in it, carries a determination.
     A property over the corpus rather than a handful of examples, because
     "this one case is suppressed" is exactly the shape of claim that stops
     being true when a fifth construct is added.

     SOURCE. The reference UI has no DOM in this suite, so the screen rules
     (the safety module never runs, the handoff fires on all three non-"no"
     answers, the mode is not rendered where a deployment turned it off, the
     two required fields are validated and never leave memory) are asserted
     against apps/web/src/app.ts as text, the same technique voice.test.ts and
     readability.test.ts use. The BEHAVIOUR of those rules in a real browser is
     covered by assurance/telemetry-off.mjs, which walks a full session in all
     three modes.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  canonicalize,
  isPreparationOnly,
  runAssessment,
  type AssessmentInput
} from "@heat/assessment-engine";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";
import betaPublicConfig from "../../../configs/beta-public/local-config.json";
import exampleConfig from "../../../configs/example-community/local-config.json";
import { CASES, sweepInput } from "./sweep.js";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

const asProxy = (input: AssessmentInput): AssessmentInput =>
  ({ ...input, mode: "proxy_administered" });
const asSelf = (input: AssessmentInput): AssessmentInput =>
  ({ ...input, mode: "self_administered" });

/* ===========================================================================
   THE PAYLOAD
=========================================================================== */

describe("proxy mode: every determination is suppressed, over the whole answer space", () => {
  const cases = CASES();

  it("the corpus is the whole sweep, not a handful of examples", () => {
    expect(cases.length).toBeGreaterThan(200);
  });

  it("no session in the corpus carries a chronicity, category, band or option set", () => {
    const offenders: string[] = [];
    for (const c of cases) {
      const p = runAssessment(asProxy(sweepInput(c.answers)), instrument, localConfig);
      if (p.chronicity.status !== "not_determined_proxy" || p.chronicity.value !== null) {
        offenders.push(`${c.id}: chronicity ${p.chronicity.status}/${p.chronicity.value}`);
      }
      if (p.hudCategory.status !== "not_determined_proxy" || p.hudCategory.value !== null) {
        offenders.push(`${c.id}: hudCategory ${p.hudCategory.status}/${p.hudCategory.value}`);
      }
      if (p.housingSupportNeed.status !== "not_determined_proxy" || p.housingSupportNeed.value !== null) {
        offenders.push(`${c.id}: band ${p.housingSupportNeed.status}/${p.housingSupportNeed.value}`);
      }
      if (
        p.interventionDiscussion.status !== "not_determined_proxy" ||
        p.interventionDiscussion.options.length > 0 ||
        p.interventionDiscussion.suppressed.length > 0
      ) {
        offenders.push(`${c.id}: discussion set not empty`);
      }
      if (!isPreparationOnly(p)) offenders.push(`${c.id}: isPreparationOnly says no`);
    }
    expect(offenders, `\n${offenders.slice(0, 20).join("\n")}\n`).toEqual([]);
  });

  it("no session leaks a determination VALUE anywhere in the payload", () => {
    /* The values, as strings, must not appear in the canonical payload at all:
       not in a reasoning line, not in a note, not in the facts object. A value
       suppressed in one field and restated in another is not suppressed. */
    const FORBIDDEN = [
      "meets_on_entered_information", "likely_meets_documentation_incomplete",
      "does_not_currently_appear_to_meet",
      "category_1_literal", "possible_category_2_imminent", "category_4_safety",
      "not_hud_homeless",
      "very_high", "discuss_first"
    ];
    const offenders: string[] = [];
    for (const c of cases) {
      const json = canonicalize(runAssessment(asProxy(sweepInput(c.answers)), instrument, localConfig));
      for (const term of FORBIDDEN) if (json.includes(term)) offenders.push(`${c.id}: ${term}`);
    }
    expect(offenders, `\n${offenders.slice(0, 20).join("\n")}\n`).toEqual([]);
  });

  it("the HUD category carries no reasoning, no notes and no sensitivity", () => {
    for (const c of cases.slice(0, 40)) {
      const p = runAssessment(asProxy(sweepInput(c.answers)), instrument, localConfig);
      expect(p.hudCategory.reasoning, c.id).toEqual([]);
      expect(p.hudCategory.notes, c.id).toEqual([]);
      expect(p.hudCategory.sensitive, c.id).toBe(false);
      expect(p.housingSupportNeed.reasoning, c.id).toEqual([]);
    }
  });

  it("the reasoning trace is built AFTER suppression, so it names no suppressed construct", () => {
    for (const c of cases.slice(0, 40)) {
      const p = runAssessment(asProxy(sweepInput(c.answers)), instrument, localConfig);
      const constructs = new Set(p.reasoningTrace.map((e) => e.construct));
      expect([...constructs].sort(), c.id).not.toContain("housing_support_need");
      expect([...constructs].sort(), c.id).not.toContain("intervention_discussion");
    }
  });
});

describe("proxy mode: what a preparation session is FOR still works", () => {
  const base = CASES().find((c) => c.id === "base")!;
  const proxy = runAssessment(asProxy(sweepInput(base.answers)), instrument, localConfig);
  const assessor = runAssessment(sweepInput(base.answers), instrument, localConfig);

  it("safety triage is untouched: a helper who learns of danger still gets routed", () => {
    expect(proxy.immediateAction).toEqual(assessor.immediateAction);
    expect(proxy.immediateAction.status).not.toBe("not_determined_proxy");
  });

  it("the documentation checklist, the arithmetic and the completeness are identical", () => {
    expect(proxy.chronicity.documentationChecklist).toEqual(assessor.chronicity.documentationChecklist);
    expect(proxy.chronicity.arithmetic).toEqual(assessor.chronicity.arithmetic);
    expect(proxy.completeness).toEqual(assessor.completeness);
    expect(proxy.flags).toEqual(assessor.flags);
  });

  it("the facts object agrees with the construct rather than contradicting it", () => {
    expect(proxy.prioritizationFacts.chronicHomelessness).toEqual({
      value: null, missing: "not_determined_proxy"
    });
    // The facts that are ANSWERS rather than determinations are unchanged.
    expect(proxy.prioritizationFacts.monthsHomelessPast3Years)
      .toEqual(assessor.prioritizationFacts.monthsHomelessPast3Years);
    expect(proxy.prioritizationFacts.chronicDocumentationComplete)
      .toEqual(assessor.prioritizationFacts.chronicDocumentationComplete);
  });

  it("reassessment guidance falls to the indeterminate clock, never the lowest band's", () => {
    const lower = runAssessment(sweepInput(base.answers), instrument, localConfig).reassessment.intervalDays;
    expect(proxy.reassessment.intervalDays).toBe(14);
    expect(proxy.reassessment.intervalDays).toBeLessThanOrEqual(lower === 90 ? 90 : 9999);
  });

  it("the payload is deterministic and canonicalizes", () => {
    const a = canonicalize(runAssessment(asProxy(sweepInput(base.answers)), instrument, localConfig));
    const b = canonicalize(runAssessment(asProxy(sweepInput(base.answers)), instrument, localConfig));
    expect(a).toBe(b);
    expect(a).toContain('"not_determined_proxy"');
  });
});

describe("proxy mode: nothing else moved", () => {
  const base = CASES().find((c) => c.id === "base")!;

  it("self-administered and assessor-administered differ only by the mode field", () => {
    const self = canonicalize(runAssessment(asSelf(sweepInput(base.answers)), instrument, localConfig));
    const assessor = canonicalize(runAssessment(sweepInput(base.answers), instrument, localConfig));
    expect(self.replace('"self_administered"', "X")).toBe(assessor.replace('"assessor_administered"', "X"));
  });

  it("the sweep runs in assessor mode, which is what keeps the baseline a proof", () => {
    /* If the sweep ever ran in proxy mode it would produce 261 identically
       suppressed payloads and prove nothing about any rule. Asserted here
       rather than trusted, because it is one word in another file. */
    expect(sweepInput({}).mode).toBe("assessor_administered");
    expect(isPreparationOnly(runAssessment(sweepInput(base.answers), instrument, localConfig))).toBe(false);
  });

  it("no published sample persona is a proxy session", () => {
    const block = appSource.slice(
      appSource.indexOf("const SAMPLE_PERSONAS: SamplePersona[] = ["),
      appSource.indexOf("\n];", appSource.indexOf("const SAMPLE_PERSONAS: SamplePersona[] = ["))
    );
    expect(block.length).toBeGreaterThan(100);
    expect(block).not.toContain("proxy_administered");
    // showSample pins the mode for all four, and it is not this one.
    expect(appSource).toContain('  mode = "assessor_administered";');
  });
});

/* ===========================================================================
   THE SCREEN RULES, READ FROM THE SOURCE
=========================================================================== */

/** The body of a function or const declaration, by marker. */
function bodyAfter(marker: string): string {
  const at = appSource.indexOf(marker);
  expect(at, `${marker} not found in app.ts`).toBeGreaterThan(-1);
  let i = appSource.indexOf("{", at);
  const start = i;
  let depth = 0;
  for (; i < appSource.length; i++) {
    const c = appSource[i]!;
    const n = appSource[i + 1];
    if (c === "/" && n === "/") { i = appSource.indexOf("\n", i); continue; }
    if (c === "/" && n === "*") { i = appSource.indexOf("*/", i) + 1; continue; }
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      for (i += 1; i < appSource.length; i++) {
        if (appSource[i] === "\\") { i += 1; continue; }
        if (appSource[i] === q) break;
      }
      continue;
    }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) return appSource.slice(start, i + 1); }
  }
  throw new Error(`unbalanced block for ${marker}`);
}

describe("proxy mode: the safety module never runs, and the handoff is neutral", () => {
  it("buildQueue drops every survivor-directed module in proxy mode, unconditionally", () => {
    const body = bodyAfter("function buildQueue(");
    expect(body).toContain('mode === "proxy_administered" && m.survivorDirected === true');
    // Unconditional: the filter must not be gated on the answer.
    expect(body).not.toMatch(/survivorDirected[\s\S]{0,80}safety_fleeing_violence/);
    /* The filter reads a PROPERTY now, not an id (0.37.0-pilot, IR-55). That
       is only safer if the property is actually on the modules, so the
       instrument is asserted too, from both ends: every module holding an item
       that asks the survivor what they want carries the flag, and no module
       outside the safety path carries it by accident. Before IR-55 this was
       one module; the split into safety_leaving and safety_routing is exactly
       the change a typed id would have half-protected. */
    const flagged = instrument.modules.filter((m) => m.survivorDirected === true).map((m) => m.id).sort();
    expect(flagged).toEqual(["safety_leaving", "safety_routing"]);
    for (const m of instrument.modules) {
      const gate = JSON.stringify(m.entryCondition);
      expect(gate.includes("safety_fleeing_violence"), `${m.id}`).toBe(m.survivorDirected === true);
    }
  });

  it("the handoff fires on yes, on unknown and on declined, and only those", () => {
    const at = appSource.indexOf("proxyDvHandoffShown = true;");
    expect(at).toBeGreaterThan(-1);
    const guard = appSource.slice(appSource.lastIndexOf("if (", at), at);
    expect(guard).toContain('mode === "proxy_administered"');
    expect(guard).toContain('item.id === "safety_fleeing_violence"');
    expect(guard).toContain("!proxyDvHandoffShown");
    expect(guard).toContain("isYes");
    expect(guard).toContain('answerState === "unknown"');
    expect(guard).toContain('answerState === "declined"');
  });

  it("the handoff screen names nothing a bystander could read as an accusation", () => {
    const body = bodyAfter("function showProxyDvHandoff(");
    for (const term of [
      /domestic violence/i, /\bviolence\b/i, /\bfleeing\b/i, /\babuse/i, /\badvocate\b/i,
      /unsafe/i, /\bdanger/i, /\bsafety\b/i, /victim/i, /\bhurt/i, /\bthreat/i
    ]) {
      expect(body, String(term)).not.toMatch(term);
    }
    expect(body).toContain("in private with the person");
    expect(body).toContain("This is not about anything you did.");
  });

  it("the rest of the assessment continues, as preparation", () => {
    expect(bodyAfter("function showProxyDvHandoff(")).toContain("advance()");
  });
});

describe("proxy mode: the two required fields", () => {
  const intro = bodyAfter("function showIntro(");

  /** An array literal declaration, from its marker to the closing `];`. Not
      bodyAfter(), which would stop at the first brace and find the type
      annotation rather than the values. */
  const arrayAfter = (marker: string): string => {
    const at = appSource.indexOf(marker);
    expect(at, `${marker} not found in app.ts`).toBeGreaterThan(-1);
    const end = appSource.indexOf("\n];", at);
    expect(end, `${marker} is not an array literal ending in "];"`).toBeGreaterThan(at);
    return appSource.slice(at, end);
  };

  it("both lists are closed, and are the ones the policy names", () => {
    const rel = arrayAfter("const PROXY_RELATIONSHIPS");
    const relValues = [...rel.matchAll(/value: "([a-z_]+)"/g)].map((m) => m[1]!);
    expect(relValues).toEqual([
      "family_member", "friend", "outreach_worker", "shelter_staff", "case_manager", "other"
    ]);
    const basis = arrayAfter("const PROXY_BASES");
    const basisValues = [...basis.matchAll(/value: "([a-z_]+)"/g)].map((m) => m[1]!);
    expect(basisValues).toEqual([
      "told_me_recently", "seen_myself", "records_paperwork", "not_sure"
    ]);
  });

  it("Start refuses to continue while either is unanswered", () => {
    expect(intro).toContain('if (rel === "") missing.push("proxy-rel");');
    expect(intro).toContain('if (basis === "") missing.push("proxy-basis");');
    expect(intro).toContain("if (missing.length > 0) {");
  });

  it("neither field ever leaves this tab", () => {
    /* The whole contract, mechanically: they are read nowhere except the intro
       screen that writes them, so they cannot reach a payload, a print, a
       download or storage. Same proof shape the write-in name has. */
    const uses = [...appSource.matchAll(/proxy(?:Relationship|Basis)/g)].length;
    expect(uses).toBeGreaterThan(3);
    for (const bad of [
      /proxyRelationship[\s\S]{0,80}(fetch|localStorage|sessionStorage|JSON\.stringify)/,
      /proxyBasis[\s\S]{0,80}(fetch|localStorage|sessionStorage|JSON\.stringify)/
    ]) {
      expect(appSource).not.toMatch(bad);
    }
    // Cleared when a new session starts.
    expect(bodyAfter("function showIntro(")).toContain('proxyRelationship = "";');
  });
});

describe("proxy mode: a deployment may switch it off", () => {
  it("every shipped config states a policy, and there is no default to fall back on", () => {
    expect((betaPublicConfig as LocalConfig).proxyMode).toBe("preparation");
    expect((localConfigJson as LocalConfig).proxyMode).toBe("preparation");
    expect((exampleConfig as LocalConfig).proxyMode).toBe("off");
  });

  it("the demo community, standing in for a deployment that will meet real households, is off", () => {
    expect((exampleConfig as LocalConfig).proxyMode).toBe("off");
  });

  it("off means NOT RENDERED, not hidden and not disabled", () => {
    const intro = bodyAfter("function showIntro(");
    expect(appSource).toContain('const proxyOffered = localConfig.proxyMode === "preparation";');
    expect(intro).toContain("if (proxyOffered) {");
    // The one place the third radio is built is inside that branch.
    const radioAt = intro.indexOf('radioRow("mode", "proxy_administered"');
    const branchAt = intro.indexOf("if (proxyOffered) {");
    expect(radioAt).toBeGreaterThan(branchAt);
    expect(intro).toContain("Answering for someone who is not here is switched off here.");
  });
});

describe("self-administered sessions do not hand a person the staff page by accident", () => {
  it("the worker view asks first, once per session, and only in self mode", () => {
    expect(appSource).toContain(
      'if (val === "worker" && mode === "self_administered" && !isSample && !staffViewConfirmed)'
    );
    expect(appSource).toContain("staffViewPromptOpen = true;");
    expect(appSource).toContain('t("I am staff. Show me that page.")');
    expect(appSource).toContain('t("Go back to my page")');
  });

  it("the client view is still the default in self mode", () => {
    expect(appSource).toContain(
      'view ?? (mode === "self_administered" || mode === null ? "client" : "worker")'
    );
  });

  it("the confirmation is per session: Start over forgets it", () => {
    expect(bodyAfter("function showIntro(")).toContain("staffViewConfirmed = false;");
  });
});

/* ---------------------------------------------------------------------------
   START OVER ASKS FIRST (v0.88.1).

   Filed here rather than in a file of its own because the confirmation above
   is its twin: both are drawn by confirmCard(), and a test that watched only
   one of them would not notice the day they stopped being one pattern.
--------------------------------------------------------------------------- */
describe("Start over asks before it erases an assessment", () => {
  it("one builder makes every Start over control", () => {
    expect(appSource).toContain("function startOverButton(");
    expect((appSource.match(/t\("Start over \(erases everything\)"\)/g) ?? []).length).toBe(1);
  });

  it("Back on the first question raises the same question, because it does the same thing", () => {
    expect(appSource).toContain("if (index === 0) { askStartOver(QUESTION_BACK_ID); return; }");
  });

  it("pressing Start over erases nothing", () => {
    const ask = bodyAfter("function askStartOver(");
    expect(ask).not.toContain("answers.clear()");
    expect(ask).toContain("startOverPromptOpen = true;");
  });

  it("a session with nothing in it is not asked", () => {
    expect(bodyAfter("function askStartOver("))
      .toContain("if (answers.size === 0) { showIntro(); return; }");
  });

  it("the card says what goes, in terms the reader can check against their own screen", () => {
    const card = bodyAfter("function startOverConfirmCard(");
    expect(card).toContain("const n = answers.size;");
    expect(card).toContain("question${n === 1");
    expect(card).toContain('t("If you start over, those answers are erased.")');
    expect(card).toContain('t("The page you were given is erased too.")');
    expect(card).toContain('t("Nothing is erased yet.")');
  });

  it("the way out is the primary button and the first one in the card", () => {
    const builder = bodyAfter("function confirmCard(");
    expect(builder).toContain('button(opts.cancelLabel, "primary"');
    expect(builder).toContain('button(opts.confirmLabel, "secondary"');
    expect(builder.indexOf("opts.cancelLabel")).toBeLessThan(builder.indexOf("opts.confirmLabel"));
  });

  it("it is an are-you-sure, not an alarm: the brand card, never the alert one", () => {
    const builder = bodyAfter("function confirmCard(");
    expect(builder).toContain('"card divertcard noprint"');
    expect(builder).not.toContain("alertcard");
    expect(builder).not.toContain("stopcard");
  });

  it("focus moves onto it and the whole card is put on the screen", () => {
    const f = bodyAfter("function focusConfirmOrHeading(");
    expect(f).toContain("h.focus({ preventScroll: true })");
    expect(f).toContain('scrollIntoView({ block: "center" })');
  });

  it("Escape presses the card's own cancel, and does not count toward the quick exit", () => {
    expect(bodyAfter("function escapeConfirm(")).toContain("cancel.click()");
    expect(appSource).toContain("[data-confirm-cancel]");
    expect(appSource).toContain("if (escapeConfirm()) { lastEsc = 0; return; }");
  });

  it("cancelling hands the keyboard back to the control that opened it", () => {
    const d = bodyAfter("function dismissConfirm(");
    expect(d).toContain("const back = confirmReturnId;");
    expect(d).toContain("(document.getElementById(back) as HTMLElement | null)?.focus()");
  });

  it("nothing is remembered: no preference, no do-not-ask-again", () => {
    const region = appSource.slice(
      appSource.indexOf("const START_OVER_ID"),
      appSource.indexOf("function showIntro(")
    );
    expect(region.length).toBeGreaterThan(200);
    expect(region).not.toMatch(/localStorage|sessionStorage/);
    /* And no storage helper: the Easy Read button and the language control
       each write a preference through one, and this may not. */
    expect(region).not.toMatch(/\bstore[A-Z]\w*\(/);
  });

  it("the staff-view question is the same card, so there is one pattern and not two", () => {
    expect((appSource.match(/function confirmCard\(/g) ?? []).length).toBe(1);
    expect(bodyAfter("function showResults(")).toContain("confirmCard({");
  });

  it("leaving the screen answers the question by leaving", () => {
    const set = bodyAfter("function setScreen(");
    expect(set).toContain("startOverPromptOpen = false;");
    expect(set).toContain("staffViewPromptOpen = false;");
  });

  it("what Start over erases did not change", () => {
    const intro = bodyAfter("function showIntro(");
    expect(intro).toContain("answers.clear();");
    expect(intro).toContain("startOverPromptOpen = false;");
  });
});

describe("the HUD non-endorsement statement is on every surface", () => {
  const FOOTER = '<p class="hudnote">GEAR is not approved or endorsed by HUD. ' +
    'It is a free housing assessment in public beta. Each community decides how to use it.</p>';

  it("all eight served pages carry the identical footer sentence", () => {
    for (const f of ["index.html", "assessment.html", "about.html", "adopt.html",
      "questions.html", "evidence.html", "crosswalk.html", "study.html", "hmis.html"]) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      expect(html, f).toContain(FOOTER);
    }
  });

  it("the three generators emit it, so a regenerated page cannot lose it", () => {
    for (const g of ["build-questions.mjs", "build-evidence.mjs", "build-crosswalk.mjs"]) {
      const src = readFileSync(new URL(`../../../tools/${g}`, import.meta.url), "utf8");
      expect(src, g).toContain(FOOTER);
    }
  });

  it("the coherence gate compares it byte for byte across the eight pages", () => {
    const gate = readFileSync(new URL("../../../tools/coherence-check.mjs", import.meta.url), "utf8");
    expect(gate).toContain('"HUD non-endorsement"');
  });

  it("the result page says it in both views, and the download says it first", () => {
    const said = [...appSource.matchAll(
      /t\("GEAR is not approved or endorsed by HUD\. It is a beta tool for testing\. It must not be used to make real decisions\."\)/g
    )].length;
    // Participant card, worker card, and the preparation-only page.
    expect(said).toBe(3);
    expect(appSource).toMatch(
      /notice: "GEAR is not approved or endorsed by HUD\. It is a free housing assessment in public beta\. Each community decides how to use it\./
    );
  });
});

describe("nothing third-party loads on the assessment page", () => {
  const gate = 'location.pathname.indexOf("/assessment") === 0) return;';

  it("all three telemetry files return early", () => {
    for (const f of ["analytics.js", "rum.js", "sentry.js"]) {
      const src = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      expect(src, f).toContain(gate);
    }
  });

  it("the script tags are unchanged, so chrome uniformity still holds", () => {
    const html = readFileSync(new URL("../../../apps/web/assessment.html", import.meta.url), "utf8");
    for (const f of ["rum.js", "analytics.js", "sentry.js"]) {
      expect(html, f).toMatch(new RegExp(`<script src="/${f.replace(".", "\\.")}\\?v=[0-9a-f]+" defer></script>`));
    }
  });

  it("the dead per-page Clarity guard was removed rather than left as decoration", () => {
    const src = readFileSync(new URL("../../../apps/web/analytics.js", import.meta.url), "utf8");
    expect(src.match(/indexOf\("\/assessment"\)/g)!.length).toBe(1);
  });

  it("the first-party counter is the only thing left, and its body is one word", () => {
    expect(appSource).toContain('body: JSON.stringify({ kind: "completed" })');
    const prefs = readFileSync(new URL("../../../apps/web/prefs.js", import.meta.url), "utf8");
    expect(prefs).toContain('JSON.stringify({ kind: "visit" })');
  });

  it("the browser test that proves it exists and is wired into the gate", () => {
    const t = readFileSync(new URL("../../../assurance/telemetry-off.mjs", import.meta.url), "utf8");
    expect(t).toContain("proxy_administered");
    expect(t).toContain("self_administered");
    expect(t).toContain("assessor_administered");
    /* Wired into the gate means: it is in the ONE gate list (package.json,
       since v0.74.0), and the workflow runs that list. Before v0.74.0 this
       read the workflow and the release script for the command itself, which
       is exactly the duplication the single list removed. */
    const gateBrowser = (JSON.parse(
      readFileSync(new URL("../../../package.json", import.meta.url), "utf8")
    ) as { scripts: Record<string, string> }).scripts["gate:browser"]!;
    expect(gateBrowser).toContain("assurance/telemetry-off.mjs");
    const ci = readFileSync(new URL("../../../.github/workflows/ci.yml", import.meta.url), "utf8");
    expect(ci).toContain("npm run gate:browser");
  });
});

describe("the policy document is the one the code points at", () => {
  const doc = readFileSync(new URL("../../../docs/PROXY_MODE_POLICY.md", import.meta.url), "utf8");

  it("carries every citation the decision rests on", () => {
    for (const cite of [
      "576.500(e)(5)", "576.500(b)", "578.103(a)(4)(iv)(A)", "578.103(b)",
      "12291(b)(2)", "CPD-17-01", "II.B.10", "II.B.11", "II.B.12(b)",
      "4.19", "Core Elements", "Management and Data Guide"
    ]) {
      expect(doc, cite).toContain(cite);
    }
  });

  it("says what would change the decision, so it can be reversed on evidence", () => {
    expect(doc).toContain("What would change this");
  });

  /* v0.105.0 (D-178): the long reasoning left the site with /governance. The
     About page keeps the one line a reader needs, in the as-is notice, and
     the full reasoning is this document, in the repository. */
  it("the About page names the misuse in one line, and the document carries the reasoning", () => {
    const about = readFileSync(new URL("../../../apps/web/about.html", import.meta.url), "utf8");
    expect(about).toContain("deciding anything from a session the person was not part of");
    expect(doc).toContain("576.500(e)(5)");
  });
});
