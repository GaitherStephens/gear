/* SCREEN-READER SEMANTICS: the half of accessibility axe does not measure.
 * Imported and run by assurance/a11y-local.mjs, so it blocks the same builds.
 * (2026-09-03.)
 *
 * WHY THIS EXISTS. The local axe gate went green on 2026-09-02 and the audit
 * that shipped it said plainly that zero axe violations is "no
 * machine-detectable violation", roughly a third of the standard. This file is
 * an attempt at some of the other two thirds: the things a person using a
 * screen reader hits immediately and no rule engine looks for, because they
 * are about what happens BETWEEN states rather than about the markup of one.
 *
 * What it found the day it was written, none of it visible to axe with every
 * WCAG tag AND the best-practice set enabled:
 *   - Every screen change in the assessment moved focus to the new heading and
 *     announced nothing else, so "Question 14 of about 31, housing history"
 *     and "Read this question aloud to them" were drawn above the heading and
 *     therefore never spoken. Thirty-odd transitions, every session.
 *   - Help text, the mode line and the range hints sat inside the fieldset but
 *     outside its accessible description, so none of them reached anyone who
 *     arrived on the radios rather than at the top of the page.
 *   - The feedback dialog said aria-modal="true" and had no focus trap: Tab
 *     from the Send button walked into the page behind it.
 *   - The same dialog's only error message ("Choose what kind of feedback it
 *     is first") was not a live region and took no focus: silent.
 *   - Its "Name to use" field had no accessible name at all, because four
 *     controls shared one wrapping <label>.
 *   - The glossary panel's source link was unreachable by keyboard.
 *   - Choosing Spanish left the emergency banner, the nav and the footer in
 *     English inside a document declared lang="es".
 *   - The four sample screens carried two h1s.
 *
 * WHAT IT STILL CANNOT DO, so a green run is not read as more than it is. It
 * checks that a thing is ANNOUNCEABLE, never that the announcement is
 * understandable, well ordered or worth hearing. No screen reader is involved:
 * this is the accessibility tree, the focus, and the live regions, read by a
 * browser. Testing with NVDA, JAWS and VoiceOver by people who use them is
 * IR-43, it is open, and docs/ACCESSIBILITY_STATUS_REPORT.md says so
 * against every criterion that depends on it.
 */

/* Characters that are drawn as pictures and read out as words. A screen
   reader says "left pointing arrow" for the first one and "black diamond" for
   another; beside a label that already carries the meaning, that is noise.
   Every one of these must be inside an aria-hidden element. */
const GLYPHS = "←→↑↓✓✔✗✖✘◆▲●■⬅➡⚠★";

/* Run inside the page. Returns findings, never throws: a structural rule that
   crashes on one screen must not hide the other twelve. */
