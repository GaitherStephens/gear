#!/usr/bin/env node
/**
 * Build a community-configured deployment of GEAR (the pilot plan,
 * sections 4 and 8). One shared core, per-deployment local configuration,
 * no forked page code: this tool COPIES apps/web, rebuilds assessment.js
 * with the deployment's local-config.json swapped in via esbuild alias, and
 * applies a fixed, anchored set of string transforms for community identity.
 * dist/<deployment>/ is generated output; never hand-edit it (same rule as
 * questions.html/evidence.html: change the generator).
 *
 * Usage: node tools/build-deployment.mjs <deployment>
 *   e.g. node tools/build-deployment.mjs example-community
 * Publish dist/<deployment>/ with any static host.
 *
 * Transform contract (every transform asserts its anchor and fails loud):
 *  1. gd-flag-config "site" -> deployment host, so feedback, where a feedback service is
 *     connected, is keyed per community, and gd-flag-config gains
 *     "deployment" -> this deployment's folder name, which is how every page
 *     script on a community build learns WHICH community it is serving.
 *  2. A deployment identity band directly before the site header on
 *     every page: the community's name prominent, GEAR named as the
 *     underlying tool (plan section 2 naming rule).
 *  3. <title> gains a "<displayName> ·" prefix.
 *  4. noindex meta when deployment.json says so (scenario-testing phase;
 *     revisit before real-household use).
 *
 * IT ALSO REFUSES TO BUILD. See governanceReadiness() below: a deployment
 * whose local-config.json does not name an appeals contact AND a reference to
 * the community's adopted written standards does not build at all, unless its
 * deployment.json says scenarioTesting: true, in which case it builds and
 * prints a warning block saying exactly what has to exist first.
 *
 * It also ASSERTS one thing it does not change: the HUD non-endorsement
 * statement in the shared footer. A community deployment is exactly the build
 * where "GEAR is not approved or endorsed by HUD" matters most, because the
 * page above it carries the community's own name and colours and reads as the
 * community's tool. The transform fails loud if the statement is not there,
 * the same way it fails on a missing anchor.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { uicon } from "./sprite.mjs";
import { UI_KEYS, UI_KEY_OFFSETS, UI_SOURCE } from "./build-i18n.mjs";
import { dropHiddenSentences, dropHiddenSentencesHtml, resolveHiddenTerms } from "../apps/web/src/hidden-terms.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* ---------------------------------------------------------------------------
   THE TWO THINGS A DEPLOYMENT NEEDS BEFORE IT MEETS A HOUSEHOLD.

   Every result page GEAR produces says the same two things. It says the order
   is set by the community's adopted written standards and not by GEAR
   (24 CFR 578.7(a)(9); HUD Notice CPD-17-01 II.B.3). And it offers a route to
   ask for a review of the result, which is the CoC's grievance and appeal
   process under its own written coordinated entry policy (CPD-17-01 II.B.3,
   which is where the notice puts the appeal requirement; II.B.13 is data
   security and this comment cited it wrongly until v0.86.0).

   Both sentences were, until this release, unconditional prose. GEAR would
   happily build a community deployment whose configuration named neither, so
   the page told a person that written standards decided their order when no
   such document had been identified, and offered a review it had no contact
   for. That is not a missing feature; it is the tool asserting a governance
   structure exists because its own copy says so.

   So the builder asks. Not for the documents: GEAR does not host, parse or
   interpret a community's written standards and must not look as though it
   does. It asks for a REFERENCE it could not have invented, which is the
   cheapest honest proxy for "somebody went and looked".

   THE ESCAPE HATCH IS NAMED, NOT IMPLIED. scenarioTesting: true in
   deployment.json is a community saying out loud that this build is for
   walking made-up households through the tool. The pilot deployment is
   exactly that today. It still builds, and it prints a block that a person configuring it
   cannot miss, because a scenario deployment becomes a real one by somebody
   changing one line, and the list of what is still missing should be in front
   of them when they do.
--------------------------------------------------------------------------- */

/** Validate a written-standards reference. Optional in the schema; when it is
    PRESENT it has to be a reference somebody could follow, or it is worse than
    absent: a malformed one reads as done. Throws on a shape defect. */
export function checkWrittenStandards(ws, where = "local-config.json") {
  if (ws === undefined || ws === null) return false;
  const bad = (why) => { throw new Error(`build-deployment: ${where}: writtenStandards ${why}`); };
  if (typeof ws !== "object" || Array.isArray(ws)) bad("must be an object with a title and an adoptedDate or url");
  if (typeof ws.title !== "string" || ws.title.trim() === "") bad("needs a title: what the community calls the document");
  if (ws.adoptedDate !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(String(ws.adoptedDate))) {
    bad("adoptedDate must be an ISO date, YYYY-MM-DD");
  }
  if (ws.url !== undefined && !/^https?:\/\/\S+$/.test(String(ws.url))) {
    bad("url must be an http or https address");
  }
  if (ws.adoptedDate === undefined && ws.url === undefined) {
    bad("needs an adoptedDate or a url. A title on its own names nothing anyone can go and read.");
  }
  return true;
}

/* ---------------------------------------------------------------------------
   THE INTERVENTION TYPES GEAR CAN NAME, enumerated from the engine.

   These are exactly the ProjectType values @heat/output-schema declares and
   buildInterventionDiscussionSet can put in front of a worker. A configuration
   key outside this list is a BUILD ERROR rather than a warning, for the reason
   every anchor in this file fails loud: a community that types "safehaven" and
   gets a silent no-op has configured nothing and believes it has configured
   something, and the failure surfaces as an intervention appearing on a page
   the community thought it had turned off.

   Two things a reader will look for and not find, both stated rather than
   omitted. A DV shelter is not a project type GEAR names: safety routing
   reaches a victim service provider on the fleeing answer alone, it never
   depends on a category or an inventory, and it is not something a
   configuration may switch off. And "SSO" (services only) is not one either:
   GEAR discusses places to live, and a services-only project is not one.
   Neither is an oversight to be fixed by adding a key here; adding a key here
   means adding a rule that can produce it.
--------------------------------------------------------------------------- */
export const INTERVENTION_TYPES = [
  "psh", "rrh", "th", "emergency_shelter", "safe_haven",
  "prevention_diversion", "street_outreach"
];

