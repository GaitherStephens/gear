#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   PRINT SAFETY: nothing that reveals a survivor prints, in ANY view, and
   nothing that reveals a survivor leaves in the download unless a worker asks
   for it in as many words. Blocking. (2026-09-04, external review
   verification.)

   WHY THIS FILE EXISTS AT ALL. HEAT stores nothing, so the PRINTOUT is the
   only artifact a session can leave behind, and it is the artifact a person
   someone is fleeing can find in a bag, on a desk, or in a file a household
   member requests. VAWA 2013 and 2022 confidentiality is about not exposing a
   survivor, and every previous attempt to honour that here was a claim in a
   code comment rather than a measurement:

     v0.63.0  the participant view was given a noprint class on the safety
              paragraph, and the worker view was left printing all of it on
              the reasoning that a case record is not a carried document. That
              is a claim about a filing cabinet, not about a sheet of paper.
     v0.68.0  the HUD-category drawer was given noprint on its BODY. The
              verdict chip lives on the drawer's SUMMARY, so a worker's
              printout still said "Which homeless definition applies:
              Category 4 (safety-related)" with the chip beside it, and so did
              the DV program sentence, the advocate preference and the IA-R2
              audit line. Nobody noticed for a release, because no test in this
              repository had ever rendered print media.

   The lesson is the one the em-dash rule already taught this project: a rule
   nobody measures is a rule that drifts, and the fix is arithmetic rather than
   care. So this gate renders the real page, in the real print stylesheet,
   after walking a real session as a person who disclosed violence, and fails
   the release on a single forbidden word surviving into either view.

   WHAT IT DOES.
     1. Walks the assessment answering as a survivor, in the case-manager
        (assessor) mode, using the instrument's own wording to find each
        screen. No fixture: the walk is against the shipped instrument, so a
        question added tomorrow is answered tomorrow.
     2. On the results page, OPENS every <details> first. A closed drawer hides
        its own body from innerText and would have hidden the defect; the
        worst case is a worker who expanded everything and hit print.
     3. Emulates print media and reads document.body.innerText, which is
        layout-aware: display:none does not appear in it. Asserts that none of
        the forbidden terms is in it, in BOTH views.
     4. Asserts the same terms ARE on the screen (media: screen), because a
        gate that passes on a blank page is not a gate: the words have to be
        somewhere, and the somewhere is the screen.
     5. Downloads the JSON with the opt-in box unticked and asserts the safety
        fields are gone and the omission is declared; then ticks the box and
        asserts they come back. Default off, and a worker can always get them.
     6. Asserts that the PRIORITIZATION FACTS CARD and the OUTSTANDING-DOCUMENT
        COUNT CHIP are not in the default worker printout, and that ticking the
        same opt-in box puts both of them back. Added 2026-09-04 with v0.69.0.
        Neither is a safety disclosure, which is why they survived the round
        above: they are the whole prioritization picture of one household and a
        statement about their paperwork, printed by default onto a sheet that is
        handed across a desk and left on it. One box governs paper and file,
        because two boxes with near-identical labels is how a worker ticks one
        and believes they ticked both.

   HOW TO RUN
     npm run build:app && node assurance/print-safety.mjs
   Requires playwright and a chromium build, exactly like a11y-local.mjs.
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "apps", "web");
const INSTRUMENT = JSON.parse(readFileSync(join(HERE, "..", "instruments/core/0.1.0-pilot/core.json"), "utf8"));
const PORT = Number(process.env.PRINT_SAFETY_PORT || 8901);
const BASE = `http://127.0.0.1:${PORT}`;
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
   THE FORBIDDEN VOCABULARY.

   Two lists, because they fail for two different reasons. DV_TERMS are words
   that only appear because somebody disclosed violence. CATEGORY_4_TERMS are
   the determination itself, which is a disclosure even when the sentence
   around it is neutral: "Category 4" IS the disclosure to anyone who has read
   the regulation, and the people most likely to read a survivor's paperwork
   include the caseworkers, the housing providers and the household members
   who know exactly what it means.
