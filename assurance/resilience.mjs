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
      pressing either put a Spanish assessment back into English.
   2. THE BACKEND DOWN. One outside service holds the feedback service and the
      counters. Refused, answering 500, and never answering at all. A service
      that never answered left "Sending" on the screen for good with the
      button dead.
   3. THE NETWORK GONE MID-ASSESSMENT. Answers must survive and the completion
      count must post exactly once, including for a person who finishes with
      no signal and gets it back afterwards (that count used to be lost).
   4. THE CLOCK. At 9:30 in the evening on the last day of a month on the US
      east coast, the record was dated the next day and the month count was one
      higher, because every date came from Greenwich. The duration line for
      chronic homelessness is a month count.
   5. LEAVING BY ACCIDENT (v0.105.4). A refresh, the browser's Back button or
      a swipe back threw a whole assessment away with no warning. The browser
      now asks first while there are answers to lose, Back and Forward move
      between the screens with every answer kept, and Leave quickly still
      leaves at once and asks nothing. English and Spanish. See leaving().
   (Another, TWO TABS, tested the register's votes and the Spanish review's
   saved work across two tabs. Both pages were removed in v0.105.0, D-178,
   and the scenario went with them: nothing left on the site keeps state that
   two tabs could fight over.)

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
   keeping each path, so the routes below answer for the feedback collector
   and the counters wherever the real copy
   points them. A service the real copy leaves empty is given a made-up path
   on the same test origin, so every feature's failure handling is exercised
   whether or not this copy has switched that feature on. */
const BACKEND = "https://backend.test";
const API_KEYS = ["feedback", "counter", "visits", "speed"];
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
   THE PRETEND BACKEND. Nothing here ever reaches a real service.
--------------------------------------------------------------------------- */
async function backend(ctx, getMode, log = []) {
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

async function open(browser, name, { deny, mode = () => "ok", log, tz, viewport } = {}) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1280, height: 900 }, ...(tz ? { timezoneId: tz } : {}) });
  await ctx.addInitScript(LISTEN);
  if (deny) await ctx.addInitScript(DENY[deny]);
  await backend(ctx, mode, log);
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
  await page.goto(`${BASE}/about`); await page.waitForTimeout(150);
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
  failures.push(...errors);
  await ctx.close();
}