/** The HUD-vocabulary label for each type, used by the read-only settings
    section when a community has not given the type its own name. */
export const INTERVENTION_LABELS = {
  psh: "Permanent supportive housing",
  rrh: "Rapid re-housing",
  th: "Transitional housing",
  emergency_shelter: "Emergency shelter",
  safe_haven: "Safe haven",
  prevention_diversion: "Prevention and diversion",
  street_outreach: "Street outreach"
};

/** Validate the interventions block. Absent is legal and means every type is
    offered; an unknown key, or a missing or non-boolean `offered`, is a build
    error. Returns the block, normalised to an object. */
export function checkInterventions(block, where = "local-config.json") {
  if (block === undefined || block === null) return {};
  const bad = (why) => { throw new Error(`build-deployment: ${where}: interventions ${why}`); };
  if (typeof block !== "object" || Array.isArray(block)) bad("must be an object keyed by intervention type");
  for (const [key, cfg] of Object.entries(block)) {
    if (!INTERVENTION_TYPES.includes(key)) {
      bad(`does not know the intervention type "${key}". GEAR can name: ${INTERVENTION_TYPES.join(", ")}. ` +
        "A key nothing reads is a setting a community believes it made.");
    }
    if (typeof cfg !== "object" || cfg === null || Array.isArray(cfg)) bad(`"${key}" must be an object`);
    if (typeof cfg.offered !== "boolean") bad(`"${key}" needs "offered": true or false`);
    for (const opt of ["localName", "localNote"]) {
      if (cfg[opt] !== undefined && (typeof cfg[opt] !== "string" || cfg[opt].trim() === "")) {
        bad(`"${key}".${opt} must be a non-empty string when present`);
      }
    }
    for (const k of Object.keys(cfg)) {
      if (!["offered", "localName", "localNote"].includes(k)) {
        bad(`"${key}" carries an unknown setting "${k}". Allowed: offered, localName, localNote.`);
      }
    }
  }
  return block;
}

/** Validate participantLanguages when present. English is not optional: it is
    the language every question is authored in, and a deployment that removed
    it would offer an assessment in a translation with no original behind it. */
export function checkParticipantLanguages(list, where = "local-config.json") {
  if (list === undefined || list === null) return ["en", "es"];
  const bad = (why) => { throw new Error(`build-deployment: ${where}: participantLanguages ${why}`); };
  if (!Array.isArray(list) || list.length === 0) bad("must be a non-empty array of language codes");
  for (const l of list) if (l !== "en" && l !== "es") bad(`does not know the language "${l}"`);
  if (new Set(list).size !== list.length) bad("lists a language twice");
  if (!list.includes("en")) bad("must include \"en\": every question is authored in English");
  return [...list];
}

/* ---------------------------------------------------------------------------
   AN ANSWER FOR A KIND OF PLACE THE COMMUNITY DOES NOT HAVE (v0.98.0).

   Register item 17, scoped to one pilot community, adopted on the owner's
   ruling, in short: that community has no safe haven, so take the answer out
   of its assessment. `hiddenOptions` names, per item, the answers this deployment
   does not draw. It is display and nothing else: the instrument, the option
   values, every engine and the HUD mapping are the same file on every
   deployment, so the question still records the same thing everywhere.

   Every refusal here is a BUILD ERROR, for the reason every anchor in this
   file fails loud: a setting that silently does nothing is a setting a
   community believes it made.

     - an item the instrument does not have, or one with no answer list;
     - an answer the item does not have. That includes "unknown" and
       "declined": those are not answers on a list, they are the two ways out
       of every question, and no community may take either away;
     - an answer with no stated twin in apps/web/src/hideable-options.json.
       The twin is the answer every engine treats exactly the same way, so a
       person who did stay in one somewhere else can still be written down
       truthfully, and the screen says which one to pick. An answer the
       engines read differently from every other is one the engine requires,
       and hiding it would change a determination rather than a screen;
     - a twin that is itself hidden, so the way back is never closed;
     - a list that leaves fewer than two answers. One answer is not a question.
--------------------------------------------------------------------------- */
const INSTRUMENT = JSON.parse(fs.readFileSync(path.join(ROOT, "instruments", "core", "0.1.0-pilot", "core.json"), "utf8"));
const HIDEABLE = JSON.parse(fs.readFileSync(path.join(ROOT, "apps", "web", "src", "hideable-options.json"), "utf8")).items;
const ALL_ITEMS = [...INSTRUMENT.core, ...INSTRUMENT.modules.flatMap((m) => m.items)];

/** Validate the hiddenOptions block. Absent is legal and hides nothing.
    Returns [{ item, option, twin }] in configuration order. */
export function checkHiddenOptions(block, where = "local-config.json", hideable = HIDEABLE) {
  if (block === undefined || block === null) return [];
  const bad = (why) => { throw new Error(`build-deployment: ${where}: hiddenOptions ${why}`); };
  if (typeof block !== "object" || Array.isArray(block)) bad("must be an object keyed by item id");
  const out = [];
  for (const [itemId, values] of Object.entries(block)) {
    const item = ALL_ITEMS.find((i) => i.id === itemId);
    if (!item) bad(`names "${itemId}", which is not a question in instrument ${INSTRUMENT.instrumentVersion}.`);
    if (!Array.isArray(item.options) || item.options.length === 0) bad(`"${itemId}" has no answer list to hide anything from.`);
    if (!Array.isArray(values) || values.length === 0) bad(`"${itemId}" must be a non-empty array of answer values`);
    if (new Set(values).size !== values.length) bad(`"${itemId}" lists an answer twice`);
    for (const v of values) {
      if (v === "unknown" || v === "declined") {
        bad(`"${itemId}" tries to hide "${v}". "I do not know" and "I prefer not to answer" are on every question and no configuration may remove them.`);
      }
      const opt = item.options.find((o) => o.value === v);
      if (!opt) bad(`"${itemId}" has no answer "${v}". Its answers are: ${item.options.map((o) => o.value).join(", ")}.`);
      const twin = hideable[itemId]?.[v]?.instead;
      if (!twin) {
        bad(`"${itemId}" answer "${v}" has no twin in apps/web/src/hideable-options.json. ` +
          "Only an answer every engine treats exactly like another one can be hidden; this one would change a result, not a screen.");
      }
      const twinOpt = item.options.find((o) => o.value === twin);
      if (!twinOpt) bad(`"${itemId}" answer "${v}" names a twin "${twin}" the item does not have.`);
      if (values.includes(twin)) bad(`"${itemId}" hides "${v}" and its twin "${twin}" both, which leaves nowhere to record it.`);
      out.push({ item, option: opt, twin: twinOpt });
    }
    if (item.options.length - values.length < 2) {
      bad(`"${itemId}" would be left with fewer than two answers. One answer is not a question.`);
    }
  }
  return out;
}