const PROBE = (glyphs) => {
  const out = [];
  const add = (rule, detail) => out.push({ rule, detail: String(detail).slice(0, 200) });
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none";
  };
  const main = document.querySelector("main") || document.body;

  /* ---- landmarks ------------------------------------------------------ */
  const mains = document.querySelectorAll("main, [role=main]");
  if (mains.length !== 1) add("sr-main-landmark", mains.length + " main landmarks; a skip link needs exactly one");
  const navs = [...document.querySelectorAll("nav, [role=navigation]")];
  if (navs.length > 1) {
    for (const n of navs) {
      if (!n.getAttribute("aria-label") && !n.getAttribute("aria-labelledby")) {
        add("sr-nav-unnamed", "a page with " + navs.length + " navigation landmarks has an unnamed one: " +
          (n.className || n.tagName));
      }
    }
  }

  /* ---- headings ------------------------------------------------------- */
  const hs = [...main.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis);
  const h1s = hs.filter((h) => h.tagName === "H1");
  if (h1s.length !== 1) {
    add("sr-h1-count", h1s.length + " h1 elements in main: " +
      h1s.map((h) => (h.textContent || "").trim().slice(0, 40)).join(" | "));
  }
  let prev = 0;
  for (const h of hs) {
    const lv = Number(h.tagName[1]);
    if (prev && lv > prev + 1) {
      add("sr-heading-skip", "h" + prev + " to h" + lv + ": " + (h.textContent || "").trim().slice(0, 60));
    }
    prev = lv;
  }

  /* ---- accessible names ------------------------------------------------ */
  const nameOf = (c) => {
    let n = (c.getAttribute("aria-label") || "").trim();
    if (!n && c.getAttribute("aria-labelledby")) {
      n = c.getAttribute("aria-labelledby").split(/\s+/)
        .map((id) => { const e = document.getElementById(id); return e ? e.textContent || "" : ""; })
        .join(" ").trim();
    }
    if (!n && c.id) {
      const l = document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(c.id) : c.id) + '"]');
      if (l) n = (l.textContent || "").trim();
    }
    if (!n && c.closest("label")) n = (c.closest("label").textContent || "").trim();
    if (!n) n = (c.textContent || "").trim();
    if (!n && c.tagName === "IMG") n = (c.getAttribute("alt") || "").trim();
    return n;
  };
  const CONTROLS = "button, a[href], input:not([type=hidden]), select, textarea, [role=button], [tabindex]:not([tabindex='-1'])";
  for (const c of document.querySelectorAll(CONTROLS)) {
    if (c.disabled || !vis(c)) continue;
    if (!nameOf(c)) add("sr-control-unnamed", c.tagName + "." + (typeof c.className === "string" ? c.className : "") +
      " " + (c.outerHTML || "").replace(/\s+/g, " ").slice(0, 110));
  }

  /* ---- radio and checkbox groups -------------------------------------- */
  /* A group of choices with no group name is a list of unrelated switches to
     anyone who cannot see the question above them. */
  const groups = new Map();
  for (const i of document.querySelectorAll("input[type=radio], input[type=checkbox]")) {
    if (!i.name || !vis(i)) continue;
    if (!groups.has(i.name)) groups.set(i.name, []);
    groups.get(i.name).push(i);
  }
  for (const [name, list] of groups) {
    if (list.length < 2) continue;
    const box = list[0].closest("fieldset, [role=group], [role=radiogroup]");
    let gname = "";
    if (box) {
      gname = (box.getAttribute("aria-label") || "").trim();
      if (!gname && box.getAttribute("aria-labelledby")) gname = "(labelledby)";
      if (!gname) { const lg = box.querySelector("legend"); if (lg) gname = (lg.textContent || "").trim(); }
    }
    if (!gname) add("sr-group-unnamed", 'the "' + name + '" group of ' + list.length + " has no fieldset legend or group label");
  }

  /* ---- glyphs ---------------------------------------------------------- */
  for (const n of document.querySelectorAll("body *")) {
    if (n.childElementCount > 0) continue;
    /* Elements whose text is never rendered and never announced. A
       <script type="application/json"> data block is data, not copy: no screen
       reader reads it, and flagging a glyph inside one measures the payload
       rather than the page. Found 2026-09-09 when /revision started shipping
       the review chunks as JSON, one of which quotes a UI string containing a
       left arrow. */
    if (n.tagName === "SCRIPT" || n.tagName === "STYLE" ||
        n.tagName === "TEMPLATE" || n.tagName === "NOSCRIPT") continue;
    const txt = (n.textContent || "");
    if (!txt) continue;
    let hit = "";
    for (const g of glyphs) if (txt.indexOf(g) !== -1) { hit = g; break; }
    if (!hit) continue;
    if (n.closest("[aria-hidden=true]")) continue;
    add("sr-glyph-spoken", JSON.stringify(hit) + " is read aloud, in " + n.tagName + "." +
      (typeof n.className === "string" ? n.className : "") + ": " + txt.trim().slice(0, 50));
  }

  /* ---- dangling references -------------------------------------------- */
  for (const c of document.querySelectorAll("[aria-describedby],[aria-labelledby],[aria-controls],[aria-owns]")) {
    for (const at of ["aria-describedby", "aria-labelledby", "aria-controls", "aria-owns"]) {
      const v = c.getAttribute(at);
      if (!v) continue;
      for (const id of v.split(/\s+/)) {
        if (!document.getElementById(id)) add("sr-dangling-idref", at + '="' + id + '" on ' + c.tagName + "." + c.className);
      }
    }
  }

  /* ---- target size, WCAG 2.2 2.5.8 ------------------------------------ */
  /* The target is what accepts the press, so a checkbox wrapped in a label is
     measured as the label. The inline exception is real and is applied: a link
     inside a sentence is sized by the line, not by its author. */
  for (const c of document.querySelectorAll("a[href], button, input[type=radio], input[type=checkbox], [role=button]")) {
    if (c.disabled || !vis(c)) continue;
    let target = c;
    if (c.tagName === "INPUT") {
      const wrap = c.closest("label");
      const forLab = c.id ? document.querySelector('label[for="' + (window.CSS && CSS.escape ? CSS.escape(c.id) : c.id) + '"]') : null;
      target = wrap || forLab || c;
    }
    const b = target.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) continue;
    if (b.width >= 24 && b.height >= 24) continue;
    const disp = getComputedStyle(c).display;
    /* The heading levels ran out at h3, and th was missing beside td
       (2026-09-17). WCAG 2.2 2.5.8's inline exception is about text whose
       size is set by the line it sits in, and an h4 is as much a line of
       text as an h2. The gap was found the honest way round: the only
       failure this gate has ever reported was a glossary term inside an
       h4.ivrow on the Spanish result pages, and it was reported because
       the selector stopped at h3 rather than because an h4 is different.
       That defect is fixed at its cause in glossary.js, so widening this
       turns nothing red green today; it stops the NEXT legitimate inline
       term in a lower heading being reported as a tap-target failure it
       is not. Verified after the change that the gate still reports the
       23.3px CFR and 20.81px CE terms as exempt, because they sit in
       sentences, and still fails on a small control outside running
       text. */
    const inSentence = disp.indexOf("inline") === 0 && c.closest("p, li, dd, dt, td, th, h1, h2, h3, h4, h5, h6, span");
    if (inSentence) continue;
    add("sr-target-small", Math.round(b.width) + "x" + Math.round(b.height) + " " + c.tagName + "." +
      (typeof c.className === "string" ? c.className : "").slice(0, 30) + ' "' + nameOf(c).slice(0, 40) + '"');
  }

  /* ---- WCAG 2.5.3 Label in Name --------------------------------------- */
  /* A control whose aria-label does not contain its own visible words cannot
     be operated by voice: the user says what they can see, and the speech
     engine is matching against something else. It is also the criterion an
     aria-label breaks most easily, because writing one feels like an
     improvement right up to the moment it replaces the label. */
  const norm = (x) => (x || "").toLowerCase().replace(/[\u2018\u2019']/g, "'")
    .replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  for (const c of document.querySelectorAll("button, a[href], [role=button]")) {
    if (c.disabled || !vis(c)) continue;
    const label = c.getAttribute("aria-label");
    if (!label) continue;
    /* The visible words are the text nodes; an aria-hidden decoration is not
       visible text and an icon has no words at all. */
    const clone = c.cloneNode(true);
    for (const h of clone.querySelectorAll("[aria-hidden=true], svg, .vh")) h.remove();
    const seen = norm(clone.textContent);
    if (!seen) continue;
    if (norm(label).indexOf(seen) === -1) {
      add("sr-label-in-name", 'visible "' + seen.slice(0, 40) + '" is not inside accessible name "' +
        norm(label).slice(0, 70) + '"');
    }
  }

  /* ---- language of parts, WCAG 3.1.2 ---------------------------------- */
  /* The shared chrome is English on every page. In a document declared
     Spanish it has to say so, or a Spanish voice reads English words. */
  if ((document.documentElement.lang || "en").slice(0, 2) !== "en") {
    for (const sel of [".topbanner", "header.site", "footer.site", ".flagfab"]) {
      for (const n of document.querySelectorAll(sel)) {
        if ((n.getAttribute("lang") || "").slice(0, 2) !== "en") {
          add("sr-chrome-language", sel + " is English inside a document declared " +
            document.documentElement.lang + ' and carries no lang="en"');
        }
      }
    }
  }

  return { findings: out, title: document.title, lang: document.documentElement.lang };
};

/* ------------------------------------------------------------------------ */

export async function runSemantics(browser, BASE, record) {
  let checks = 0;
  const probe = async (page, where) => {
    checks++;
    const r = await page.evaluate(PROBE, GLYPHS);
    for (const f of r.findings) record(f.rule, where, f.detail);
    return r;
  };

  /* A11Y_LANGS is the same accommodation A11Y_PALETTES and A11Y_SKIP_SEMANTICS
     are in a11y-local.mjs: a constrained shell runs this suite as two
     invocations, one language each, because the whole walk is done twice and
     the two halves are independent. CI sets neither and runs both. */
  const langs = (process.env.A11Y_LANGS || "en,es").split(",").map((l) => l.trim()).filter(Boolean);
  for (const lang of langs) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((l) => {
      /* The visit shelf since v0.79.0: a language changes the words a person
         reads and does not outlive the visit. See apps/web/prefs.js. */
      try { sessionStorage.setItem("heat.gaitherdyn:lang", l); } catch (_) { /* private mode */ }
    }, lang);
    const page = await ctx.newPage();

    /* ---- every served page, plus the four samples --------------------- */
    const titles = new Map();
    const ROUTES = [
      ["home", "/"], ["assessment", "/assessment"], ["questions", "/questions"],
      ["evidence", "/evidence"], ["governance", "/governance"], ["changelog", "/changelog"],
      ["register", "/register"], ["crosswalk", "/crosswalk"], ["revision", "/revision"],
      ["sample-chronic", "/assessment#sample=chronic"], ["sample-family", "/assessment#sample=family"],
      ["sample-youth", "/assessment#sample=youth"], ["sample-veteran", "/assessment#sample=veteran"]
    ];
    for (const [id, url] of ROUTES) {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1200);
      const r = await probe(page, lang + ":" + id);
      /* A title is how a screen-reader user knows which page loaded. Two pages
         with one title is two pages they cannot tell apart. */
      if (!r.title || r.title.length < 8) record("sr-title-thin", lang + ":" + id, JSON.stringify(r.title));
      if (titles.has(r.title)) record("sr-title-duplicate", lang + ":" + id, r.title + " is also " + titles.get(r.title));
      else titles.set(r.title, id);
    }

    /* ---- the announcer exists at all ---------------------------------- */
    await page.goto(BASE + "/assessment", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1200);
    const live = await page.$("#heat-live[aria-live=polite]");
    if (!live) record("sr-no-live-region", lang + ":assessment", "#heat-live is missing, so no screen change can be announced");

    /* ---- WHAT A SCREEN CHANGE DOES ------------------------------------ */
    /* The two things that have to be true after every transition in a single
       page app: focus is on the new screen's heading, and something was said.
       Neither is inspectable from the markup of one screen, which is why no
       scanner has ever reported the four years this product could have got
       them wrong. */
    await page.locator("#app input[type=radio]").first().check();
    await page.click("#app button.primary");
    await page.waitForTimeout(500);
    let lastSaid = "";
    let transitions = 0;
    for (let step = 0; step < 12; step++) {
      const state = await page.evaluate(() => {
        const a = document.activeElement;
        const h = document.querySelector("#app h1");
        const region = document.getElementById("heat-live");
        return {
          onHeading: !!(a && h && a === h),
          activeIs: a ? a.tagName + "." + (typeof a.className === "string" ? a.className : "") : "none",
          heading: h ? (h.textContent || "").trim().slice(0, 50) : "(no h1)",
          said: region ? (region.textContent || "").trim() : "",
          describedBy: (() => {
            const fs = document.querySelector("#app fieldset");
            if (!fs) return "n/a";
            const v = fs.getAttribute("aria-describedby");
            if (!v) return "";
            return v.split(/\s+/).map((id) => {
              const e = document.getElementById(id);
              return e ? (e.textContent || "").trim().slice(0, 30) : "MISSING:" + id;
            }).join(" | ");
          })()
        };
      });
      transitions++;
      if (!state.onHeading) {
        record("sr-focus-not-moved", lang + ":walk-step" + step,
          "focus is on " + state.activeIs + ", not the new screen's h1 (" + state.heading + ")");
      }
      if (!state.said || state.said === lastSaid) {
        record("sr-not-announced", lang + ":walk-step" + step,
          "the live region did not change on this transition (it holds " + JSON.stringify(state.said) + ")");
      }
      lastSaid = state.said;
      /* Every hint on a question screen has to be reachable as the group's
         description, or it is drawn and never spoken. */
      if (state.describedBy === "") {
        record("sr-hints-undescribed", lang + ":walk-step" + step,
          "the question's fieldset names no description, so its help text and mode line are silent");
      }
      if (String(state.describedBy).indexOf("MISSING:") !== -1) {
        record("sr-dangling-idref", lang + ":walk-step" + step, state.describedBy);
      }
      await probe(page, lang + ":walk-step" + step);

      const radios = await page.$$("#app input[type=radio]");
      if (radios.length) await radios[Math.min(1, radios.length - 1)].check().catch(() => {});
      for (const n of await page.$$("#app input.textinput")) {
        const id = await n.getAttribute("id");
        await n.fill(id === "answer-year" ? "2024" : "2").catch(() => {});
      }
      const next = await page.$("#app button.primary:not([disabled])");
      if (!next) break;
      await next.click().catch(() => {});
      await page.waitForTimeout(420);
    }
    if (transitions < 6) record("sr-walk-too-short", lang + ":walk", transitions + " transitions observed; the walk did not run");

    /* ---- the feedback dialog ------------------------------------------ */
    /* aria-modal is a promise to a screen reader. The Tab key is a separate
       promise to a keyboard, and nothing was keeping it.
       A copy with no feedback service connected (apps/web/services.js) has
       no dialog: then the promise is that the button is not there at all,
       neither seen nor reachable by Tab, and the dialog checks do not run. */
    const feedbackOff = await page.evaluate(() =>
      (document.documentElement.getAttribute("data-services-off") || "").split(/\s+/).includes("feedback"));
    if (feedbackOff) {
      const shown = await page.evaluate(() => {
        const b = document.querySelector(".flagfab");
        return !!(b && b.getClientRects().length && getComputedStyle(b).visibility !== "hidden");
      });
      if (shown) record("sr-feedback-off-but-shown", lang + ":dialog", "no feedback service is connected, yet the Feedback button is on the page");
    } else {
    await page.click(".flagfab");
    await page.waitForTimeout(300);
    const inDialog = await page.evaluate(() => {
      const w = document.querySelector(".gd-flag-wrap");
      return !!(w && !w.hidden && w.contains(document.activeElement));
    });
    if (!inDialog) record("sr-dialog-no-initial-focus", lang + ":dialog", "opening the dialog left focus outside it");
    let escaped = "";
    for (let i = 0; i < 40 && !escaped; i++) {
      await page.keyboard.press("Tab");
      const out = await page.evaluate(() => {
        const w = document.querySelector(".gd-flag-wrap");
        return w && !w.contains(document.activeElement)
          ? (document.activeElement.tagName + "." + (document.activeElement.className || "")) : "";
      });
      if (out) escaped = out;
    }
    if (escaped) record("sr-dialog-not-trapped", lang + ":dialog", "Tab left the modal dialog and landed on " + escaped);
    await probe(page, lang + ":dialog");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    const returned = await page.evaluate(() =>
      !!(document.activeElement && document.activeElement.classList.contains("flagfab")));
    if (!returned) record("sr-dialog-no-focus-return", lang + ":dialog", "closing the dialog did not return focus to the button that opened it");
    }

    /* ---- EASY READ: "Say it simpler" (v0.72.0) ------------------------ */
    /* Four promises this control makes, none of which a markup scanner can
       see, because all four are about what happens BETWEEN two states:

         1. It is a TOGGLE, so it carries aria-pressed and the attribute
            actually flips. A button that changes the page and never changes
            its own state tells a screen-reader user nothing happened.
         2. The wording on the screen really changes. A control that announces
            itself and swaps nothing is worse than no control.
         3. Something is ANNOUNCED. The visual change is instant and silent,
            and the person this feature exists for is the likeliest to be
            using a reader.
         4. THE ROUND TRIP IS EXACT. Off, on, off has to leave the question
            screen byte for byte where it started. This is the whole promise
            of the feature stated as a measurement: Easy Read is a
            presentation, so turning it off cannot leave a trace, and the
            record cannot have moved because nothing about the record was ever
            in play. Compared as innerHTML of #app, which is as strict as this
            can be made from outside.

       Also asserted: the glossary does NOT annotate a question screen, in
       either wording. Tooltips are withheld on question screens because
       scored wording must never be visually altered, and an Easy Read screen
       is still a question screen. */
    await page.goto(BASE + "/assessment", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1000);
    const introToggle = await page.$("#easyread-toggle");
    if (!introToggle) {
      record("er-no-toggle-on-intro", lang + ":easyread", "the intro's reassurance block carries no Say it simpler control");
    }
    await page.locator("#app input[type=radio]").first().check();
    await page.click("#app button.primary");
    await page.waitForTimeout(500);
    const before = await page.evaluate(() => {
      const h1 = document.querySelector("#app h1");
      const btn = document.getElementById("easyread-toggle");
      return {
        html: document.getElementById("app").innerHTML,
        h1: h1 ? (h1.textContent || "").trim() : "(no h1)",
        pressed: btn ? btn.getAttribute("aria-pressed") : null,
        tips: document.querySelectorAll("#app button.gloss").length
      };
    });
    if (before.pressed === null) {
      record("er-no-toggle-on-question", lang + ":easyread", "the question screen carries no Say it simpler control");
    } else if (before.pressed !== "false") {
      record("er-toggle-starts-pressed", lang + ":easyread", "aria-pressed is " + before.pressed + " before anything was pressed");
    }
    if (before.tips > 0) {
      record("er-tooltips-on-question", lang + ":easyread", before.tips + " glossary buttons on a standard question screen");
    }
    if (before.pressed !== null) {
      await page.click("#easyread-toggle");
      await page.waitForTimeout(450);
      const on = await page.evaluate(() => ({
        html: document.getElementById("app").innerHTML,
        h1: (document.querySelector("#app h1").textContent || "").trim(),
        pressed: document.getElementById("easyread-toggle").getAttribute("aria-pressed"),
        said: (document.getElementById("heat-live").textContent || "").trim(),
        focused: document.activeElement ? document.activeElement.id : "",
        tips: document.querySelectorAll("#app button.gloss").length,
        lines: document.querySelectorAll("#app p.easylines .easyline").length
      }));
      if (on.pressed !== "true") record("er-pressed-not-set", lang + ":easyread", "aria-pressed is " + on.pressed + " after pressing");
      if (on.h1 === before.h1) record("er-wording-unchanged", lang + ":easyread", "the question did not change: " + on.h1);
      if (!on.said) record("er-not-announced", lang + ":easyread", "nothing was announced when simpler words came on");
      if (on.focused !== "easyread-toggle") record("er-focus-lost", lang + ":easyread", "focus went to " + JSON.stringify(on.focused) + " instead of staying on the control");
      if (on.tips > 0) record("er-tooltips-on-question", lang + ":easyread-on", on.tips + " glossary buttons on an Easy Read question screen");
      if (on.lines < 2) record("er-not-one-idea-per-line", lang + ":easyread", "the Easy Read help drew " + on.lines + " lines");

      await page.click("#easyread-toggle");
      await page.waitForTimeout(450);
      const back = await page.evaluate(() => ({
        html: document.getElementById("app").innerHTML,
        pressed: document.getElementById("easyread-toggle").getAttribute("aria-pressed"),
        said: (document.getElementById("heat-live").textContent || "").trim()
      }));
      if (back.pressed !== "false") record("er-pressed-not-cleared", lang + ":easyread", "aria-pressed is " + back.pressed + " after the second press");
      if (!back.said) record("er-off-not-announced", lang + ":easyread", "nothing was announced when simpler words went off");
      if (back.html !== before.html) {
        /* Report the first divergence rather than two screens of HTML. */
        let at = 0;
        while (at < back.html.length && back.html[at] === before.html[at]) at++;
        record("er-round-trip-not-identical", lang + ":easyread",
          "off/on/off changed the question screen at char " + at + ": " +
          JSON.stringify(before.html.slice(Math.max(0, at - 40), at + 60)) + " became " +
          JSON.stringify(back.html.slice(Math.max(0, at - 40), at + 60)));
      }
      checks += 4;
    }

    /* ---- the glossary panel's source link ----------------------------- */
    /* The panel is appended to the end of <body> so it can be positioned
       anywhere, which is exactly what put its link outside the tab order. */
    await page.goto(BASE + "/governance", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(1200);
    const term = await page.$("button.gloss[data-src]");
    if (!term) record("sr-no-sourced-term", lang + ":glossary", "no glossary term with a source link was found to test");
    else {
      await term.click();
      await page.waitForTimeout(300);
      await page.keyboard.press("Tab");
      const reached = await page.evaluate(() => {
        const a = document.activeElement;
        return !!(a && a.closest && a.closest(".heattip"));
      });
      if (!reached) record("sr-tooltip-link-unreachable", lang + ":glossary",
        "Tab from an open glossary term did not reach the source link inside the panel");
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
      const back = await page.evaluate(() =>
        !!(document.activeElement && document.activeElement.classList.contains("gloss")));
      if (!back) record("sr-tooltip-no-focus-return", lang + ":glossary", "Escape did not return focus to the term");
    }

    /* ---- WCAG 2.2 2.4.11 Focus Not Obscured (Minimum) ------------------ */
    /* Three controls are fixed to the bottom corners of every page. Focus each
       control in turn, let the browser scroll it into view, and ask whether
       any point of it is still hit-testable. Nothing may be ENTIRELY covered.

       reducedMotion is emulated first, and it is not a detail: heat.css turns
       on smooth scrolling when motion is welcome, so a measurement taken right
       after focus is a measurement of an animation in flight. That produced a
       page of false positives the first time this was written, which is worth
       recording because the failure looked exactly like a real one. */
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const [id, url] of [["home", "/"], ["assessment", "/assessment"], ["governance", "/governance"], ["register", "/register"], ["questions", "/questions"]]) {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1200);
      const hidden = await page.evaluate(() => {
        const SEL = "a[href], button, input:not([type=hidden]), textarea, select, summary, [tabindex]:not([tabindex='-1'])";
        const bad = [];
        for (const a of document.querySelectorAll(SEL)) {
          if (a.disabled) continue;
          /* NOT INSIDE A CLOSED DISCLOSURE (2026-09-16). Chrome hides a closed
             <details>'s content with content-visibility rather than display,
             so its descendants still report a non-zero rect while being
             neither rendered nor hit-testable, and elementFromPoint returns
             whatever is drawn over them. Every link in a folded panel then
             reports as "entirely covered". It is a false positive twice over:
             2.4.11 is about the control a reader has focused, and a control
             in a closed disclosure cannot be reached by Tab at all. Found
             when the register's decided list started shipping folded, which
             is any day the queue is not empty. */
          if (a.closest("details:not([open])")) continue;
          const r0 = a.getBoundingClientRect();
          if (r0.width === 0 || r0.height === 0) continue;
          a.focus({ preventScroll: false });
          const b = a.getBoundingClientRect();
          if (b.bottom < 0 || b.top > innerHeight) continue;
          const step = Math.max(2, Math.min(8, b.width / 4));
          let seen = false;
          for (let x = b.left + 1; x <= b.right - 1 && !seen; x += step) {
            for (let y = b.top + 1; y <= b.bottom - 1 && !seen; y += 4) {
              if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
              const e = document.elementFromPoint(x, y);
              if (e && (e === a || a.contains(e) || e.contains(a))) seen = true;
            }
          }
          if (!seen) bad.push(a.tagName + "." + (typeof a.className === "string" ? a.className : "").slice(0, 24) +
            ' "' + (a.textContent || a.getAttribute("aria-label") || "").trim().slice(0, 30) + '"');
        }
        return bad.slice(0, 5);
      });
      checks++;
      for (const h of hidden) record("sr-focus-obscured", lang + ":" + id, h + " is entirely covered when it takes focus");
    }
    await page.emulateMedia({ reducedMotion: null });

    /* ---- WCAG 1.4.12 Text Spacing -------------------------------------- */
    /* The four overrides the criterion names, applied together, with nothing
       allowed to be lost or clipped. A fixed-height box is what fails this,
       and nothing else does, which is why it is measured as overflow rather
       than eyeballed. */
    const SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
        word-spacing: 0.16em !important; }
       p, li, dd, dt { margin-bottom: 2em !important; }`;
    for (const [id, url] of [["home", "/"], ["assessment", "/assessment"], ["questions", "/questions"], ["governance", "/governance"]]) {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(900);
      await page.addStyleTag({ content: SPACING });
      await page.waitForTimeout(400);
      const bad = await page.evaluate(() => {
        const out = [];
        const W = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > W) out.push("the page scrolls sideways");
        for (const e of document.querySelectorAll("main p, main li, main h1, main h2, main h3, main button, main a")) {
          const s = getComputedStyle(e);
          if (s.overflow === "visible" && s.overflowY === "visible") continue;
          if (e.scrollHeight > e.clientHeight + 2) {
            out.push("clipped: " + e.tagName + "." + (typeof e.className === "string" ? e.className : "").slice(0, 24));
          }
        }
        return out.slice(0, 4);
      });
      checks++;
      for (const b of bad) record("sr-text-spacing", lang + ":" + id, b);
    }

    /* ---- WCAG 1.4.4 Resize Text --------------------------------------- */
    /* Text scaled to 200% with no page zoom. The 320px reflow measurement in
       a11y-local.mjs covers 1.4.10; this is the other one, and they fail for
       different reasons: reflow fails on a box that will not shrink, resize
       fails on a box with a fixed height. */
    await page.evaluate(() => { document.documentElement.style.fontSize = "32px"; });
    for (const [id, url] of [["home", "/"], ["assessment", "/assessment"], ["questions", "/questions"], ["register", "/register"]]) {
      await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.evaluate(() => { document.documentElement.style.fontSize = "32px"; });
      await page.waitForTimeout(900);
      const over = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth);
      checks++;
      if (over > 0) record("sr-resize-text", lang + ":" + id, over + "px of horizontal scroll with text at 200%");
    }

    /* ---- THE TEXT SIZE BUTTON (v0.82.0) --------------------------------
       One button that cycles 100, 125 and 150 percent replaced three radios.
       A cycling control is the shape most likely to be built as a mystery box,
       and every way it goes wrong is invisible to a markup scan: a name that
       states the value it USED to have, a name that never changes, a boolean
       state attribute on a three-step setting, a div dressed as a button that
       the Space key does nothing to, or a size the root never actually takes.
       So the contract is measured here, by pressing it.

       What is asserted: one real <button>, no aria-pressed and no aria-checked
       (this is not a toggle), the current percentage visible on it, an
       accessible name that states the current step AND the next one AND the
       whole order, a 44 by 44 target, a visible focus ring, Enter and Space
       both activating, the ROOT font-size actually moving with each step, the
       announcement reaching the live region, the value surviving a reload, and
       three presses returning to where it started. */
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(900);
    const tszWhere = lang + ":textsize";
    const tszState = () => page.evaluate(() => {
      const b = document.getElementById("textSizeBtn");
      const live = document.getElementById("heat-live");
      let stored = null;
      try { stored = localStorage.getItem("heat.gaitherdyn:textsize"); } catch (_) { /* private mode */ }
      return {
        step: document.documentElement.dataset.textsize || "",
        rootPx: getComputedStyle(document.documentElement).fontSize,
        name: b ? (b.getAttribute("aria-label") || "") : "",
        /* innerText, not textContent: all three percentages are in the markup
           and CSS shows one, so textContent would report "100%125%150%" and
           call a broken control correct. */
        seen: b ? (b.innerText || "").replace(/\s+/g, "") : "",
        said: live ? (live.textContent || "").trim() : "",
        stored: stored
      };
    });
    const tszShape = await page.evaluate(() => {
      const all = document.querySelectorAll("#textSizeBtn");
      const b = all[0];
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return {
        count: all.length,
        tag: b.tagName,
        type: b.getAttribute("type"),
        role: b.getAttribute("role"),
        pressed: b.getAttribute("aria-pressed"),
        checked: b.getAttribute("aria-checked"),
        w: Math.round(r.width),
        h: Math.round(r.height),
        radios: document.querySelectorAll('input[name="textsizepref"]').length,
        segment: !!document.getElementById("textSeg")
      };
    });
    checks++;
    if (!tszShape) record("tsz-missing", tszWhere, "there is no #textSizeBtn in the header");
    else {
      const first = await tszState();
      if (tszShape.count !== 1) record("tsz-not-one", tszWhere, tszShape.count + " elements carry id textSizeBtn");
      if (tszShape.tag !== "BUTTON" || tszShape.type !== "button") {
        record("tsz-not-a-button", tszWhere, "it is a " + tszShape.tag + ' with type=' + JSON.stringify(tszShape.type) +
          ". Enter and Space come free from a real button and from nothing else.");
      }
      if (tszShape.role) record("tsz-role-override", tszWhere, 'it carries role="' + tszShape.role + '" over a button');
      if (tszShape.pressed !== null || tszShape.checked !== null) {
        record("tsz-boolean-state", tszWhere, "it carries aria-pressed=" + tszShape.pressed +
          " aria-checked=" + tszShape.checked + ". A three-step setting has nothing true to say with a boolean.");
      }
      if (tszShape.radios || tszShape.segment) {
        record("tsz-radios-returned", tszWhere, tszShape.radios + " textsizepref radio(s) and " +
          (tszShape.segment ? "the old #textSeg segment" : "no segment") + " are back in the markup");
      }
      if (tszShape.w < 44 || tszShape.h < 44) {
        record("tsz-target-small", tszWhere, "the target is " + tszShape.w + " by " + tszShape.h +
          " CSS pixels; the line here is 44 by 44 (WCAG 2.5.5 Enhanced)");
      }
      if (first.seen !== "100%") record("tsz-value-not-visible", tszWhere, "the button shows " + JSON.stringify(first.seen) + ", not the step in force");
      if (!/^Text size: 100 percent\. Activate for 125 percent\./.test(first.name)) {
        record("tsz-name-not-stateful", tszWhere, "the accessible name is " + JSON.stringify(first.name) +
          "; it has to state the current size and what activating does");
      }
      if (!/100, 125, 150/.test(first.name)) {
        record("tsz-name-no-order", tszWhere, "the accessible name does not state the cycle order, which makes it a mystery box");
      }

      /* Reach it the way a keyboard user does, so the ring measured below is
         the one they see: :focus-visible, not :focus. */
      let hops = 0, onIt = false;
      while (hops < 24 && !onIt) {
        await page.keyboard.press("Tab");
        hops += 1;
        onIt = await page.evaluate(() => !!document.activeElement && document.activeElement.id === "textSizeBtn");
      }
      checks++;
      if (!onIt) record("tsz-unreachable-by-tab", tszWhere, "24 Tab presses from the top of the page never reached it");
      else {
        const ring = await page.evaluate(() => {
          const b = document.getElementById("textSizeBtn");
          const cs = getComputedStyle(b);
          return { visible: b.matches(":focus-visible"), width: parseFloat(cs.outlineWidth) || 0, style: cs.outlineStyle };
        });
        if (!ring.visible || ring.style === "none" || ring.width < 2) {
          record("tsz-no-focus-ring", tszWhere, "focused by keyboard it draws outline " + ring.style + " " +
            ring.width + "px and :focus-visible is " + ring.visible);
        }
        /* THE CYCLE, one key at a time. Enter, then Space, then Space, which
           is also the claim that every step is at most two presses away and
           that the third press comes home. */
        const want = [["Enter", "125", "20px"], ["Space", "150", "24px"], ["Space", "100", "16px"]];
        for (const [key, step, rootPx] of want) {
          await page.keyboard.press(key);
          await page.waitForTimeout(300);
          const now = await tszState();
          checks++;
          if (now.step !== step) {
            record("tsz-cycle-wrong", tszWhere, key + " from the previous step left data-textsize=" +
              JSON.stringify(now.step) + ", expected " + step);
            break;
          }
          if (now.rootPx !== rootPx) {
            record("tsz-root-not-scaled", tszWhere, "at " + step + "% the root font-size is " + now.rootPx +
              ", expected " + rootPx + ". The whole page scales from this one declaration or nothing does.");
          }
          if (now.seen !== step + "%") record("tsz-value-stale", tszWhere, "at " + step + "% the button still shows " + JSON.stringify(now.seen));
          if (now.name.indexOf("Text size: " + step + " percent.") !== 0) {
            record("tsz-name-stale", tszWhere, "at " + step + "% the accessible name is " + JSON.stringify(now.name) +
              ". A name that does not follow the value is worse than no name.");
          }
          if (now.said.indexOf(step + " percent") < 0 && now.said.indexOf(step + " por ciento") < 0) {
            record("tsz-not-announced", tszWhere, "the live region says " + JSON.stringify(now.said) +
              " after the step changed to " + step);
          }
          if (now.stored !== step) record("tsz-not-persisted", tszWhere, "the device shelf holds " + JSON.stringify(now.stored) + " at step " + step);
        }
        /* And it survives the reload, because it is a DISPLAY preference and
           lives on the device (docs/DESIGN_SYSTEM.md section 7). */
        await page.keyboard.press("Enter");
        await page.waitForTimeout(250);
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(800);
        const back = await tszState();
        checks++;
        if (back.step !== "125" || back.seen !== "125%") {
          record("tsz-lost-on-reload", tszWhere, "after a reload the step is " + JSON.stringify(back.step) +
            " and the button shows " + JSON.stringify(back.seen));
        }
        if (back.name.indexOf("Text size: 125 percent.") !== 0) {
          record("tsz-name-not-restored", tszWhere, "after a reload the accessible name is " + JSON.stringify(back.name));
        }
      }
      /* Leave the context at the default, or every check after this one
         measures a page nobody asked to be enlarged. */
      await page.evaluate(() => { try { localStorage.removeItem("heat.gaitherdyn:textsize"); } catch (_) { /* private mode */ } });
    }

    /* ---- THE DISPLAY DISCLOSURE, at phone width (v0.74.0) -------------
       Below 700px the theme radios, the text size button and the colour-vision
       toggle sit behind one button. Everything about that is a state change, which is the half of
       accessibility no markup scan can see: a control hidden behind a button
       that says it is expanded, or a panel a screen reader can still walk into
       while it is closed, or an Escape that leaves focus nowhere are all
       invisible to axe and immediate to somebody using the page.

       It is a DISCLOSURE and not a dialog, so what is asserted is a
       disclosure's contract, not a dialog's: aria-expanded tracks the state,
       the panel is genuinely gone when closed, Escape closes it and puts focus
       back on the button that opened it, and the panel does NOT trap the Tab
       key. The four controls have to be the same four, still reachable, still
       named. */
    const narrow = await ctx.newPage();
    await narrow.setViewportSize({ width: 390, height: 844 });
    for (const [id, url] of [["home", "/"], ["assessment", "/assessment"], ["questions", "/questions"]]) {
      await narrow.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await narrow.waitForTimeout(900);
      const where = lang + ":display:" + id;
      checks++;
      const shut = await narrow.evaluate(() => {
        const btn = document.getElementById("displayToggle");
        const panel = document.getElementById("displayPanel");
        const box = (el) => (el ? el.getBoundingClientRect() : { width: 0, height: 0 });
        const seen = (el) => box(el).width > 0 && box(el).height > 0;
        return {
          hasButton: !!btn,
          hasPanel: !!panel,
          buttonSeen: seen(btn),
          buttonName: btn ? (btn.textContent || "").trim() : "",
          expanded: btn ? btn.getAttribute("aria-expanded") : null,
          controls: btn ? btn.getAttribute("aria-controls") : null,
          panelSeen: seen(panel),
          reachable: panel ? [...panel.querySelectorAll("input, button")]
            .filter((c) => c.getBoundingClientRect().height > 0).length : -1
        };
      });
      if (!shut.hasButton) { record("disp-no-button", where, "no Display control at 390px"); continue; }
      if (!shut.hasPanel) { record("disp-no-panel", where, "the Display button controls nothing"); continue; }
      if (!shut.buttonSeen) record("disp-button-hidden", where, "the Display button is not drawn at 390px");
      if (!shut.buttonName) record("disp-button-unnamed", where, "the Display button has no text");
      if (shut.expanded !== "false") record("disp-expanded-wrong-closed", where, "aria-expanded is " + shut.expanded + " before anything was pressed");
      if (shut.controls !== "displayPanel") record("disp-no-aria-controls", where, "aria-controls is " + JSON.stringify(shut.controls));
      if (shut.panelSeen) record("disp-panel-open-at-rest", where, "the panel is drawn before the button was pressed");
      if (shut.reachable !== 0) record("disp-panel-reachable-closed", where, shut.reachable + " controls are still reachable inside a closed panel");

      await narrow.click("#displayToggle");
      await narrow.waitForTimeout(250);
      checks++;
      const open = await narrow.evaluate(() => {
        const btn = document.getElementById("displayToggle");
        const panel = document.getElementById("displayPanel");
        const r = panel.getBoundingClientRect();
        return {
          expanded: btn.getAttribute("aria-expanded"),
          panelSeen: r.width > 0 && r.height > 0,
          offscreen: r.left < 0 || r.right > document.documentElement.clientWidth,
          themes: panel.querySelectorAll("#themeSeg input[type=radio]").length,
          cb: !!panel.querySelector("#cbToggle"),
          tsz: !!panel.querySelector("#textSizeBtn"),
          named: [...panel.querySelectorAll("input, button")].every((c) => {
            const l = c.closest("label");
            return !!(c.getAttribute("aria-label") || (l && (l.textContent || "").trim()) || (c.textContent || "").trim());
          })
        };
      });
      if (open.expanded !== "true") record("disp-expanded-wrong-open", where, "aria-expanded is " + open.expanded + " after pressing");
      if (!open.panelSeen) record("disp-panel-not-drawn", where, "the panel did not appear");
      if (open.offscreen) record("disp-panel-offscreen", where, "part of the open panel is outside the viewport");
      if (open.themes !== 3) record("disp-themes-missing", where, open.themes + " theme options inside the panel, expected 3");
      if (!open.cb) record("disp-colorblind-missing", where, "the colour-vision toggle is not in the panel");
      if (!open.tsz) record("disp-textsize-missing", where, "the text size button is not in the panel");
      if (!open.named) record("disp-control-unnamed", where, "a control inside the panel has no accessible name");

      /* Tab must LEAVE. A disclosure that holds the key is a dialog wearing a
         button's clothes, and this one is not announced as a dialog. */
      for (let i = 0; i < 8; i++) await narrow.keyboard.press("Tab");
      const escaped = await narrow.evaluate(() => {
        const panel = document.getElementById("displayPanel");
        const a = document.activeElement;
        return !panel.contains(a);
      });
      checks++;
      if (!escaped) record("disp-focus-trapped", where, "eight Tab presses never left the panel");

      await narrow.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await narrow.waitForTimeout(700);
      await narrow.click("#displayToggle");
      await narrow.waitForTimeout(200);
      await narrow.keyboard.press("Escape");
      await narrow.waitForTimeout(200);
      checks++;
      const closed = await narrow.evaluate(() => {
        const btn = document.getElementById("displayToggle");
        const panel = document.getElementById("displayPanel");
        const r = panel.getBoundingClientRect();
        return {
          expanded: btn.getAttribute("aria-expanded"),
          panelSeen: r.width > 0 && r.height > 0,
          focused: document.activeElement ? document.activeElement.id : ""
        };
      });
      if (closed.expanded !== "false") record("disp-escape-not-closed", where, "aria-expanded is " + closed.expanded + " after Escape");
      if (closed.panelSeen) record("disp-escape-still-drawn", where, "the panel is still drawn after Escape");
      if (closed.focused !== "displayToggle") record("disp-escape-no-focus-return", where, "focus went to " + JSON.stringify(closed.focused) + " instead of back to the button");
    }
    /* And the wide layout is the one it always was: no button, four controls
       in the row. A collapse that leaked upward would be a regression on the
       surface most of this product is read on. */
    await narrow.setViewportSize({ width: 1280, height: 900 });
    await narrow.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 30000 });
    await narrow.waitForTimeout(800);
    checks++;
    const wide = await narrow.evaluate(() => {
      const seen = (el) => { const r = el ? el.getBoundingClientRect() : null; return !!r && r.width > 0 && r.height > 0; };
      return {
        button: seen(document.getElementById("displayToggle")),
        theme: seen(document.getElementById("themeSeg")),
        cb: seen(document.getElementById("cbToggle")),
        textsize: seen(document.getElementById("textSizeBtn")),
        lang: seen(document.getElementById("langSeg"))
      };
    });
    if (wide.button) record("disp-button-at-desktop", lang + ":display:wide", "the Display button is drawn at 1280px");
    for (const [k, v] of Object.entries(wide)) {
      if (k !== "button" && !v) record("disp-control-lost-at-desktop", lang + ":display:wide", k + " is not drawn at 1280px");
    }
    await narrow.close();

    await page.close();
    await ctx.close();
  }
  return checks;
}
