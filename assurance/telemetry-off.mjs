#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   NOTHING THIRD-PARTY LOADS ON THE ASSESSMENT PAGE. MEASURED, NOT ASSERTED.
   Blocking. (2026-09-04.)

   WHY THIS EXISTS. The assessment page tells people, in its own words, that
   the answers stay on this device and nothing is sent anywhere. Until this
   release it said that while loading a page-count script, a page-speed script
   and an error reporter from three other companies. Each of those was
   defensible on its own and none of them could read an answer, and the
   sentence was still one a reader would feel misled by if they opened a
   network tab. The three now return early on /assessment (apps/web/rum.js,
   analytics.js, sentry.js), and the claim on the page is only worth what a
   measurement of it is worth.

   So this walks a whole assessment, in ALL THREE ways of answering, with every
   network request intercepted, and fails if a single one goes anywhere except:

     - the page's own origin, and
     - the counter named in apps/web/services.js, if one is named

   WHAT v0.90.0 ADDED ELSEWHERE AND DELIBERATELY NOT HERE. The rest of the
   site now records a page view as an event (time, page, phone or desktop, and
   whether anyone actually looked at it), because a daily integer could not
   tell ten pilot reviewers from a mail scanner. /assessment is excluded by
   construction: apps/web/prefs.js returns before doing anything when the
   address begins with /assessment, and this gate names that endpoint and
   fails on a single request to it, so the exclusion is measured here too.

   THE ONE ALLOWED THIRD PARTY, and why it is allowed. heat-count is a
   first-party counter on the owner's own API: one POST when the page opens
   ({"kind":"visit"}, from prefs.js) and one when an assessment finishes
   ({"kind":"completed"}, from app.ts). No cookies, no identifiers, no answers,
   no page path, no referrer. The owner's decision is that a bare count of
   opens and completions is worth keeping, and the honest way to keep it is to
   name it here and check the BODY rather than to describe it in a comment. So
   every heat-count POST this walk sees is parsed and its key set has to be
   exactly {"kind"}: a field added to that body later fails this gate, which is
   the only way "the body is one word" stays true.

   WHAT IT CANNOT DO, stated rather than implied. It proves what the SHIPPED
   pages request in a headless Chromium during one walk each. It does not prove
   anything about a browser extension, about what the origin server logs, or
   about a request that fires only on a code path this walk did not take (the
   feedback modal's POST, for instance, fires on submit and is not walked). It
   is a floor.

   NOTE ON navigator.webdriver: prefs.js skips its visit POST for automation on
   purpose, so a headless walk usually sees only the completion POST. The gate
   therefore requires at least ONE heat-count POST rather than two, and fails
   if it sees none at all, because a walk that reached no result page has not
   tested anything.

   HOW TO RUN:  npm run build:app && node assurance/telemetry-off.mjs
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readServices } from "../tools/services.mjs";
import { chromium } from "playwright";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "apps", "web");
const INSTRUMENT = JSON.parse(
  readFileSync(join(HERE, "..", "instruments", "core", "0.1.0-pilot", "core.json"), "utf8")
);
const PORT = Number(process.env.TELEMETRY_PORT || 8901);
const BASE = `http://127.0.0.1:${PORT}`;
/* The two addresses come from apps/web/services.js, the one file that names
   this copy's outside services (v0.102.0). Either may be empty: a copy with
   no counter sends no count at all, and then the walk must see no request
   to anywhere but this origin. */
const SERVICES = readServices();
const COUNTER = SERVICES.counter;
/* The richer page-view collector added in v0.90.0. It runs on the other ten
   pages and it must NEVER run here, so it is named rather than left to the
   catch-all below: a nameless "request to some host" failure is the kind of
   finding somebody reads as flaky. */
const VISITS = SERVICES.visits;

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };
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