/* THE QUESTIONS PAGE SAYS WHAT THIS DEPLOYMENT ASKS. questions.html is
   generated from the instrument for the public site and copied into every
   deployment, so on a deployment that hides an answer it would list a choice
   nobody here is shown. Each hidden answer is removed from that item's card,
   in every voice and in the simpler-words list, and one line says what to pick
   instead. Anchored: the item card and the main label must both be found, or
   the build stops rather than ship a page that disagrees with the assessment. */
export function hideQuestionOptions(html, local, where = "questions.html") {
  /* The escaping build-questions.mjs uses, byte for byte, so a label is found
     exactly as that generator wrote it. */
  const escQ = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const hidden = checkHiddenOptions(local.hiddenOptions);
  for (const { item, option, twin } of hidden) {
    const start = html.indexOf(`<div class="qitem" id="q-${item.id}">`);
    if (start < 0) throw new Error(`build-deployment: question card for ${item.id} missing in ${where}`);
    const end = html.indexOf('<p class="qwhy">', start);
    if (end < 0) throw new Error(`build-deployment: question card for ${item.id} has no end anchor in ${where}`);
    let card = html.slice(start, end);
    const labels = new Set([option.label, option.labelProxy,
      ...(item.easyRead?.options ?? []).filter((o) => o.value === option.value).flatMap((o) => [o.label, o.labelProxy])]
      .filter((l) => typeof l === "string"));
    const main = `<span class="qopt">${escQ(option.label)}</span>`;
    if (!card.includes(main)) throw new Error(`build-deployment: answer "${option.label}" not found on the ${item.id} card in ${where}`);
    for (const l of labels) card = card.split(`<span class="qopt">${escQ(l)}</span>`).join("");
    card += `<p class="qhelp">Not shown in this community: “${escQ(option.label)}”. ` +
      `If it was one somewhere else, pick “${escQ(twin.label)}”, which every GEAR rule and HUD count the same way.</p>\n  `;
    html = html.slice(0, start) + card + html.slice(end);
  }
  return html;
}

/* ---------------------------------------------------------------------------
   AND THE SENTENCES THAT EXPLAIN IT (v0.98.1, same item, same scope).

   `hiddenTerms` names a term this community does not use ("safe haven"), and
   apps/web/src/hidden-terms.mjs drops every sentence of help that names it.
   The question screen does that at render time; this builder does it to the
   two generated pages that print the instrument's help, /questions and
   /revision, with the same function, so all three drop the same sentences.

   Refused at build time: a term apps/web/src/hideable-terms.json does not
   have, a term listed twice, and a term none of whose forms occurs anywhere in
   the instrument's help (a typo, or a form that drifted from the wording).
   Every continuation sentence in the table has to occur too.

   Exempt, and asserted to be the ONLY thing left: the line that says what to
   pick instead ("Not shown in this community..." on /questions, and the two
   hiddenOptionGuidance() lines on /revision). Each page is checked after the
   transform, and a hidden term anywhere else in it stops the build.
--------------------------------------------------------------------------- */
const INSTRUMENT_ES = JSON.parse(fs.readFileSync(path.join(ROOT, "instruments", "core", "0.1.0-pilot", "core.es.json"), "utf8"));
const HIDEABLE_TERMS = JSON.parse(fs.readFileSync(path.join(ROOT, "apps", "web", "src", "hideable-terms.json"), "utf8")).terms;
/** The instrument fields a screen draws as help. Purpose, rationale and the
    Easy Read parity concepts are documentation; /questions prints the parity
    list and is filtered on the page itself. */
const HELP_FIELDS = new Set(["helpText", "helpTextProxy", "helpTextSelf", "rangeHint", "rangeHintProxy"]);

/** Every help string in an instrument file, wherever it sits. */
function helpStrings(node, out = []) {
  if (Array.isArray(node)) { for (const v of node) helpStrings(v, out); return out; }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (HELP_FIELDS.has(k) && typeof v === "string") out.push(v);
      else helpStrings(v, out);
    }
  }
  return out;
}

/** Validate hiddenTerms and count what it drops. Absent is legal and drops
    nothing. Returns { resolved, dropped: { en, es } }. */
export function checkHiddenTerms(list, where = "local-config.json", table = HIDEABLE_TERMS) {
  const bad = (why) => { throw new Error(`build-deployment: ${where}: hiddenTerms ${why}`); };
  if (list === undefined || list === null) return { resolved: resolveHiddenTerms([], table), dropped: { en: 0, es: 0 } };
  if (!Array.isArray(list) || list.length === 0 || list.some((t) => typeof t !== "string" || t.trim() === "")) {
    bad("must be a non-empty array of terms");
  }
  if (new Set(list).size !== list.length) bad("lists a term twice");
  let resolved;
  try { resolved = resolveHiddenTerms(list, table); } catch (e) { bad(String(e.message).replace(/^hiddenTerms /, "")); }
  const en = helpStrings(INSTRUMENT);
  const es = helpStrings(INSTRUMENT_ES);
  const all = [...en, ...es];
  for (const term of list) {
    const one = resolveHiddenTerms([term], table);
    if (!all.some((s) => one.matcher.test(s))) {
      bad(`names "${term}", and none of its forms (${one.forms.join(", ")}) occurs in the help of instrument ${INSTRUMENT.instrumentVersion}. ` +
        "A term that matches nothing hides nothing; check the spelling against the instrument.");
    }
    for (const c of one.continuations) {
      if (!all.some((s) => s.includes(c))) bad(`"${term}" lists the continuation "${c}", which the instrument does not have.`);
    }
  }
  const count = (strings) => strings.reduce((n, s) => n + dropHiddenSentences(s, resolved).dropped, 0);
  return { resolved, dropped: { en: count(en), es: count(es) } };
}

