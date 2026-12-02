/* Pins the deployment transform contract (the pilot plan, section 4):
   a community deployment differs from core ONLY via config-driven, anchored
   transforms. If a transform's anchor vanishes from the chrome, the build
   must FAIL LOUD, never ship an untransformed page. */
import { describe, expect, it } from "vitest";
import { readFileSync, existsSync, readdirSync } from "node:fs";
// @ts-expect-error plain mjs tool module
import { transformPage, governanceReadiness, readinessReport, checkWrittenStandards, checkParticipantLanguages } from "../../../tools/build-deployment.mjs";

const dep = JSON.parse(readFileSync(new URL("../../../configs/example-community/deployment.json", import.meta.url), "utf8"));

const page = () => `<!doctype html><html><head>
<meta charset="utf-8">
<title>GEAR · Gaither Entry Assessment Record</title>
<script id="gd-flag-config" type="application/json">{"site":"housingtriage.org","version":"0.61.0"}</script>
</head><body>
<header class="site"><div class="wrap headrow"><span class="brandname">Gaither Entry Assessment Record</span></div></header>
<footer class="site"><div class="wrap">
<p class="hudnote">GEAR is not approved or endorsed by HUD. It is a beta decision-support tool. Each community decides how to use it.</p>
<p class="asisnote"><a href="/governance#as-is">Offered as is: read the limits</a></p>
<div>© 2026 Gaither Stephens · <span class="ver">GEAR v0.69.2</span><span class="ver relcand"> · Pilot Candidate 1</span></div>
</div></footer>
</body></html>`;