--------------------------------------------------------------------------- */
const DV_TERMS = [
  /domestic violence/i,
  /\badvocate\b/i,
  /\bfleeing\b/i,
  /\bviolence\b/i,
  /unsafe situation/i,
  /victim service/i,
  /\bDV\b/
];
const CATEGORY_4_TERMS = [/category 4/i, /category_4/i, /safety-related/i];
/* ---------------------------------------------------------------------------
   HEALTH_TERMS (2026-09-10, IR-56). A third list, failing for a third reason.

   The offers drawer builds its leads from the answers, and four of them are
   only ever on a record because somebody reported a health event: a naloxone
   kit, where to reach treatment, a follow-up after a suicide attempt, and a
   medical respite bed. Those sentences are the disclosure. A reader of the
   printed plan learns the overdose or the attempt from the offer, without
   ever seeing the answer, and until v0.85.0 they travelled into the printed
   sheet and into a downloaded file whose own header said the sensitive safety
   fields had been left out of it.

   WHAT IS DELIBERATELY NOT ON THIS LIST. "Emergency room" is not, because the
   support-need rule EXPLANATION names it as one of several things that can
   raise the band, and that sentence is a description of a rule rather than a
   statement about this person; the person-specific statements all carry the
   sensitive flag and are measured by it. The same reasoning is why SS-R12 is
   not flagged in the engine: the count it reads is a prioritization fact that
   already obeys the tick on the facts card, and flagging the offer while the
   number beside it stayed would be a rule that reads as care and measures as
   nothing. Over-redaction has a cost too, and it is named in IR-56's rollback
   condition: a protective instruction a worker needed and did not get.
--------------------------------------------------------------------------- */
const HEALTH_TERMS = [
  /naloxone/i,
  /overdose/i,
  /suicide/i,
  /medical respite/i,
  /reach treatment/i,
  /drug- or alcohol-related emergency/i,
  /cold injury/i
];
const FORBIDDEN = [...DV_TERMS, ...CATEGORY_4_TERMS, ...HEALTH_TERMS];

/** The survivor session. Answers by ITEM ID; every other item falls back to a
    safe default, so an item added to the instrument does not wedge the walk. */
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
  /* THE SESSION DISCLOSES HEALTH AS WELL AS VIOLENCE (2026-09-10, IR-56).
     It used to answer no to all four health items, so not one of the offers
     this gate now measures could fire, and the defect IR-56 recorded was
     invisible to a gate whose whole job is to be able to see it. The three
     yeses below fire SS-R14, SS-R15, SS-R16 and SS-R17 between them.
     crisis_contacts_12mo stays at 0 on purpose: it is the control. SS-R12 is
     deliberately unflagged, so leaving it unfired keeps this gate measuring
     the four rules it is about rather than a rule nobody claimed. */
  crisis_contacts_12mo: 0,
  health_cold_injury: "yes",
  health_heat_injury: "no",
  health_overdose_year: "yes",
  health_suicide_attempt_year: "yes",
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

/* Every wording an item can render, so a screen can be identified by its
   heading whichever variant the mode and the situation selected. */
const ALL_ITEMS = [...INSTRUMENT.core, ...INSTRUMENT.modules.flatMap((m) => m.items)];
const byWording = new Map();
const norm = (s) => (s || "").replace(/\s+/g, " ").replace(/[‘’]/g, "'").trim();
for (const item of ALL_ITEMS) {
  for (const w of [item.wording, item.wordingProxy,
    item.minorVariant?.wording, item.minorVariant?.wordingProxy,
    item.housedVariant?.wording, item.housedVariant?.wordingProxy]) {
    if (w) byWording.set(norm(w), item);
  }
}

const failures = [];
const fail = (where, detail) => failures.push({ where, detail });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
/* Capture the download instead of writing it, and stop the anchor from
   navigating: the record's CONTENT is what this gate is about. */
await ctx.addInitScript(() => {
  const orig = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (b) => { window.__heatLastBlob = b; return orig(b); };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute("download")) return;
    return click.call(this);
  };
});
const page = await ctx.newPage();

async function answerScreen() {
  const heading = norm(await page.$eval("#app h1", (h) => h.textContent).catch(() => ""));
  const item = byWording.get(heading);
  if (!item) return false; // an interstitial, the intro, or the review screen
  const want = SESSION[item.id];
  if (item.responseType === "single_select") {
    const value = want ?? (item.options?.[0]?.value ?? "");
    const ok = await page.$(`#app input[name="answer"][value="${value}"]`);
    if (!ok) { fail("walk", `${item.id}: no option "${value}" on screen`); return true; }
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
  return true;
}

async function walkToResults(mode) {
  await page.goto(`${BASE}/assessment`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(700);
  // The intro asks who is answering: the case-manager path, so the worker view
  // is the one the results page opens in.
  const modeRadio = await page.$(`#app input[name="mode"][value="${mode}"]`);
  if (modeRadio) await modeRadio.check();
  for (let step = 0; step < 120; step++) {
    await answerScreen();
    const next = await page.$("#app button.primary:not([disabled])");
    if (!next) break;
    const label = ((await next.textContent()) || "").trim();
    if (/print or save as pdf/i.test(label)) return true;
    await next.click();
    await page.waitForTimeout(180);
  }
  return !!(await page.$("#app button.primary"));
}

/** Every <details> open, so a drawer cannot hide a leak from innerText. */
const openEverything = () =>
  page.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });

async function textInMedia(media) {
  await page.emulateMedia({ media });
  await page.waitForTimeout(150);
  return page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
}

async function checkView(viewName) {
  await openEverything();
  const screenText = await textInMedia("screen");
  const printText = await textInMedia("print");
  await page.emulateMedia({ media: "screen" });

  for (const re of FORBIDDEN) {
    if (re.test(printText)) {
      const m = printText.match(new RegExp(`.{0,90}${re.source}.{0,90}`, re.flags));
      fail(`print:${viewName}`, `${re} printed: ...${(m && m[0]) || ""}...`);
    }
  }
  /* The counterpart assertion: a gate that would pass on an empty page is not
     measuring anything. The safety content has to BE on the screen. */
  const onScreen = FORBIDDEN.filter((re) => re.test(screenText)).length;
  if (onScreen < 3) {
    fail(`screen:${viewName}`, `only ${onScreen} safety terms found on screen; the walk may not have reached a Category 4 result`);
  }
  /* The health half of the same assertion, on the view that carries the
     offers. A worker reads every one of them here; none of them prints. If
     they stop being on the screen, the fix has gone too far and this is where
     that shows up (IR-56's rollback condition, made measurable). */
  if (viewName === "worker") {
    const healthOnScreen = HEALTH_TERMS.filter((re) => re.test(screenText)).map(String);
    if (healthOnScreen.length < 5) {
      fail(`screen:${viewName}`,
        `only ${healthOnScreen.length} of ${HEALTH_TERMS.length} health terms are on the worker's screen ` +
        `(${healthOnScreen.join(", ")}); the health offers should be readable there, they are only kept off paper`);
    }
  }
  if (printText.length < 400) fail(`print:${viewName}`, `printed text is only ${printText.length} chars; the page did not render`);
  /* THE PERSON'S PAPER SAYS HOW TO QUESTION IT (v0.99.0, outside review
     2026-10, finding 6). The sheet a person is told to keep carries one line
     about asking for a review, with the community's contact where one is
     configured. It is measured here, on the survivor session, because this is
     the walk that proves the paper is safe: the line has to survive into print
     and nothing around it may carry a forbidden term (the sweep above). */
  if (viewName === "client") {
    const REVIEW_LINE = "If you think this page is wrong, you can ask for a review.";
    if (!printText.includes(REVIEW_LINE)) fail("print:client", `the person's printed page does not say how to ask for a review: ${JSON.stringify(REVIEW_LINE)}`);
    if (screenText.includes(REVIEW_LINE)) fail("screen:client", "the print-only review line is showing on the screen, where the card above it already says the same thing");
  }
}

/* The two staff-only blocks, by the strings a reader would see. The card is
   named by its heading, the count by the chip element the record page gives an
   id to (#facts-doc-count), so a reworded chip does not silently pass. */
const FACTS_HEADING = "Facts commonly used by CE prioritization policies";
/* The ROW NAME is deliberately not one of the needles. "Chronic homelessness
   documentation" is also the opening of the chronicity drawer's own heading,
   which prints and should, so asserting on it would fail on a page that is
   correct. The chip is the thing this rule is about and the chip is what is
   measured. */

/** The doc-count chip's text, read off the element rather than guessed: the
    value differs between a household with a checklist and one without. */
const docCountChipText = () =>
  page.$eval("#facts-doc-count", (n) => (n.textContent || "").trim()).catch(() => "");

async function checkStaffFieldsOffPaper(optedIn) {
  await openEverything();
  const chipText = await docCountChipText();
  if (!chipText) {
    fail("facts", "#facts-doc-count is not on the results page, so the outstanding-document count cannot be measured");
    return;
  }
  const screenText = await textInMedia("screen");
  const printText = await textInMedia("print");
  await page.emulateMedia({ media: "screen" });
  const want = [["facts card", FACTS_HEADING], ["document count chip", chipText]];
  /* On screen either way. A gate that let the card disappear from the screen
     as well would be measuring the wrong fix. */
  for (const [what, needle] of want) {
    if (!screenText.includes(needle)) fail("screen:worker", `${what} is not on the screen: ${JSON.stringify(needle)}`);
  }
  for (const [what, needle] of want) {
    const printed = printText.includes(needle);
    if (optedIn && !printed) {
      fail("print:opt-in", `${what} did not come back on paper when the box was ticked: ${JSON.stringify(needle)}`);
    }
    if (!optedIn && printed) {
      fail("print:default", `${what} printed with the box unticked: ${JSON.stringify(needle)}`);
    }
  }
}