/* ---------------------------------------------------------------------------
   THE SESSION. Answers by item id, with a safe fallback for anything the
   instrument gains later, so a new question cannot wedge the walk. Same shape
   as assurance/print-safety.mjs, deliberately: one way of driving this
   assessment from a browser, not two that drift.

   safety_fleeing_violence is YES on purpose. In self- and
   assessor-administered mode that opens the safety routing module, which is
   three more screens and three more chances for something to phone home. In
   proxy mode it must open NOTHING and show the neutral handoff instead, which
   this walk also checks.
--------------------------------------------------------------------------- */
const SESSION = {
  safety_danger_now: "no",
  safety_medical_now: "no",
  safety_fleeing_violence: "yes",
  natural_support: "no",
  age_category: "35_44",
  household_adults: 1,
  household_children: 0,
  children_elsewhere: "no",
  living_situation: "doubled_up",
  housing_trajectory: "own_housing_eviction",
  months_since_permanent_housing: 8,
  occasions_3yr: 0,
  months_homeless_3yr: 0,
  income_any: "no",
  housing_worked_before: "no",
  functional_support_need: "no",
  crisis_contacts_12mo: 0,
  health_cold_injury: "no",
  health_heat_injury: "no",
  health_overdose_year: "no",
  health_suicide_attempt_year: "no",
  barrier_missing_id: "no",
  pets_any: "no",
  military_service: "no",
  barrier_active_eviction: "no",
  imminent_housing_loss: "no",
  disabling_condition: "no",
  safety_leave_help: "yes",
  safety_other_housing_resources: "no",
  dv_provider_pref: "yes"
};

const ALL_ITEMS = [...INSTRUMENT.core, ...INSTRUMENT.modules.flatMap((m) => m.items)];
/* Every item on the survivor-directed path, read off the module flag rather
   than off a module id: IR-55 split those questions across two modules and an
   id typed here would have covered one of them (0.37.0-pilot). */
const SAFETY_MODULE_ITEMS = new Set(
  INSTRUMENT.modules.filter((m) => m.survivorDirected === true).flatMap((m) => m.items).map((i) => i.id)
);
const norm = (s) => (s || "").replace(/\s+/g, " ").replace(/[‘’]/g, "'").trim();
const byWording = new Map();
for (const item of ALL_ITEMS) {
  for (const w of [item.wording, item.wordingProxy,
    item.minorVariant?.wording, item.minorVariant?.wordingProxy,
    item.housedVariant?.wording, item.housedVariant?.wordingProxy]) {
    if (w) byWording.set(norm(w), item);
  }
}

const MODES = ["self_administered", "assessor_administered", "proxy_administered"];
const failures = [];
const counterBodies = [];
let offOrigin = 0;
let sameOrigin = 0;
let walked = 0;

const browser = await chromium.launch();