/** The lines hiddenOptionGuidance() draws, which name the hidden place on
    purpose. Read off app.ts the way build-spanish-review.mjs reads every UI
    sentence, so renaming the function fails here rather than unexempting it. */
function guidanceKeys() {
  const start = UI_SOURCE.indexOf("function hiddenOptionGuidance(");
  if (start < 0) throw new Error("build-deployment: hiddenOptionGuidance() not found in app.ts");
  const end = UI_SOURCE.indexOf("\n}\n", start);
  const keys = UI_KEYS.filter((k) => { const o = UI_KEY_OFFSETS.get(k); return o !== undefined && o > start && o < end; });
  if (keys.length === 0) throw new Error("build-deployment: hiddenOptionGuidance() holds no UI sentence");
  return keys;
}

const NOT_SHOWN = "Not shown in this community: ";

/** /questions without the sentences this deployment leaves out. Every <p> on
    a question card is help of one kind or another; the "Not shown in this
    community" line is skipped, and a paragraph left empty is removed whole. */
export function hideQuestionTerms(html, local, where = "questions.html") {
  const { resolved } = checkHiddenTerms(local.hiddenTerms);
  if (!resolved.matcher) return { html, dropped: 0 };
  let dropped = 0;
  html = html.replace(/(\n[ \t]*)?<p class="(q[a-z_ -]*)">((?:(?!<\/?p[ >]).)*?)<\/p>/gs, (whole, lead, cls, inner) => {
    if (inner.startsWith(NOT_SHOWN)) return whole;
    const r = dropHiddenSentencesHtml(inner, resolved);
    if (r.dropped === 0) return whole;
    dropped += r.dropped;
    return r.text === "" ? "" : `${lead ?? ""}<p class="${cls}">${r.text}</p>`;
  });
  const rest = html.replace(/<p class="qhelp">Not shown in this community: [^<]*<\/p>/g, "")
    .replace(/<script[\s\S]*?<\/script>/g, "");
  const left = rest.match(new RegExp(resolved.matcher.source, "giu"));
  if (left) {
    throw new Error(`build-deployment: ${where} still names a hidden term ${left.length} time(s) outside the line that says what to pick instead: ` +
      JSON.stringify(left.slice(0, 3)));
  }
  return { html, dropped };
}

/** /revision without the sentences this deployment leaves out, so reviewers
    rate what this community sees. A line left with no English or no Spanish
    is a line this community never shows and goes whole; the two guidance
    lines stay. The line count printed on the page follows. */
export function hideRevisionTerms(html, local, where = "revision.html") {
  const { resolved } = checkHiddenTerms(local.hiddenTerms);
  if (!resolved.matcher) return { html, dropped: 0, linesRemoved: 0 };
  const open = '<script id="revision-chunks" type="application/json">';
  const i = html.indexOf(open);
  const j = i < 0 ? -1 : html.indexOf("</script>", i);
  if (i < 0 || j < 0) throw new Error(`build-deployment: revision-chunks data missing in ${where}`);
  const data = JSON.parse(html.slice(i + open.length, j));
  const exempt = new Set(guidanceKeys());
  let dropped = 0;
  let linesRemoved = 0;
  for (const chunk of data.chunks) {
    chunk.l = chunk.l.filter((line) => {
      if (exempt.has(line.en)) return true;
      for (const k of ["en", "es", "ee", "en2"]) {
        if (typeof line[k] !== "string") continue;
        const r = dropHiddenSentences(line[k], resolved);
        dropped += r.dropped;
        line[k] = r.text;
      }
      if (line.ee === "" || line.en2 === "") { delete line.ee; delete line.en2; }
      if (line.en === "" || line.es === "") { linesRemoved++; return false; }
      return true;
    });
  }
  data.chunks = data.chunks.filter((c) => c.l.length > 0);
  const before = data.totalLines;
  data.totalLines = data.chunks.reduce((n, c) => n + c.l.length, 0);
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  html = html.slice(0, i + open.length) + json + html.slice(j);
  if (before !== data.totalLines) {
    const said = `, ${before} lines, `;
    if (!html.includes(said)) throw new Error(`build-deployment: the line count "${said.trim()}" not found in ${where}`);
    html = html.replace(said, `, ${data.totalLines} lines, `);
  }
  /* Nothing but the guidance lines may still name the term. */
  const check = JSON.parse(html.slice(i + open.length, html.indexOf("</script>", i)));
  const leftover = [];
  for (const c of check.chunks) for (const l of c.l) {
    if (exempt.has(l.en)) continue;
    for (const k of ["en", "es", "ee", "en2"]) if (typeof l[k] === "string" && resolved.matcher.test(l[k])) leftover.push(l.id);
  }
  const outside = html.slice(0, i) + html.slice(html.indexOf("</script>", i));
  if (leftover.length || resolved.matcher.test(outside)) {
    throw new Error(`build-deployment: ${where} still names a hidden term outside the guidance lines: ${leftover.join(", ") || "page text"}`);
  }
  return { html, dropped, linesRemoved };
}

/** What this deployment is missing before a real household should meet it. */
export function governanceReadiness(local, dep, where = "local-config.json") {
  const missing = [];
  const appeals = typeof local.appealsContact === "string" && local.appealsContact.trim() !== "";
  if (!appeals) {
    missing.push(
      "appealsContact: who a person contacts to ask for a review of a result, " +
      "under the CoC's own written coordinated entry grievance and appeal process."
    );
  }
  if (!checkWrittenStandards(local.writtenStandards, where)) {
    missing.push(
      "writtenStandards: a reference to the CoC's ADOPTED written standards " +
      "(title, plus the date the CoC adopted them or where they are published). " +
      "Every result page says these decide the order; this is where the tool learns they exist."
    );
  }
  checkParticipantLanguages(local.participantLanguages, where);
  checkInterventions(local.interventions, where);
  checkHiddenOptions(local.hiddenOptions, where);
  checkHiddenTerms(local.hiddenTerms, where);
  return { ready: missing.length === 0, missing, scenarioTesting: dep?.scenarioTesting === true };
}