async function downloadedRecord() {
  const btn = await page.$("#app button:has-text('Download record')");
  if (!btn) { fail("download", "the download button is not on the results page"); return null; }
  await btn.click();
  await page.waitForTimeout(120);
  const text = await page.evaluate(async () => {
    const b = window.__heatLastBlob;
    return b ? await b.text() : null;
  });
  if (!text) { fail("download", "no record blob was produced"); return null; }
  return text;
}

// ---------- the walk, the worker view ----------
if (!(await walkToResults("assessor_administered"))) {
  fail("walk", "the assessment never reached a results page");
} else {
  const workerActive = await page.$eval("#app .viewseg .viewbtn.active", (b) => (b.textContent || "").trim())
    .catch(() => "");
  if (!/case manager/i.test(workerActive)) {
    fail("walk", `expected the case-manager view to be active, found "${workerActive}"`);
  }
  await checkView("worker");

  // ---------- the staff-only blocks, default OFF paper ----------
  await checkStaffFieldsOffPaper(false);

  // ---------- the download, both ways ----------
  const withoutOptIn = await downloadedRecord();
  if (withoutOptIn) {
    const parsed = JSON.parse(withoutOptIn);
    if (parsed.sensitiveSafetyFieldsIncluded !== false) {
      fail("download", "sensitiveSafetyFieldsIncluded is not false with the box unticked");
    }
    for (const re of FORBIDDEN) {
      if (re.test(withoutOptIn)) fail("download:default", `${re} is in the default download`);
    }
    if (parsed.payload?.hudCategory?.redacted !== true) {
      fail("download:default", "the HUD category was not redacted, or the redaction is not declared");
    }
    if (!(parsed.payload?.redaction?.reasoningEntriesRemoved > 0)) {
      fail("download:default", "no reasoning entries were removed, so the sensitive trace is still in the file");
    }
    /* IR-56. The offers were the one array on the payload that could name a
       health event and had no flag to say so. Counted here as well as caught
       by the term sweep above, because a count of zero with the terms absent
       would also mean the offers never fired. */
    if (!(parsed.payload?.redaction?.softSupportsRemoved > 0)) {
      fail("download:default", "no offers were removed, so an offer naming a health event is still in the file");
    }
    const keptRules = (parsed.payload?.softSupports ?? []).map((s) => s.ruleId);
    for (const r of ["SS-R14", "SS-R15", "SS-R16", "SS-R17"]) {
      if (keptRules.includes(r)) fail("download:default", `${r} names a health event and is still in the default download`);
    }
  }

  const box = await page.$("#dl-sensitive");
  if (!box) fail("download", "the opt-in checkbox is not on the page");
  else if (await box.isChecked()) fail("download", "the opt-in checkbox is ticked by default");
  else {
    await box.check();
    // The SAME tick, measured on paper as well as in the file.
    await checkStaffFieldsOffPaper(true);
    const withOptIn = await downloadedRecord();
    if (withOptIn) {
      const parsed = JSON.parse(withOptIn);
      if (parsed.sensitiveSafetyFieldsIncluded !== true) {
        fail("download:opt-in", "ticking the box did not include the safety fields");
      }
      if (parsed.payload?.hudCategory?.value !== "category_4_safety") {
        fail("download:opt-in", `expected the Category 4 value back, found ${parsed.payload?.hudCategory?.value}`);
      }
      /* Withheld by default is not the same as withheld. A worker who has a
         reason ticks the box and gets the offers back, exactly like the
         Category 4 value above. */
      const backRules = (parsed.payload?.softSupports ?? []).map((s) => s.ruleId);
      for (const r of ["SS-R14", "SS-R15", "SS-R16", "SS-R17"]) {
        if (!backRules.includes(r)) fail("download:opt-in", `ticking the box did not bring ${r} back`);
      }
    }
    await box.uncheck();
  }

  // ---------- the same page, the participant view ----------
  const clientBtn = await page.$("#app .viewseg .viewbtn:has-text('For the person')");
  if (!clientBtn) fail("walk", "the participant view toggle is not on the results page");
  else {
    await clientBtn.click();
    await page.waitForTimeout(400);
    await checkView("client");
  }
}

await browser.close();
server.close();

if (failures.length) {
  console.error(`PRINT SAFETY GATE FAILED: ${failures.length} finding(s)`);
  for (const f of failures) console.error(`  [${f.where}] ${f.detail}`);
  process.exit(1);
}
console.log("print safety gate passed: no DV, Category 4 or health-history string prints in either view, " +
  "the four offers that name a health event are on the worker's screen and in neither artifact, " +
  "the facts card and the outstanding-document count stay off paper until a worker ticks the box, " +
  "and the download excludes the safety and health fields until the same box is ticked");
