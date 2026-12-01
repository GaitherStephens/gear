#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   RESILIENCE: THE SITE WHEN THE WORLD AROUND IT IS BROKEN. Blocking.
   (v0.96.0, 2026-09-29.)

   Every other gate runs HEAT in a well-behaved browser with a working
   network, a working feedback service and a clock in the right time zone.
   People do not. This runs the built site against five kinds of broken, and
   every one of them found a real defect the day it was written:

   1. STORAGE REFUSED. Safari private windows and some office browsers throw
      on localStorage and sessionStorage, or refuse every write. Both are
      simulated. Dark mode and the colour-vision toggle did nothing, and
      pressing either put a Spanish assessment back into English; the Spanish
      review promised it was saving work it could not save.
   2. THE BACKEND DOWN. One outside service holds the register, the feedback
      service, the counters and the review. Refused, answering 500, and never
      answering at all. A 500 drew "Nothing is open right now" on the register,
      a false statement; a service that never answered left "Loading" and
      "Sending" on the screen for good with the buttons dead.
   3. THE NETWORK GONE MID-ASSESSMENT. Answers must survive and the completion
      count must post exactly once, including for a person who finishes with
      no signal and gets it back afterwards (that count used to be lost).
   4. THE CLOCK. At 9:30 in the evening on the last day of a month on the US
      east coast, the record was dated the next day and the month count was one
      higher, because every date came from Greenwich. The duration line for
      chronic homelessness is a month count.
   5. TWO TABS. A vote in one tab made "Adopt this change" in the other take
      the vote back; a Spanish review open twice erased its own work.

   What passes: no uncaught error and no unhandled promise rejection on any
   page in any of these conditions; the assessment completes in every one of
   them; and each of the specific promises above holds.

   Chromium by default, which is what CI installs. HEAT_BROWSERS=
   chromium,webkit,firefox runs the same checks in all three engines; it was
   run that way for v0.96.0 and they agree.

   HOW TO RUN:  npm run build:app && node assurance/resilience.mjs
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import * as pw from "playwright";
import { servedPages, routeOf } from "../tools/served-pages.mjs";
import { readServices, withServices, SERVICES_FILE } from "../tools/services.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "apps", "web");
const INSTRUMENT = JSON.parse(readFileSync(join(HERE, "..", "instruments", "core", "0.1.0-pilot", "core.json"), "utf8"));
const PORT = Number(process.env.RESILIENCE_PORT || 8904);
const BASE = `http://127.0.0.1:${PORT}`;
const BROWSERS = (process.env.HEAT_BROWSERS || "chromium").split(",").map((s) => s.trim()).filter(Boolean);

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };
/* THE BACKEND THIS RUN TALKS TO IS A PRETEND ONE (v0.102.0). The page's
   services.js is served with every API service moved onto one test origin,
   keeping each path, so the routes below answer for the register, the
   feedback collector, the counters and the review wherever the real copy
   points them. A service the real copy leaves empty is given a made-up path
   on the same test origin, so every feature's failure handling is exercised
   whether or not this copy has switched that feature on. */
const BACKEND = "https://backend.test";
const API_KEYS = ["feedback", "counter", "visits", "speed", "register", "spanishReview"];
const REAL = readServices();
const TEST_SERVICES = withServices(readFileSync(SERVICES_FILE, "utf8"), Object.fromEntries(
  API_KEYS.map((k) => [k, BACKEND + PATH(k)])
));
/** The path a service lives on, read from the real services.js. */
function PATH(k) { return REAL[k] ? new URL(REAL[k]).pathname : "/test-" + k; }
const server = createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  if (p === "/services.js") {
    res.writeHead(200, { "Content-Type": "text/javascript" });
    return res.end(TEST_SERVICES);
  }
  let f = join(ROOT, p);
  if (!existsSync(f) && existsSync(f + ".html")) f += ".html";
  if (!existsSync(f)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" });
  res.end(readFileSync(f));
});
await new Promise((r) => server.listen(PORT, r));

