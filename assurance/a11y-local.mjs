#!/usr/bin/env node
/* LOCAL AXE GATE: the built site, every route, every palette, and the
 * assessment actually walked through. Blocking. (2026-09-02.)
 *
 * WHY A SECOND SCANNER. assurance/a11y-scan.mjs scans the DEPLOYED site once a
 * week and is report-only, which means it can only ever tell you that
 * something has already been live and broken for up to seven days. It also
 * scans one palette (whatever the crawler's default resolves to) and it never
 * answers a question, so the entire assessment flow, the check-your-answers
 * screen and the results page are invisible to it. That is most of HEAT.
 *
 * This one runs against apps/web from a static server, on a pull request,
 * before anything ships, and it:
 *   - scans all eight pages plus the four sample results,
 *   - repeats every scan in all FOUR palettes (light, dark, and the
 *     colour-vision variant of each), because heat.css is where the colour
 *     decisions live and three of the four are otherwise never scanned,
 *   - walks the assessment end to end, answering as it goes, and scans each
 *     screen including check-your-answers and the finished result.
 *
 * What it found the day it was written, none of which the weekly deployed scan
 * had ever reported: a definition list with a button where HTML allows only
 * dt and dd (WCAG 1.3.1) on the check-your-answers screen; a glossary button
 * rendered inside a <summary>, which is a control inside a control (4.1.2);
 * three cyan-as-ink contrast failures visible only in the light palette; and a
 * 17px back link (2.5.8). Baseline after those fixes is zero, which is why
 * this is blocking rather than report-only: the only honest moment to make a
 * gate blocking is when it is already green.
 *
 * WHAT AXE CANNOT DO, so nobody reads a green run as more than it is. It does
 * not judge whether alt text is TRUE, whether a heading describes its section,
 * whether focus order makes sense, or whether an error message is
 * understandable. Those are in the manual walkthrough recorded in
 * docs/GOVERNMENT_LENS_AUDIT_2026-09-02.md. Roughly a third of WCAG is
 * machine-testable and this covers that third, thoroughly.
 */
import { createServer } from "node:http";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { runSemantics } from "./a11y-semantics.mjs";
import { servedPages, routeOf } from "../tools/served-pages.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "web");
const PORT = Number(process.env.A11Y_PORT || 8899);
const BASE = `http://127.0.0.1:${PORT}`;
/* best-practice joined the WCAG tags on 2026-09-03. It is not the standard
   and it is not treated as one; it is the set that catches the structural
   things a screen-reader user feels immediately and no success criterion
   names, most of all two landmarks of the same kind with only one name
   (which is how the footer nav sat unlabelled on all eight pages). It was
   turned on the day it was already green, which is the only honest moment to
   make anything blocking. */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };
/* Cloudflare Pages serves /governance from governance.html. The scan has to
   resolve the same way or it measures a 404 and calls the site accessible. */
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  let f = join(ROOT, p);
  if (!existsSync(f) && existsSync(f + ".html")) f += ".html";
  if (!existsSync(f)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(PORT, r));

/* EVERY PAGE THIS SITE SERVES, READ FROM THE DIRECTORY (v0.91.0).
   These were eleven routes typed out by hand, and the twelfth page added to
   apps/web would simply never have been scanned: no error, no gap in the
   report, just a page nobody ever pointed axe at. 404.html is in, because
   Pages serves it for every unknown address and a person who mistypes a link
   meets it like any other page. The four sample results are appended: they
   are states of /assessment rather than files, so they cannot be derived. */
const ROUTES = [
  ...servedPages().map((f) => [f.replace(/\.html$/, "").replace(/^index$/, "home"), routeOf(f)]),
  ["sample-chronic", "/assessment#sample=chronic"],
  ["sample-family", "/assessment#sample=family"],
  ["sample-youth", "/assessment#sample=youth"],
  ["sample-veteran", "/assessment#sample=veteran"],
];
const PALETTES = [
  ["light", "light", "default"], ["dark", "dark", "default"],
  ["light-colorblind", "light", "colorblind"], ["dark-colorblind", "dark", "colorblind"],
];