/* ---------------------------------------------------------------------------
   ONE TRUTH ABOUT WHETHER THIS IS A TEST, WITH A GATE ON IT (v0.86.0).

   deployment.json has always carried scenarioTesting, and the BUILD reads it:
   the readiness warning, the settings section and the noindex meta all come
   from there. The PAGES could not read it. apps/web/src/app.ts is compiled
   against local-config.json and nothing else, so the sample result's call to
   action said "Start a real assessment" on a deployment whose own settings
   section, three pages away, said this build is for made-up households. An
   outside reviewer found it on the live site on 2026-09-15, and they were
   right: the button is the sentence a person acts on, and it was the one
   sentence telling them the opposite of the truth.

   So LocalConfig carries the flag too, and this refuses to build when the two
   files disagree. Copying a setting is how two settings start drifting; the
   gate is what makes it one setting written twice.
--------------------------------------------------------------------------- */
export function checkScenarioAgreement(local, dep, name) {
  const inDeployment = dep?.scenarioTesting === true;
  const inLocal = local?.scenarioTesting === true;
  if (inDeployment === inLocal) return inDeployment;
  throw new Error(
    `build-deployment: ${name} disagrees with itself about whether it is a test.\n` +
    `  configs/${name}/deployment.json    scenarioTesting: ${inDeployment}\n` +
    `  configs/${name}/local-config.json  scenarioTesting: ${inLocal}\n` +
    "deployment.json is the decision. local-config.json is the copy the pages are\n" +
    "compiled against, which is how every call to action on this deployment knows\n" +
    "whether to invite a real assessment or a test one. Set them the same."
  );
}

/** The refuse-or-warn decision, separated from the printing so a test can read
    it without capturing stdout. Returns the warning lines, or throws. */
export function readinessReport(local, dep, name) {
  const r = governanceReadiness(local, dep, `configs/${name}/local-config.json`);
  if (r.ready) return { ...r, lines: [] };
  const what = r.missing.map((m) => `  MISSING  ${m}`);
  if (!r.scenarioTesting) {
    throw new Error(
      `build-deployment: ${name} will not build.\n` +
      `A deployment that is not marked scenarioTesting has to name both of these in ` +
      `configs/${name}/local-config.json:\n${what.join("\n")}\n` +
      `If this build is for walking made-up households through the tool, say so: ` +
      `set "scenarioTesting": true in configs/${name}/deployment.json.`
    );
  }
  return {
    ...r,
    lines: [
      "!".repeat(78),
      `!  ${name.toUpperCase()} IS A SCENARIO-TESTING BUILD. IT IS NOT READY FOR REAL HOUSEHOLDS.`,
      "!",
      "!  Before one real household is assessed on this deployment, both of the",
      "!  following have to exist in the configuration, and both have to be true",
      "!  of the community rather than true of the file:",
      "!",
      ...what.map((l) => `! ${l}`),
      "!",
      "!  Until then every result page here promises a person two things the",
      "!  configuration cannot back: that adopted written standards decide the",
      "!  order, and that there is somewhere to ask for a review.",
      "!  Remove \"scenarioTesting\": true from deployment.json once both are set,",
      "!  and this build will start refusing until they are.",
      "!".repeat(78)
    ]
  };
}


/* ---------------------------------------------------------------------------
   "THIS COMMUNITY'S SETTINGS", RENDERED READ-ONLY ON THE GOVERNANCE PAGE.

   Owner ruling, 2026-09-07. The ask was for admin settings; this is the honest
   version of that. GEAR is a static tool. There is no admin screen, no login
   and no hidden switch, and there is not going to be one, because a setting a
   single account can flip in private is a setting nobody can audit. What a
   community gets instead is one configuration file, changed by the maintainer
   through the ordinary review that governs every other change, and PRINTED ON
   A PUBLIC PAGE so the community, and the people it assesses, can read what is
   on and what is off.

   It is generated, never hand-written, in both directions: the deployment
   builder renders it from that deployment's local-config.json, and
   tools/build-community-settings.mjs renders the public site's copy from
   configs/beta-public/local-config.json. One function, two callers, so a
   settings page that disagrees with the configuration it describes is not a
   thing that can happen.

   Escaped, because a configuration file is a string a human types and a note
   with an angle bracket in it must not become markup.
--------------------------------------------------------------------------- */
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const SETTINGS_START = "<!-- community-settings:start -->";
const SETTINGS_END = "<!-- community-settings:end -->";
const SETTINGS_H2_ICON =
  '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/></svg>';
const SETTINGS_PLAIN_ICON =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';

const LANGUAGE_NAMES = { en: "English", es: "Spanish" };