for (const mode of MODES) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await ctx.newPage();
  const itemsSeen = new Set();

  /* Every request is intercepted. Same-origin continues; anything else is
     RECORDED AND THEN STOPPED, so the gate is hermetic (it never actually
     reaches the counter's service, or an analytics or error service) and a failure is a finding
     rather than a network condition. */
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.startsWith(BASE)) { sameOrigin += 1; return route.continue(); }
    if (COUNTER && (url === COUNTER || url.startsWith(COUNTER + "?"))) {
      if (req.method() === "POST") counterBodies.push({ mode, body: req.postData() ?? "" });
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    }
    if (VISITS && (url === VISITS || url.startsWith(VISITS + "?"))) {
      failures.push(
        `${mode}: /assessment sent a page-view event to ${url}. The collector in ` +
        "apps/web/prefs.js returns at the top on this page, and something has undone that."
      );
      return route.abort();
    }
    offOrigin += 1;
    failures.push(`${mode}: request to ${req.method()} ${url}`);
    return route.abort();
  });

  async function answerScreen() {
    const heading = norm(await page.$eval("#app h1", (h) => h.textContent).catch(() => ""));
    const item = byWording.get(heading);
    if (!item) return;
    itemsSeen.add(item.id);
    const want = SESSION[item.id];
    if (item.responseType === "single_select") {
      const value = want ?? (item.options?.[0]?.value ?? "");
      const ok = await page.$(`#app input[name="answer"][value="${value}"]`);
      if (!ok) { failures.push(`${mode}: ${item.id} has no option "${value}" on screen`); return; }
      await ok.check();
    } else if (item.responseType === "multi_select") {
      const first = await page.$('#app input[name="answer"]');
      if (first) await first.check();
    } else if (item.responseType === "integer_count") {
      await page.fill("#answer-input", String(want ?? 0));
    } else if (item.responseType === "year_month_approx") {
      await page.fill("#answer-input", "6");
      await page.fill("#answer-year", "2025");
    }
  }

  let reachedResults = false;
  try {
    await page.goto(`${BASE}/assessment`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(700);

    // The intro. Choose the mode, and in proxy mode answer the two required
    // questions that exist only there.
    const modeRadio = await page.$(`#app input[name="mode"][value="${mode}"]`);
    if (!modeRadio) {
      failures.push(`${mode}: the intro does not offer this way of answering`);
      await ctx.close();
      continue;
    }
    await modeRadio.check();
    await page.waitForTimeout(120);
    if (mode === "proxy_administered") {
      for (const group of ["proxy-rel", "proxy-basis"]) {
        const opt = await page.$(`#app input[name="${group}"]`);
        if (!opt) failures.push(`${mode}: no ${group} options appeared on the intro`);
        else await opt.check();
      }
    }

    for (let step = 0; step < 120; step++) {
      await answerScreen();
      const next = await page.$("#app button.primary:not([disabled])");
      if (!next) break;
      const label = ((await next.textContent()) || "").trim();
      if (/print or save as pdf/i.test(label)) { reachedResults = true; break; }
      await next.click().catch(() => {});
      await page.waitForTimeout(180);
    }
    await page.waitForTimeout(700);
    if (!reachedResults) failures.push(`${mode}: the walk never reached a results page`);
    else walked += 1;

    /* PROXY MODE PROVES ITS OWN RULES HERE TOO, in a real browser, because a
       source-level test can only say the code is written a certain way. */
    if (mode === "proxy_administered") {
      for (const id of SAFETY_MODULE_ITEMS) {
        if (itemsSeen.has(id)) failures.push(`proxy: the safety routing item ${id} was asked`);
      }
      if (reachedResults) {
        const text = await page.evaluate(() => document.getElementById("app").innerText);
        if (!/Nothing here has been decided/i.test(text)) {
          failures.push("proxy: the result page is not the preparation-only page");
        }
        for (const banned of [/Chronic homelessness \(HUD category\)/i, /HUD homeless definition/i,
          /Support planning level/i, /For the case manager/i]) {
          if (banned.test(text)) failures.push(`proxy: the result page shows ${banned}`);
        }
      }
    } else if (!SAFETY_MODULE_ITEMS.size || ![...SAFETY_MODULE_ITEMS].some((id) => itemsSeen.has(id))) {
      failures.push(`${mode}: the safety routing module never opened, so this walk covered less than it claims`);
    }
  } catch (e) {
    failures.push(`${mode}: walk error ${String(e).slice(0, 200)}`);
  }
  await ctx.close();
}

await browser.close();
server.close();

/* The counter's body, every time it was sent. */
for (const { mode, body } of counterBodies) {
  let parsed;
  try { parsed = JSON.parse(body); } catch { parsed = null; }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    failures.push(`${mode}: heat-count body is not a JSON object: ${body.slice(0, 120)}`);
    continue;
  }
  const keys = Object.keys(parsed).sort();
  if (keys.length !== 1 || keys[0] !== "kind") {
    failures.push(`${mode}: heat-count body carries ${JSON.stringify(keys)}, expected exactly ["kind"]`);
  }
  if (parsed.kind !== "visit" && parsed.kind !== "completed") {
    failures.push(`${mode}: heat-count kind is ${JSON.stringify(parsed.kind)}`);
  }
}
if (COUNTER && counterBodies.length === 0) {
  failures.push("no heat-count POST was seen at all, so this run proves nothing: did the walk finish?");
}

if (failures.length) {
  console.error(`TELEMETRY GATE FAILED: ${failures.length} finding(s)`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(
  `telemetry gate passed: ${walked}/${MODES.length} full assessment walks on /assessment ` +
  `[${MODES.join(", ")}], ${sameOrigin} same-origin requests, ${offOrigin} to any other host, ` +
  `${counterBodies.length} heat-count POST(s) and every body was exactly {"kind":...}, ` +
  "0 page-view events"
);
