/* ---------------------------------------------------------------------------
   ONE GATE LIST (v0.74.0).

   THE DEFECT THIS EXISTS FOR. The list of blocking checks was written out three
   times: in .github/workflows/ci.yml, in a GATE array in a release script, and in prose in README.md. Three hand-maintained copies of one list are three
   chances to be wrong, and two of them already were: language-check and
   contrast-check sat in ci.yml and not in the release array for as long as it
   took somebody to notice, which is a release gate that is a SUBSET of the CI
   gate and can therefore ship something CI would have refused. That was fixed
   once, by hand, by adding the two missing commands to the second copy, which
   is the fix that guarantees the same defect again.

   The list now lives in package.json, once, as `gate` and `gate:browser`. This
   file is what stops it from growing a second home: the two runners must INVOKE
   the npm scripts, and must not carry a command list of their own.
--------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");
const pkg = JSON.parse(read("package.json")) as { scripts: Record<string, string> };
const ci = read(".github/workflows/ci.yml");
const readme = read("README.md");

/* Every tool a gate could run. A runner that names one of these directly is a
   runner that has started keeping its own list again. */
const GATE_TOOLS = [
  "tools/build-i18n.mjs",
  "tools/build-evidence.mjs",
  "tools/build-questions.mjs",
  "tools/build-crosswalk.mjs",
  "tools/build-sprite.mjs",
  "tools/stamp-assets.mjs",
  "tools/sync-facts.mjs",
  "tools/coherence-check.mjs",
  "tools/i18n-check.mjs",
  "tools/no-emdash.mjs",
  "tools/language-check.mjs",
  "tools/contrast-check.mjs",
  "assurance/a11y-local.mjs",
  "assurance/print-safety.mjs",
  "assurance/telemetry-off.mjs",
  "assurance/language-switch.mjs"
];

/** The command lines the workflow actually runs, with comments dropped: a
    `# node tools/...` explaining WHY a check blocks is documentation, and this
    file is about what executes. */
const ciRunSteps = [...ci.matchAll(/^\s*-\s+run:\s*(.+)$/gm)].map((m) => m[1]!.trim());

describe("the gate list lives in package.json and nowhere else", () => {
  it("package.json defines both gate scripts", () => {
    expect(typeof pkg.scripts.gate).toBe("string");
    expect(typeof pkg.scripts["gate:browser"]).toBe("string");
  });

  it("the fast gate runs the CI order: generators before the checks that read them", () => {
    const g = pkg.scripts.gate!;
    for (const tool of GATE_TOOLS.filter((t) => t.startsWith("tools/"))) {
      expect(g, `gate is missing ${tool}`).toContain(tool);
    }
    /* Three orderings are load-bearing and are asserted rather than assumed.
       build-i18n writes the English key list both the typecheck and the suite
       read; build:app writes the bundle stamp-assets hashes; stamp-assets
       writes the versioned asset links coherence compares. */
    expect(g.indexOf("tools/build-i18n.mjs")).toBeLessThan(g.indexOf("vitest run"));
    expect(g.indexOf("build:app")).toBeLessThan(g.indexOf("tools/stamp-assets.mjs"));
    expect(g.indexOf("tools/stamp-assets.mjs")).toBeLessThan(g.indexOf("tools/coherence-check.mjs"));
  });

  it("the browser gate runs the four checks that need a rendered page", () => {
    const g = pkg.scripts["gate:browser"]!;
    for (const tool of GATE_TOOLS.filter((t) => t.startsWith("assurance/"))) {
      expect(g, `gate:browser is missing ${tool}`).toContain(tool);
    }
  });

  it("ci.yml invokes the npm scripts and lists no gate command of its own", () => {
    expect(ciRunSteps).toContain("npm run gate");
    expect(ciRunSteps).toContain("npm run gate:browser");
    for (const step of ciRunSteps) {
      for (const tool of GATE_TOOLS) {
        expect(step, `ci.yml runs ${tool} directly; put it in package.json's gate instead`)
          .not.toContain(tool);
      }
    }
  });


  it("the README names the gate commands instead of restating them", () => {
    expect(readme).toContain("npm run gate");
    expect(readme).toContain("npm run gate:browser");
    const restated = GATE_TOOLS.filter((t) => readme.includes(t));
    /* stamp-assets may be named once, on purpose: an old note points at a
       `tools/stamp-css.mjs` that has never existed, and a README may say so in
       one sentence. Anything beyond that one file is the prose copy of the
       list growing back. */
    expect(restated.filter((t) => t !== "tools/stamp-assets.mjs")).toEqual([]);
  });
});
