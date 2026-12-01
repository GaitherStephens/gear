#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE TEXT SIZE AND GREYSCALE GATE (v0.80.0). Blocking.

   TWO CLAIMS THIS RELEASE MAKES THAT NOTHING ELSE MEASURES.

   1. "The font size button works for the entire site." W3C Technique G178
      gives the test procedure literally: increase the text to the largest
      step, then verify no clipping and no overlap. Doing that by eye on eight
      pages times three steps times two widths is 48 inspections nobody will
      repeat next release, so it is done here: every served page, every step,
      at 390 and at 320, failing on horizontal overflow (WCAG 1.4.10 Reflow,
      which the criterion measures at 320 CSS pixels) and on any text box that
      has grown outside the element that is supposed to contain it (1.4.12's
      failure F104, clipped or overlapped text).

   2. "Colour never carries meaning alone." That is WCAG 1.4.1 and it is the
      condition the whole categorical palette in v0.80.0 rests on. It is
      proved by rendering the surfaces that carry colour with ALL colour
      removed, and checking that every state still names itself in words. A
      greyscale screenshot is not an assertion; the words are.

   WHAT THIS DOES NOT DO. It does not judge whether the largest step LOOKS
   good, and it cannot tell a cramped layout from a broken one. It fails on
   geometry: content pushed outside the viewport, and text pushed outside its
   own container. Everything softer than that is in the screenshots taken by
   hand and recorded in docs/ACCESSIBILITY_STATUS_REPORT.md.
--------------------------------------------------------------------------- */
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

/* VE_ROOT points the same walk at a BUILT DEPLOYMENT (for example
   dist/example-community), which is an explicit owner instruction: every
   change lands on every deployment and is verified on each. The transform that
   produces a deployment rewrites the chrome, so "it passed on apps/web" is not
   a statement about what a community deployment serves. */
const ROOT = process.env.VE_ROOT
  ? join(process.cwd(), process.env.VE_ROOT)
  : join(dirname(fileURLToPath(import.meta.url)), "..", "apps", "web");
const PORT = Number(process.env.VE_PORT || 8907);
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

const ROUTES = [
  ["home", "/"], ["assessment", "/assessment"], ["questions", "/questions"],
  ["evidence", "/evidence"], ["governance", "/governance"],
  ["changelog", "/changelog"], ["register", "/register"], ["crosswalk", "/crosswalk"],
  ["revision", "/revision"],
  ["sample-worker", "/assessment#sample=chronic"],
];
const STEPS = ["100", "125", "150"];
const WIDTHS = [[390, 844], [320, 720]];

const problems = [];
const browser = await chromium.launch();
let measured = 0;

/* Text that has grown outside the box that is supposed to hold it. Measured
   on elements with a real border or background, because those are the boxes a
   reader can SEE the text escape from; a bare div with no edge cannot clip
   anything visibly and would only produce noise. */
const OVERFLOW_PROBE = () => {
  const out = [];
  const boxes = document.querySelectorAll(
    ".card, .plain, .warn, .badge, .chip, .catline, .seg label, .cbtoggle, .tszbtn, .dispbtn, " +
    ".primary, .secondary, .cta, .qopt, .flagchip, .schip, .fact, nav.footnav a, .dtoggle");
  for (const b of boxes) {
    /* A closed <details> still lays its body out (content-visibility), so its
       children report the size they WOULD have. That is not an overflow, it
       is a drawer nobody has opened. */
    if (b.closest("details:not([open])") && !b.closest("summary")) continue;
    const r = b.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    // A child that sticks out of its parent's painted box by more than a
    // pixel of rounding is text the box has not grown to hold.
    for (const c of b.children) {
      const cr = c.getBoundingClientRect();
      if (cr.width === 0 && cr.height === 0) continue;
      const cs = getComputedStyle(c);
      if (cs.position === "absolute" || cs.position === "fixed") continue;
      /* A rotated element reports the bounding box of its DIAGONAL, so a
         chevron always looks like it is 3px outside its parent. This probe is
         hunting clipped and overlapping TEXT, not transform geometry. */
      if (cs.transform && cs.transform !== "none") continue;
      if (cr.right > r.right + 1.5 || cr.bottom > r.bottom + 1.5) {
        out.push((b.className || b.tagName) + " > " + (c.className || c.tagName) +
          " overflows by " + Math.round(Math.max(cr.right - r.right, cr.bottom - r.bottom)) + "px");
      }
    }
    // A box whose own scroll height exceeds its clipped height is clipping.
    if (getComputedStyle(b).overflow === "hidden" && b.scrollHeight > b.clientHeight + 1.5) {
      out.push((b.className || b.tagName) + " clips " + (b.scrollHeight - b.clientHeight) + "px of its own text");
    }
  }
  return out.slice(0, 5);
};