/* ---------------------------------------------------------------------------
   THE PRETEND BACKEND. One open proposal, id 7, whose counts follow the votes
   this run casts. Nothing here ever reaches a real service.
--------------------------------------------------------------------------- */
function register(state) {
  const item = { id: 7, item_ref: "housing_trajectory", title: "A test proposal", body: "Body.", status: "open",
    scope: "network", created_at: "2026-09-01 12:00:00", plain_title: "A test proposal?", plain_for: "For.",
    plain_against: "Against.", plain_context: "Context.", plain_vote: "Yes means yes.",
    up: state.vote === 1 ? 1 : 0, down: state.vote === -1 ? 1 : 0, comments: 0 };
  return item;
}
async function backend(ctx, getMode, state = { vote: 0 }, log = []) {
  await ctx.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.startsWith(BASE)) return route.continue();
    if (!url.startsWith(BACKEND + "/")) return route.abort();
    const mode = getMode();
    const path = new URL(url).pathname;
    if (mode === "blocked") return route.abort("connectionrefused");
    if (req.method() === "POST") log.push({ path, body: req.postData() || "" });
    if (mode === "500") return route.fulfill({ status: 500, contentType: "application/json", body: '{"error":"db_error"}' });
    if (mode === "silent") return; /* never answered, never released: the page must give up on its own */
    const J = (o) => route.fulfill({ status: 200, contentType: "application/json",
      headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(o) });
    if (path === PATH("register") && req.method() === "GET") return J({ items: [register(state)], scope: "network" });
    if (path === PATH("register") + "/item") return J({ item: register(state), comments: [] });
    if (path === PATH("register") + "/vote") { state.vote = JSON.parse(req.postData()).dir; return J({ ok: true, ...(({ up, down }) => ({ up, down }))(register(state)) }); }
    if (path === PATH("counter") && req.method() === "GET") return J({ visit: 5, completed: 1 });
    return J({ ok: true });
  });
}

const DENY = {
  /* Reading either shelf throws, the Safari private-window shape. */
  throw: () => {
    for (const k of ["localStorage", "sessionStorage"]) {
      try { Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException("The operation is insecure.", "SecurityError"); } }); } catch (e) { /* already gone */ }
    }
  },
  /* Reading works and every write is refused, the full-disk shape. */
  quota: () => {
    Storage.prototype.setItem = function () { throw new DOMException("Quota exceeded", "QuotaExceededError"); };
  }
};
const LISTEN = () => {
  window.addEventListener("unhandledrejection", (e) => console.error("UNHANDLED REJECTION " + (e.reason && e.reason.message || e.reason)));
};

/* ---------------------------------------------------------------------------
   THE WALK. Same way of driving the assessment as telemetry-off.mjs: find
   each screen by the instrument's own wording and answer it.
--------------------------------------------------------------------------- */
const SESSION = { safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
  natural_support: "no", age_category: "35_44", household_adults: 1, household_children: 0, children_elsewhere: "no",
  living_situation: "unsheltered", housing_trajectory: "own_housing_eviction", months_since_permanent_housing: 11,
  occasions_3yr: 1, months_homeless_3yr: 11, income_any: "no", housing_worked_before: "no", functional_support_need: "no",
  crisis_contacts_12mo: 0, health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no",
  health_suicide_attempt_year: "no", barrier_missing_id: "no", pets_any: "no", military_service: "no",
  barrier_active_eviction: "no", imminent_housing_loss: "no", disabling_condition: "yes" };
const ALL_ITEMS = [...INSTRUMENT.core, ...INSTRUMENT.modules.flatMap((m) => m.items)];
const norm = (s) => (s || "").replace(/\s+/g, " ").replace(/[‘’]/g, "'").trim();
const byWording = new Map();
for (const item of ALL_ITEMS) {
  for (const w of [item.wording, item.wordingProxy, item.minorVariant?.wording, item.minorVariant?.wordingProxy,
    item.housedVariant?.wording, item.housedVariant?.wordingProxy]) if (w) byWording.set(norm(w), item);
}
/* The episode start is computed from today, never typed in: the walk answers
   "11 months since a permanent place", and the instrument refuses a start date
   that makes this period longer than that. A fixed "2025-10" passed until the
   clock reached November 2026 and the gap became 13 (ci on the Dependabot
   PRs of 2026-11-01, "This does not fit an earlier answer"). The clock
   scenario pins its own time and passes its own date. */
