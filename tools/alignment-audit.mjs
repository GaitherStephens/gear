#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   ALIGNMENT AUDIT: the mechanical enforcement of three rules.

     1. Within any card or section, ALL content shares ONE alignment flow.
     2. Within a page, every top-level block starts on ONE left rail.
     3. No block of body text stops far short of the container holding it.

   The default flow is LEFT. Prose, lists, fine print and any button that
   shares a container with them start on the same left rail. Buttons keep their
   560px cap on results, but they are not centred. CENTRED flow exists only
   where an entire group centres as a unit, and a group opts in explicitly with
   class="cgroup" (see "ONE ALIGNMENT PER CONTAINER" in apps/web/heat.css).
   Exactly two groups qualify today: the end-of-page actions card, and the
   sample banner's call to action with its back link.

   This script loads every page and every results view in a real browser at
   1440px, measures the box of every direct child of every card / section /
   drawer body, and fails when one container mixes centred children with
   left-aligned children. It exists because these defects are invisible one
   card at a time and obvious all at once: a single global rule can centre
   forty buttons that should have been left, and no one can find them by
   reading CSS.

   Two further checks (added after the v0.37.0 review) catch the defects that
   are consistent INSIDE every container and still wrong across the page:

   RAIL CHECK. Every top-level block inside <main> (heading, paragraph, grid,
   card) must start on the same left x. A centred prose column inside a wider
   container gives a page two left rails: the heading starts at one x and the
   grid below it at another, which reads as two pages stacked. One rail per
   page, measured, no exceptions but .cgroup.

   DEAD-ZONE CHECK. A paragraph that sits directly in a section must not stop
   far short of that section's right edge. A 78ch cap inside a 1010px column
   inside a 1160px container left a third of every reading page empty, which
   is what "the text does not expand to the width of the box" means when a
   reader says it.

   HOW TO RUN (manual; NOT in CI, because it needs a browser):

     node tools/alignment-audit.mjs

   Run it before any UI release, and after touching heat.css or any render
   function in apps/web/src/app.ts. Exit code 0 = no violations.

   Requirements, all overridable by environment variable:
     - python3            (serves apps/web; port via HEAT_AUDIT_PORT)
     - playwright-core    (HEAT_PLAYWRIGHT_CORE=/path/to/playwright-core)
     - a chromium build   (HEAT_CHROMIUM=/path/to/headless_shell)
   On a bare Linux machine chromium may also need libXdamage, unpacked
   somewhere and named by LD_LIBRARY_PATH, with
     PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 node tools/alignment-audit.mjs
--------------------------------------------------------------------------- */

import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import net from "node:net";
import os from "node:os";
import { chromePages } from "./served-pages.mjs";

/* HEAT_AUDIT_DIR exists so a built copy elsewhere (or a before/after pair) can
   be audited without moving the script. Default is this repo's apps/web. */
const WEB_DIR = process.env.HEAT_AUDIT_DIR || fileURLToPath(new URL("../apps/web/", import.meta.url));
const PORT = Number(process.env.HEAT_AUDIT_PORT || 8879);
const BASE = `http://127.0.0.1:${PORT}`;
const VIEWPORT = { width: 1440, height: 900 };

/* ---------- thresholds (documented, not magic) ----------
   A child is CENTRED when its left and right gaps to the container's content
   box match within 8px and both are real gaps (> 24px, i.e. more than a
   rounding or a list marker). A child is LEFT when it starts on the container's
   left rail (< 24px) and does not reach the right edge (> 40px of slack), which
   is what a width-capped block or a short button looks like. Anything else
   (full-bleed blocks, right-aligned meta rows) is unclassified and ignored:
   a full-width element belongs to no flow and cannot mix with one. */
const CENTER_TOLERANCE = 8;
const CENTER_MIN_GAP = 24;
const LEFT_MAX_GAP = 24;
const LEFT_MIN_SLACK = 40;

