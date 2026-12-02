#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE LANGUAGE SWITCH NEVER OFFERS A LANGUAGE THE PAGE DOES NOT HAVE.
   Blocking. (2026-09-04, v0.69.1.)

   WHY THIS EXISTS. The language control is shared chrome on all eight pages,
   and Spanish covers the assessment and the participant page. So for as long
   as the control offered EN and ES everywhere, choosing ES on Home,
   Governance, Questions, Evidence, Register, the HUD alignment page or the
   changelog left every sentence in English with Spanish showing as the chosen
   option. Nothing failed, nothing was logged, and the reader was left with a
   site that looked broken. The owner's words for it: worse than bad Spanish.

   Every gate that watched this control read SOURCE. Source is where the
   defect was invisible, because the markup was correct and identical on all
   eight pages, which is exactly what the coherence gate asks of it. The
   decision is made at runtime, so it has to be measured at runtime.

   WHAT IT MEASURES, in a real browser, on the built site:

     1. On every page WITHOUT Spanish content, no ES option is offered at all,
        English is what shows as chosen, and IN THE SAME SEGMENT, where the ES
        radio stood, there is an ES-shaped LINK to the assessment: the same
        mark, the same "ES", marked lang="es", named in Spanish, with an arrow
        saying it goes somewhere. A link is not a dead choice. It has to be
        INSIDE the control and the same box as the option beside it, because a
        pointer parked below a row of buttons is the stray sentence this
        replaced (v0.73.0).
     2. Following that link lands on the assessment ALREADY in Spanish, and
        the language does not stay behind in the address. Following it writes
        NOTHING: a navigation link is not a preference (see 6).
     3. The assessment's FIRST PAINT is in the language chosen in this visit.
        Not "ends up in", first paint: a mutation observer installed before any
        script runs records the first heading the app ever draws, so an English
        intro replaced a moment later fails here. That flicker is read as a
        fault.
     4. The same, on a deployment built from configs/example-community (the
        made-up demo community), which offers Spanish for the assessment.
     5. The control still works where Spanish exists: both options offered,
        and the negative case proves the observer is not passing vacuously
        (with no preference stored, the first paint is the English heading).

   ADDED 2026-09-08, v0.79.0, for the bug that shipped past every line above.

     6. ONE CLICK ON A NAVIGATION LINK IS NOT A PREFERENCE. The ES link used
        to write heat.gaitherdyn:lang="es" to localStorage as it was followed,
        so a single click set the reader's language permanently and every
        later visit to a clean /assessment came up in Spanish, from an address
        with no query string, with nothing on the page to explain it. The
        owner hit it: "I just clicked on assessment and it took me to the
        spanish part?" This gate now clicks the link and reads BOTH stores.
     7. A LANGUAGE DOES NOT OUTLIVE THE VISIT. HEAT runs on the shared
        computer in a housing help office. So: a stale localStorage language
        does not put the assessment into Spanish and is deleted on load; a
        language chosen in this visit survives a reload; a NEW browser context
        opens the same clean address in English.
     8. A PAGE NEVER TRAPS A READER IN A LANGUAGE THEY CANNOT READ. Whenever
        the assessment is Spanish, an ENGLISH escape is on the screen without
        scrolling, at 1440 and at 390, and one click on it restores English
        and clears the stored language. Its text is asserted to be English,
        because an escape a trapped reader has to translate is not an escape.

   WHAT IT CANNOT DO. It proves what these pages do in one headless Chromium.
   It says nothing about whether the Spanish is GOOD; that is a certified
   review and a cognitive test, it has not happened, and the assessment intro
   says so on the screen.

   HOW TO RUN:  npm run build:app && node assurance/language-switch.mjs
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..");
const PORT = Number(process.env.LANG_PORT || 8903);

/** The heading the assessment intro draws first, in each language. */
const INTRO = { en: "Before you start", es: "Antes de empezar" };
/** Every route whose LANGUAGE CONTROL points at the assessment rather than at
    itself. Six of the eight have no Spanish at all. /revision is the exception
    that proves the rule and is here on purpose: its own prose is Spanish, but
    the thing it reviews is the assessment's Spanish, so the control still has
    exactly one honest destination and the ES link still goes there. A control
    that offered to "switch" a bilingual comparison page into one language
    would be offering to remove half of what the page is for. */