const monthsAgo = (n, from = new Date()) => {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() - n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
async function walk(page, { onStep, episode = monthsAgo(SESSION.months_since_permanent_housing) } = {}) {
  await page.goto(`${BASE}/assessment`, { waitUntil: "load" });
  await page.waitForSelector('#app input[name="mode"]');
  await page.check('#app input[name="mode"][value="assessor_administered"]');
  for (let step = 0; step < 90; step++) {
    const item = byWording.get(norm(await page.$eval("#app h1", (h) => h.textContent).catch(() => "")));
    if (item) {
      const want = SESSION[item.id];
      if (item.responseType === "single_select") {
        const v = want ?? item.options?.[0]?.value;
        const r = await page.$(`#app input[name="answer"][value="${v}"]`);
        if (r) await r.check();
      } else if (item.responseType === "multi_select") {
        const f = await page.$('#app input[name="answer"]'); if (f) await f.check();
      } else if (item.responseType === "integer_count") {
        await page.fill("#answer-input", String(want ?? 0));
      } else if (item.responseType === "year_month_approx") {
        await page.fill("#answer-input", String(Number(episode.slice(5, 7))));
        await page.fill("#answer-year", episode.slice(0, 4));
      }
    }
    if (onStep) await onStep(step);
    const next = await page.$("#app button.primary:not([disabled])");
    if (!next) return false;
    if (/print or save as pdf/i.test((await next.textContent()) || "")) return true;
    await next.click();
    await page.waitForTimeout(60);
  }
  return false;
}

const failures = [];
const passed = [];
function check(ok, what) { (ok ? passed : failures).push(what); }

async function open(browser, name, { deny, mode = () => "ok", state, log, tz, viewport } = {}) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1280, height: 900 }, ...(tz ? { timezoneId: tz } : {}) });
  await ctx.addInitScript(LISTEN);
  if (deny) await ctx.addInitScript(DENY[deny]);
  await backend(ctx, mode, state, log);
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(`${name}: uncaught ${String(e).slice(0, 200)}`));
  page.on("console", (m) => { if (m.type() === "error" && /UNHANDLED REJECTION/.test(m.text())) errors.push(`${name}: ${m.text().slice(0, 200)}`); });
  return { ctx, page, errors };
}
const text = (page, sel) => page.$eval(sel, (e) => e.innerText || e.textContent || "").catch(() => "");

/* ------------------------------------------------------------------------- */
async function storageDenied(browser, B, deny) {
  const name = `${B} storage-${deny}`;
  const { ctx, page, errors } = await open(browser, name, { deny });
  for (const file of servedPages()) {
    if (file === "404.html") continue;
    await page.goto(BASE + routeOf(file), { waitUntil: "load" });
    await page.waitForTimeout(150);
    const len = (await text(page, "main")).length;
    check(len > 200, `${name}: ${routeOf(file)} renders (${len} characters in main)`);
  }
  await page.goto(`${BASE}/governance`); await page.waitForTimeout(150);
  await page.click('#themeSeg label:has(input[value="dark"])');
  check(await page.evaluate(() => document.documentElement.dataset.theme) === "dark", `${name}: Dark works with storage refused`);
  await page.click("#cbToggle");
  check(await page.evaluate(() => document.documentElement.dataset.vision) === "colorblind", `${name}: the colour-vision toggle works with storage refused`);
  await page.goto(`${BASE}/assessment`); await page.waitForSelector("#app h1");
  await page.click('#langSeg label:has(input[value="es"])'); await page.waitForTimeout(150);
  await page.click('#themeSeg label:has(input[value="light"])'); await page.waitForTimeout(150);
  check(await page.evaluate(() => document.documentElement.dataset.lang) === "es" &&
    /Antes de empezar/.test(await text(page, "#app h1")),
  `${name}: a Spanish assessment stays Spanish when the theme changes`);
  await page.click('#langSeg label:has(input[value="en"])'); await page.waitForTimeout(150);
  check(await walk(page), `${name}: the assessment completes`);
  await page.goto(`${BASE}/register`); await page.waitForSelector(".rg-votes");
  await page.click('.rg-votes[data-id="7"] .rg-vote--yes'); await page.waitForTimeout(200);
  await page.click('.rg-votes[data-id="7"] .rg-vote--yes'); await page.waitForTimeout(200);
  check(/Vote taken back/.test(await text(page, '.rg-votes[data-id="7"] [data-hint]')),
    `${name}: pressing a vote twice takes it back, as the page promises`);
  await page.goto(`${BASE}/revision`); await page.waitForTimeout(200);
  check(/Este navegador no guarda su avance/.test(await text(page, "#revisionRoot")),
    `${name}: the Spanish review does not promise to save what it cannot`);
  failures.push(...errors);
  await ctx.close();
}

