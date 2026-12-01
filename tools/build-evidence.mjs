// Generates apps/web/evidence.html (the public Evidence Register) from
// instrument + evidence.json. FAILS if any instrument item lacks an entry:
// the register can never silently fall out of sync with the instrument.
import fs from "node:fs";
const inst = JSON.parse(fs.readFileSync("instruments/core/0.1.0-pilot/core.json", "utf8"));
const reg = JSON.parse(fs.readFileSync("instruments/core/0.1.0-pilot/evidence.json", "utf8"));
const ver = (fs.readFileSync("apps/web/assessment.html", "utf8").match(/"version":"([\d.]+)"/) || [,"0.0.0"])[1];
/* The release-candidate label, read from the same page the version is read
   from, for the same reason: a label typed into three generators is a label
   that disagrees with the site the first time it changes. Empty string when
   the site is not carrying one. */
const relCand = (fs.readFileSync("apps/web/assessment.html", "utf8").match(/<span class="ver relcand">[^<]*<\/span>/) || [""])[0];
const byId = new Map(reg.entries.map(e => [e.id, e]));
const allItems = [...inst.core.map(i => ({ ...i, module: null })),
  ...inst.modules.flatMap(m => m.items.map(i => ({ ...i, module: m.title })))];
const byId2 = new Map(allItems.map(i => [i.id, i]));
const missing = allItems.filter(i => !byId.has(i.id));
if (missing.length) { console.error("Missing evidence entries:", missing.map(i => i.id)); process.exit(1); }
const orphans = reg.entries.filter(e => !allItems.some(i => i.id === e.id));
if (orphans.length) { console.error("Orphan entries:", orphans.map(e => e.id)); process.exit(1); }

/* ---------------------------------------------------------------------------
   PLAIN WORDS (v0.71.0, owner ruling). This register keeps its precise text
   and gains a summary a sixth-grader can read at three levels: one for the
   page, one for each group of questions, and one sentence on every entry
   saying what that question is for. The precise entry stays under it, word for
   word as it was.

   All of it is read from evidence.json, never written here, for the reason the
   rest of this file already works that way: apps/web/evidence.html is a build
   artifact and a hand edit to it accomplishes nothing except drift. The three
   guards below are the same kind as the missing/orphan pair above them, and
   they exist for the same reason: an entry that ships without its plain
   sentence is a question no ordinary reader can find their way into, and
   nothing else in the build would notice.

   The reading level is gated in packages/test-scenarios/src/readability.test.ts,
   which scores these strings out of evidence.json AND out of the built page,
   and fails above grade 6.0 or on a sentence over 16 words.
--------------------------------------------------------------------------- */
const GROUPS = [
  { id: "core", title: "Questions everyone gets", items: inst.core },
  ...inst.modules.map((m) => ({ id: m.id, title: m.title, items: m.items }))
];
const plainProblems = [
  ...(typeof reg.plainPage === "string" && reg.plainPage.trim() ? [] : ["plainPage is missing or empty"]),
  ...GROUPS.filter((g) => !(reg.plainGroups ?? {})[g.id]).map((g) => `plainGroups.${g.id} is missing`),
  ...Object.keys(reg.plainGroups ?? {}).filter((k) => !GROUPS.some((g) => g.id === k))
    .map((k) => `plainGroups.${k} names a group the instrument no longer has`),
  ...reg.entries.filter((e) => !(typeof e.plain === "string" && e.plain.trim()))
    .map((e) => `${e.id} has no "plain" sentence`)
];
if (plainProblems.length) {
  console.error("build-evidence: the plain-words summaries are incomplete:");
  for (const m of plainProblems) console.error(`  - ${m}`);
  console.error("Every page, every group and every entry opens with one, by owner ruling.");
  process.exit(1);
}