for (const step of STEPS) {
  for (const [w, h] of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((z) => {
      try { localStorage.setItem("heat.gaitherdyn:textsize", z); } catch (_) { /* private mode */ }
    }, step);
    const page = await ctx.newPage();
    for (const [id, url] of ROUTES) {
      try {
        await page.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(900);
        measured++;
        const applied = await page.evaluate(() => document.documentElement.dataset.textsize);
        if (applied !== step) {
          problems.push(`${id} @${step}% ${w}px: the root carries data-textsize="${applied}". The control did not apply.`);
          continue;
        }
        /* THE BUTTON SAYS WHICH STEP IS IN FORCE, AND SAYS IT ONCE (v0.82.0).
           The control is one cycling button and all three percentages ship in
           its markup, with CSS showing the one the root attribute names. That
           is measured here, on every page and every step, because a cycling
           button whose visible value is wrong is a control that lies about the
           state of the whole site. innerText, not textContent: textContent
           would report all three and pass a broken rule. On a phone width the
           button is inside the closed Display panel, where innerText is
           correctly empty and there is nothing to compare. */
        const shown = await page.evaluate(() => {
          const b = document.getElementById("textSizeBtn");
          if (!b) return null;
          return {
            seen: (b.innerText || "").replace(/\s+/g, ""),
            hidden: b.getBoundingClientRect().height === 0,
            name: b.getAttribute("aria-label") || ""
          };
        });
        if (!shown) problems.push(`${id} @${step}% ${w}px: there is no text size button in the header.`);
        else if (!shown.hidden && shown.seen !== `${step}%`) {
          problems.push(`${id} @${step}% ${w}px: the text size button shows "${shown.seen}", not "${step}%".`);
        } else if (shown.name.indexOf(`Text size: ${step} percent.`) !== 0) {
          problems.push(`${id} @${step}% ${w}px: the button's accessible name is "${shown.name}", which does not open with the step in force.`);
        }
        const over = await page.evaluate(() =>
          document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) {
          const who = await page.evaluate(() => {
            const W = document.documentElement.clientWidth, out = [];
            for (const e of document.querySelectorAll("*")) {
              const b = e.getBoundingClientRect();
              if (b.right > W + 0.5 && b.width > 0) out.push(e.tagName + "." + String(e.className).slice(0, 40));
            }
            return out.slice(0, 3).join(" | ") || "(a text run)";
          });
          problems.push(`${id} @${step}% ${w}px: ${over}px of horizontal scroll. ${who}`);
        }
        for (const p of await page.evaluate(OVERFLOW_PROBE)) {
          problems.push(`${id} @${step}% ${w}px: ${p}`);
        }
      } catch (e) {
        problems.push(`${id} @${step}% ${w}px: SCAN ERROR ${String(e).slice(0, 140)}`);
      }
    }
    await page.close();
    await ctx.close();
  }
}

/* ---------------------------------------------------------------------------
   THE GREYSCALE PASS. Colour is removed at the browser, exactly as a
   monochrome display or a printout would remove it, and every state that
   carries a hue is then required to still name itself in words. If a check
   below fails it means a reader with no colour cannot tell two things apart
   that HEAT expects them to tell apart.
--------------------------------------------------------------------------- */
let greyChecks = 0;
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, forcedColors: null });
  const page = await ctx.newPage();
  await page.goto(BASE + "/assessment#sample=chronic", { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: "html { filter: grayscale(1) !important; }" });
  const worker = await page.$("button.viewbtn, .sampleswitch button");
  if (worker) { await worker.click().catch(() => {}); await page.waitForTimeout(500); }
  const words = await page.evaluate(() => {
    const text = (sel) => [...document.querySelectorAll(sel)].map((e) => (e.textContent || "").trim());
    return {
      catline: text(".catline"),
      chips: text(".chip"),
      toggles: text(".dtoggle"),
      grayscale: getComputedStyle(document.documentElement).filter
    };
  });
  const need = [
    ["the HUD category line names its category in words", words.catline.some((t) => /Category|No HUD category/.test(t))],
    ["the determination chips carry their own labels", words.chips.filter((t) => t.length > 2).length >= 2],
    ["every disclosure says Show or Hide in words", words.toggles.length > 0 && words.toggles.every((t) => /Show|Hide/.test(t))],
    ["the page really was rendered without colour", /grayscale/.test(words.grayscale || "")]
  ];
  for (const [what, ok] of need) {
    greyChecks++;
    if (!ok) problems.push(`greyscale: ${what} <- FAILED. Colour is carrying meaning on its own (WCAG 1.4.1).`);
  }
  await page.close();
  await ctx.close();
}

await browser.close();
server.close();

if (problems.length) {
  console.error(`VISUAL ENCODING GATE FAILED: ${problems.length}`);
  for (const p of problems) console.error("  - " + p);
  console.error("\nThe text size control is one percentage on the root element, so anything that");
  console.error("does not grow with it is a px value somebody left behind, and anything that");
  console.error("overflows is a fixed width that has to become a rem or a min-width.");
  process.exit(1);
}
console.log(`visual encoding gate passed: ${measured} page renders across ${STEPS.length} text sizes ` +
  `and ${WIDTHS.length} widths with no overflow and no clipped text, ${greyChecks} greyscale checks`);