/* Rail: two blocks share a rail when their left edges agree within 8px, which
   is under a character width and above sub-pixel layout noise. Dead zone: a
   paragraph of three or more lines (one or two lines are a label, and a short
   label is allowed to be short) must reach within 22% of its container's right
   edge. 22% is chosen against the two states this pass moved between: the
   defect measured 30-45% on every reading page, and a correct page with a
   ~900px measure inside a 1040px section measures 13-19% including the ragged
   right edge that any left-aligned text has. */
const RAIL_TOLERANCE = 8;
const DEAD_MAX_FRACTION = 0.22;
const DEAD_MIN_LINES = 3;

/* ---------- the pages and views ---------- */
/* The plain pages come from the directory (v0.91.0): this was ten filenames
   typed out, and a new page would have been measured by nothing. 404.html is
   out because it carries none of the shared chrome on purpose, which is the
   one exemption tools/served-pages.mjs names and explains. The states below
   it are states of /assessment rather than files, so they stay written out. */
const VIEWS = [
  ...chromePages().map((f) => ({
    name: f === "index.html" ? "home"
      : f === "assessment.html" ? "assessment-intro"
        : f.replace(/\.html$/, ""),
    url: "/" + f,
  })),
  {
    name: "sample-chronic-worker (drawers open)",
    url: "/assessment.html#sample=chronic",
    async setup(page) {
      await page.waitForSelector(".samplebanner h1");
      await openDrawers(page);
    }
  },
  {
    name: "sample-chronic-client",
    url: "/assessment.html#sample=chronic",
    async setup(page) {
      await page.waitForSelector(".samplebanner h1");
      // The view toggle is the second .viewseg card (the first is the switcher).
      await page.click('.viewseg:not(.sampleswitch) .viewbtn >> nth=0');
      await page.waitForTimeout(200);
      await openDrawers(page);
    }
  },
  {
    name: "question-screen",
    url: "/assessment.html",
    async setup(page) {
      await startAssessment(page);
      await page.waitForSelector(".qprogress");
    }
  },
  /* A real assessment reaches cards the sample never does: the assessor
     judgment card, the note to the next worker, the professional-disagreement
     card, and the end-of-page actions. Those are the cards a global rule can
     quietly centre, so they are audited, not assumed. */
  {
    name: "check-your-answers (real)",
    url: "/assessment.html",
    async setup(page) {
      await startAssessment(page);
      await answerEverything(page, "check-answers");
    }
  },
  {
    name: "results-worker (real, drawers open)",
    url: "/assessment.html",
    async setup(page) {
      await startAssessment(page);
      await answerEverything(page, "results");
      await openDrawers(page);
    }
  },
  {
    name: "results-client (real)",
    url: "/assessment.html",
    async setup(page) {
      await startAssessment(page);
      await answerEverything(page, "results");
      await page.click('.viewseg .viewbtn >> nth=0');
      await page.waitForTimeout(200);
      await openDrawers(page);
    }
  },
  /* The Start over confirmation (v0.88.1). A card that appears only after a
     press is a card nobody measures, and it carries four paragraphs and two
     buttons: exactly the mix a single global rule can split down two rails. */
  {
    name: "results + start over confirmation",
    url: "/assessment.html",
    async setup(page) {
      await startAssessment(page);
      await answerEverything(page, "results");
      await page.click("#startover");
      await page.waitForSelector("#confirmask");
      await page.waitForTimeout(500);
    }
  }
];

/* Assisted mode, because it is the mode that renders every worker-facing card. */
async function startAssessment(page) {
  await page.waitForSelector(".radios");
  await page.click('input[name="mode"][value="assessor_administered"]');
  await page.click(".primary");
}

/* Walks the whole instrument by taking the first offered answer, handling the
   safety stop and the diversion offer on the way. Content is irrelevant here;
   only the shape of the screens is being measured. */