/* ---------------------------------------------------------------------------
   GENERATED: "What this answer changes".
   Scanned mechanically from the engine sources on every build, never hand
   maintained: if a rule stops reading an item, the item stops naming that rule
   here on the next build, with no editing anywhere.

   Method. Every rule-id string literal in the engine sources (SN-R1, CH-R9b,
   HC-R2a, SS-R19, RA-R4, XC-R1, IA-R1b, ID-R3) marks a rule definition. For
   each one, take its block: backwards to the condition line that guards it
   (stopping at the close of the previous block), forwards to the end of the
   rule object. Collect every item id referenced in that block, resolving
   CORE.* constant names against the instrument schema and file-level id
   arrays by name. Flags are scanned the same way out of deriveFlags.ts, where
   the flag name plays the part of the rule id.
--------------------------------------------------------------------------- */
const ENGINE_DIRS = ["packages/assessment-engine/src", "packages/chronicity-engine/src"];
const engineFiles = ENGINE_DIRS.flatMap((d) =>
  fs.readdirSync(d).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => `${d}/${f}`)
);

// CORE.<name> -> item id, read from the schema so the mapping is never copied.
const schemaSrc = fs.readFileSync("packages/instrument-schema/src/index.ts", "utf8");
const coreDecl = schemaSrc.slice(schemaSrc.indexOf("export const CORE = {"));
const coreNames = new Map(
  [...coreDecl.slice(0, coreDecl.indexOf("} as const;")).matchAll(/(\w+):\s*"([a-z][a-z0-9_]*)"/g)]
    .map((m) => [m[1], m[2]])
);
const itemIdSet = new Set(allItems.map((i) => i.id));