describe("build-deployment transformPage", () => {
  it("rekeys the flag collector to the deployment host", () => {
    const out = transformPage(page(), dep, "x.html");
    expect(out).toContain(`{"site":"example-community.example.org"`);
    expect(out).not.toContain(`{"site":"housingtriage.org"`);
  });

  it("adds the identity band before the header, community first, GEAR as tool", () => {
    const out = transformPage(page(), dep, "x.html");
    const band = out.indexOf("deployment-band");
    const header = out.indexOf('<header class="site">');
    expect(band).toBeGreaterThan(-1);
    expect(band).toBeLessThan(header);
    expect(out).toContain("<strong>Example Community CoC</strong>");
    expect(out).toContain("GEAR is the underlying tool");
  });

  it("prefixes the title and adds noindex for scenario testing", () => {
    const out = transformPage(page(), dep, "x.html");
    expect(out).toContain("<title>Example Community CoC · GEAR · Gaither Entry Assessment Record</title>");
    expect(out).toContain('<meta name="robots" content="noindex">');
  });

  it("fails loud when a chrome anchor is missing", () => {
    expect(() => transformPage(page().replace('<header class="site">', "<header>"), dep, "x.html"))
      .toThrow(/site header anchor missing/);
    expect(() => transformPage(page().replace("<title>", "<titl>").replace("</title>", "</titl>"), dep, "x.html"))
      .toThrow(/anchor missing/);
  });

  /* The HUD non-endorsement statement is the one thing the transform ASSERTS
     rather than changes. A community deployment is the build where it matters
     most: the page above it carries the community's own name and colours and
     reads as the community's own tool, and "GEAR is not approved or endorsed
     by HUD" is exactly the sentence that framing can swallow. */
  it("refuses to build a deployment whose footer lost the HUD non-endorsement", () => {
    expect(() => transformPage(page().replace(/<p class="hudnote">[^<]*<\/p>/, ""), dep, "x.html"))
      .toThrow(/HUD non-endorsement statement anchor missing/);
  });

  /* The as-is notice link (v0.101.0) is asserted the same way: a community
     deployment is where somebody is most likely to rely on the tool, so it is
     the last build that may lose the pointer to its limits. */
  it("refuses to build a deployment whose footer lost the as-is notice link", () => {
    expect(() => transformPage(page().replace(/<p class="asisnote">.*?<\/p>/, ""), dep, "x.html"))
      .toThrow(/as-is notice link anchor missing/);
  });

  it("carries the statement through unchanged, on every real page", () => {
    const want = '<p class="hudnote">GEAR is not approved or endorsed by HUD. ' +
      'It is a beta decision-support tool. Each community decides how to use it.</p>';
    for (const f of ["index.html", "assessment.html", "governance.html", "changelog.html", "questions.html", "evidence.html", "register.html", "crosswalk.html", "revision.html", "adopt.html"]) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      expect(html, f).toContain(want);
      expect(transformPage(html, dep, f), f).toContain(want);
    }
  });

  it("every real page carries every anchor the transform needs", () => {
    for (const f of ["index.html", "assessment.html", "governance.html", "changelog.html", "questions.html", "evidence.html", "register.html", "crosswalk.html", "revision.html", "adopt.html"]) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      const out = transformPage(html, dep, f);
      expect(out, f).toContain("deployment-band");
      /* Every page of a noindex deployment says noindex, and says it ONCE.
         The directive is what is asserted, not one exact byte string: two
         pages ship their own robots meta already and they do not word it
         identically (assessment.html says "noindex", revision.html says
         "noindex, nofollow"), and the byte-exact version of this test let the
         builder add a SECOND meta to the second of those, which is a defect a
         crawler is entitled to resolve either way. Found 2026-09-09. */
      const robots = out.match(/<meta name="robots"[^>]*>/g) ?? [];
      expect(robots.length, `${f}: robots metas ${JSON.stringify(robots)}`).toBe(1);
      expect(robots[0], f).toMatch(/content="[^"]*noindex/);
      expect(out, f).toContain('"site":"example-community.example.org"');
    }
  });

  /* THE BAND IS THE ONE PIECE OF CHROME THE PUBLIC SITE NEVER SHOWS, so for
     as long as it has existed nothing had ever scanned it: the axe gate runs
     over apps/web, and this element only comes into being after the
     transform. Scanning a BUILT deployment on 2026-09-08 found two real
     defects in it at once, white on cyan at 3.27:1 and a role="note" that is
     not a landmark, and both had been live on the pilot deployment since it
     existed. They are fixed in tools/build-deployment.mjs; this is the guard
     that keeps them fixed, in the fast gate, where it costs nothing. */
  it("the deployment band is readable and is a labelled landmark", () => {
    const html = readFileSync(new URL("../../../apps/web/index.html", import.meta.url), "utf8");
    const out = transformPage(html, dep, "index.html");
    const band = /<div class="deployment-band"[^>]*>/.exec(out)?.[0] ?? "";
    expect(band, "the deployment band is gone").toContain("deployment-band");
    // A landmark with a name. role="note" is not one, and two unnamed
    // landmarks of a kind read as "region, region" in a landmark list.
    expect(band).toContain('role="region"');
    expect(band).toMatch(/aria-label="[^"]+"/);
    // And the ink on the background clears 1.4.3.
    const fg = /color:(#[0-9a-fA-F]{6})/.exec(band)?.[1];
    const bg = /background:(#[0-9a-fA-F]{6})/.exec(band)?.[1];
    expect(fg, "the band declares no ink colour").toBeTruthy();
    expect(bg, "the band declares no background colour").toBeTruthy();
    const lum = (h: string) =>
      [0, 2, 4]
        .map((i) => parseInt(h.slice(1 + i, 3 + i), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
        .reduce((a, v, i) => a + [0.2126, 0.7152, 0.0722][i]! * v, 0);
    const [a, b] = [lum(fg!), lum(bg!)];
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    expect(ratio, `${fg} on ${bg} is ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
  });

  it("banner tail carries no em-dash and no forbidden words", () => {
    expect(dep.bannerTail).not.toMatch(/—/);
    expect(dep.bannerTail.toLowerCase()).not.toContain("call");
  });
});


/* ---------------------------------------------------------------------------
   THE DEPLOYMENT WILL NOT BUILD WITHOUT WRITTEN STANDARDS AND AN APPEALS
   CONTACT (v0.69.0).

   Every result page tells a person two things: that the order is set by the
   community's ADOPTED written standards, and that there is somewhere to ask
   for a review. Until this release both were unconditional prose and GEAR
   would build a deployment whose configuration could back neither, which is
   the tool asserting a governance structure exists because its own copy says
   so. Three states, all three tested: refuse, warn, pass.
--------------------------------------------------------------------------- */
const READY = {
  localConfigVersion: "test-1", cocName: "Test CoC", proxyMode: "off", interventions: {},
  appealsContact: "The CE lead at the collaborative applicant",
  writtenStandards: { title: "Test CoC Written Standards", adoptedDate: "2026-01-15" }
};
const scenario = { scenarioTesting: true };
const real = {};

describe("build-deployment: the two things a deployment needs before a household", () => {
  it("REFUSES a deployment that names neither, when it is not scenario testing", () => {
    const bare = { ...READY, appealsContact: undefined, writtenStandards: undefined };
    expect(() => readinessReport(bare, real, "somewhere")).toThrow(/will not build/);
    expect(() => readinessReport(bare, real, "somewhere")).toThrow(/appealsContact/);
    expect(() => readinessReport(bare, real, "somewhere")).toThrow(/writtenStandards/);
    /* The way out has to be NAMED in the refusal, or the next person edits the
       gate instead of the configuration. */
    expect(() => readinessReport(bare, real, "somewhere")).toThrow(/scenarioTesting/);
  });

  it("REFUSES when only one of the two is missing", () => {
    expect(() => readinessReport({ ...READY, appealsContact: undefined }, real, "x")).toThrow(/appealsContact/);
    expect(() => readinessReport({ ...READY, writtenStandards: undefined }, real, "x")).toThrow(/writtenStandards/);
    // An empty string is not a contact.
    expect(() => readinessReport({ ...READY, appealsContact: "   " }, real, "x")).toThrow(/appealsContact/);
  });

  it("WARNS, loudly and specifically, when scenarioTesting says so", () => {
    const bare = { ...READY, appealsContact: undefined, writtenStandards: undefined };
    const r = readinessReport(bare, scenario, "example-community");
    expect(r.ready).toBe(false);
    expect(r.scenarioTesting).toBe(true);
    const block = r.lines.join("\n");
    expect(block).toContain("NOT READY FOR REAL HOUSEHOLDS");
    // The block has to say WHAT is missing, not only that something is.
    expect(block).toContain("appealsContact");
    expect(block).toContain("writtenStandards");
    expect(r.missing.length).toBe(2);
    expect(block).not.toContain("\u2014"); // no em-dash, like everything else here
  });

  it("PASSES, silently, when both are named", () => {
    for (const dep of [real, scenario]) {
      const r = readinessReport(READY, dep, "x");
      expect(r.ready).toBe(true);
      expect(r.missing).toEqual([]);
      expect(r.lines).toEqual([]);
    }
  });

  it("a written-standards reference is validated when present, and never half-built", () => {
    expect(checkWrittenStandards(undefined)).toBe(false);
    expect(checkWrittenStandards({ title: "S", url: "https://example.org/ws.pdf" })).toBe(true);
    expect(checkWrittenStandards({ title: "S", adoptedDate: "2026-01-15" })).toBe(true);
    // A title on its own names nothing anyone can go and read.
    expect(() => checkWrittenStandards({ title: "S" })).toThrow(/adoptedDate or a url/);
    expect(() => checkWrittenStandards({ adoptedDate: "2026-01-15" })).toThrow(/needs a title/);
    expect(() => checkWrittenStandards({ title: "S", adoptedDate: "January 2026" })).toThrow(/ISO date/);
    expect(() => checkWrittenStandards({ title: "S", url: "example.org" })).toThrow(/http or https/);
  });

  it("the shipped configs are in the state this release says they are", () => {
    const local = (n: string) =>
      JSON.parse(readFileSync(new URL(`../../../configs/${n}/local-config.json`, import.meta.url), "utf8"));
    // The demo community is scenario testing, and it has no written
    // standards. That is the warned state, on purpose.
    expect(dep.scenarioTesting).toBe(true);
    const low = governanceReadiness(local("example-community"), dep);
    expect(low.ready).toBe(false);
    expect(low.scenarioTesting).toBe(true);
    /* Hygiene: no CoC number and no lead agency in a public repository. */
    const text = JSON.stringify(local("example-community")) + JSON.stringify(dep);
    expect(text).not.toMatch(/\b[A-Z]{2}-\d{3}\b/);
    expect(text.toLowerCase()).not.toContain("lead agency");
    expect(text.toLowerCase()).not.toContain("collaborative applicant");
  });
});

/* ---------------------------------------------------------------------------
   SPANISH FOR THE ASSESSMENT IS PER DEPLOYMENT; THE REST OF THE SITE IS NOT.
--------------------------------------------------------------------------- */
describe("build-deployment: participantLanguages", () => {
  const local = (n: string) =>
    JSON.parse(readFileSync(new URL(`../../../configs/${n}/local-config.json`, import.meta.url), "utf8"));

  it("the three shipped configs say what this release says they say", () => {
    /* v0.69.1: the pilot community opened Spanish for the assessment, and
       the demo community does the same, so the tests cover it. The pilot
       asked for it so that they can vet the translation themselves, and the
       intro still says on the screen, in Spanish, that it is a draft nobody
       outside has reviewed. The HOLD is unchanged and still available to any
       deployment that wants it; no deployment is using it today, which is why
       the tests below drive it through checkParticipantLanguages directly. */
    expect(local("beta-public").participantLanguages).toEqual(["en", "es"]);
    expect(local("demo-coc").participantLanguages).toEqual(["en", "es"]);
    expect(local("example-community").participantLanguages).toEqual(["en", "es"]);
  });

  it("a deployment that holds Spanish still narrows only the assessment", () => {
    /* The hold has no config exercising it now, so it is exercised here: the
       validator accepts English only, and the reference UI still carries the
       route-level narrowing and the bilingual note that goes with it. */
    expect(checkParticipantLanguages(["en"])).toEqual(["en"]);
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    expect(app).toContain("const assessmentSpanishOffered = PARTICIPANT_LANGUAGES.includes(\"es\")");
  });

  it("absent means every language the build ships", () => {
    expect(checkParticipantLanguages(undefined)).toEqual(["en", "es"]);
  });

  it("English is not optional, and an unknown language does not build", () => {
    expect(() => checkParticipantLanguages(["es"])).toThrow(/must include/);
    expect(() => checkParticipantLanguages(["en", "fr"])).toThrow(/does not know the language/);
    expect(() => checkParticipantLanguages([])).toThrow(/non-empty/);
    expect(() => checkParticipantLanguages(["en", "en"])).toThrow(/twice/);
  });

  it("the reference UI gates the switch on the ROUTE, never on the site", () => {
    const app = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
    // The narrowing exists, and it is applied where the language is chosen.
    expect(app).toContain("assessmentSpanishOffered");
    expect(app).toContain("routeLang(readStoredLang())");
    // The switch is not removed: it is disabled and it says why, in both
    // languages, because a note explaining why Spanish is unavailable is
    // worthless in English only.
    expect(app).toContain("noteSpanishHeldForAssessment");
    expect(app).toMatch(/independent review/);
    expect(app).toMatch(/revisión independiente/);
  });
});

/* ---------------------------------------------------------------------------
   PILOT CANDIDATE 1: THE LABEL IS DATA, AND IT IS ON EVERY PAGE.
--------------------------------------------------------------------------- */
describe("the release candidate label", () => {
  const site = JSON.parse(readFileSync(new URL("../../../configs/site-version.json", import.meta.url), "utf8"));
  const PAGES = ["index.html", "assessment.html", "governance.html", "changelog.html",
    "questions.html", "evidence.html", "register.html", "crosswalk.html", "revision.html"];

  it("configs/site-version.json names the version and the label", () => {
    /* SHAPE, NOT A LITERAL (v0.78.0). This asserted the exact version string,
       which made the file that is supposed to be the ONE source of the version
       the second place it was typed, and made every release an edit to a test.
       That is the same defect the agreement audit in tools/sync-facts.mjs was
       written to catch elsewhere in the same pass. The file is the source; the
       test below proves every page agrees with it, which is the claim that
       matters. */
    expect(site.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(site.releaseLabel).toBe("Pilot Candidate 1");
  });

  it("every page footer carries it, byte-identically", () => {
    const want = `<span class="ver relcand"> · ${site.releaseLabel}</span>`;
    for (const f of PAGES) {
      const html = readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8");
      expect(html, f).toContain(`GEAR v${site.version}`);
      expect(html, f).toContain(want);
      // and it survives the community transform, which asserts it too
      expect(transformPage(html, dep, f), f).toContain(want);
    }
  });


  it("the freeze policy exists and says the five things a mid-pilot change costs", () => {
    const pol = readFileSync(new URL("../../../docs/RELEASE_POLICY.md", import.meta.url), "utf8");
    for (const needle of ["impact analysis", "version bump", "affected-case review",
      "comparison crosswalk", "separate analysis stratum", "not pooled"]) {
      expect(pol.toLowerCase(), needle).toContain(needle.toLowerCase());
    }
    expect(pol).not.toContain("\u2014");
  });
});