const violations = [];
const record = (palette, where, r) => {
  for (const v of r.violations) {
    for (const n of v.nodes) {
      violations.push({ palette, where, rule: v.id, impact: v.impact,
        target: n.target.join(" "),
        html: (n.html || "").replace(/\s+/g, " ").slice(0, 160),
        failure: (n.failureSummary || "").replace(/\s+/g, " ").slice(0, 240) });
    }
  }
};

const browser = await chromium.launch();
let scans = 0;
let reflowScans = 0;
/* A11Y_PALETTES lets a constrained shell run the four palettes as separate
   invocations. CI runs all four in one job. */
const only = (process.env.A11Y_PALETTES || "").split(",").filter(Boolean);
const SKIP_REFLOW = process.env.A11Y_SKIP_REFLOW === "1";
/* A11Y_ROUTES and A11Y_SKIP_WALK / A11Y_SKIP_PANEL exist for the same reason
   A11Y_PALETTES and A11Y_SKIP_REFLOW do, and were added the same way: a
   sandbox shell that kills any command past about three minutes cannot run
   even ONE palette of fifteen routes in a single invocation, so the gate has
   to be sliceable or it simply does not run there and a release ships on the
   strength of "it passes in CI". CI sets none of these and runs everything in
   one job, which is the only run that counts; these exist so a constrained
   shell can reach the same total by adding up its slices, and the summary
   line prints which slice ran so two slices are never mistaken for the whole.
*/
const routeOnly = (process.env.A11Y_ROUTES || "").split(",").filter(Boolean);
const SCAN_ROUTES = ROUTES.filter((r) => !routeOnly.length || routeOnly.includes(r[0]));
const SKIP_WALK = process.env.A11Y_SKIP_WALK === "1";
const SKIP_PANEL = process.env.A11Y_SKIP_PANEL === "1";

/* CONCURRENCY (2026-09-23). Until this date the four palettes, the reflow
   pass, the Display-panel pass and the semantics suite ran one after
   another, and the whole file took 7m10s of every CI run. Multiplied by the
   push rate that was 519 of the org's 3,000 Actions minutes in 22 days,
   the second-largest line in the bill. Nothing below shares state except
   the `violations` array and the counters, and JavaScript is single
   threaded, so pushing to them from several async functions at once is
   safe. Each pass still gets its own browser context, exactly as before.
   The static server handles parallel requests like any http server. What
   changed is only WHEN each pass runs, never what it scans. */