async function answerEverything(page, stopAt) {
  let last = null;
  let repeats = 0;
  for (let i = 0; i < 150; i += 1) {
    const item = await page.getAttribute("html", "data-heat-item");
    if (item === stopAt) return;
    if (item === last) repeats += 1; else { repeats = 0; last = item; }
    if (repeats > 2) {
      const err = await page.$(".fielderror:not([hidden])");
      const msg = err ? (await err.textContent()).trim() : "no field error shown";
      throw new Error(`stalled on screen "${item}": ${msg}`);
    }
    if (await page.$(".qprogress")) {
      await page.evaluate((counts) => {
        const id = document.documentElement.dataset.heatItem || "";
        const nums = document.querySelectorAll(".textinput");
        if (nums.length) {
          /* A numeric screen: the alternative radios ("I do not know") would
             clear the field, so they are left alone. Values must satisfy the
             instrument's cross-field consistency rules or the walk stalls. */
          const y = new Date().getFullYear() - 2;
          nums.forEach((t) => {
            if (t.value) return;
            t.value = t.classList.contains("w4") ? String(y)
              : t.classList.contains("w2") ? "6"
              : (counts[id] || "4");
            t.dispatchEvent(new Event("input", { bubbles: true }));
          });
          return;
        }
        document.querySelectorAll(".radios").forEach((r) => {
          if (r.querySelector("input:checked")) return;
          const inp = r.querySelector("input");
          if (inp) { inp.checked = true; inp.dispatchEvent(new Event("change", { bubbles: true })); }
        });
      }, {
        months_since_permanent_housing: "96",
        months_homeless_3yr: "30",
        occasions_3yr: "4"
      });
    }
    const next = (await page.$(".primary")) || (await page.$(".secondary"));
    if (!next) throw new Error(`stuck on screen "${item}" with no way forward`);
    await next.click();
    await page.waitForTimeout(50);
  }
  throw new Error(`never reached "${stopAt}" after 150 screens`);
}

async function openDrawers(page) {
  await page.evaluate(() => {
    document.querySelectorAll("details.dcard").forEach((d) => { d.open = true; });
  });
  await page.waitForTimeout(200);
}

