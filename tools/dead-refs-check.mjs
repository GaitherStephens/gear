#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE DEAD REFERENCE GATE (v0.91.0).

   WHY THIS EXISTS. The "Post comment" button carried class="btn" from the day
   the register form shipped. No stylesheet in this repo has ever defined .btn.
   So the final control of the whole comment flow, the one a person presses
   after writing out their objection to a clinical question, rendered as a 30px
   unstyled browser default for weeks. Nothing errored. Nothing alerted. The
   page looked broken to a reader and looked fine to everybody who built it,
   because a class that does not exist is not a syntax error, it is silence.

   That is one instance of a class of defect, and the class is: a NAME in the
   markup that points at NOTHING. A class with no rule. An id referenced by
   `for=` or `aria-controls=` that no element ever has. A link to a page this
   site does not ship. A data- attribute the code reads and nothing writes.
   Every one is invisible until a person hits it.

   THE RESOLUTION RULE, and it is a rule rather than a list. A class is alive
   when something actually uses it:
     1. a stylesheet rule names it (heat.css, heat-flag.css, or an inline
        <style> block in a served page, which is where 404.html's .nf lives);
     2. the app's own JavaScript SELECTS it (querySelector, closest, matches,
        getElementsByClassName) - a pure behaviour hook is legitimate and
        .gd-flag-form is one;
     3. a build or assurance tool names it (tools/*.mjs, assurance/*.mjs) -
        .relcand is a marker four generators read the release label out of;
     4. it is a BEM base whose modifiers carry the styling (.evd__sens is
        styled only as .evd__sens--low / --moderate / --high, and the base is
        the grouping hook those hang off).
   Anything else is dead and this gate fails on it. There is an ALLOW list
   below and it is currently empty on purpose: every finding of this gate's
   first run was fixed rather than excused.

   Runs in `npm run gate`, after the generators, because questions.html and
   evidence.html are emitted by tools and the emitted HTML is what is served.
--------------------------------------------------------------------------- */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const WEB = join(ROOT, "apps/web");
const read = (p) => readFileSync(p, "utf8");

const fail = [];
const counts = {};

/* Anything genuinely external: a class a third party puts on our elements, or
   an id a browser feature owns. Each entry needs a reason beside it. Empty is
   the correct state; an entry here is a deviation and reads like one. */
const ALLOW_CLASSES = new Map([
  // e.g. ["sentry-error-embed", "injected by the Sentry loader, not ours"],
]);
const ALLOW_IDS = new Map([
]);

// ---------------------------------------------------------------------------
// Gather.
// ---------------------------------------------------------------------------
const htmlFiles = readdirSync(WEB).filter((f) => f.endsWith(".html")).sort();
const cssFiles = readdirSync(WEB).filter((f) => f.endsWith(".css")).sort();
/* The app's own scripts. assessment.js is the BUILD OUTPUT of src/app.ts and
   is minified, so the source is read instead: reading both would double-count
   and reading the bundle alone would report generated names. */
const jsFiles = readdirSync(WEB)
  .filter((f) => f.endsWith(".js") && f !== "assessment.js").sort();
const srcFiles = ["src/app.ts", "src/i18n.ts"];

const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");

const html = new Map(htmlFiles.map((f) => [f, read(join(WEB, f))]));
const scripts = new Map(
  [...jsFiles, ...srcFiles].map((f) => [f, stripComments(read(join(WEB, f)))]));

let styleSheets = cssFiles.map((f) => read(join(WEB, f))).join("\n");
for (const [f, s] of html) {
  for (const m of s.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) styleSheets += "\n" + m[1];
}
styleSheets = styleSheets.replace(/\/\*[\s\S]*?\*\//g, " ");

let toolText = "";
for (const dir of ["tools", "assurance"]) {
  for (const f of readdirSync(join(ROOT, dir))) {
    if (f.endsWith(".mjs") || f.endsWith(".json")) toolText += "\n" + read(join(ROOT, dir, f));
  }
}

// ---------------------------------------------------------------------------
// 1. Every class named in served HTML or in the app's own JS resolves.
// ---------------------------------------------------------------------------
const cssClasses = new Set(
  [...styleSheets.matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)].map((m) => m[1]));
/* Selected by script: a behaviour hook with no styling is a legitimate class,
   and refusing them would push people to invent styling that does nothing. */
const queried = new Set();
for (const [, s] of scripts) {
  for (const m of s.matchAll(/(?:querySelector|querySelectorAll|closest|matches)\(\s*["'`]([^"'`]+)/g))
    for (const c of m[1].matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)) queried.add(c[1]);
  for (const m of s.matchAll(/getElementsByClassName\(\s*["']([^"']+)/g))
    m[1].split(/\s+/).forEach((c) => queried.add(c));
}

const classUses = new Map();
const noteClass = (c, where) => {
  if (!c || /[^\w-]/.test(c)) return;      // template holes, not class names
  (classUses.get(c) ?? classUses.set(c, new Set()).get(c)).add(where);
};
for (const [f, s] of html)
  for (const m of s.matchAll(/\sclass="([^"]*)"/g))
    m[1].split(/\s+/).forEach((c) => noteClass(c, f));
for (const [f, s] of scripts) {
  for (const m of s.matchAll(/class="([^"]*)"/g)) m[1].split(/\s+/).forEach((c) => noteClass(c, f));
  for (const m of s.matchAll(/class='([^']*)'/g)) m[1].split(/\s+/).forEach((c) => noteClass(c, f));
  for (const m of s.matchAll(/classList\.(?:add|remove|toggle)\(\s*["']([^"']+)["']/g)) noteClass(m[1], f);
  for (const m of s.matchAll(/(?:className|class)\s*=\s*["']([^"'<>]*)["']/g))
    m[1].split(/\s+/).forEach((c) => noteClass(c, f));
}

/* A BEM base is alive when a modifier or element of it is styled: .evd__sens
   carries no rule of its own and every .evd__sens--* does. */
const baseStyled = (c) =>
  [...cssClasses].some((d) => d.startsWith(c + "--") || d.startsWith(c + "__"));

const deadClasses = [];
for (const [c, where] of [...classUses].sort()) {
  if (cssClasses.has(c) || queried.has(c) || ALLOW_CLASSES.has(c)) continue;
  if (new RegExp(`(^|[^\\w-])${c}([^\\w-]|$)`).test(toolText)) continue;
  if (baseStyled(c)) continue;
  deadClasses.push(`class .${c} is named in ${[...where].sort().join(", ")} and nothing defines it ` +
    "(no stylesheet rule, no script selector, no tool)");
}
fail.push(...deadClasses);
counts.classes = classUses.size;
counts.cssClasses = cssClasses.size;

// ---------------------------------------------------------------------------
// 2. Every id a page POINTS AT exists somewhere that can create it.
//    Pointers: for=, aria-controls=, aria-labelledby=, aria-describedby=,
//    href="#x", and getElementById in the app's own scripts. Definitions are
//    unioned across markup AND scripts, because register.js and revision.js
//    write their whole view with innerHTML.
// ---------------------------------------------------------------------------
const ids = new Set();
for (const [, s] of html) for (const m of s.matchAll(/\sid="([^"]+)"/g)) ids.add(m[1]);
for (const [, s] of scripts) {
  for (const m of s.matchAll(/\bid="([^"{<>]+)"/g)) ids.add(m[1]);
  for (const m of s.matchAll(/\.id\s*=\s*["']([^"']+)["']/g)) ids.add(m[1]);
  for (const m of s.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["']([^"']+)["']/g)) ids.add(m[1]);
}
const idRefs = new Map();
const noteId = (v, where, how) => {
  for (const id of String(v).trim().split(/\s+/)) {
    if (!id || /[^\w:.-]/.test(id)) continue;
    (idRefs.get(id) ?? idRefs.set(id, new Set()).get(id)).add(`${where} (${how})`);
  }
};
for (const [f, s] of html) {
  for (const a of ["for", "aria-controls", "aria-labelledby", "aria-describedby"])
    for (const m of s.matchAll(new RegExp(`\\s${a}="([^"]+)"`, "g"))) noteId(m[1], f, a);
  for (const m of s.matchAll(/\shref="#([^"]+)"/g)) noteId(m[1], f, "href#");
}
for (const [f, s] of scripts) {
  for (const a of ["for", "aria-controls", "aria-labelledby", "aria-describedby"])
    for (const m of s.matchAll(new RegExp(`${a}="([^"{<>]+)"`, "g"))) noteId(m[1], f, a);
  for (const m of s.matchAll(/getElementById\(\s*["']([^"']+)["']/g)) noteId(m[1], f, "getElementById");
  for (const m of s.matchAll(/setAttribute\(\s*["'](aria-controls|aria-labelledby|aria-describedby)["']\s*,\s*["']([^"']+)["']/g))
    noteId(m[2], f, m[1]);
}
for (const [id, where] of [...idRefs].sort()) {
  if (ids.has(id) || ALLOW_IDS.has(id)) continue;
  fail.push(`id #${id} is pointed at by ${[...where].sort().join(", ")} and no element ever has it`);
}
counts.ids = ids.size;
counts.idRefs = idRefs.size;

// ---------------------------------------------------------------------------
// 3. Every internal link and asset reference resolves to something we ship.
//    The routes are extensionless on Cloudflare Pages, so /register means
//    register.html; /assessment.html means itself.
// ---------------------------------------------------------------------------
const shipped = new Set();
const walk = (dir, prefix = "") => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "src") continue;                     // TypeScript source, not served
    if (e.isDirectory()) walk(join(dir, e.name), prefix + e.name + "/");
    else shipped.add(prefix + e.name);
  }
};
walk(WEB);
const resolves = (p) => {
  const clean = p.replace(/^\//, "").replace(/[?#].*$/, "");
  if (clean === "") return true;                        // "/" is index.html
  return shipped.has(clean) || shipped.has(clean + ".html") ||
    shipped.has(clean + "/index.html") || shipped.has(clean.replace(/\/$/, "") + ".html");
};
const linkRefs = new Map();
for (const [f, s] of html) {
  for (const m of s.matchAll(/\s(?:href|src)="(\/[^"#?][^"]*|\/)"/g))
    (linkRefs.get(m[1]) ?? linkRefs.set(m[1], new Set()).get(m[1])).add(f);
}
for (const [f, s] of scripts) {
  for (const m of s.matchAll(/\s(?:href|src)="(\/[^"#?{<>][^"{<>]*)"/g))
    (linkRefs.get(m[1]) ?? linkRefs.set(m[1], new Set()).get(m[1])).add(f);
}
for (const [href, where] of [...linkRefs].sort()) {
  if (resolves(href)) continue;
  fail.push(`link ${href} in ${[...where].sort().join(", ")} points at a file this site does not ship`);
}
counts.links = linkRefs.size;

// ---------------------------------------------------------------------------
// 4. Every data- attribute the code READS is written by something.
//    The reverse of the class defect: code looking for a hook nobody sets is
//    a handler that silently never runs.
// ---------------------------------------------------------------------------
const dataWritten = new Set();
for (const [, s] of html) for (const m of s.matchAll(/\s(data-[\w-]+)[=>\s]/g)) dataWritten.add(m[1]);
for (const [, s] of scripts) {
  for (const m of s.matchAll(/[\s"'](data-[\w-]+)(?:="|['"\s>])/g)) dataWritten.add(m[1]);
  for (const m of s.matchAll(/setAttribute\(\s*["'](data-[\w-]+)["']/g)) dataWritten.add(m[1]);
  for (const m of s.matchAll(/dataset\.([A-Za-z0-9]+)/g))
    dataWritten.add("data-" + m[1].replace(/[A-Z]/g, (c) => "-" + c.toLowerCase()));
}
const dataRead = new Map();
for (const [f, s] of scripts) {
  for (const m of s.matchAll(/getAttribute\(\s*["'](data-[\w-]+)["']/g))
    (dataRead.get(m[1]) ?? dataRead.set(m[1], new Set()).get(m[1])).add(f);
  for (const m of s.matchAll(/\[(data-[\w-]+)[\]=]/g))
    (dataRead.get(m[1]) ?? dataRead.set(m[1], new Set()).get(m[1])).add(f);
}
for (const [attr, where] of [...dataRead].sort()) {
  if (dataWritten.has(attr)) continue;
  fail.push(`${attr} is read by ${[...where].sort().join(", ")} and nothing ever writes it`);
}
counts.dataRead = dataRead.size;

// ---------------------------------------------------------------------------
// 5. Two files that must agree about one value.
//    The register is ONE register for the whole standard: register.html tells
//    the list which site key to ask for, and register-count.js asks the same
//    service for the number the homepage prints. They were two literals with
//    nothing comparing them, and the failure mode is a homepage saying
//    "12 proposals are open now" above a page listing fourteen.
// ---------------------------------------------------------------------------
{
  const rh = html.get("register.html") ?? "";
  const rc = scripts.get("register-count.js") ?? "";
  const onPage = (rh.match(/id="registerRoot"[^>]*data-site="([^"]+)"/) || [])[1];
  const onHome = (rc.match(/\?site=([A-Za-z0-9.-]+)/) || [])[1];
  if (!onPage) fail.push("register.html: #registerRoot has lost its data-site");
  if (!onHome) fail.push("register-count.js: the homepage count asks for no site key");
  if (onPage && onHome && onPage !== onHome) {
    fail.push(`the register list asks for "${onPage}" and the homepage count asks for ` +
      `"${onHome}", so the two numbers are about different registers`);
  }
  counts.registerKey = onPage ?? "?";
}

// ---------------------------------------------------------------------------
// The gate dies by matching nothing, so say what it matched.
// ---------------------------------------------------------------------------
if (classUses.size < 150 || idRefs.size < 10 || linkRefs.size < 20) {
  fail.push(`this gate found almost nothing (${classUses.size} classes, ${idRefs.size} id references, ` +
    `${linkRefs.size} links). Its extractors have stopped matching the files.`);
}

if (fail.length) {
  console.error(`DEAD REFERENCE CHECK FAILED: ${fail.length}`);
  for (const f of fail) console.error("  - " + f);
  console.error("\nA name that points at nothing fails quietly: the control renders as an");
  console.error("unstyled default, the label controls nothing, the link 404s. Fix the name or");
  console.error("define the thing. ALLOW_CLASSES / ALLOW_IDS in this file take a reason.");
  process.exit(1);
}
console.log(
  `dead-reference check passed: ${counts.classes} class name(s) in served HTML and app JS all resolve ` +
  `against ${counts.cssClasses} stylesheet classes, script selectors and build tools; ` +
  `${counts.idRefs} id reference(s) all land on one of ${counts.ids} ids; ` +
  `${counts.links} internal link(s) and asset(s) all ship; ` +
  `${counts.dataRead} data- attribute(s) read are all written; ` +
  `the register list and the homepage count both ask for ${counts.registerKey}`);