const RULE_LITERAL = /"([A-Z]{2,4}-[A-Za-z0-9]+)"/g;
const FLAG_PUSH = /flags\.push\("([a-z0-9_]+)"\)/g;
// Non-global twins: .test() on a /g regex carries lastIndex between calls and
// silently skips every other match, which merges neighbouring rule blocks.
const HAS_RULE = /"[A-Z]{2,4}-[A-Za-z0-9]+"/;
const HAS_FLAG = /flags\.push\("[a-z0-9_]+"\)/;
const OPENER = /^(if\s*\(|for\s*\(|\}\s*else\s+if\s*\(|else\s+if\s*\()/;
const PUSHER = /^(add|raise|option|ref|options\.push|conflicts\.push|reasoning\.push|entries\.push|triggers\.push|flags\.push)\s*\(/;
const LOOKBACK = 14;
const LOOKAHEAD = 12;

/** Item ids named in a slice of source text (CORE.x, "literal_id", ID_ARRAY). */
function itemsIn(text, constArrays) {
  const found = new Set();
  for (const m of text.matchAll(/CORE\.(\w+)/g)) {
    const id = coreNames.get(m[1]);
    if (id && itemIdSet.has(id)) found.add(id);
  }
  for (const m of text.matchAll(/"([a-z][a-z0-9_]*)"/g)) {
    if (itemIdSet.has(m[1])) found.add(m[1]);
  }
  for (const [name, ids] of constArrays) {
    if (new RegExp(`\\b${name}\\b`).test(text)) for (const id of ids) found.add(id);
  }
  return found;
}

/** The source block that defines the rule/flag whose token sits on `line`.
    Neighbouring rules are hard boundaries in both directions, so a block can
    never borrow the condition of the rule above or below it. */
function blockAround(lines, line, isFlag) {
  let start = Math.max(0, line - LOOKBACK);
  for (let j = line - 1; j >= Math.max(0, line - LOOKBACK); j--) {
    const t = lines[j].trim();
    // Flags are one per line, so the flag above is a hard boundary. Rules are
    // not: two rules can legitimately share one condition (SS-R14/SS-R15).
    if (isFlag && HAS_FLAG.test(t)) { start = j + 1; break; }
    if (OPENER.test(t)) { start = j; break; }
    if (t.startsWith("}") || t.startsWith("export function") || t.startsWith("function ")) {
      start = j + 1;
      break;
    }
  }
  let end = line;
  for (let j = line + 1; j <= Math.min(lines.length - 1, line + LOOKAHEAD); j++) {
    const t = lines[j].trim();
    if (t === "" || t.startsWith("}") || OPENER.test(t) || PUSHER.test(t)) break;
    if (HAS_RULE.test(t) || HAS_FLAG.test(t)) break;
    // A new local binding starts the setup for the NEXT rule, never this one:
    // everything a rule object still has to say comes before any new const.
    if (/^(const|let|var)\s/.test(t)) break;
    end = j;
  }
  return lines.slice(start, end + 1).join("\n");
}

/** itemId -> Set of rule ids, and itemId -> Set of flag ids. */
const changesByItem = new Map();
const flagsByItem = new Map();
const addTo = (map, id, token) => {
  if (!map.has(id)) map.set(id, new Set());
  map.get(id).add(token);
};
for (const file of engineFiles) {
  const src = fs.readFileSync(file, "utf8");
  const lines = src.split("\n");
  const constArrays = [...src.matchAll(/const\s+([A-Z][A-Z0-9_]*)\s*=\s*\[([^\]]*)\]/g)]
    .map((m) => [m[1], itemsIn(m[2], [])])
    .filter(([, ids]) => ids.size > 0);
  lines.forEach((lineText, i) => {
    for (const m of lineText.matchAll(RULE_LITERAL)) {
      for (const id of itemsIn(blockAround(lines, i, false), constArrays)) addTo(changesByItem, id, m[1]);
    }
    for (const m of lineText.matchAll(FLAG_PUSH)) {
      for (const id of itemsIn(blockAround(lines, i, true), constArrays)) addTo(flagsByItem, id, m[1]);
    }
  });
}

/* Rule families, in the order a worker meets them on a result. The first five
   produce determinations; the last three are guidance, offers, and in-session
   checks, which is why an item touching only those says so out loud. */
const FAMILIES = [
  ["IA", "immediate action", true],
  ["HC", "HUD homeless category", true],
  ["CH", "chronic homelessness", true],
  ["SN", "support planning level", true],
  ["ID", "options to discuss", true],
  ["SS", "supports worth offering", false],
  ["RA", "reassessment guidance", false],
  ["XC", "in-session consistency check", false]
];
const naturalRuleSort = (a, b) =>
  a.replace(/\d+/g, (n) => n.padStart(4, "0")).localeCompare(b.replace(/\d+/g, (n) => n.padStart(4, "0")));

function whatChanges(itemId) {
  const rules = [...(changesByItem.get(itemId) ?? [])];
  const flags = [...(flagsByItem.get(itemId) ?? [])].sort();
  if (rules.length === 0 && flags.length === 0) {
    return "Context and cross-checks only; changes no determination.";
  }
  const parts = [];
  let determines = false;
  for (const [prefix, label, isDetermination] of FAMILIES) {
    const inFamily = rules.filter((r) => r.startsWith(`${prefix}-`)).sort(naturalRuleSort);
    if (inFamily.length === 0) continue;
    if (isDetermination) determines = true;
    parts.push(`${inFamily.join(", ")} (${label})`);
  }
  const leftovers = rules.filter((r) => !FAMILIES.some(([p]) => r.startsWith(`${p}-`))).sort(naturalRuleSort);
  if (leftovers.length > 0) parts.push(leftovers.join(", "));
  let out = parts.join("; ");
  if (flags.length > 0) {
    out += `${out ? "; " : ""}plus the ${flags.join(", ")} flag${flags.length > 1 ? "s" : ""}`;
  }
  out += ".";
  if (!determines) out += " No determination reads this answer.";
  return out;
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* The shared plain-words component, byte-identical to the one the crosswalk
   generator emits and the one written into the two hand-kept reference pages.
   role="note" rather than the complementary landmark a bare <aside> would be:
   there are forty-eight of these on this page, and axe's landmark-unique rule
   is right that forty-eight landmarks sharing one name help nobody. The glyph
   repeats the label, so it is hidden from assistive technology. */
const PLAIN_GLYPH =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';
/* One label, "In plain words", on every box on the site. The per-entry boxes
   said "What this question is for, in plain words" until v0.75.0, which made
   the same component read as two components on two pages. */
const plainBox = (text, indent) =>
  `${indent}<aside class="plain" lang="en" role="note" aria-label="In plain words">\n` +
  `${indent}  <p class="plain__label">${PLAIN_GLYPH}In plain words</p>\n` +
  `${indent}  <p>${esc(text)}</p>\n` +
  `${indent}</aside>`;

/* GROUP HEADINGS (v0.71.0). Until now the register was thirty-eight cards in
   one undifferentiated grid while /questions, which lists the same items in
   the same order, had carried its groups since 2026-08-07. The plain-words
   ruling made the gap load-bearing rather than cosmetic: a summary "one per
   group heading" needs group headings, and a reader who cannot tell the
   universal core from a module that only opens for people with a pet cannot
   use the page the ruling was written for. The marks are the SAME icons as
   the questions page, so the two lists read as one list seen twice. A module
   with no mark falls back to the core mark rather than failing the build. */
const MARK = (paths) =>
  `<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const MARKS = {
  core: MARK('<circle cx="9" cy="7.5" r="3.2"/><path d="M3 20c0-3.2 2.7-5 6-5s6 1.8 6 5"/><circle cx="17.5" cy="8.5" r="2.4"/><path d="M15 20c0-2.2 1.6-3.6 3.4-3.6S21.8 17.8 21.8 20"/>'),
  pets: MARK('<circle cx="6.5" cy="10" r="2"/><circle cx="11" cy="6.5" r="2"/><circle cx="16" cy="7.5" r="2"/><circle cx="19.5" cy="12" r="2"/><path d="M12.4 12.2c2.6 0 4.6 2.4 4.6 4.6 0 2-1.6 3.2-3.4 3.2h-3.6c-1.8 0-3.4-1.2-3.4-3.2 0-2.2 2-4.6 4.6-4.6z"/>'),
  adult_context: MARK('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16.5c.6-1.7 1.7-2.5 3-2.5s2.4.8 3 2.5M14.5 10h4M14.5 13.5h4"/>'),
  chronicity_documentation: MARK('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>'),
  support_kinds: MARK('<path d="M20.8 8.6a4.6 4.6 0 0 0-7.9-2.6L12 6.9l-.9-.9a4.6 4.6 0 0 0-6.5 6.5l6.8 6.9a.9.9 0 0 0 1.2 0l6.8-6.9a4.6 4.6 0 0 0 1.4-3.9z"/>'),
  institutional_stay: MARK('<path d="M4 21V6a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v15"/><path d="M15 10h4a1 1 0 0 1 1 1v10"/><path d="M2 21h20"/><path d="M9.5 8v4M7.5 10h4"/>'),
  safety_leaving: MARK('<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="M9.2 12.2c0-1.5 1.2-2.6 2.8-1.4 1.6-1.2 2.8-.1 2.8 1.4 0 1.6-2.8 3.4-2.8 3.4s-2.8-1.8-2.8-3.4z"/>'),
  safety_routing: MARK('<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="M9.2 12.2c0-1.5 1.2-2.6 2.8-1.4 1.6-1.2 2.8-.1 2.8 1.4 0 1.6-2.8 3.4-2.8 3.4s-2.8-1.8-2.8-3.4z"/>'),
  protective_history: MARK('<circle cx="8" cy="14" r="4"/><path d="m11 11 8-8 2 2-2 2 2 2-2 2-2-2-2 2z"/>'),
  housing_risk: MARK('<path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/><path d="M12 11.5v3.5M12 17.6h.01"/>'),
};

/* ---------------------------------------------------------------------------
   SENSITIVITY MARKS (2026-08-07). Thirty-five entries whose headings are all
   the same shape (an item id and a parenthesis), and the one thing a reader
   scanning them usually wants is which questions are the delicate ones. The
   mark is one, two or three rising bars, so the level reads as a level without
   relying on color, and the words "sensitivity low/moderate/high" stay in the
   heading exactly as before. aria-hidden: it repeats the text, it does not
   replace it. An unknown level gets no mark rather than a wrong one.
--------------------------------------------------------------------------- */
const SENS_BARS = {
  low: '<path d="M5 21v-6"/><path d="M12 21v-11M19 21v-16" stroke-opacity=".26"/>',
  moderate: '<path d="M5 21v-6M12 21v-11"/><path d="M19 21v-16" stroke-opacity=".26"/>',
  high: '<path d="M5 21v-6M12 21v-11M19 21v-16"/>',
};
/* Three slots are always drawn and the unused ones stay faint, so "low" reads
   as one of three rather than as a speck of ink. Size is an ATTRIBUTE as well
   as CSS: a bare svg with only a viewBox fills its container the moment a
   stylesheet is stale, which has bitten this site before. */
const sensMark = (level) => {
  const bars = SENS_BARS[level];
  if (!bars) return "";
  return `<svg class="hicon evd__sens evd__sens--${esc(level)}" width="18" height="18" ` +
    `viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" ` +
    `stroke-linecap="round" aria-hidden="true">${bars}</svg>`;
};

/* ---------------------------------------------------------------------------
   NAMED ANSWERS (0.26.0-pilot). A counted or dated question has no option
   list, so for two items there was no way to give an answer that is true but
   is not a number: "how many months since a permanent place" told anyone who
   had never had one to choose "I do not know", and the engines treat that as
   missing. The instrument now carries the answer, and carries with it a
   required statement of what every rule does with the value. That statement
   is rules reasoning, so it belongs here, next to "what this answer changes",
   rather than on the questions page. Read from the instrument, never written
   here: the schema will not accept a named answer without one.
--------------------------------------------------------------------------- */
const namedAnswersLine = (item) => {
  const named = item.namedAnswers ?? [];
  if (named.length === 0) return "";
  const body = named
    .map((na) => `\u201c${esc(na.label)}\u201d (answering for someone not present: \u201c${esc(na.labelProxy)}\u201d): ${esc(na.semantics)}`)
    .join(" \u00b7 ");
  // The trailing newline and indent belong to this string, not to the template
  // below, so an item with no named answers contributes nothing at all rather
  // than a line of spaces in every one of the other thirty-five entries.
  return `<p class="help"><b>Answers that are not a number:</b> ${body}</p>\n      `;
};

/* An alternatives entry carries a `verdict` (rejected, replaced) or, where the
   suggestion was reviewed and nothing moved, a `disposition`. The template
   read only the first, so ten entries had been publishing the literal word
   "undefined" to a reader on the page whose whole job is showing the working.
   Fixed 2026-09-02 in the generator, which is where it had to be fixed: the
   committed HTML is a build artifact. */
const section = (item, e) => `
    <section class="evd" id="${item.id}">
      <h3>${sensMark(item.sensitivity)}${esc(item.id)} <span class="help">(v${esc(item.version)}${item.module ? ` · module: ${esc(item.module)}` : ""} · sensitivity ${esc(item.sensitivity)})</span></h3>
${plainBox(e.plain, "      ")}
      <p class="help"><b>Question:</b> ${esc(item.wording)}</p>
      <p class="qwhy"><a href="/questions#q-${esc(item.id)}">See this question as it is asked</a></p>
      <p class="help"><b>Evidence:</b> ${e.evidence.length ? esc(e.evidence.join("; ")) : "Design reasoning pending outcome validation."}</p>
      <p class="help"><b>Reason kept:</b> ${esc(e.reasonKept)}</p>
      ${e.alternatives.length ? `<p class="help"><b>Alternatives considered:</b> ${e.alternatives.map(a => `${esc(a.option)} (${esc(a.verdict ?? a.disposition ?? "recorded")}): ${esc(a.reason)}`).join(" · ")}</p>` : ""}
      <p class="help"><b>Known risks:</b> ${esc(e.knownRisks)}</p>
      ${namedAnswersLine(item)}<p class="help"><b>What this answer changes:</b> ${esc(whatChanges(item.id))}</p>
      <p class="help"><b>Review status:</b> ${esc(e.reviewer)} · last updated ${esc(reg.lastGenerated)}</p>
    </section>`;

const groupHead = (g) =>
  `    <h2 class="evdgrid__head" id="g-${g.id}">${MARKS[g.id] ?? MARKS.core}${esc(g.title)} ` +
  `<span class="qgrid__count">${g.items.length} ${g.items.length === 1 ? "question" : "questions"}</span></h2>\n` +
  plainBox(reg.plainGroups[g.id], "    ");
const body = GROUPS.map((g) =>
  [groupHead(g), ...g.items.map((i) => section(byId2.get(i.id), byId.get(i.id)))].join("\n")
).join("\n");
const html = `<!doctype html>
<html lang="en" data-theme="dark" data-vision="default">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Evidence Register · GEAR (formerly HEAT)</title>
<meta name="description" content="The public engineering notebook: why every GEAR question exists, the evidence behind it, alternatives rejected, known risks, and review status.">
<link rel="canonical" href="https://housingtriage.org/evidence">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0f1419">
<meta property="og:site_name" content="GEAR">
<meta property="og:type" content="website">
<meta property="og:image" content="https://housingtriage.org/og-image.jpg?v=3">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The GEAR home page: Housing assessment without the black box.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://housingtriage.org/og-image.jpg?v=3">
<script src="/theme-init.js"></script>
<script src="/services.js"></script>
<link rel="stylesheet" href="/heat.css">
<link rel="stylesheet" href="/heat-flag.css">
<script src="/rum.js" defer></script>
<script src="/analytics.js" defer></script>
<script src="/sentry.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to main content</a>
<!-- sprite:start --><!-- sprite:end -->
<div class="topbanner" role="region" aria-label="Emergency notice"><div class="wrap">
  <strong>Not an emergency service.</strong> Danger: 911. Crisis: 988, any hour.
</div></div>
<header class="site"><div class="wrap headrow">
  <a class="brandmark" href="/"><svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11 12 3.6 21 11"/><path d="M5 9.9V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.9"/><path fill="currentColor" fill-rule="evenodd" stroke-width=".5" d="M11.32 11.38L11.47 10.29L12.53 10.29L12.68 11.38L13.52 11.73L14.40 11.06L15.14 11.80L14.47 12.68L14.82 13.52L15.91 13.67L15.91 14.73L14.82 14.88L14.47 15.72L15.14 16.60L14.40 17.34L13.52 16.67L12.68 17.02L12.53 18.11L11.47 18.11L11.32 17.02L10.48 16.67L9.60 17.34L8.86 16.60L9.53 15.72L9.18 14.88L8.09 14.73L8.09 13.67L9.18 13.52L9.53 12.68L8.86 11.80L9.60 11.06L10.48 11.73ZM13.25 14.20a1.25 1.25 0 1 0 -2.5 0a1.25 1.25 0 1 0 2.5 0Z"/></svg>GEAR</a>
  <span class="brandname">Evidence Register</span>
  <div class="prefs">
    <fieldset>
      <legend>Language</legend>
      <span class="seg" id="langSeg">
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/><path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg><input type="radio" name="langpref" value="en"><span>EN</span></label>
        <label lang="es"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/><path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/></svg><input type="radio" name="langpref" value="es"><span>ES</span></label>
      </span>
    </fieldset>
    <fieldset>
      <legend>Color theme</legend>
      <span class="seg" id="themeSeg">
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8.5 20.5h7M12 17v3.5"/></svg><input type="radio" name="themepref" value="system"><span>System</span></label>
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.6M12 19.4V22M4.2 4.2 6 6M18 18l1.8 1.8M2 12h2.6M19.4 12H22M4.2 19.8 6 18M18 6l1.8-1.8"/></svg><input type="radio" name="themepref" value="light"><span>Light</span></label>
        <label><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5z"/></svg><input type="radio" name="themepref" value="dark"><span>Dark</span></label>
      </span>
    </fieldset>
    <button type="button" class="tszbtn" id="textSizeBtn" aria-label="Text size: 100 percent. Activate for 125 percent. Three steps: 100, 125, 150, then back to 100."><svg class="picon" width="15" height="15" aria-hidden="true"><use href="#i-ui-textsize"/></svg><span class="tsz" data-step="100" aria-hidden="true">100%</span><span class="tsz" data-step="125" aria-hidden="true">125%</span><span class="tsz" data-step="150" aria-hidden="true">150%</span></button>
    <button type="button" class="cbtoggle" id="cbToggle" aria-pressed="false"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg>Colorblind mode</button>
  </div>
</div>
<nav class="sitenav" aria-label="Site sections"><div class="wrap">
  <a href="/"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/></svg>Home</a>
  <a href="/assessment"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>Assessment</a>
  <a href="/questions"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a>
  <a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a>
  <a href="/crosswalk"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a>
  <a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a>
  <a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a>
</div></nav></header>
<main id="main" tabindex="-1">
  <div class="wrap">
    <div class="col">
    <h1><svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>Evidence Register: why GEAR asks each question</h1>
    <p class="help">This page holds the evidence behind every question GEAR asks: why it stays, what was rejected, what could go wrong, and where it stands on review.</p>
    <p><span class="badge"><svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-st-beta"/></svg><b>Public beta in development.</b> Not for production decision making.</span></p>
    <p class="badgenote">GEAR used to be named HEAT. The name changed on November 30, 2026.</p><!-- rename notice: remove after 2027-01-29 (configs/rename.json noticeUntil; tools/name-check.mjs fails the gate after that date) -->
${plainBox(reg.plainPage, "    ")}
    <p class="qtoevidence"><a href="/questions">Every question GEAR asks</a>. The wording, the variants and the answer choices, in the order they are asked. Every entry below links to its question, and every question links back.</p>
    <p class="help">
      A public engineering notebook, regenerated from the instrument itself on every release
      (register v${esc(reg.registerVersion)}, instrument ${esc(inst.instrumentVersion)}).
      For every question: the evidence behind it, why it stays, what was considered and rejected,
      what could go wrong, and where each one stands on review. External review has not started yet, and every entry says so plainly rather than implying a sign-off that has not happened. "What this answer changes" is read straight
      out of the engine source at build time, so it names the rules that actually fire on a
      question and nothing else; a question no rule reads says so. Review fields are honest:
      "pending external review" means exactly that. The build fails if any question lacks an
      entry, so this page can never silently fall out of date. Per-output error analysis (which
      way each determination is designed to fail, and why) is in the repository's harms document.
      Rule-level detail (thresholds, evidence tiers, rationale)
      lives in the repository's rules documents; disagree with anything here via the Feedback
      button and the standing challenge on the front page.
    </p>
    <!-- v0.86.0. The site had been citing two pieces of evidence it kept
         private: the retrospective study over real HMIS records, and the
         mapping between a GEAR answer and an HMIS field. Both are published
         now, and this is the page that should carry the pointer, because this
         is the page a reader is on when they ask what the evidence for any of
         it is. They are not nav slots: the seven are a standing rule. -->
    <p class="help">
      <b class="lead">Two pieces of evidence this register rests on, published in full.</b>
      <a href="/study">What GEAR said when it was run over real HMIS records</a>: the
      denominator, what it could not answer, where it disagreed with HUD's own derivation in
      both directions, and what the agreement figure does not cover. And
      <a href="/hmis">how GEAR answers map to the FY2026 HMIS data standards</a>, with the
      honest scope line that a field mapping does not make integration free.
    </p>
    </div>
    <!-- Entries are structure, not running prose: each one is a card and the
         cards deal into two columns from 1100px up, so the register reads as a
         reference laid out for the screen instead of one narrow column of
         thirty-four blocks with the right half of the page empty. -->
    <div class="evdgrid">
${body}
    </div>
  </div>
</main>
<footer class="site">
  <div class="wrap">
    <nav class="footnav" aria-label="Site sections, footer"><ul>
      <li><a href="/"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/></svg>Home</a></li>
      <li><a href="/assessment"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>Assessment</a></li>
      <li><a href="/questions"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a></li>
      <li><a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a></li>
      <li><a href="/crosswalk"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a></li>
      <li><a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a></li>
      <li><a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a></li>
    </ul></nav>
    <p class="attrib">Created by Gaither Stephens · <a href="https://gaitherresearch.org">GaitherResearch.org</a></p>
    <p class="hudnote">GEAR is not approved or endorsed by HUD. It is a beta decision-support tool and is not for production decisions.</p>
    <p class="asisnote"><a href="/governance#as-is">Offered as is: read the limits</a></p>
    <div>© 2026 Gaither Stephens · <span class="ver">GEAR v${ver}</span>${relCand}</div>
  </div>
</footer>
<button type="button" class="flagfab noprint" data-gd-flag="open" aria-label="Send feedback or flag a problem"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21.5V3.5"/><path d="M5 4.5h13.5l-2.8 4 2.8 4H5z"/></svg>Feedback</button>
<script id="gd-flag-config" type="application/json">{"site":"housingtriage.org","version":"${ver}"}</script>
<script src="/prefs.js" defer></script>
<script src="/heat-flag.js" defer></script>
<script src="/glossary.js" defer></script>
</body>
</html>`;
fs.writeFileSync("apps/web/evidence.html", html);
console.log("evidence.html generated:", allItems.length, "entries in", GROUPS.length,
  "groups,", allItems.length + GROUPS.length + 1, "plain-words boxes");