/** The read-only settings section, as HTML, wrapped in its own markers. */
export function renderCommunitySettings(local, dep) {
  const langs = checkParticipantLanguages(local.participantLanguages)
    .map((l) => LANGUAGE_NAMES[l] ?? l).join(", ");
  const interventions = checkInterventions(local.interventions);
  const rows = [];
  rows.push(`<li><b>Community.</b> ${esc(local.cocName)}</li>`);
  rows.push(`<li><b>Configuration version.</b> ${esc(local.localConfigVersion)}</li>`);
  rows.push(`<li><b>Languages the assessment is offered in.</b> ${esc(langs)}. Every page on this site keeps every language it has.</li>`);
  rows.push(`<li><b>Answering on someone else's behalf.</b> ${
    local.proxyMode === "preparation"
      ? "Offered, and it concludes nothing. A session where the person is not there collects, lists the documentation the file will need, and names what is still open."
      : "Not offered here. The intro screen shows two ways to answer instead of three, with one line saying why."}</li>`);
  /* CLOUDFLARE REWRITES A PLAIN EMAIL ADDRESS IN SERVED HTML (found 2026-09-21
     by checking every internal link on both live deployments). Email Address
     Obfuscation is on for this zone, so the appeals contact on the pilot
     build was rendered as the text "[email protected]" wrapped in a link to
     /cdn-cgi/l/email-protection, which 404s. It decodes when Cloudflare's own
     script runs; with JavaScript off, or in a text-only reader, or when the
     address is copied out, the one route GEAR offers a person who wants a
     determination reviewed is a dead link and an address nobody can read.
     <!--email_off--> is Cloudflare's documented opt-out and it is inert
     everywhere else. It goes around the contact only, not the whole page. */
  rows.push(`<li><b>Asking for a review of a result.</b> ${
    local.appealsContact
      ? `<!--email_off-->${esc(local.appealsContact)}<!--email_on-->`
      : "Not named in this configuration yet."}</li>`);
  rows.push(`<li><b>The community's adopted written standards.</b> ${
    local.writtenStandards
      ? esc(local.writtenStandards.title) +
        (local.writtenStandards.adoptedDate ? `, adopted ${esc(local.writtenStandards.adoptedDate)}` : "") +
        (local.writtenStandards.url ? `, published at ${esc(local.writtenStandards.url)}` : "")
      : "Not named in this configuration yet. GEAR does not host or read a community's written standards; it records enough to find them."}</li>`);
  rows.push(`<li><b>Scenario testing.</b> ${
    dep?.deployment === undefined
      ? "Not a community deployment. This is the public beta anyone can open, and it is not any community's coordinated entry assessment of record."
      : dep.scenarioTesting === true
        ? "Yes. This build is for walking made-up households through the tool. It is not ready for real households."
        : "No. This build is configured for real households."}</li>`);

  const offered = [];
  const notOffered = [];
  for (const type of INTERVENTION_TYPES) {
    const cfg = interventions[type];
    const name = cfg?.localName ? esc(cfg.localName) : esc(INTERVENTION_LABELS[type]);
    const note = cfg?.localNote ? ` ${esc(cfg.localNote)}` : "";
    if (cfg && cfg.offered === false) {
      notOffered.push(`<li class="cset">${uicon("st-not-offered")}<b>${name}.</b> Not offered here, so GEAR never lists it as something to discuss. Every result that would have named it records instead that it is not offered in this community, per this configuration.${note}</li>`);
    } else {
      offered.push(`<li class="cset">${uicon("st-offered")}<b>${name}.</b> Offered.${note}</li>`);
    }
  }

  const hiddenRows = checkHiddenOptions(local.hiddenOptions).map(({ item, option, twin }) =>
    `<li class="cset">${uicon("st-not-offered")}<b>${esc(item.wording)}</b> ` +
    `The answer “${esc(option.label)}” is not shown here. ` +
    `Someone who stayed in one somewhere else is recorded as “${esc(twin.label)}”, which every GEAR rule and HUD count the same way. ` +
    "Every result that reached this question notes in its reasoning trace that the choice was hidden in this community, per this configuration.</li>");

  const hiddenTermList = checkHiddenTerms(local.hiddenTerms).resolved.terms;
  if (hiddenTermList.length > 0) {
    hiddenRows.push(`<li class="cset">${uicon("st-not-offered")}<b>Help text.</b> ` +
      `Every sentence of help that names ${hiddenTermList.map((t) => `“${esc(t)}”`).join(", ")} is left out here, ` +
      "in English, in Spanish and in simpler words, and so is the matching line on the questions page. " +
      "No rule changes: the help that stays still says everything the question needs.</li>");
  }

  return [
    SETTINGS_START,
    '    <section class="sect" id="community-settings">',
    `      <h2>${SETTINGS_H2_ICON}This community's settings</h2>`,
    '      <aside class="plain" lang="en" role="note" aria-label="In plain words">',
    `        <p class="plain__label">${SETTINGS_PLAIN_ICON}In plain words</p>`,
    "        <p>This is how GEAR is set up here. Anyone can read it. Only the person who looks after GEAR can change it. Any change shows up on this page.</p>",
    "      </aside>",
    "      <p class=\"help\">GEAR is a static tool. There is no admin screen and no hidden switch: a community's settings live in one configuration file that ships with the build, they are changed by the maintainer under the same review as any other change, and they are printed here so the community and the people it assesses can both see what is on and what is off.</p>",
    `      <ul class="plist">${rows.join("")}</ul>`,
    "      <h3>Interventions GEAR may name here</h3>",
    "      <p class=\"help\">These are the kinds of housing GEAR can raise under Interventions to discuss. A type that is not offered here is left off that list and named in the reasoning trace instead, so the record still says what the fitting option would have been. GEAR holds no bed count and never claims a place is open tonight.</p>",
    `      <ul class="plist">${offered.concat(notOffered).join("")}</ul>`,
    "      <h3>Answer choices hidden here</h3>",
    "      <p class=\"help\">A community can hide an answer for a kind of place it does not have. Only an answer GEAR treats exactly like another one can be hidden, so no result changes. The question, every rule and the HUD record are the same as everywhere else, and the public site still shows every answer, because a person can have stayed in such a place somewhere else.</p>",
    hiddenRows.length > 0
      ? `      <ul class="plist">${hiddenRows.join("")}</ul>`
      : "      <p>None. Every question here shows every answer it has.</p>",
    "    </section>",
    SETTINGS_END
  ].join("\n");
}

/** Replace the marked block in a governance page. Fails loud on a missing
    marker, exactly like every other anchor in this file. */
export function replaceCommunitySettings(html, local, dep, where = "governance.html") {
  const i = html.indexOf(SETTINGS_START);
  const j = html.indexOf(SETTINGS_END);
  if (i < 0 || j < 0 || j < i) {
    throw new Error(`build-deployment: community-settings markers missing in ${where}`);
  }
  return html.slice(0, i) + renderCommunitySettings(local, dep) + html.slice(j + SETTINGS_END.length);
}