async function scanPalette([pname, theme, vision]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
  // theme-init.js reads these two keys pre-paint; setting them is the same
  // thing a returning visitor's browser does.
  await ctx.addInitScript(([t, v]) => {
    try {
      localStorage.setItem("heat.gaitherdyn:theme", t);
      localStorage.setItem("heat.gaitherdyn:vision", v);
    } catch (_) { /* private mode: the page falls back to the system theme */ }
  }, [theme, vision]);

  for (const [id, url] of SCAN_ROUTES) {
    const page = await ctx.newPage();
    try {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1300);
      record(pname, id, await new AxeBuilder({ page }).withTags(TAGS).analyze());
      scans++;
    } catch (e) {
      violations.push({ palette: pname, where: id, rule: "SCAN_ERROR", impact: "critical",
        target: url, html: "", failure: String(e).slice(0, 200) });
    }
    await page.close();
  }

  /* The walk. First option each time, numbers filled, forward until results.

     Every question screen is scanned in the LIGHT palette and only the two
     screens that are structurally different (check-your-answers and the
     finished result) are re-scanned in the other three. That is a runtime
     decision, not a coverage one: a question screen is the same markup 35
     times over, its colours come from the same four tokens
     tools/contrast-check.mjs measures in every palette, and scanning all 35
     four times took eleven minutes. If a palette-specific question-screen
     failure is ever suspected, set A11Y_FULL_WALK=1. */
  const fullWalk = pname === "light" || process.env.A11Y_FULL_WALK === "1";
  const page = await ctx.newPage();
  try {
    if (SKIP_WALK) throw { skipWalk: true };
    await page.goto(BASE + "/assessment", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(900);
    if (fullWalk) { record(pname, "walk:intro", await new AxeBuilder({ page }).withTags(TAGS).analyze()); scans++; }
    for (let step = 0; step < 80; step++) {
      const radios = await page.$$("#app input[type=radio]");
      if (radios.length) await radios[Math.min(1, radios.length - 1)].check().catch(() => {});
      else {
        const boxes = await page.$$("#app input[type=checkbox]");
        if (boxes.length) await boxes[0].check().catch(() => {});
      }
      for (const n of await page.$$("#app input[type=number]")) await n.fill("2").catch(() => {});
      await page.waitForTimeout(120);
      const next = await page.$("#app button.primary:not([disabled])");
      const label = next ? ((await next.textContent()) || "").trim() : "";
      // Always scan check-your-answers: it is the only <dl> in the product and
      // the one screen the deployed weekly scan can never reach.
      if (fullWalk || /get results/i.test(label)) {
        record(pname, "walk:step" + step, await new AxeBuilder({ page }).withTags(TAGS).analyze());
        scans++;
      }
      if (!next) break;
      if (/print|save as pdf/i.test(label)) break;
      await next.click().catch(() => {});
      await page.waitForTimeout(320);
    }
    await page.waitForTimeout(600);
    record(pname, "walk:result", await new AxeBuilder({ page }).withTags(TAGS).analyze());
    scans++;
  } catch (e) {
    if (!e || !e.skipWalk) {
      violations.push({ palette: pname, where: "walk", rule: "SCAN_ERROR", impact: "critical",
        target: "/assessment", html: "", failure: String(e).slice(0, 200) });
    }
  }
  await page.close();
  await ctx.close();
}

/* WCAG 1.4.10 REFLOW, measured rather than eyeballed. axe does not test it.
   The criterion is: no horizontal scrolling at a 320 CSS pixel viewport
   width, which is exactly document.scrollWidth > clientWidth. Two pages
   failed it on the day this was written (the register by 34px, because one
   no-wrap vote label kept a grid item from shrinking, and the Evidence
   Register by 7px on a single unbreakable hyphenated run), and neither had
   ever appeared in any report because no scanner looks. */
async function scanReflow() {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 720 } });
  const page = await ctx.newPage();
  for (const [id, url] of SCAN_ROUTES) {
    await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1200);
    const over = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth);
    reflowScans++;
    if (over > 0) {
      const who = await page.evaluate(() => {
        const W = document.documentElement.clientWidth, out = [];
        for (const e of document.querySelectorAll("*")) {
          const b = e.getBoundingClientRect();
          if (b.right > W + 0.5 && b.width > 0) {
            out.push(e.tagName + "." + (e.className || "").toString().slice(0, 40) + " right=" + Math.round(b.right));
          }
        }
        return out.slice(0, 4).join(" | ") || "(a text run, not an element box)";
      });
      violations.push({ palette: "320px", where: id, rule: "reflow-1.4.10", impact: "serious",
        target: url, html: who, failure: `${over}px of horizontal scroll at a 320px viewport` });
    }
  }
  await page.close();
  await ctx.close();
}
/* ---------------------------------------------------------------------------
   THE DISPLAY PANEL, OPEN, AT PHONE WIDTH (v0.74.0).

   Every scan above runs at 1280px, where the panel does not exist: below 700px
   the theme radios and the colour-vision toggle move behind one button. A
   state no scan is ever taken in is a state nothing measures, so the panel is
   opened here and scanned open, in both palettes, on the two pages with the
   most crowded headers. It is cheap (four scans) and it covers the one piece
   of markup on this site that only exists on a phone.
--------------------------------------------------------------------------- */
let panelScans = 0;
async function scanPanel(theme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme });
  await ctx.addInitScript((t) => {
    try { localStorage.setItem("heat.gaitherdyn:theme", t); } catch (_) { /* private mode */ }
  }, theme);
  const page = await ctx.newPage();
  for (const [id, url] of [["home", "/"], ["assessment", "/assessment"]]) {
    try {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1200);
      await page.click("#displayToggle");
      await page.waitForTimeout(300);
      record(theme + "-390-display-open", id, await new AxeBuilder({ page }).withTags(TAGS).analyze());
      panelScans++;
    } catch (e) {
      violations.push({ palette: theme + "-390-display-open", where: id, rule: "SCAN_ERROR",
        impact: "critical", target: url, html: "", failure: String(e).slice(0, 200) });
    }
  }
  await page.close();
  await ctx.close();
}