async function backendDown(browser, B, how) {
  const name = `${B} backend-${how}`;
  let mode = how;
  const { ctx, page, errors } = await open(browser, name, { mode: () => mode });
  const wait = how === "silent" ? 16500 : 400;
  await page.goto(`${BASE}/`); await page.waitForTimeout(wait);
  check((await text(page, "#heatCount")).trim() === "", `${name}: the footer counter says nothing rather than a number`);
  check((await text(page, "#rgCalloutCount")).trim() === "", `${name}: the home page register count says nothing`);
  await page.goto(`${BASE}/register`); await page.waitForTimeout(wait);
  const reg = await text(page, "#registerRoot");
  check(/cannot be loaded right now/.test(reg) && !/Nothing is open/.test(reg) && !!(await page.$("[data-rg-retry]")),
    `${name}: the register says it cannot load and offers Try again, never "Nothing is open"`);
  mode = "ok";
  const retry = await page.$("[data-rg-retry]");
  if (retry) { await retry.click(); await page.waitForTimeout(400); }
  check(!!(await page.$(".rg-votes")), `${name}: Try again loads the list once the service is back`);
  mode = how;
  await page.goto(`${BASE}/governance`); await page.waitForTimeout(150);
  await page.click('[data-gd-flag="open"]');
  await page.fill("#gd-flag-note", "Words that must survive");
  await page.click(".gd-flag-send");
  await page.waitForTimeout(how === "silent" ? 16000 : 500);
  check(/did not send/.test(await text(page, ".gd-flag-toast")) &&
    (await page.$eval("#gd-flag-note", (t) => t.value)) === "Words that must survive" &&
    !(await page.$eval(".gd-flag-send", (b) => b.disabled)),
  `${name}: feedback says it did not send, keeps the words, and can be sent again`);
  if (how !== "silent") {
    await page.goto(`${BASE}/revision`); await page.waitForTimeout(200);
    const r = await page.$(".rv-rate input[type=radio]");
    await r.check(); await page.click("#rvSend"); await page.waitForTimeout(500);
    check(/No se envió/.test(await text(page, "#rvStatus")) && await r.isChecked(),
      `${name}: the Spanish review says the send failed and keeps the rating`);
    check(await walk(page), `${name}: the assessment completes with the backend ${how}`);
  }
  failures.push(...errors);
  await ctx.close();
}

async function offline(browser, B, when) {
  const name = `${B} offline-${when}`;
  const log = [];
  /* Two switches, because Playwright's offline switch does not stop a request
     this file intercepts: the browser goes offline (navigator.onLine, the
     online event) and the pretend backend refuses, together. */
  let down = false;
  const { ctx, page, errors } = await open(browser, name, { log, mode: () => (down ? "blocked" : "ok"),
    viewport: { width: 390, height: 844 } });
  const net = async (off) => { down = off; await ctx.setOffline(off); };
  let finished;
  if (when === "middle") {
    finished = await walk(page, { onStep: async (i) => { if (i === 6) await net(true); if (i === 9) await net(false); } });
  } else {
    /* The signal goes on the check-your-answers screen, so the result is
       drawn, and the count attempted, with no network at all. */
    finished = await walk(page, { onStep: async () => {
      if (/Check your answers/.test(await text(page, "#app h1"))) await net(true);
    } });
    await page.waitForTimeout(300);
    await net(false);
  }
  await page.waitForTimeout(800);
  const txt = await text(page, "#app");
  check(finished && /in month \d+ without housing|without a place to live for about \d+ month/.test(txt), `${name}: the assessment finishes with every answer`);
  const completed = log.filter((p) => p.path === PATH("counter") && /completed/.test(p.body)).length;
  check(completed === 1, `${name}: the completion count posted exactly once (saw ${completed})`);
  failures.push(...errors);
  await ctx.close();
}