// ---------- pure transform (unit-tested in test/build-deployment.test.ts) --
export function transformPage(html, d, pageFile) {
  const fail = (what) => {
    throw new Error(`build-deployment: ${what} anchor missing in ${pageFile}`);
  };

  /* THE DEPLOYMENT'S OWN NAME, CHECKED BEFORE IT IS WRITTEN INTO A PAGE.
     It is the folder name under configs/ and it is now a value the register
     matches against, on this host and in the register database, so a build
     that wrote a name in some other shape would produce a host that quietly
     matches nothing: every community proposal filed for it would be missing
     from the one site that needed to decide it, and the page would look
     perfectly healthy. Same test the command line applies to argv[2]. */
  if (!/^[a-z0-9-]+$/.test(String(d.deployment ?? ""))) {
    throw new Error(
      `build-deployment: deployment.json needs "deployment": the configs/ folder name, ` +
      `lower case letters, digits and hyphens. Got ${JSON.stringify(d.deployment)}.`
    );
  }

  /* 1. flag site key, AND THE DEPLOYMENT NAME (v0.93.0). Pages without the
        flag config skip silently only if they carry no gd-flag-config at all.

        THE DEPLOYMENT NAME RIDES THE CHANNEL THAT ALREADY EXISTS. This block
        of JSON is how a static page tells its own scripts what build they are
        running on: heat-flag.js reads the site off it, prefs.js reads the
        version off it, and the assessment bundle reads the site off it. The
        register needed one more fact of exactly that kind, which is which
        community this host is, so that a proposal filed for one community
        shows there and nowhere else. A second channel (a data attribute on
        one page, a generated JS file) would be a second thing to keep in step
        with this one, and the release where they disagreed would be a page
        showing another community's proposals with nothing to say why.

        It goes BEFORE "version", not after. tools/sync-facts.mjs writes the
        version with a regex anchored on "}</script>", and a key added after
        it would quietly stop the release tooling stamping this page.

        The public build has no deployment key at all, which is the truth
        about it: housingtriage.org is not a community deployment, and the
        register there is the network pile. */
  const flagRe = /(<script id="gd-flag-config" type="application\/json">\{"site":")([^"]+)(")/;
  if (flagRe.test(html)) {
    html = html.replace(flagRe, `$1${d.host}$3,"deployment":${JSON.stringify(d.deployment)}`);
  } else if (/gd-flag-config/.test(html)) {
    fail("gd-flag-config site");
  }

  // 2. identity band immediately before the site header. The header is
  //    chrome, byte-identical on every page (coherence-check section 4),
  //    so one anchor works everywhere.
  const bandAnchor = '<header class="site">';
  if (!html.includes(bandAnchor)) fail("site header");
  const band =
    /* Brand cyan; the burnt orange belongs to the 911 topbanner (heat.css),
       which must out-shout everything else on the page.

       TWO FIXES FOUND BY SCANNING A BUILT DEPLOYMENT (v0.80.0). The public
       site is scanned on every build and this band exists only after the
       deployment transform, so for as long as it has existed nothing had ever
       looked at it. White on #0099CC is 3.27:1, a plain WCAG 1.4.3 failure on
       the one line that tells a reader which community's configuration they
       are looking at; it now takes the same dark ink heat.css already defines
       for a label on a cyan button (--btn-ink, 5.05:1). And role="note" is not
       a landmark, so the band sat outside every region and axe reported it on
       every page: it is now a labelled region, exactly like the emergency
       banner above it. */
  `<div class="deployment-band" role="region" aria-label="Deployment notice" style="background:#0099CC;color:#06222c;padding:.5rem 1rem;text-align:center;font-size:.95rem">` +
    `<strong>${d.displayName}</strong> · ${d.bannerTail}</div>\n` + bandAnchor;
  html = html.replace(bandAnchor, band);

  // 2b. THE HUD NON-ENDORSEMENT, ASSERTED AND NOT TOUCHED. See the header.
  //     An anchor check rather than an edit: the statement is identical on
  //     every page and every deployment, and the coherence gate compares it
  //     byte for byte on the source pages it is copied from.
  if (!/<p class="hudnote">GEAR is not approved or endorsed by HUD\./.test(html)) {
    fail("HUD non-endorsement statement");
  }

  // 2c. THE RELEASE-CANDIDATE LABEL, asserted and not touched, for the same
  //     reason as the disclaimer above: a community deployment is where a
  //     reader is most likely to take the page for a finished product, and
  //     "Pilot Candidate 1" is precisely the sentence that framing swallows.
  if (!/<span class="ver relcand">[^<]*<\/span>/.test(html)) fail("release candidate label");

  // 2d. THE AS-IS NOTICE LINK (v0.101.0), asserted and not touched. A
  //     community deployment is where somebody is most likely to rely on the
  //     tool, so it is the last place the pointer to its limits may go missing.
  if (!/<p class="asisnote"><a href="\/governance#as-is">/.test(html)) fail("as-is notice link");

  // 3. title prefix.
  const titleRe = /<title>([^<]*)<\/title>/;
  if (!titleRe.test(html)) fail("<title>");
  html = html.replace(titleRe, (_m, t) => `<title>${d.displayName} · ${t}</title>`);

  // 4. noindex. assessment.html already carries one on the public site, and two
  //    robots metas in one head is a defect a crawler is entitled to resolve
  //    either way, so the transform adds one only where none exists.
  //    The test is on the DIRECTIVE and not on one exact string: /revision
  //    ships "noindex, nofollow", which the old byte-for-byte test did not
  //    recognise, so the pilot build of that page carried two robots
  //    metas (found 2026-09-09 by reading the built file). A page that already
  //    says noindex needs nothing added whatever else it says beside it.
  if (d.noindex && !/<meta name="robots"[^>]*content="[^"]*noindex/i.test(html)) {
    const headAnchor = /<meta charset="[^"]+">/;
    if (!headAnchor.test(html)) fail("meta charset");
    html = html.replace(headAnchor, (m) => `${m}\n<meta name="robots" content="noindex">`);
  }
  return html;
}