/* ---------------------------------------------------------------------------
   THE SCREEN-READER SEMANTICS SUITE (assurance/a11y-semantics.mjs).

   Everything above measures markup in a state. This measures what happens
   BETWEEN states, in both languages: does focus land on the new screen's
   heading, did anything get announced, is every hint on a question screen
   named as the group's description, does the modal dialog hold the Tab key,
   is the glossary panel's source link reachable, is the English chrome marked
   English on a Spanish page. Read the file's header for what it does not do,
   which is anything a human being with a screen reader would do.
--------------------------------------------------------------------------- */
/* A11Y_SKIP_SEMANTICS exists for the same reason A11Y_SKIP_REFLOW does: a
   constrained shell runs the four palettes as four invocations, and the
   semantics suite is palette-independent, so repeating it four times buys
   nothing. CI runs everything in one job and sets neither. */
let semanticChecks = 0;
async function scanSemantics() {
  try {
    semanticChecks = await runSemantics(browser, BASE, (rule, where, detail) => {
      violations.push({ palette: "semantics", where, rule, impact: "serious",
        target: where, html: "", failure: detail });
    });
  } catch (e) {
    violations.push({ palette: "semantics", where: "suite", rule: "SEMANTICS_ERROR",
      impact: "critical", target: "", html: "", failure: String(e).slice(0, 300) });
  }
}

/* Everything at once. See the CONCURRENCY note above scanPalette. */
await Promise.all([
  ...PALETTES.filter((p) => !only.length || only.includes(p[0])).map(scanPalette),
  ...(SKIP_REFLOW ? [] : [scanReflow()]),
  ...(SKIP_PANEL ? [] : ["light", "dark"].map(scanPanel)),
  ...(process.env.A11Y_SKIP_SEMANTICS === "1" ? [] : [scanSemantics()]),
]);

await browser.close();
server.close();

writeFileSync("a11y-local-report.json", JSON.stringify({
  generated: new Date().toISOString(), tags: TAGS, scans, reflowScans, panelScans, semanticChecks, violations }, null, 2));

if (violations.length) {
  const byRule = {};
  for (const v of violations) (byRule[v.rule] ||= []).push(v);
  console.error(`LOCAL AXE GATE FAILED: ${violations.length} nodes, ${Object.keys(byRule).length} rules, over ${scans} scans`);
  for (const [rule, list] of Object.entries(byRule)) {
    console.error(`\n[${rule}] ${list[0].impact}  ${list.length} nodes  palettes: ${[...new Set(list.map((v) => v.palette))].join(", ")}`);
    console.error(`  ${list[0].failure}`);
    for (const v of list.slice(0, 5)) console.error(`  ${v.where} :: ${v.target}\n     ${v.html}`);
  }
  console.error("\nFull detail in a11y-local-report.json.");
  process.exit(1);
}
const ran = PALETTES.filter((p) => !only.length || only.includes(p[0])).map((p) => p[0]);
const slice = routeOnly.length ? ` routes [${routeOnly.join(", ")}]` : "";
console.log(`local axe gate passed: ${scans} axe scans${slice} ` +
  `across ${ran.length} palette(s) [${ran.join(", ")}] plus ${reflowScans} reflow measurements at 320px, ` +
  `plus ${panelScans} scans of the Display panel open at 390px, ` +
  `plus ${semanticChecks} screen-reader semantics checks over both languages, 0 violations`);