async function clock(browser, B) {
  const name = `${B} clock`;
  const { ctx, page, errors } = await open(browser, name, { tz: "America/New_York" });
  await page.clock.setFixedTime(new Date("2026-09-30T21:30:00-04:00"));
  await walk(page, { episode: "2025-10" });
  const txt = await text(page, "#app");
  check(/2026-09-30/.test(txt) && !/2026-10-01/.test(txt), `${name}: 9:30pm on 30 September is dated 30 September`);
  check(/in month 11 without housing/.test(txt), `${name}: an October 2025 start is month 11 on 30 September, not 12`);
  failures.push(...errors);
  await ctx.close();
}

async function twoTabs(browser, B) {
  const name = `${B} two-tabs`;
  const state = { vote: 0 };
  const { ctx, page: a, errors } = await open(browser, name, { state });
  const b = await ctx.newPage();
  b.on("pageerror", (e) => errors.push(`${name}: uncaught ${String(e).slice(0, 200)}`));
  await a.goto(`${BASE}/register`); await b.goto(`${BASE}/register`);
  await a.waitForSelector(".rg-votes"); await b.waitForSelector(".rg-votes");
  await a.click('.rg-votes[data-id="7"] .rg-vote--yes'); await a.waitForTimeout(500);
  const bState = await b.evaluate(() => {
    const w = document.querySelector('.rg-votes[data-id="7"]');
    return w.querySelector(".rg-vote--yes").getAttribute("aria-pressed") + "/" + w.querySelector("[data-up]").textContent;
  });
  check(bState === "true/1", `${name}: a vote in one tab shows in the other without a reload (saw ${bState})`);
  await a.goto(`${BASE}/revision`); await b.goto(`${BASE}/revision`);
  await a.waitForSelector(".rv-rate"); await b.waitForSelector(".rv-rate");
  await (await a.$$(".rv-rate input[type=radio]"))[0].check(); await a.waitForTimeout(150);
  await (await b.$$(".rv-rate input[type=radio]"))[3].check(); await b.waitForTimeout(150);
  const kept = await a.evaluate(() => Object.keys((JSON.parse(localStorage.getItem("heat:revision:progress") || "{}").lines) || {}).length);
  check(kept === 2, `${name}: two tabs of the Spanish review keep both tabs' ratings (kept ${kept})`);
  failures.push(...errors);
  await ctx.close();
}

for (const B of BROWSERS) {
  const browser = await pw[B].launch();
  await Promise.all([
    storageDenied(browser, B, "throw"),
    storageDenied(browser, B, "quota"),
    backendDown(browser, B, "blocked"),
    backendDown(browser, B, "500"),
    backendDown(browser, B, "silent"),
    offline(browser, B, "middle"),
    offline(browser, B, "end"),
    clock(browser, B),
    twoTabs(browser, B)
  ].map((p) => p.catch((e) => failures.push(`${B}: a check crashed: ${String(e).slice(0, 300)}`))));
  await browser.close();
}
server.close();

if (failures.length) {
  console.error(`RESILIENCE GATE FAILED: ${failures.length} finding(s)`);
  for (const f of failures) console.error("  - " + f);
  process.exit(1);
}
console.log(`resilience gate passed: ${passed.length} checks in ${BROWSERS.join(", ")} (storage refused two ways, ` +
  "backend refused / 500 / silent, offline mid-assessment and at the end, a month-end evening clock, two tabs)");