// ---------- main ----------------------------------------------------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const name = process.argv[2];
  if (!name || !/^[a-z0-9-]+$/.test(name)) {
    console.error("usage: node tools/build-deployment.mjs <deployment>");
    process.exit(1);
  }
  const depDir = path.join(ROOT, "configs", name);
  const dep = JSON.parse(fs.readFileSync(path.join(depDir, "deployment.json"), "utf8"));
  const local = JSON.parse(fs.readFileSync(path.join(depDir, "local-config.json"), "utf8"));
  /* THE GATE, before a single file is copied. A build that is going to be
     refused should be refused before it leaves anything on disk. */
  let readiness;
  try {
    checkScenarioAgreement(local, dep, name);
    readiness = readinessReport(local, dep, name);
  } catch (e) {
    console.error(String(e.message ?? e));
    process.exit(1);
  }
  for (const line of readiness.lines) console.error(line);
  const langs = checkParticipantLanguages(local.participantLanguages, `configs/${name}/local-config.json`);
  const SRC = path.join(ROOT, "apps", "web");
  const OUT = path.join(ROOT, "dist", name);

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  (function walk(from, to) {
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      if (e.name === "src") continue;
      const f = path.join(from, e.name);
      const t = path.join(to, e.name);
      if (e.isDirectory()) { fs.mkdirSync(t, { recursive: true }); walk(f, t); continue; }
      if (/\.(ts|map)$/.test(e.name)) continue;
      fs.copyFileSync(f, t);
    }
  })(SRC, OUT);

  // SITE_STANDARD STD-11 (2026-09-07): a deployment may report to its own
  // Sentry project. Since v0.102.0 the loader URL lives in services.js, the
  // one file that names a copy's outside services, so when deployment.json
  // names sentryLoaderUrl the copy of services.js in this bundle carries it
  // instead. Errors-only, replay off, is set on the key itself (the
  // sentry-drift canary checks every key).
  if (dep.sentryLoaderUrl) {
    const sj = path.join(OUT, "services.js");
    const before = fs.readFileSync(sj, "utf8");
    const anchor = /(\n\s*errorReporting: )"[^"]*"/;
    const after = before.replace(anchor, (_m, k) => k + JSON.stringify(dep.sentryLoaderUrl));
    if (!anchor.test(before)) {
      throw new Error("build-deployment: errorReporting anchor missing in services.js");
    }
    fs.writeFileSync(sj, after);
    console.log(`  error reporting: own project loader (${dep.sentryLoaderUrl.split("/").pop()})`);
  }

  execFileSync("npx", [
    "esbuild", "apps/web/src/app.ts", "--bundle", "--minify", "--format=iife",
    "--target=es2020",
    `--alias:@deployment/local-config.json=./configs/${name}/local-config.json`,
    `--outfile=${path.join(OUT, "assessment.js")}`,
  ], { cwd: ROOT, stdio: "inherit" });

  const termReport = { questions: 0, revision: 0, revisionLines: 0 };
  let pages = 0;
  for (const e of fs.readdirSync(OUT)) {
    if (!e.endsWith(".html")) continue;
    // 404.html (SITE_STANDARD STD-42, 2026-09-07) is a standalone page with
    // no site header on purpose: Pages serves it for every unknown path and
    // it must not depend on the chrome. Copied through untransformed.
    if (e === "404.html") { pages++; continue; }
    const p = path.join(OUT, e);
    let html = fs.readFileSync(p, "utf8");
    /* 5. The read-only settings section, re-rendered from THIS deployment's
          configuration. The copied page carries the public site's version of
          it, which would otherwise tell a community that it offers everything
          and answers on nobody's behalf. */
    if (e === "governance.html") html = replaceCommunitySettings(html, local, dep, e);
    /* 6. The questions page lists only the answers this deployment draws. */
    if (e === "questions.html") {
      const q = hideQuestionTerms(hideQuestionOptions(html, local, e), local, e);
      html = q.html;
      termReport.questions = q.dropped;
    }
    /* 7. So is the Spanish review, so reviewers rate what this community sees. */
    if (e === "revision.html") {
      const r = hideRevisionTerms(html, local, e);
      html = r.html;
      termReport.revision = r.dropped;
      termReport.revisionLines = r.linesRemoved;
    }
    // STD-39: the canonical names THIS deployment, never the parent site.
    html = html.replace(/<link rel="canonical" href="https:\/\/housingtriage\.org\//, `<link rel="canonical" href="https://${dep.host}/`);
    fs.writeFileSync(p, transformPage(html, dep, e));
    pages++;
  }
  /* THE SITEMAP AND ROBOTS BELONG TO THIS DEPLOYMENT (v0.91.0).
     Both files were copied through byte for byte, so
     the pilot deployment's host served a sitemap listing ten
     housingtriage.org URLs and a robots.txt whose Sitemap: line pointed at
     housingtriage.org as well. The pilot deployment declared NONE of its own
     pages and sent every crawler to a different site. It is noindex today so
     nothing was indexed wrongly, which is precisely why it went unseen: the
     defect is invisible until the first deployment that wants to be found.
     STD-39 already made the canonical name the deployment; these two are the
     same rule and were simply missed. */
  for (const f of ["sitemap.xml", "robots.txt"]) {
    const fp = path.join(OUT, f);
    if (!fs.existsSync(fp)) {
      throw new Error(`build-deployment: ${f} is missing from the bundle`);
    }
    const before = fs.readFileSync(fp, "utf8");
    const after = before.replaceAll("https://housingtriage.org", `https://${dep.host}`);
    /* An anchored transform, like every other one here: if the canonical host
       stops appearing in these files the rewrite has silently become a copy,
       and this build should stop rather than ship one. */
    if (after === before) {
      throw new Error(`build-deployment: ${f} names no canonical host to rewrite`);
    }
    fs.writeFileSync(fp, after);
  }
  console.log(`  sitemap + robots: rewritten to ${dep.host}`);
  console.log(`built dist/${name}: ${pages} pages transformed, host ${dep.host}, project ${dep.pagesProject}`);
  console.log(
    `  assessment languages: ${langs.join(", ")}; ` +
    `written standards: ${local.writtenStandards ? "named" : "NOT NAMED"}; ` +
    `appeals contact: ${local.appealsContact ? "set" : "NOT SET"}; ` +
    `scenario testing: ${readiness.scenarioTesting ? "yes" : "no"}; ` +
    `hidden answers: ${checkHiddenOptions(local.hiddenOptions).map((h) => `${h.item.id}=${h.option.value}`).join(", ") || "none"}`
  );
  const terms = checkHiddenTerms(local.hiddenTerms);
  console.log(
    `  hidden terms: ${terms.resolved.terms.join(", ") || "none"}` +
    (terms.resolved.terms.length
      ? `; sentences dropped from instrument help: en ${terms.dropped.en}, es ${terms.dropped.es}; ` +
        `questions page ${termReport.questions}; /revision ${termReport.revision} ` +
        `(${termReport.revisionLines} lines this community never shows removed)`
      : "")
  );
}