async function backendDown(browser, B, how) {
  const name = `${B} backend-${how}`;
  const mode = how;
  const { ctx, page, errors } = await open(browser, name, { mode: () => mode });
  const wait = how === "silent" ? 16500 : 400;
  await page.goto(`${BASE}/`); await page.waitForTimeout(wait);
  check((await text(page, "#heatCount")).trim() === "", `${name}: the footer counter says nothing rather than a number`);
  await page.goto(`${BASE}/about`); await page.waitForTimeout(150);
  await page.click('[data-gd-flag="open"]');
  await page.fill("#gd-flag-note", "Words that must survive");
  await page.click(".gd-flag-send");
  await page.waitForTimeout(how === "silent" ? 16000 : 500);
  check(/did not send/.test(await text(page, ".gd-flag-toast")) &&
    (await page.$eval("#gd-flag-note", (t) => t.value)) === "Words that must survive" &&
    !(await page.$eval(".gd-flag-send", (b) => b.disabled)),
  `${name}: feedback says it did not send, keeps the words, and can be sent again`);
  if (how !== "silent") {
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

/* ---------------------------------------------------------------------------
   LEAVING BY ACCIDENT (v0.105.4). Answers are kept in memory only, so a
   refresh, the browser's Back button or a swipe back used to throw a whole
   assessment away with no warning, and the person was asked the violence,
   overdose and suicide questions again. Now the browser asks before the page
   is left while there are answers to lose, Back and Forward move between the
   screens of the assessment with every answer kept, and Leave quickly still
   leaves at once, asks nothing, and leaves no step of the assessment one Back
   press behind the neutral page. Run in English and in Spanish, by the
   screen's own id, so the wording is not what finds it. Nothing here reaches
   the real neutral site: the test answers for it with a blank page.
--------------------------------------------------------------------------- */
const BY_ID = new Map(ALL_ITEMS.map((i) => [i.id, i]));
const NEUTRAL = /^https:\/\/www\.google\.com\//;
const screenOf = (page) => page.evaluate(() => document.documentElement.dataset.heatItem || null);
/** What the screen shows as the answer: the chosen option, or the typed number. */
const shownAnswer = (page) => page.evaluate(() => {
  const r = document.querySelector('#app input[name="answer"]:checked');
  if (r) return r.value;
  const n = document.querySelector("#answer-input");
  return n ? n.value : null;
});
async function answerHere(page) {
  const id = await screenOf(page);
  const item = BY_ID.get(id);
  if (!item) return id;
  const want = SESSION[item.id];
  const episode = monthsAgo(SESSION.months_since_permanent_housing);
  if (item.responseType === "single_select") {
    const r = await page.$(`#app input[name="answer"][value="${want ?? item.options?.[0]?.value}"]`);
    if (r) await r.check();
  } else if (item.responseType === "multi_select") {
    const f = await page.$('#app input[name="answer"]'); if (f) await f.check();
  } else if (item.responseType === "integer_count") {
    await page.fill("#answer-input", String(want ?? 0));
  } else if (item.responseType === "year_month_approx") {
    await page.fill("#answer-input", String(Number(episode.slice(5, 7))));
    await page.fill("#answer-year", episode.slice(0, 4));
  }
  return id;
}
const pressNext = async (page) => { await page.click("#app form button.primary:not([disabled])"); await page.waitForTimeout(60); };
/** Wait until the tab's address matches, however many navigations it takes. */
const reach = async (page, re) => {
  for (let i = 0; i < 60 && !re.test(page.url()); i++) await page.waitForTimeout(100);
  await page.waitForLoadState("load").catch(() => {});
};
const traverse = async (page, n) => { await page.evaluate((k) => { history.go(k); }, n); await page.waitForTimeout(200); };

async function leaving(browser, B, lang) {
  const name = `${B} leaving-${lang}`;
  /* The Spanish run is at a phone's size, so everything here is also seen on
     the smallest screen, where a swipe back and a covered button are likeliest. */
  const { ctx, page, errors } = await open(browser, name, lang === "es" ? { viewport: { width: 390, height: 844 } } : {});
  await ctx.route("https://www.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html",
    body: "<!doctype html><title>neutral</title><h1>neutral</h1>" }));
  /* The browser's own "leave this page?" question. `stay` is what the person
     answers; every one that is asked is counted. */
  let asked = 0;
  let stay = true;
  page.on("dialog", (d) => {
    if (d.type() === "beforeunload") { asked++; return stay ? d.dismiss() : d.accept(); }
    return d.dismiss();
  });
  const tryReload = async () => { await page.evaluate(() => { setTimeout(() => location.reload(), 0); }); await page.waitForTimeout(500); };
  /** From the page before the assessment to the first question, in `lang`. */
  const start = async () => {
    await page.goto(`${BASE}/about`, { waitUntil: "load" });
    await page.goto(`${BASE}/assessment`, { waitUntil: "load" });
    await page.waitForSelector('#app input[name="mode"]');
    if (lang === "es") { await page.click('#langSeg label:has(input[value="es"])'); await page.waitForTimeout(150); }
    await page.check('#app input[name="mode"][value="assessor_administered"]');
  };
  const inLang = async () => (await page.evaluate(() => document.documentElement.dataset.lang)) === lang;

  /* A. Nothing to lose, nothing asked. */
  await start();
  check(lang === "en" || /Antes de empezar/.test(await text(page, "#app h1")), `${name}: the assessment is in the language chosen`);
  await tryReload();
  check(asked === 0 && (await screenOf(page)) === null, `${name}: a reload on the first screen asks nothing (asked ${asked})`);
  await page.waitForSelector('#app input[name="mode"]');
  await page.check('#app input[name="mode"][value="assessor_administered"]');
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);

  /* B. Five answers in, then everything a person does by accident. */
  const seq = [];
  const given = {};
  for (let i = 0; i < 5; i++) {
    const id = await answerHere(page);
    seq.push(id); given[id] = await shownAnswer(page);
    await pressNext(page);
  }
  const here = await screenOf(page);
  check(seq.every((id) => BY_ID.has(id)) && new Set(seq).size === 5 && BY_ID.has(here) && !seq.includes(here),
    `${name}: five questions answered, a sixth on the screen (${seq.join(", ")} then ${here})`);
  check(page.url() === `${BASE}/assessment`, `${name}: the address says /assessment on every step (${page.url()})`);
  const state = await page.evaluate(() => JSON.stringify(history.state));
  check(/^\{"gear":\{"boot":"[a-z0-9]+","id":\d+,"pos":\d+\}\}$/.test(state) && !seq.some((id) => state.includes(id)),
    `${name}: a history entry holds three small values and no answer or question id (${state})`);
  const stores = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.cookie]));
  check(!seq.some((id) => stores.includes(id)), `${name}: no question id is in any browser store`);

  await tryReload();
  check(asked === 1 && (await screenOf(page)) === here, `${name}: a reload with answers asks first, and staying keeps the screen (asked ${asked})`);

  await traverse(page, -1);
  check((await screenOf(page)) === seq[4] && (await shownAnswer(page)) === given[seq[4]] && await inLang(),
    `${name}: Back shows the question before, with its answer (${await screenOf(page)} = ${await shownAnswer(page)})`);
  check(asked === 1, `${name}: Back inside the assessment asks nothing`);
  await traverse(page, 1);
  check((await screenOf(page)) === here, `${name}: Forward comes back to the question after`);
  await traverse(page, -5);
  check((await screenOf(page)) === seq[0] && (await shownAnswer(page)) === given[seq[0]] && !(await page.$("#confirmask")),
    `${name}: Back five times is the first question, answer kept, nothing asked yet`);
  await traverse(page, -1);
  check((await screenOf(page)) === seq[0] && !!(await page.$("#confirmask")) && page.url() === `${BASE}/assessment`,
    `${name}: Back from the first question asks "Start over?" and erases nothing`);
  await page.click("#confirmask [data-confirm-cancel]"); await page.waitForTimeout(60);
  check(!(await page.$("#confirmask")) && (await shownAnswer(page)) === given[seq[0]], `${name}: "Keep the answers" keeps them`);
  await traverse(page, -1);
  check(asked === 2 && page.url() === `${BASE}/assessment` && (await screenOf(page)) === seq[0],
    `${name}: Back out of the assessment with answers asks first, and staying stays (asked ${asked}, ${page.url()})`);
  await traverse(page, 2);
  check((await screenOf(page)) === seq[1] && (await shownAnswer(page)) === given[seq[1]],
    `${name}: Forward twice is the second question, answer kept (${await screenOf(page)})`);
  await traverse(page, 4);
  check((await screenOf(page)) === here, `${name}: Forward to the end of the entries is the sixth question (${await screenOf(page)})`);

  /* C. To the finished page. */
  let done = false;
  for (let i = 0; i < 90 && !done; i++) {
    const id = await answerHere(page);
    if (id === "results") { done = true; break; }
    await page.click(id === "check-answers" ? "#app button.primary:not([disabled])" : "#app form button.primary:not([disabled])");
    await page.waitForTimeout(60);
  }
  check(done, `${name}: the assessment finishes`);
  await traverse(page, -1);
  check((await screenOf(page)) === "check-answers", `${name}: Back from the finished page is the answers, not the start (${await screenOf(page)})`);
  await traverse(page, 1);
  check((await screenOf(page)) === "results" && (await text(page, "#app")).length > 500, `${name}: Forward is the finished page again`);
  const before = asked;
  await tryReload();
  check(asked === before + 1 && (await screenOf(page)) === "results", `${name}: a reload on the finished page asks first (asked ${asked - before})`);

  /* D. Leave quickly: at once, nothing asked, no step left behind it. */
  const quiet = asked;
  await page.click(".quickexit");
  await reach(page, NEUTRAL);
  check(NEUTRAL.test(page.url()) && asked === quiet, `${name}: Leave quickly leaves at once and asks nothing (${page.url()}, asked ${asked - quiet})`);
  await page.goBack({ waitUntil: "load" }).catch(() => {});
  check(page.url() === `${BASE}/about`, `${name}: Back from the neutral page is the page before the assessment (${page.url()})`);
  await page.goForward({ waitUntil: "load" }).catch(() => {});
  await page.goForward({ waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(600);
  const fwd = page.url();
  const fwdScreen = NEUTRAL.test(fwd) ? null : await screenOf(page);
  const fwdBody = NEUTRAL.test(fwd) ? "" : await text(page, "#app");
  check(NEUTRAL.test(fwd) || (fwdScreen === null && !/in month \d+ without housing|sin vivienda/.test(fwdBody)),
    `${name}: Forward from the neutral page shows no answer and no finished page (${fwd}, screen ${fwdScreen})`);

  /* E. Escape twice, part way through. */
  await start();
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  for (let i = 0; i < 3; i++) { await answerHere(page); await pressNext(page); }
  const quiet2 = asked;
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  await reach(page, NEUTRAL);
  check(NEUTRAL.test(page.url()) && asked === quiet2, `${name}: Escape twice leaves at once and asks nothing (${page.url()})`);
  await page.goBack({ waitUntil: "load" }).catch(() => {});
  check(page.url() === `${BASE}/about`, `${name}: Back after Escape twice is the page before the assessment (${page.url()})`);

  /* F. Start over, then Back leaves the page as it always did. */
  await start();
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  for (let i = 0; i < 3; i++) { await answerHere(page); await pressNext(page); }
  await traverse(page, -4);
  check(!!(await page.$("#confirmask")), `${name}: Back to before the first question asks "Start over?" again`);
  await page.click("#confirmask button.secondary"); await page.waitForTimeout(300);
  check((await screenOf(page)) === null && !!(await page.$('#app input[name="mode"]')), `${name}: "Erase and start over" is the first screen`);
  const quiet3 = asked;
  await page.goBack({ waitUntil: "load" }).catch(() => {});
  check(page.url() === `${BASE}/about` && asked === quiet3, `${name}: Back after starting over leaves the page and asks nothing (${page.url()})`);

  /* G. A reload the person agrees to starts clean, and Back then leaves. */
  await start();
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  for (let i = 0; i < 3; i++) { await answerHere(page); await pressNext(page); }
  stay = false;
  const quiet4 = asked;
  await tryReload();
  await page.waitForSelector('#app input[name="mode"]');
  await page.waitForTimeout(300);
  check(asked === quiet4 + 1 && (await screenOf(page)) === null, `${name}: agreeing to the reload starts at the first screen`);
  await page.goBack({ waitUntil: "load" }).catch(() => {});
  check(page.url() === `${BASE}/about`, `${name}: Back after that reload leaves the page (${page.url()})`);

  /* H. A phone link and the samples ask nothing. */
  stay = true;
  await start();
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  for (let i = 0; i < 2; i++) { await answerHere(page); await pressNext(page); }
  const quiet5 = asked;
  await page.evaluate(() => {
    const a = document.createElement("a"); a.href = "tel:911"; a.id = "probe-tel"; a.textContent = "911";
    document.querySelector("#app").append(a);
  });
  await page.click("#probe-tel").catch(() => {});
  await page.waitForTimeout(400);
  check(asked === quiet5 && BY_ID.has(await screenOf(page)), `${name}: a phone link asks nothing and the question stays (asked ${asked - quiet5})`);
  stay = false;
  await page.goto(`${BASE}/assessment#sample`, { waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(300);
  const quiet6 = asked;
  await tryReload();
  check(asked === quiet6 && /^#sample/.test(new URL(page.url()).hash) && (await text(page, "#app")).length > 500,
    `${name}: a reload on a sample asks nothing (asked ${asked - quiet6}, screen ${await screenOf(page)}, ${page.url()})`);

  /* I. With the Feedback dialog open, one press on Leave quickly still leaves.
     The dialog's backdrop used to sit on top of the button, so a press closed
     the dialog and the person was still on the page. */
  stay = true;
  await start();
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  for (let i = 0; i < 2; i++) { await answerHere(page); await pressNext(page); }
  await page.click('[data-gd-flag="open"]');
  await page.waitForSelector(".gd-flag-wrap:not([hidden]) .gd-flag-panel");
  const spot = await page.evaluate(() => {
    const b = document.querySelector(".quickexit").getBoundingClientRect();
    const x = b.left + b.width / 2, y = b.top + b.height / 2;
    const e = document.elementFromPoint(x, y);
    const panel = document.querySelector(".gd-flag-panel").getBoundingClientRect();
    return { x, y, onTop: !!(e && e.closest(".quickexit")), clearOfPanel: b.top >= panel.bottom || b.left >= panel.right };
  });
  check(spot.onTop, `${name}: Leave quickly is on top of the open Feedback dialog`);
  check(spot.clearOfPanel, `${name}: and it covers none of the dialog's own box`);
  const quiet7 = asked;
  await page.mouse.click(spot.x, spot.y);
  await reach(page, NEUTRAL);
  check(NEUTRAL.test(page.url()) && asked === quiet7, `${name}: one press leaves with the Feedback dialog open (${page.url()})`);

  failures.push(...errors);
  await ctx.close();
}

/* ---------------------------------------------------------------------------
   A THUMB NEVER SAYS WHAT SOMEBODY ANSWERED (v0.105.4). The thumbs under a
   question send which question it was. A question that is only asked after a
   certain answer gives that answer away by its name alone: the question about
   help leaving is asked only of someone who said a person is hurting them.
   So on those questions the thumb says "a follow-up question" and no more,
   and on a question everybody is asked it still names the question, which is
   the whole use of it.
--------------------------------------------------------------------------- */
async function thumbs(browser, B) {
  const name = `${B} thumbs`;
  const log = [];
  const { ctx, page, errors } = await open(browser, name, { log });
  const everyone = new Set(INSTRUMENT.core.filter((i) => i.askWhen === undefined).map((i) => i.id));
  const gated = ALL_ITEMS.map((i) => i.id).filter((id) => !everyone.has(id));
  const sent = () => log.filter((p) => p.path === PATH("feedback")).map((p) => p.body);
  const thumb = async () => {
    await page.click("#app .raterow .ratebtn >> nth=1");
    await page.waitForFunction(() => !document.querySelector("#app .raterow .ratebtn"));
    await page.waitForTimeout(100);
  };
  await page.goto(`${BASE}/assessment`, { waitUntil: "load" });
  await page.waitForSelector('#app input[name="mode"]');
  await page.check('#app input[name="mode"][value="assessor_administered"]');
  await page.click("#app button.primary:not([disabled])"); await page.waitForTimeout(60);
  const first = await screenOf(page);
  await thumb();
  check(everyone.has(first) && sent().length === 1 && sent()[0].includes(`#item=${first}`),
    `${name}: on a question everybody is asked, the thumb names the question (${first})`);
  /* Say "yes, someone is hurting me", which opens the questions only a person
     who said so is asked, and press the thumb on every one of them. */
  let pressed = 0;
  const seenGated = [];
  for (let i = 0; i < 12; i++) {
    const id = await screenOf(page);
    if (!BY_ID.has(id)) break;
    if (id === "safety_fleeing_violence") await page.check('#app input[name="answer"][value="yes"]');
    else await answerHere(page);
    if (gated.includes(id)) { seenGated.push(id); await thumb(); pressed++; }
    await pressNext(page);
  }
  const bodies = sent().slice(1);
  check(pressed >= 1 && bodies.length === pressed, `${name}: reached ${pressed} question(s) asked only after an answer (${seenGated.join(", ")}), one rating sent for each`);
  const leaked = gated.filter((id) => bodies.some((b) => b.includes(id)));
  check(leaked.length === 0, `${name}: no rating names a question that is asked only after an answer (named: ${leaked.join(", ") || "none"})`);
  check(bodies.every((b) => /"page_url":"\/assessment"/.test(b) && /thumbs down/.test(b)),
    `${name}: those ratings still say up or down, and the page`);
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
    leaving(browser, B, "en"),
    leaving(browser, B, "es"),
    thumbs(browser, B)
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
  "backend refused / 500 / silent, offline mid-assessment and at the end, a month-end evening clock, " +
  "leaving by accident in English and Spanish, what a thumb sends)");