/* ---------- the measurement, run inside the page ---------- */
function collectViolations(opts) {
  const { centerTolerance, centerMinGap, leftMaxGap, leftMinSlack } = opts;
  const out = [];

  const label = (el) => {
    const cls = (el.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".");
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 60);
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${txt ? ` "${txt}"` : ""}`;
  };
  const heading = (el) => {
    const h = el.querySelector("h1, h2, h3, summary");
    const t = h && (h.textContent || "").replace(/\s+/g, " ").trim();
    return t ? t.slice(0, 60) : label(el);
  };

  /* Cards, sections and drawer bodies are the containers people see. Plain
     block wrappers INSIDE them (the assessor-judgment card puts its whole form
     in a bare <div class="noprint">) are containers too, because a mixed
     alignment hides there just as well as it does one level up. Flex and grid
     wrappers are filtered out below: they distribute their own children, so a
     box gap there describes a track and not an alignment choice. */
  const containers = new Set();
  for (const root of document.querySelectorAll(".card, section, .dcard__body")) {
    containers.add(root);
    for (const inner of root.querySelectorAll("div, fieldset, form")) containers.add(inner);
  }
  for (const container of containers) {
    if (container.closest(".cgroup")) continue;
    const cs = getComputedStyle(container);
    if (cs.display === "none") continue;
    // Flex and grid containers distribute their own children; box gaps there
    // describe the track, not an alignment choice.
    if (cs.display.includes("flex") || cs.display.includes("grid")) continue;
    const rect = container.getBoundingClientRect();
    if (rect.width < 80) continue;
    const contentLeft = rect.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const contentRight = rect.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);

    const centered = [];
    const lefts = [];
    const alignCentered = [];
    const alignLeft = [];

    for (const child of container.children) {
      const ccs = getComputedStyle(child);
      if (ccs.display === "none" || ccs.visibility === "hidden") continue;
      if (ccs.position === "fixed" || ccs.position === "absolute") continue;
      if (child.hasAttribute("hidden")) continue;
      const cr = child.getBoundingClientRect();
      if (cr.width < 1 || cr.height < 1) continue;
      const inGroup = !!child.closest(".cgroup");

      const leftGap = cr.left - contentLeft;
      const rightGap = contentRight - cr.right;
      const isCentered =
        Math.abs(leftGap - rightGap) < centerTolerance &&
        leftGap > centerMinGap && rightGap > centerMinGap;
      const isLeft = leftGap < leftMaxGap && rightGap > leftMinSlack;

      const entry = {
        el: label(child),
        left: Math.round(leftGap),
        right: Math.round(rightGap),
        width: Math.round(cr.width)
      };
      if (isCentered && !inGroup) centered.push(entry);
      else if (isLeft && !inGroup) lefts.push(entry);

      /* Second signal: mixed TEXT alignment among prose-carrying children.
         A box can be full width and still be centred by text-align, which the
         gap test cannot see. Buttons and links styled as buttons are excluded:
         a control centres its own label in every design system. */
      const tag = child.tagName.toLowerCase();
      const proseish = ["p", "ul", "ol", "dl", "h1", "h2", "h3", "h4", "div", "blockquote", "li"].includes(tag);
      const isControl = tag === "button" || child.classList.contains("cta") || child.classList.contains("stopcall");
      if (proseish && !isControl && !inGroup && (child.textContent || "").trim()) {
        const ta = ccs.textAlign;
        if (ta === "center") alignCentered.push(entry);
        else if (ta === "start" || ta === "left") alignLeft.push(entry);
      }
    }

    if (centered.length && lefts.length) {
      out.push({
        kind: "box",
        container: heading(container),
        containerClass: (container.getAttribute("class") || "").trim() || container.tagName.toLowerCase(),
        centered,
        lefts
      });
    } else if (alignCentered.length && alignLeft.length) {
      out.push({
        kind: "text-align",
        container: heading(container),
        containerClass: (container.getAttribute("class") || "").trim() || container.tagName.toLowerCase(),
        centered: alignCentered,
        lefts: alignLeft
      });
    }
  }
  return out;
}

/* ---------- rail + dead-zone measurement, run inside the page ----------
   Both checks walk <main> down to its top-level BLOCKS. A WRAPPER carries no
   design of its own and only positions what is inside it: <main>, the
   container (.wrap), the old prose column (.col), a plain <section>, a
   class-less <div> such as the assessment's #app. Everything else is a block:
   a heading, a paragraph, a grid, a card, a phase row. The walk stops at a
   block, because the children of a card or of a grid track keep their own
   rails by design and only the blocks are what a reader's eye lines up. */
function collectLayoutViolations(opts) {
  const { railTolerance, deadMaxFraction, deadMinLines } = opts;
  const out = { rails: null, dead: [] };
  const main = document.querySelector("main");
  if (!main) return out;

  const label = (el) => {
    const cls = (el.getAttribute("class") || "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join(".");
    const txt = (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 44);
    return `${el.tagName.toLowerCase()}${cls ? "." + cls : ""}${txt ? ` "${txt}"` : ""}`;
  };
  const isWrapper = (el) => {
    if (el.matches("main, .wrap, .col")) return true;
    const bare = !(el.getAttribute("class") || "").trim();
    return bare && (el.tagName === "SECTION" || el.tagName === "DIV" || el.tagName === "FORM");
  };
  const skipped = new Set(["SCRIPT", "STYLE", "TEMPLATE", "NOSCRIPT", "SVG", "BR"]);

  const blocks = [];
  const walk = (parent) => {
    for (const child of parent.children) {
      if (skipped.has(child.tagName)) continue;
      const cs = getComputedStyle(child);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      if (cs.position === "fixed" || cs.position === "absolute") continue;
      if (child.hasAttribute("hidden")) continue;
      /* A centred group is the one deliberate exception on the whole site. */
      if (child.classList.contains("cgroup") || child.closest(".cgroup")) continue;
      if (isWrapper(child)) { walk(child); continue; }
      const rect = child.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 1) continue;
      blocks.push({ el: child, rect });
    }
  };
  walk(main);

  /* ---- rail check ---- */
  const rails = [];
  for (const b of blocks) {
    const x = b.rect.left;
    const hit = rails.find((g) => Math.abs(g.x - x) <= railTolerance);
    if (hit) { hit.members.push(label(b.el)); }
    else rails.push({ x, members: [label(b.el)] });
  }
  if (rails.length > 1) {
    out.rails = rails
      .sort((a, b) => b.members.length - a.members.length)
      .map((r) => ({ x: Math.round(r.x), count: r.members.length, sample: r.members.slice(0, 3) }));
  }

  /* ---- dead-zone check ----
     Line boxes come from a Range over the paragraph's own contents, so the
     measurement is where the text actually ends, not where its box ends. */
  const lineEnds = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = [];
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const hit = lines.find((l) => Math.abs(l.top - r.top) < 6);
      if (hit) hit.right = Math.max(hit.right, r.right);
      else lines.push({ top: r.top, right: r.right });
    }
    return lines;
  };
  for (const b of blocks) {
    const el = b.el;
    if (el.tagName !== "P" && el.tagName !== "BLOCKQUOTE") continue;
    if (!(el.textContent || "").trim()) continue;
    const parent = el.parentElement;
    const pcs = getComputedStyle(parent);
    const prect = parent.getBoundingClientRect();
    const cLeft = prect.left + parseFloat(pcs.borderLeftWidth) + parseFloat(pcs.paddingLeft);
    const cRight = prect.right - parseFloat(pcs.borderRightWidth) - parseFloat(pcs.paddingRight);
    const cWidth = cRight - cLeft;
    if (cWidth < 200) continue;
    const lines = lineEnds(el);
    if (lines.length < deadMinLines) continue;
    const maxRight = Math.max(...lines.map((l) => l.right));
    const dead = cRight - maxRight;
    if (dead / cWidth > deadMaxFraction) {
      out.dead.push({
        el: label(el),
        lines: lines.length,
        dead: Math.round(dead),
        container: Math.round(cWidth),
        pct: Math.round((dead / cWidth) * 100)
      });
    }
  }
  return out;
}

/* ---------- plumbing ---------- */
async function waitForPort(port, timeoutMs = 8000) {
  const started = Date.now();
  for (;;) {
    const ok = await new Promise((resolve) => {
      const s = net.connect(port, "127.0.0.1");
      s.on("connect", () => { s.destroy(); resolve(true); });
      s.on("error", () => resolve(false));
    });
    if (ok) return;
    if (Date.now() - started > timeoutMs) throw new Error(`server never came up on ${port}`);
    await new Promise((r) => setTimeout(r, 150));
  }
}

function findChromium() {
  if (process.env.HEAT_CHROMIUM) return process.env.HEAT_CHROMIUM;
  const root = path.join(process.env.HOME || "", ".cache", "ms-playwright");
  if (!existsSync(root)) return null;
  const dirs = readdirSync(root);
  const shell = dirs.filter((d) => d.startsWith("chromium_headless_shell"));
  for (const d of shell) {
    const p = path.join(root, d, "chrome-linux", "headless_shell");
    if (existsSync(p)) return p;
  }
  for (const d of dirs.filter((x) => x.startsWith("chromium-"))) {
    for (const rel of [["chrome-linux", "chrome"], ["chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"]]) {
      const p = path.join(root, d, ...rel);
      if (existsSync(p)) return p;
    }
  }
  return null;
}

async function loadPlaywright() {
  const tries = [];
  if (process.env.HEAT_PLAYWRIGHT_CORE) tries.push(process.env.HEAT_PLAYWRIGHT_CORE);
  tries.push("playwright-core", "playwright", path.join(os.tmpdir(), "heatpw", "node_modules", "playwright-core"));
  for (const t of tries) {
    try {
      const spec = t.startsWith("/") ? pathToFileURL(path.join(t, "index.js")).href : t;
      const mod = await import(spec);
      // playwright-core ships CommonJS, so an ESM import lands on `default`.
      const chromium = mod.chromium ?? mod.default?.chromium;
      if (chromium) return chromium;
    } catch { /* try the next one */ }
  }
  throw new Error(
    "playwright-core not found. Install it somewhere and point HEAT_PLAYWRIGHT_CORE at it:\n" +
    `  mkdir -p ${path.join(os.tmpdir(), "heatpw")} && cd ${path.join(os.tmpdir(), "heatpw")} && npm i playwright-core`
  );
}

const chromium = await loadPlaywright();
const exe = findChromium();
if (!exe) {
  console.error("No chromium build found. Set HEAT_CHROMIUM, or run: npx playwright install chromium");
  process.exit(2);
}

const server = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1"], {
  cwd: WEB_DIR,
  stdio: "ignore"
});
const shutdown = () => { try { server.kill(); } catch { /* already gone */ } };
process.on("exit", shutdown);
process.on("SIGINT", () => { shutdown(); process.exit(130); });

let failures = 0;
let railFailures = 0;
let deadFailures = 0;
let checked = 0;
try {
  await waitForPort(PORT);
  const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
  const opts = {
    centerTolerance: CENTER_TOLERANCE,
    centerMinGap: CENTER_MIN_GAP,
    leftMaxGap: LEFT_MAX_GAP,
    leftMinSlack: LEFT_MIN_SLACK
  };

  const layoutOpts = {
    railTolerance: RAIL_TOLERANCE,
    deadMaxFraction: DEAD_MAX_FRACTION,
    deadMinLines: DEAD_MIN_LINES
  };

  console.log(
    `Alignment audit at ${VIEWPORT.width}px: one alignment flow per container, ` +
    `one left rail per page, no dead right zone beside body text\n`
  );

  for (const view of VIEWS) {
    const page = await browser.newPage({ viewport: VIEWPORT });
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    await page.goto(BASE + view.url, { waitUntil: "networkidle" });
    if (view.setup) await view.setup(page);
    await page.waitForTimeout(120);
    const violations = await page.evaluate(collectViolations, opts);
    const layout = await page.evaluate(collectLayoutViolations, layoutOpts);
    checked += 1;

    if (pageErrors.length) {
      console.log(`  ! ${view.name}: page errors: ${pageErrors.join(" | ")}`);
    }
    const railBad = layout.rails ? 1 : 0;
    const deadBad = layout.dead.length;
    if (violations.length === 0 && !railBad && !deadBad) {
      console.log(`  ok  ${view.name}`);
    } else {
      failures += violations.length;
      railFailures += railBad;
      deadFailures += deadBad;
      const parts = [];
      if (violations.length) parts.push(`${violations.length} container(s) mixing alignments`);
      if (railBad) parts.push(`${layout.rails.length} left rails`);
      if (deadBad) parts.push(`${deadBad} paragraph(s) short of the container`);
      console.log(`  FAIL ${view.name}: ${parts.join(", ")}`);
      for (const v of violations) {
        console.log(`      container: ${v.container}  [${v.containerClass}]  (${v.kind})`);
        for (const c of v.centered) console.log(`        centered: ${c.el}  (gaps ${c.left}/${c.right}, w${c.width})`);
        for (const l of v.lefts) console.log(`        left:     ${l.el}  (gaps ${l.left}/${l.right}, w${l.width})`);
      }
      if (railBad) {
        for (const r of layout.rails) {
          console.log(`      rail x=${r.x}  (${r.count} block(s))`);
          for (const s of r.sample) console.log(`        ${s}`);
        }
      }
      for (const d of layout.dead) {
        console.log(`      dead zone ${d.pct}% (${d.dead}px of ${d.container}px, ${d.lines} lines): ${d.el}`);
      }
    }
    await page.close();
  }
  await browser.close();
} finally {
  shutdown();
}

const total = failures + railFailures + deadFailures;
console.log(
  `\n${checked} view(s) checked, ${total} violation(s): ` +
  `${failures} mixed alignment, ${railFailures} multi-rail page(s), ${deadFailures} short paragraph(s).`
);
if (total) {
  if (failures) {
    console.log(
      "\nMixed alignment: everything in a container flows LEFT, unless the WHOLE\n" +
      "group is centred, in which case wrap it and give it class=\"cgroup\"."
    );
  }
  if (railFailures) {
    console.log(
      "\nMulti-rail: nothing between <main> and a block may cap or centre itself.\n" +
      "One rail per page is the container's own left padding edge."
    );
  }
  if (deadFailures) {
    console.log(
      "\nShort paragraph: the reading measure and the container disagree. Either\n" +
      "the container is too wide for one column of text or the measure is too\n" +
      "narrow for the container. Change one of the two, not the paragraph."
    );
  }
  process.exit(1);
}
console.log("One alignment flow per container, one rail per page, no dead zones.");