const REFERENCE = ["/", "/governance", "/questions", "/evidence", "/register", "/crosswalk",
  "/changelog", "/revision", "/study", "/hmis", "/adopt"];

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".json": "application/json" };

/* Cloudflare Pages serves /governance from governance.html. This resolves the
   same way or the gate measures a 404 and calls the site honest. */
function serve(root, port) {
  const server = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p === "/") p = "/index.html";
    let f = join(root, p);
    if (!existsSync(f) && existsSync(f + ".html")) f += ".html";
    if (!existsSync(f)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": MIME[extname(f)] || "application/octet-stream" });
    res.end(readFileSync(f));
  });
  return new Promise((r) => server.listen(port, () => r(server)));
}

const problems = [];
const fail = (where, what) => problems.push(`${where}: ${what}`);

/* The recorder. Installed BEFORE any page script, so the first thing the app
   ever draws into #app is what it captures. Reading the DOM afterwards cannot
   tell a page that was always Spanish from one that was English first. */
const RECORDER = (seed) => {
  try {
    if (seed) sessionStorage.setItem("heat.gaitherdyn:lang", seed);
    else sessionStorage.removeItem("heat.gaitherdyn:lang");
  } catch (_) { /* a preference that cannot be stored is not this gate's subject */ }
  window.__firstPaint = null;
  const capture = () => {
    const app = document.getElementById("app");
    if (!app || window.__firstPaint) return false;
    const h = app.querySelector("h1");
    if (!h || !(h.textContent || "").trim()) return false;
    window.__firstPaint = {
      heading: h.textContent.trim(),
      documentLang: document.documentElement.lang || "",
      dataLang: document.documentElement.dataset.lang || ""
    };
    return true;
  };
  const obs = new MutationObserver(() => { if (capture()) obs.disconnect(); });
  const start = () => {
    const app = document.getElementById("app");
    if (app && !capture()) obs.observe(app, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
};

/* THE BROWSER THAT UPGRADED. Everyone who ever clicked the ES link is
   carrying heat.gaitherdyn:lang in localStorage, the owner included. This
   seeds exactly that state, runs before any page script, and the assertions
   below are that it changes nothing and does not survive the load. */
const STALE = (value) => {
  try { localStorage.setItem("heat.gaitherdyn:lang", value); } catch (_) { /* not this gate's subject */ }
  window.__firstPaint = null;
  const capture = () => {
    const app = document.getElementById("app");
    if (!app || window.__firstPaint) return false;
    const h = app.querySelector("h1");
    if (!h || !(h.textContent || "").trim()) return false;
    window.__firstPaint = { heading: h.textContent.trim(), documentLang: document.documentElement.lang || "" };
    return true;
  };
  const obs = new MutationObserver(() => { if (capture()) obs.disconnect(); });
  const start = () => {
    const app = document.getElementById("app");
    if (app && !capture()) obs.observe(app, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
};

/** Both shelves, read from the page rather than from the harness. */
const SHELVES = () => {
  const read = (s) => { try { return s.getItem("heat.gaitherdyn:lang"); } catch (_) { return "unreadable"; } };
  return { device: read(localStorage), visit: read(sessionStorage) };
};

/** The English escape, measured rather than read off the markup: it has to be
    ON the screen without scrolling and its words have to be English. */
const ESCAPE = () => {
  const b = document.getElementById("lang-escape");
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return {
    text: (b.textContent || "").trim(),
    lang: (b.closest("[lang]") || {}).getAttribute ? b.closest("[lang]").getAttribute("lang") : null,
    tag: b.tagName,
    aboveTheFold: r.top >= 0 && r.bottom <= window.innerHeight,
    top: Math.round(r.top),
    height: Math.round(r.height),
    visible: r.width > 0 && r.height > 0
  };
};

/** What the header control is offering, right now, on this page. */
const CONTROL = () => {
  const seg = document.getElementById("langSeg");
  const link = document.getElementById("lang-elsewhere");
  return {
    options: seg ? [...seg.querySelectorAll("input")].map((i) => ({
      value: i.value, checked: i.checked, disabled: i.disabled
    })) : null,
    link: link ? {
      href: link.getAttribute("href"),
      lang: link.getAttribute("lang"),
      name: link.getAttribute("aria-label") || "",
      text: (link.textContent || "").trim(),
      tag: link.tagName,
      /* Geometry, measured rather than read off the markup: the link has to
         sit inside the segmented control and be the same box as the EN option
         beside it, or it is a stray thing near a control again. */
      inSeg: !!(seg && seg.contains(link)),
      height: Math.round(link.getBoundingClientRect().height),
      segHeight: seg ? Math.round(seg.getBoundingClientRect().height) : 0,
      hasMark: !!link.querySelector("svg")
    } : null
  };
};

async function firstPaint(context, url, seed) {
  const page = await context.newPage();
  await page.addInitScript(RECORDER, seed);
  await page.goto(url, { waitUntil: "load" });
  await page.waitForFunction(() => window.__firstPaint !== null, null, { timeout: 15000 })
    .catch(() => { /* reported by the caller as a missing paint */ });
  const seen = await page.evaluate(() => window.__firstPaint);
  const href = page.url();
  return { page, seen, href };
}

// ---------------------------------------------------------------------------
const browser = await chromium.launch();

/* ---- 1..3, 5: the public build, which offers Spanish for the assessment --- */
{
  const server = await serve(join(ROOT, "apps", "web"), PORT);
  const BASE = `http://127.0.0.1:${PORT}`;
  const context = await browser.newContext();

  for (const route of REFERENCE) {
    const page = await context.newPage();
    await page.addInitScript(RECORDER, "es");   // the worst case: Spanish is stored
    await page.goto(BASE + route, { waitUntil: "load" });
    const c = await page.evaluate(CONTROL);
    const where = `public ${route}`;
    if (!c.options) { fail(where, "no language control on the page at all"); await page.close(); continue; }
    const offered = c.options.map((o) => o.value);
    if (offered.includes("es")) {
      fail(where, `offers ES on a page with no Spanish content (options: ${offered.join(", ")}). ` +
        "A choice that changes nothing reads as a broken site.");
    }
    if (!c.options.some((o) => o.value === "en" && o.checked)) {
      fail(where, "English is not shown as the chosen option, so the control shows nothing chosen");
    }
    if (!c.link) fail(where, "no ES link where the ES option would be");
    else {
      if (c.link.tag !== "A") fail(where, `the second item is a <${c.link.tag.toLowerCase()}>, not a link`);
      if (!c.link.inSeg) fail(where, "the ES link is not inside the language control, so it reads as a stray line beside it");
      if (c.link.href !== "/assessment?lang=es") fail(where, `the pointer goes to "${c.link.href}", not /assessment?lang=es`);
      if (c.link.lang !== "es") fail(where, "the ES link is not marked lang=\"es\", so its Spanish name is read with English phonemes");
      if (!/español/i.test(c.link.name)) fail(where, `the link is not named in Spanish: "${c.link.name}"`);
      if (c.link.text.replace(/[\u2192\s]/g, "") !== "ES") fail(where, `the visible label is "${c.link.text}", not ES with an arrow`);
      if (!c.link.hasMark) fail(where, "the ES link carries no globe mark, so it does not match the option beside it");
      if (c.link.height < 40) fail(where, `the ES link is ${c.link.height}px tall; the target has to stay pressable`);
      if (Math.abs(c.link.height - c.link.segHeight) > 2) {
        fail(where, `the ES link is ${c.link.height}px inside a ${c.link.segHeight}px control, so the two items are not the same box`);
      }
    }
    await page.close();
  }

  /* 6. THE CLICK ITSELF, measured on the page it happens on. The navigation
     is cancelled on purpose: this is about what the CLICK writes, and the
     answer has to be nothing, on either shelf. Until v0.79.0 it wrote
     localStorage heat.gaitherdyn:lang="es" and the reader had a permanent
     language they never asked for. */
  {
    const page = await context.newPage();
    await page.addInitScript(RECORDER, null);
    await page.goto(BASE + "/", { waitUntil: "load" });
    const where = "public / ES link click";
    const after = await page.evaluate(() => {
      const link = document.getElementById("lang-elsewhere");
      if (!link) return null;
      const stop = (e) => e.preventDefault();
      document.addEventListener("click", stop, true);
      link.click();
      document.removeEventListener("click", stop, true);
      const read = (s) => { try { return s.getItem("heat.gaitherdyn:lang"); } catch (_) { return "unreadable"; } };
      return { device: read(localStorage), visit: read(sessionStorage) };
    });
    if (!after) fail(where, "there is no pointer to click");
    else {
      if (after.device !== null) {
        fail(where, `clicking a NAVIGATION LINK wrote a permanent language (localStorage = "${after.device}"). ` +
          "One click then reopened every future visit in Spanish from a clean address.");
      }
      if (after.visit !== null) fail(where, `clicking a navigation link wrote a language for the visit (sessionStorage = "${after.visit}")`);
    }
    await page.close();
  }

  /* 2. Following the pointer. No preference stored, so ONLY the link can make
     this Spanish. */
  {
    const page = await context.newPage();
    await page.addInitScript(RECORDER, null);
    await page.goto(BASE + "/", { waitUntil: "load" });
    const where = "public pointer from /";
    /* Checked rather than clicked blind. A missing pointer is a finding to
       report beside the others, not a thirty-second timeout that throws away
       every finding collected so far. */
    const hasLink = await page.evaluate(() => !!document.getElementById("lang-elsewhere"));
    if (!hasLink) fail(where, "there is no pointer to follow");
    else {
      await Promise.all([
        page.waitForURL(/\/assessment/, { timeout: 15000 }).catch(() => {}),
        page.click("#lang-elsewhere", { timeout: 15000 })
      ]);
      await page.waitForFunction(() => window.__firstPaint !== null, null, { timeout: 15000 }).catch(() => {});
      const seen = await page.evaluate(() => window.__firstPaint);
      if (!seen) fail(where, "the assessment never drew a heading");
      else if (seen.heading !== INTRO.es) fail(where, `landed on "${seen.heading}", not the Spanish intro "${INTRO.es}"`);
      if (page.url().includes("lang=")) fail(where, `the language stayed in the address: ${page.url()}`);
    }
    await page.close();
  }

  /* 3. First paint in the stored language, and the negative case beside it so
     a green run is not a run that measured nothing. */
  for (const [seed, want] of [["es", INTRO.es], [null, INTRO.en]]) {
    const { page, seen } = await firstPaint(context, BASE + "/assessment", seed);
    const where = `public /assessment stored=${seed ?? "nothing"}`;
    if (!seen) fail(where, "the assessment never drew a heading");
    else {
      if (seen.heading !== want) {
        fail(where, `the FIRST heading drawn was "${seen.heading}", not "${want}". ` +
          "An English intro replaced a moment later is the flicker that reads as a fault.");
      }
      if (seed === "es" && seen.documentLang !== "es") {
        fail(where, `the document was lang="${seen.documentLang}" at first paint`);
      }
    }
    await page.close();
  }

  /* The pointer's own route, entered directly. */
  {
    const { page, seen, href } = await firstPaint(context, BASE + "/assessment?lang=es", null);
    const where = "public /assessment?lang=es";
    if (!seen) fail(where, "the assessment never drew a heading");
    else if (seen.heading !== INTRO.es) fail(where, `the first heading drawn was "${seen.heading}", not "${INTRO.es}"`);
    if (href.includes("lang=")) fail(where, `the language stayed in the address: ${href}`);
    await page.close();
  }

  /* 5. Where Spanish exists, the switch is a switch. */
  {
    const page = await context.newPage();
    await page.addInitScript(RECORDER, "es");
    await page.goto(BASE + "/assessment", { waitUntil: "load" });
    const c = await page.evaluate(CONTROL);
    const where = "public /assessment control";
    const offered = (c.options || []).map((o) => o.value);
    if (offered.join(",") !== "en,es") fail(where, `offers ${offered.join(", ") || "nothing"}; the assessment has Spanish and must offer it`);
    if (c.options && c.options.some((o) => o.value === "es" && o.disabled)) fail(where, "ES is disabled on a deployment that offers it");
    if (c.link) fail(where, `a pointer to somewhere else is drawn on the page that HAS the Spanish: "${c.link.name}"`);
    await page.close();
  }

  /* 7. A LANGUAGE DOES NOT OUTLIVE THE VISIT. Three loads, three claims. */
  {
    const where = "public /assessment lifetime";

    /* 7a. The browser that upgraded. A stale localStorage language, exactly as
       every reader who ever clicked the ES link is carrying it, must not put
       this page into Spanish, and must not still be there afterwards. */
    {
      const page = await context.newPage();
      await page.addInitScript(STALE, "es");
      await page.goto(BASE + "/assessment", { waitUntil: "load" });
      await page.waitForFunction(() => window.__firstPaint !== null, null, { timeout: 15000 }).catch(() => {});
      const seen = await page.evaluate(() => window.__firstPaint);
      const shelves = await page.evaluate(SHELVES);
      if (!seen) fail(where + " (stale device key)", "the assessment never drew a heading");
      else if (seen.heading !== INTRO.en) {
        fail(where + " (stale device key)", `the first heading drawn was "${seen.heading}", not "${INTRO.en}". ` +
          "A language written on some earlier day still decides what this reader sees.");
      }
      if (shelves.device !== null) fail(where + " (stale device key)", `the old key survived the load: localStorage = "${shelves.device}"`);
      if (shelves.visit !== null) fail(where + " (stale device key)", `the old key was MOVED rather than deleted: sessionStorage = "${shelves.visit}"`);
      await page.close();
    }

    /* 7b. A real choice is honoured for the whole visit, reload included. */
    {
      const page = await context.newPage();
      await page.goto(BASE + "/assessment", { waitUntil: "load" });
      await page.click('#langSeg input[value="es"]', { timeout: 15000 }).catch(() => {});
      await page.waitForFunction((h) => {
        const el = document.querySelector("#app h1");
        return !!el && el.textContent.trim() === h;
      }, INTRO.es, { timeout: 15000 }).catch(() => {});
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => {
        const el = document.querySelector("#app h1");
        return { heading: el ? el.textContent.trim() : "", lang: document.documentElement.lang };
      });
      if (after.heading !== INTRO.es) {
        fail(where + " (chosen, then reloaded)", `the reload drew "${after.heading}", not "${INTRO.es}". ` +
          "Somebody who asked for Spanish and reloaded has not withdrawn the request.");
      }
      await page.close();
    }

    /* 7c. A NEW visit. Same clean address, a browser context that inherits
       nothing, which is the shared computer in a housing help office. */
    {
      const fresh = await browser.newContext();
      const page = await fresh.newPage();
      await page.goto(BASE + "/assessment", { waitUntil: "load" });
      await page.waitForTimeout(400);
      const heading = await page.evaluate(() => {
        const el = document.querySelector("#app h1");
        return el ? el.textContent.trim() : "";
      });
      if (heading !== INTRO.en) {
        fail(where + " (a new visit)", `a fresh session opened /assessment as "${heading}", not "${INTRO.en}". ` +
          "The next person at a shared keyboard inherited the last person's language.");
      }
      await page.close();
      await fresh.close();
    }
  }

  /* 8. THE ENGLISH WAY OUT. Measured at both widths, because an escape that
     is above the fold on a laptop and below it on a phone is not an escape
     for the person most likely to be on the phone. */
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const where = `public /assessment escape at ${w}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    await page.addInitScript(RECORDER, "es");
    await page.goto(BASE + "/assessment", { waitUntil: "load" });
    await page.waitForTimeout(400);
    const esc = await page.evaluate(ESCAPE);
    if (!esc) {
      fail(where, "the assessment is Spanish and there is no English way out of it. " +
        "A reader who cannot read this page has nothing on it they can act on.");
    } else {
      if (!esc.visible) fail(where, "the escape is in the DOM with no box, so nobody can see or press it");
      if (!esc.aboveTheFold) fail(where, `the escape is at y=${esc.top} in a ${h}px viewport, so it has to be scrolled for`);
      /* ITS WORDS ARE ENGLISH. The entire point: a person who cannot read
         Spanish must not have to read Spanish to leave. */
      if (!/^[\x20-\x7E]+$/.test(esc.text)) fail(where, `the escape reads "${esc.text}", which is not plain English`);
      if (!/english/i.test(esc.text)) fail(where, `the escape reads "${esc.text}" and never says the word English`);
      if (esc.lang !== "en") fail(where, `the escape is not marked lang="en" (got ${JSON.stringify(esc.lang)}), so a Spanish synthesizer reads English words with Spanish phonemes`);
      if (esc.tag !== "BUTTON" && esc.tag !== "A") fail(where, `the escape is a <${esc.tag.toLowerCase()}>, which is not something a keyboard can press`);

      /* ONE CLICK. English on the screen, and the language forgotten rather
         than replaced with a choice the reader never made. */
      await page.click("#lang-escape", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(400);
      const after = await page.evaluate(() => {
        const el = document.querySelector("#app h1");
        return { heading: el ? el.textContent.trim() : "", lang: document.documentElement.lang };
      });
      const shelves = await page.evaluate(SHELVES);
      if (after.heading !== INTRO.en) fail(where, `one click left the page on "${after.heading}", not "${INTRO.en}"`);
      if (after.lang !== "en") fail(where, `the document is still lang="${after.lang}" after the escape`);
      if (shelves.visit !== null) fail(where, `the escape stored "${shelves.visit}" instead of forgetting the language`);
      if (shelves.device !== null) fail(where, `the escape wrote to the device shelf: "${shelves.device}"`);

      /* THE MIRROR CASE. A Spanish reader is not stranded in English either:
         the ES radio is on this page, and one press is all it takes. */
      await page.click('#langSeg input[value="es"]', { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(400);
      const back = await page.evaluate(() => {
        const el = document.querySelector("#app h1");
        return el ? el.textContent.trim() : "";
      });
      if (back !== INTRO.es) fail(where, `a Spanish reader could not get back in one click: the page reads "${back}"`);
    }
    await page.close();
    await ctx.close();
  }

  await context.close();
  server.close();
}

/* ---- 4: a community-configured deployment (the demo community) ---------- */
{
  execFileSync("node", ["tools/build-deployment.mjs", "example-community"], { cwd: ROOT, stdio: "inherit" });
  const server = await serve(join(ROOT, "dist", "example-community"), PORT + 1);
  const BASE = `http://127.0.0.1:${PORT + 1}`;
  const context = await browser.newContext();

  const { page, seen } = await firstPaint(context, BASE + "/assessment", "es");
  const where = "community /assessment";
  if (!seen) fail(where, "the assessment never drew a heading");
  else if (seen.heading !== INTRO.es) {
    fail(where, `the first heading drawn was "${seen.heading}", not "${INTRO.es}". ` +
      "Spanish is enabled for this deployment from v0.69.1.");
  }
  const c = await page.evaluate(CONTROL);
  if (!(c.options || []).some((o) => o.value === "es" && !o.disabled)) {
    fail(where, "ES is not offered, or is disabled, on a deployment whose participantLanguages include it");
  }
  await page.close();

  /* The same three v0.79.0 claims on the configured build, because a
     deployment is where a real person meets this. */
  {
    const where = "community /assessment";
    const p1 = await context.newPage();
    await p1.addInitScript(STALE, "es");
    await p1.goto(BASE + "/assessment", { waitUntil: "load" });
    await p1.waitForFunction(() => window.__firstPaint !== null, null, { timeout: 15000 }).catch(() => {});
    const seen1 = await p1.evaluate(() => window.__firstPaint);
    const shelves1 = await p1.evaluate(SHELVES);
    if (!seen1 || seen1.heading !== INTRO.en) {
      fail(where + " (stale device key)", `the first heading drawn was "${seen1 ? seen1.heading : "nothing"}", not "${INTRO.en}"`);
    }
    if (shelves1.device !== null) fail(where + " (stale device key)", `the old key survived the load: "${shelves1.device}"`);
    await p1.close();

    const p2 = await context.newPage();
    await p2.addInitScript(RECORDER, "es");
    await p2.goto(BASE + "/assessment", { waitUntil: "load" });
    await p2.waitForTimeout(400);
    const esc = await p2.evaluate(ESCAPE);
    if (!esc) fail(where, "the assessment is Spanish and there is no English way out of it");
    else {
      if (!esc.aboveTheFold) fail(where, `the escape is at y=${esc.top}, so it has to be scrolled for`);
      if (!/english/i.test(esc.text)) fail(where, `the escape reads "${esc.text}" and never says the word English`);
      await p2.click("#lang-escape", { timeout: 15000 }).catch(() => {});
      await p2.waitForTimeout(400);
      const after = await p2.evaluate(() => {
        const el = document.querySelector("#app h1");
        return el ? el.textContent.trim() : "";
      });
      if (after !== INTRO.en) fail(where, `one click left the page on "${after}", not "${INTRO.en}"`);
    }
    await p2.close();

    const fresh = await browser.newContext();
    const p3 = await fresh.newPage();
    await p3.goto(BASE + "/assessment", { waitUntil: "load" });
    await p3.waitForTimeout(400);
    const heading3 = await p3.evaluate(() => {
      const el = document.querySelector("#app h1");
      return el ? el.textContent.trim() : "";
    });
    if (heading3 !== INTRO.en) fail(where + " (a new visit)", `a fresh session opened as "${heading3}", not "${INTRO.en}"`);
    await p3.close();
    await fresh.close();
  }

  /* And the reference pages of that build behave like every other build. */
  for (const route of ["/", "/governance"]) {
    const p = await context.newPage();
    await p.addInitScript(RECORDER, "es");
    await p.goto(BASE + route, { waitUntil: "load" });
    const cc = await p.evaluate(CONTROL);
    if ((cc.options || []).some((o) => o.value === "es")) fail(`community ${route}`, "offers ES on a page with no Spanish content");
    if (!cc.link) fail(`community ${route}`, "no ES link where the ES option would be");
    else if (!cc.link.inSeg) fail(`community ${route}`, "the ES link is not inside the language control");
    await p.close();
  }

  await context.close();
  server.close();
}

/* ---- 9: THE SAME PAGE IS THE SAME PAGE IN BOTH LANGUAGES ------------------
   Added 2026-09-17 for a defect that shipped past every check above, because
   every check above asks about the language CONTROL and this is about what
   the page does afterwards.

   glossary.js wraps a known term in prose and makes it tappable. It shows
   each explanation once per container, and until now it decided "once" by
   comparing the DEFINITION TEXT it was about to show. That identity is
   language-dependent: "transitional housing" and "th" carry byte-identical
   ENGLISH definitions, so English wrapped the spelled-out term and skipped
   the acronym, while their SPANISH definitions are two different sentences,
   so Spanish wrapped both. The Spanish result page therefore carried a
   tappable "TH" that the English one did not, in the same heading, two
   characters wide. The accessibility gate caught it as a 23.69px tap target
   on es:sample-youth and es:sample-veteran, which is a symptom; a reader
   being handed a structurally different page because of which language they
   read is the defect.

   So this measures the invariant directly: the same route explains the same
   SET of terms in both languages. It says nothing about the words inside the
   panel, which SHOULD differ, and it compares case-insensitively without
   regard to order, because the prose itself differs: the Spanish intro says
   "Vivienda de apoyo permanente" where the English says "permanent supportive
   housing", so the occurrence a term is claimed at is legitimately a
   different one, sometimes capitalised differently. Which term is explained
   is the invariant; where it happens to sit in the sentence is not. */
{
  const server = await serve(join(ROOT, "apps", "web"), PORT);
  const BASE = `http://127.0.0.1:${PORT}`;
  const ROUTES = ["/assessment#sample=chronic", "/assessment#sample=family",
    "/assessment#sample=youth", "/assessment#sample=veteran"];
  const TERMS_ON_PAGE = () =>
    [...document.querySelectorAll("button.gloss")].map((b) => (b.textContent || "").trim());

  for (const route of ROUTES) {
    const seen = {};
    for (const lang of ["en", "es"]) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript((l) => {
        try { sessionStorage.setItem("heat.gaitherdyn:lang", l); } catch (_) { /* private mode */ }
      }, lang);
      const page = await ctx.newPage();
      await page.goto(BASE + route, { waitUntil: "load" });
      await page.waitForTimeout(1200);
      seen[lang] = await page.evaluate(TERMS_ON_PAGE);
      await page.close();
      await ctx.close();
    }
    const norm = (list) => [...new Set(list.map((t) => t.toLowerCase()))].sort();
    const en = norm(seen.en), es = norm(seen.es);
    if (en.join("|") !== es.join("|")) {
      const only = (a, b) => a.filter((t) => !b.includes(t));
      fail(`glossary parity ${route}`,
        `the two languages explain different terms. Only in EN: [${only(en, es).join(", ") || "none"}]; ` +
        `only in ES: [${only(es, en).join(", ") || "none"}]. ` +
        "A reader must not get a different page because of the language they read.");
    }
    if (seen.en.length === 0) {
      fail(`glossary parity ${route}`, "no glossary terms wrapped at all, so this check proved nothing");
    }
  }
  server.close();
}

await browser.close();

if (problems.length) {
  console.error(`language-switch: ${problems.length} problem(s)\n`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log(
  `language-switch check passed: ${REFERENCE.length} reference routes carry an ES-shaped LINK inside the control ` +
  "rather than a dead choice, the link lands in Spanish and writes nothing, ?lang= is honoured on the assessment only, " +
  "a stale device language is deleted on load and never read, a chosen language survives a reload and no new visit, " +
  "an English escape sits above the fold at 1440 and 390 and restores English in one click, on both builds, " +
  "and the four sample results wrap the same glossary terms in English and in Spanish"
);
