#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE SPANISH REVIEW CHUNKS, GENERATED FROM THE SHIPPED TRANSLATION (v0.83.0).

   Owner: "possible to create a page for people with spanish experience to rate
   the spanish on the site? Would need to be broken into chunks for review, I
   don't want them to have to go through all of it in one large go. They could
   submit feedback or changes. I'd like to have a few of my friends vet the
   spanish portion, so make it easy and painless for them to do it."

   WHY THIS IS A GENERATOR AND NOT A PAGE SOMEBODY TYPED. A hand-written review
   sheet is a photograph of the translation on the day it was written. The
   translation moves (v0.72.1 added 169 Easy Read strings; v0.73.0 added six
   rows and removed ten), and a reviewer reading a stale sheet is rating
   Spanish that is not on the site, which is worse than not reviewing it: it
   produces confident corrections to sentences nobody will ever see. So the
   chunks are read out of THE FILES THAT SHIP, on every build:

     - instruments/core/0.1.0-pilot/core.json      the English questions
     - instruments/core/0.1.0-pilot/core.es.json   their Spanish, and the
                                                   Easy Read Spanish under it
     - apps/web/src/ui.en.json                     every English UI sentence,
                                                   itself generated from the
                                                   t() call sites (IR-15)
     - apps/web/src/ui.es.json                     their Spanish

   WHERE EACH LINE LIVES. Context is most of translation review: a reviewer who
   is shown a bare string cannot tell an imperative from a label, and register
   and address both turn on who is speaking to whom. So no line is ever emitted
   without a place. Instrument lines carry their phase, which is the screen
   group the person meets. UI lines carry the declaration in app.ts they were
   written in, which IS the screen: showIntro is the first screen, showReview is
   "check your answers", buildParticipantCard is the page written for the
   person. That mapping is read from the one scanner this repository has, by
   importing tools/build-i18n.mjs, because two implementations of that walk is
   how the two answers start to differ.

   THE COMPLETENESS GATE. Every instrument item, every answer label and every
   UI key lands in exactly one section, or this generator fails. A translation
   review that silently skips a screen is the failure this whole page exists to
   prevent, one level up.

   Run order in npm run gate: after build-i18n (which writes ui.en.json) and
   before build-sprite (which injects the sprite into the page this writes).
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { UI_KEYS, UI_KEY_OFFSETS, UI_SOURCE } from "./build-i18n.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const readJson = (p) => JSON.parse(read(p));

const inst = readJson("instruments/core/0.1.0-pilot/core.json");
const instEs = readJson("instruments/core/0.1.0-pilot/core.es.json");
const uiEs = readJson("apps/web/src/ui.es.json");
const site = readJson("configs/site-version.json");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* ---------------------------------------------------------------------------
   1. WHICH DECLARATION EACH UI SENTENCE WAS WRITTEN IN.
   The nearest preceding top-level declaration in app.ts. Top level only: a
   sentence written inside showResults belongs to the result page whatever
   helper it sits in, and a nested function name would be an implementation
   detail rather than a place a reader has ever been.
--------------------------------------------------------------------------- */
const DECLS = [...UI_SOURCE.matchAll(/^(?:export )?(?:async )?(?:function|const|class) ([A-Za-z_$][\w$]*)/gm)]
  .map((m) => ({ at: m.index, name: m[1] }));
function holderOf(offset) {
  let last = "(module top)";
  for (const d of DECLS) { if (d.at < offset) last = d.name; else break; }
  return last;
}
const HOLDER_OF_KEY = new Map();
for (const key of UI_KEYS) {
  const off = UI_KEY_OFFSETS.get(key);
  HOLDER_OF_KEY.set(key, off === undefined ? "(module top)" : holderOf(off));
}

/* ---------------------------------------------------------------------------
   2. THE SECTIONS, IN THE ORDER THEY ARE WORTH REVIEWING.

   Owner, 2026-09-09: "I'd like to prioritize the most important parts of the
   site first, questions, safety, etc. so those get the most vetting before any
   fatigue sets in."

   v0.83.0 ordered this list the way a person MEETS the screens, which put the
   first screen, the mode chooser and every interface sentence that surrounds a
   question in front of the first question. A reviewer has a finite amount of
   careful reading in them, and a review that spends the fresh hour on button
   labels spends it on the strings that matter least. So the order is now the
   order of CONSEQUENCE, in six bands:

     1  the questions a person is asked and their answer choices, in the order
        they are asked
     2  the safety follow-up module, and the wording of the screens that stop
        the assessment and put live help in front of somebody
     3  the other modules
     4  the page written for the person, then the worker's result page
     5  the first screen, who is answering, check your answers
     6  everything else: the Easy Read button, what surrounds every question,
        the sample walkthroughs

   Bands 1 and 2 are the priority set, and the page names them in Spanish on
   its face. NOTHING IS DROPPED AND NOTHING IS HIDDEN: band 6 is generated,
   complete and reviewable like every other band, and the completeness gate
   below still refuses to build if one line of it goes missing. What changed is
   which lines a reviewer with one afternoon meets first.

   THE ORDER LIVES HERE, in the generator, and never in revision.js. The page
   renders the parts in the order it is handed them, which is what keeps one
   reordering from leaving the picker and the "next part" button disagreeing.

   `ui` names declarations in app.ts; `phase` names an instrument phase;
   `module` names an instrument module id. Titles are Spanish because the
   reader is a Spanish speaker; the English is beside them on the page for the
   same reason it is beside every line.
--------------------------------------------------------------------------- */
const SECTIONS = [
  /* Band 1. The questions themselves, in the order they are asked. This is
     the instrument, and it is the only text on this site that a person is
     required to understand in order to be assessed correctly. */
  { key: "q-safety", band: 1, es: "Las preguntas de seguridad", en: "The safety questions",
    phase: "Safety" },
  { key: "q-tonight", band: 1, es: "Dónde se quedó anoche", en: "Where you stayed last night",
    phase: "Tonight's options" },
  { key: "q-about", band: 1, es: "Sobre usted y su hogar", en: "About you and your household",
    phase: "Who this is about" },
  { key: "q-history", band: 1, es: "El tiempo sin vivienda", en: "Time without housing",
    phase: "Housing history" },
  { key: "q-strengths", band: 1, es: "Apoyos y recursos", en: "Strengths and resources",
    phase: "Strengths and resources" },
  { key: "q-health", band: 1, es: "Salud y seguridad", en: "Health and safety needs",
    phase: "Health and safety needs" },
  { key: "q-practical", band: 1, es: "Necesidades prácticas", en: "Practical needs",
    phase: "Practical needs" },

  /* Band 2. Safety, and the four screens that act on it. These are the words
     somebody reads in the worst minute they will spend on this site. */
  { key: "m-leave", band: 2, es: "La pregunta que sigue de inmediato a la seguridad", en: "The immediate safety follow-up",
    module: "safety_leaving" },
  { key: "m-safety", band: 2, es: "Preguntas de seguimiento sobre seguridad", en: "The safety routing module",
    module: "safety_routing" },
  { key: "urgent", band: 2, es: "Las pantallas de ayuda urgente", en: "The urgent help screens",
    ui: ["showSafetyStop", "showDiversionOffer", "showDiversionStop", "showProxyDvHandoff"] },

  /* Band 3. The other modules: asked of some people, on the same footing as
     the core questions when they are asked at all. */
  { key: "m-pets", band: 3, es: "Preguntas sobre animales de compañía", en: "The pets module",
    module: "pets" },
  { key: "m-adult", band: 3, es: "Preguntas para personas adultas jóvenes", en: "The adult context module",
    module: "adult_context" },
  { key: "m-chronic", band: 3, es: "Papeles para la vivienda de largo plazo", en: "The chronicity documentation module",
    module: "chronicity_documentation" },
  { key: "m-inst", band: 3, es: "Estancias en hospitales, cárceles u otros lugares", en: "The institutional stay module",
    module: "institutional_stay" },
  { key: "m-protective", band: 3, es: "Preguntas sobre el pasado que protege", en: "The protective history module",
    module: "protective_history" },
  { key: "m-risk", band: 3, es: "Riesgo de perder la vivienda", en: "The housing risk module",
    module: "housing_risk" },
  { key: "m-support", band: 3, es: "Tipos de apoyo", en: "The support kinds module",
    module: "support_kinds" },

  /* Band 4. What the assessment says back. The page written TO the person
     comes before the worker's page, because it is the one the person keeps. */
  { key: "foryou", band: 4, es: "La página escrita para usted", en: "The page written for the person",
    ui: ["buildParticipantCard", "offeredAsIs"] },
  { key: "results", band: 4, es: "La página de resultados", en: "The result page",
    ui: ["showResults", "flagLine", "chronicityGapClientLines", "GAP_ITEM_NAMES",
      "clientSteps", "buildDisagreementCard", "renderPreparationResult", "sendQuickRate",
      /* v0.86.0. The label on every control that invites somebody to begin an
         assessment. It is one function because a scenario deployment has to
         say "test" on both of the two controls and said "real" on both until
         an outside reviewer read the live site. */
      "startAssessmentLabel",
      /* v0.88.1. The question Start over asks before it erases an assessment,
         and the sentence read aloud when either confirmation opens. Filed with
         the result page rather than given a row of its own: the result page is
         where almost every reader meets it, it sits beside the control that
         raises it, and a reviewer weighing "Start over (erases everything)"
         needs the words that follow it on the same screen of review. */
      "startOverButton", "startOverConfirmCard", "confirmAnnouncement"] },

  /* Band 5. The screens around the assessment: how it opens, who is
     answering, and the last look before a result. */
  { key: "intro", band: 5, es: "La primera pantalla", en: "The first screen",
    ui: ["showIntro"] },
  { key: "mode", band: 5, es: "Quién contesta las preguntas", en: "Who is answering",
    ui: ["MODE_LABELS", "MODE_LINES", "PROXY_RELATIONSHIPS", "PROXY_BASES"] },
  { key: "review", band: 5, es: "Revisar sus respuestas", en: "Check your answers",
    ui: ["showReview"] },

  /* Band 6. Chrome and reference. Every line still reviewed, last. */
  { key: "qchrome", band: 6, es: "Lo que rodea a cada pregunta", en: "What surrounds every question",
    ui: ["showQuestion", "PHASE_NAMES", "declineReassurance", "MONTH_NAMES",
      "answerText", "MISSING_LABEL", "labelQuickExit", "hiddenOptionGuidance"] },
  { key: "easyread", band: 6, es: "El botón para decirlo más simple", en: "The Easy Read button",
    ui: ["easyReadToggle"] },
  { key: "samples", band: 6, es: "Los ejemplos de muestra", en: "The sample walkthroughs",
    ui: ["SAMPLE_PERSONAS"] },
];

/* The bands a reviewer with one sitting should spend it on, and the label the
   page puts on them. The label is Spanish because the reviewer is, with the
   English beside it exactly as every line on this page carries both. */
const PRIORITY_BANDS = new Set([1, 2]);
const PRIORITY_ES = "Empiece aquí";
const PRIORITY_EN = "Start here";

/* THE ORDER v0.83.0 SHIPPED, kept so a reviewer's saved work survives the
   reordering above. A device that already holds progress holds it under the
   part ids that order produced, so the generator rebuilds those parts from
   the same sections and emits a map of old part id to the line ids it held;
   revision.js reads that map once, writes the reviewer's submitted lines
   under their own stable ids, and never needs it again. It is a migration,
   not a second order: nothing on the page is drawn from it. */
const LEGACY_ORDER = ["intro", "mode", "easyread", "qchrome", "q-safety", "q-tonight",
  "q-about", "q-history", "q-strengths", "q-health", "q-practical", "m-pets", "m-adult",
  "m-chronic", "m-inst", "m-safety", "m-protective", "m-risk", "m-support", "urgent",
  "review", "results", "foryou", "samples"];

/* ---------------------------------------------------------------------------
   3. THE LINES.
--------------------------------------------------------------------------- */
const fail = [];
const lineId = (kind, a, b) =>
  kind + ":" + createHash("sha1").update(`${a} ${b ?? ""}`).digest("hex").slice(0, 12);

/** One reviewable line. `where` is Spanish, `whereEn` is the same in English,
    because half of "where does this live" is the screen's own English name. */
function line({ id, where, whereEn, en, es, esEasy, enEasy }) {
  return { id, where, whereEn, en, es, esEasy: esEasy || "", enEasy: enEasy || "" };
}

const ALL_ITEMS = [
  ...inst.core.map((i) => ({ item: i, module: null })),
  ...inst.modules.flatMap((m) => m.items.map((i) => ({ item: i, module: m }))),
];

/** Every reviewable line an instrument item produces, in the order the screen
    draws them: the question, then the help under it, then its answer choices.
    Yes and no are left out on purpose: "Si" and "No" are the two words in this
    corpus that no reviewer can tell us anything about, and 76 of them would be
    a fifth of the whole review spent on them. */
function itemLines(item, whereEs, whereEn) {
  const es = instEs.items[item.id];
  if (!es) { fail.push(`core.es.json has no Spanish for item ${item.id}`); return []; }
  const out = [];
  const place = (what, whatEn) => ({ where: `${whereEs} · ${what}`, whereEn: `${whereEn} · ${whatEn}` });
  out.push(line({
    id: lineId("q", item.id, "wording"),
    ...place("la pregunta", "the question"),
    en: item.wording, es: es.wording,
    enEasy: item.easyRead && item.easyRead.wording, esEasy: es.easyRead && es.easyRead.wording,
  }));
  if (item.helpText) {
    out.push(line({
      id: lineId("q", item.id, "helpText"),
      ...place("la ayuda debajo", "the help under it"),
      en: item.helpText, es: es.helpText,
      enEasy: item.easyRead && item.easyRead.helpText, esEasy: es.easyRead && es.easyRead.helpText,
    }));
  }
  for (const opt of item.options || []) {
    if (opt.value === "yes" || opt.value === "no") continue;
    const esLabel = es.options && es.options[opt.value] && es.options[opt.value].label;
    if (!esLabel) { fail.push(`core.es.json has no Spanish for ${item.id} option ${opt.value}`); continue; }
    out.push(line({
      id: lineId("q", item.id, `opt:${opt.value}`),
      ...place("una opción de respuesta", "an answer choice"),
      en: opt.label, es: esLabel,
    }));
  }
  return out;
}

const usedItems = new Set();
const usedKeys = new Set();
const sections = [];

for (const s of SECTIONS) {
  const lines = [];
  if (s.ui) {
    for (const key of UI_KEYS) {
      if (!s.ui.includes(HOLDER_OF_KEY.get(key))) continue;
      const es = uiEs.strings && uiEs.strings[key];
      if (!es) { fail.push(`ui.es.json has no Spanish for ${JSON.stringify(key.slice(0, 50))}`); continue; }
      if (usedKeys.has(key)) { fail.push(`UI string claimed by two sections: ${key.slice(0, 50)}`); continue; }
      usedKeys.add(key);
      lines.push(line({ id: lineId("u", key), where: s.es, whereEn: s.en, en: key, es }));
    }
  }
  const pick = s.phase
    ? ALL_ITEMS.filter((x) => !x.module && x.item.phase === s.phase)
    : s.module
      ? ALL_ITEMS.filter((x) => x.module && x.module.id === s.module)
      : [];
  for (const x of pick) {
    if (usedItems.has(x.item.id)) { fail.push(`item claimed by two sections: ${x.item.id}`); continue; }
    usedItems.add(x.item.id);
    lines.push(...itemLines(x.item, s.es, s.en));
  }
  if (!lines.length) fail.push(`section "${s.key}" produced no lines. A section nobody reviews is a section nobody wrote.`);
  sections.push({ ...s, lines });
}

/* The completeness gate. Nothing a person reads may fall outside the review. */
for (const x of ALL_ITEMS) {
  if (!usedItems.has(x.item.id)) {
    fail.push(`instrument item ${x.item.id} (phase ${JSON.stringify(x.item.phase || "")}, ` +
      `module ${x.module ? x.module.id : "core"}) is in no review section. Add its phase or module to SECTIONS.`);
  }
}
for (const key of UI_KEYS) {
  if (!usedKeys.has(key)) {
    fail.push(`UI string written in ${HOLDER_OF_KEY.get(key)} is in no review section ` +
      `(${JSON.stringify(key.slice(0, 60))}). Add that declaration to a SECTIONS row.`);
  }
}

/* ---------------------------------------------------------------------------
   4. THE CHUNKS.

   Eight to twelve lines, and a stated estimate. The estimate is computed from
   the Spanish a reviewer actually has to read rather than from the line count,
   because twelve answer labels and twelve help paragraphs are not the same
   piece of work, and a page that says "about 5 minutes" over a 20-minute chunk
   has spent the trust it needed to get the second chunk done.
--------------------------------------------------------------------------- */
const MIN_LINES = 8, MAX_LINES = 12, SPLIT_MIN = 3, TARGET_SECONDS = 300, LONG_SECONDS = 600;
const words = (s) => String(s).trim().split(/\s+/).filter(Boolean).length;
/* 25 seconds to read a line's English, its Spanish and decide, plus reading
   time for anything longer at roughly 130 words a minute, which is a careful
   read rather than a skim. */
const secondsFor = (l) => 25 + ((words(l.en) + words(l.es) + words(l.esEasy)) / 130) * 60;

/* SMALL SECTIONS ARE MERGED WITH THE ONE AFTER THEM. Four of the topics above
   are two or three lines on their own (the pets module is one question), and a
   chunk somebody opens for forty seconds costs more attention in the opening
   and closing than it collects. Merging keeps the promise the page makes on
   its face: a part is eight to twelve lines. It never reorders anything, so a
   merged chunk is still a run of consecutive sections.

   MERGING NEVER CROSSES A BAND (v0.83.1). A part that began in band 2 and
   ended in band 3 would hold the safety wording and the pets question under
   one title, inside one estimate, on one side of the "Empiece aquí" line, and
   the priority set would then be a claim the page could not keep. So each
   band closes its own tail: a short one merges backwards into the last group
   of ITS OWN band, and stands alone only when its band has no other. */
function groupSections(list, banded) {
  const groups = [];
  const flush = (cur) => {
    if (!cur) return;
    const last = groups[groups.length - 1];
    if (last && (!banded || last.band === cur.band)) {
      last.keys.push(...cur.keys); last.es.push(...cur.es); last.en.push(...cur.en);
      last.lines.push(...cur.lines);
    } else groups.push(cur);
  };
  let cur = null;
  for (const s of list) {
    if (cur && banded && cur.band !== s.band) { flush(cur); cur = null; }
    if (!cur) cur = { band: s.band, keys: [s.key], es: [s.es], en: [s.en], lines: [...s.lines] };
    else { cur.keys.push(s.key); cur.es.push(s.es); cur.en.push(s.en); cur.lines.push(...s.lines); }
    if (cur.lines.length >= MIN_LINES) { groups.push(cur); cur = null; }
  }
  flush(cur);
  return groups;
}

/* A PART'S ID IS ITS CONTENTS, NEVER ITS POSITION (v0.83.1).

   A part used to be called `intro-2`: the first section in its group, plus its
   index in that group. Both halves move when the list above is reordered, so
   the reordering would have renamed all 49 parts, and a reviewer's progress,
   which lives on their own device keyed by part id, would have been read
   against parts holding entirely different lines. That is worse than losing
   it: it would mark work done that nobody did. An id derived from the line ids
   a part holds is the same id wherever the part lands, so a reorder is
   invisible to a device that already has work saved. */
const partId = (lines) =>
  "p" + createHash("sha1").update(lines.map((l) => l.id).join(" ")).digest("hex").slice(0, 10);

/** One pass from an ordered list of sections to the parts a reviewer sees.
    `idMode` is "stable" for the parts on the page, and "legacy" for the
    v0.83.0 parts rebuilt under their old names for the migration map. */
function buildChunks(list, { banded, idMode }) {
  const out = [];
  for (const g of groupSections(list, banded)) {
    const s = { key: g.keys[0], band: g.band, es: g.es.join(" · "), en: g.en.join(" · "), lines: g.lines };
    /* EVEN PARTS, not a greedy fill with a stub on the end. A greedy loop
       leaves whatever is left over as the last chunk, which is how a review
       ends on a four-line part somebody opens and closes. The number of parts
       is chosen first, from the length and from the estimated minutes, and the
       lines are then dealt out evenly. */
    const n = (() => {
      const len = s.lines.length;
      const secs = s.lines.reduce((t, l) => t + secondsFor(l), 0);
      const lo = Math.ceil(len / MAX_LINES);
      const hi = Math.max(lo, Math.floor(len / MIN_LINES));
      let want = Math.min(hi, Math.max(lo, Math.round(secs / TARGET_SECONDS)));
      /* One relaxation, and only one. A part of eight sample-persona
         paragraphs is fifteen minutes of reading, and the promise a reviewer
         actually needs kept is the MINUTES. So when eight-line parts would
         still run past LONG_SECONDS, and ONLY then, the floor drops to
         SPLIT_MIN. */
      if (secs / want > LONG_SECONDS) {
        const relaxed = Math.max(lo, Math.floor(len / SPLIT_MIN));
        want = Math.min(relaxed, Math.max(want, Math.ceil(secs / LONG_SECONDS)));
      }
      return Math.max(1, want);
    })();
    /* THE PARTS ARE BALANCED BY MINUTES, NOT BY LINE COUNT. Splitting a group
       into equal numbers of lines put every long paragraph of the result page
       in one part and produced a "part 3 of 6" that was sixteen minutes while
       its neighbours were four. What a reviewer budgets is time, so the cut
       points follow the estimate; the line bounds are still enforced on top. */
    const parts = [];
    {
      const totalSecs = s.lines.reduce((t, l) => t + secondsFor(l), 0);
      let cur = [], run = 0, done = 0;
      for (const l of s.lines) {
        cur.push(l); run += secondsFor(l);
        const partsLeft = n - parts.length;
        const linesLeft = s.lines.length - (done + cur.length);
        const boundary = totalSecs / n;
        const mustCut = cur.length >= MAX_LINES;
        const mayCut = partsLeft > 1 && linesLeft >= (partsLeft - 1) * SPLIT_MIN;
        if (mustCut || (mayCut && run >= boundary && cur.length >= SPLIT_MIN)) {
          parts.push(cur); done += cur.length; cur = []; run = 0;
        }
      }
      if (cur.length) {
        if (parts.length && cur.length < SPLIT_MIN) parts[parts.length - 1].push(...cur);
        else parts.push(cur);
      }
    }
    parts.forEach((lines, i) => {
      out.push({
        id: idMode === "legacy" ? `${s.key}-${i + 1}` : partId(lines),
        band: s.band,
        priority: PRIORITY_BANDS.has(s.band),
        titleEs: parts.length > 1 ? `${s.es} (parte ${i + 1} de ${parts.length})` : s.es,
        titleEn: parts.length > 1 ? `${s.en} (part ${i + 1} of ${parts.length})` : s.en,
        minutes: Math.max(3, Math.round(lines.reduce((t, l) => t + secondsFor(l), 0) / 60)),
        lines,
      });
    });
  }
  return out;
}

const chunks = buildChunks(sections, { banded: true, idMode: "stable" });

/* The same lines, cut the way v0.83.0 cut them, purely so the page can carry
   old part id -> line ids for one migration on a reviewer's device. It is
   never rendered. If a section ever leaves the list above, its key leaves
   LEGACY_ORDER with it and the map simply stops mentioning parts nobody can
   still be holding. */
const byKey = new Map(sections.map((s) => [s.key, s]));
const legacyChunks = buildChunks(
  LEGACY_ORDER.map((k) => byKey.get(k)).filter(Boolean), { banded: false, idMode: "legacy" });
const legacyMap = {};
for (const c of legacyChunks) legacyMap[c.id] = c.lines.map((l) => l.id);

const totalLines = chunks.reduce((n, c) => n + c.lines.length, 0);
const totalMinutes = chunks.reduce((n, c) => n + c.minutes, 0);
/* What the one sentence at the top of the page promises: how many parts the
   priority set is, and how long it takes. Computed, never typed, because a
   stated estimate that drifts from the parts it describes is how a page stops
   being believed. */
const priorityChunks = chunks.filter((c) => c.priority);
const priorityCount = priorityChunks.length;
const priorityMinutes = priorityChunks.reduce((n, c) => n + c.minutes, 0);

if (fail.length) {
  console.error("BUILD-SPANISH-REVIEW FAILED:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}

/* ---------------------------------------------------------------------------
   5. THE PAGE.
--------------------------------------------------------------------------- */
const ICON = (paths) =>
  '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
const GLOBE = '<circle cx="12" cy="12" r="9"/><path d="M3.2 9.5h17.6M3.2 14.5h17.6"/>' +
  '<path d="M12 3c2.6 2.8 2.6 15.2 0 18M12 3c-2.6 2.8-2.6 15.2 0 18"/>';
const STEPS = '<path d="M3.5 20.5h5v-5h-5zM9.5 15.5h5v-5h-5zM15.5 10.5h5v-5h-5z"/>';
const LOCK = '<rect x="5" y="2.5" width="14" height="19" rx="2"/>' +
  '<path d="M9.6 12.4v-1.6a2.4 2.4 0 0 1 4.8 0v1.6"/><rect x="8.6" y="12.4" width="6.8" height="5" rx="1"/>';
const PLAIN_GLYPH =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';

const DATA = JSON.stringify({
  version: site.version,
  instrument: inst.instrumentVersion,
  totalLines,
  priCount: priorityCount,
  priMinutes: priorityMinutes,
  priEs: PRIORITY_ES,
  priEn: PRIORITY_EN,
  chunks: chunks.map((c) => {
    const o = { id: c.id, t: c.titleEs, te: c.titleEn, m: c.minutes };
    if (c.priority) o.p = 1;
    o.l = c.lines.map((l) => {
      const x = { id: l.id, w: l.where, we: l.whereEn, en: l.en, es: l.es };
      if (l.esEasy) { x.ee = l.esEasy; x.en2 = l.enEasy || ""; }
      return x;
    });
    return o;
  }),
  legacy: legacyMap,
}).replace(/</g, "\\u003c");

const html = `<!doctype html>
<html lang="en" data-theme="dark" data-vision="default">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Revisión del español · GEAR (formerly HEAT)</title>
<meta name="description" content="A private page for Spanish speakers reviewing the Spanish GEAR ships, one short chunk at a time.">
<link rel="canonical" href="https://housingtriage.org/revision">
<meta name="robots" content="noindex, nofollow">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#0f1419">
<meta property="og:site_name" content="GEAR">
<meta property="og:type" content="website">
<meta property="og:image" content="https://housingtriage.org/og-image.jpg?v=4">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The GEAR home page: Housing assessment without the black box.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://housingtriage.org/og-image.jpg?v=4">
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
  <span class="brandname">Revisión del español</span>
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
<main id="main" tabindex="-1" class="wrap">
  <div class="col">
    <h1 lang="es">${ICON(GLOBE)}Revisión del español de GEAR</h1>
    <p class="help" lang="es">Esta página sirve para revisar, por partes cortas, el español que GEAR muestra hoy.</p>
    <p class="help">This page is for reviewing the Spanish GEAR ships today, one short piece at a time. It is not in the site navigation, and search engines are asked to skip it.</p>
    <p class="rv-first" lang="es" data-needs-service="spanishReview"><b>Si tiene poco tiempo:</b> haga las primeras ${priorityCount} partes, las que dicen «${esc(PRIORITY_ES)}», que son las preguntas que se le hacen a la persona y las pantallas de seguridad, y llevan unos ${priorityMinutes} minutos en total.</p>
    <p class="help" data-needs-service="spanishReview">In English: if your time is short, do the first ${priorityCount} parts, the ones marked "${esc(PRIORITY_ES)}" (${esc(PRIORITY_EN)}), which are the questions a person is asked and the safety wording, about ${priorityMinutes} minutes in total.</p>
    <p><span class="badge"><svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-st-beta"/></svg><b>Public beta in development.</b> Not for production decision making.</span></p>
    <p class="badgenote">GEAR used to be named HEAT. The name changed on November 30, 2026.</p><!-- rename notice: remove after 2027-01-29 (configs/rename.json noticeUntil; tools/name-check.mjs fails the gate after that date) -->
    <aside class="plain" lang="en" role="note" aria-label="In plain words">
      <p class="plain__label">${PLAIN_GLYPH}In plain words</p>
      <p>This page is for people who read Spanish. You read short pieces of it. You say if each line sounds right. You can stop and come back later.</p>
    </aside>

    <p class="help" lang="es" data-shown-when-off="spanishReview">Esta copia de GEAR no tiene conectado un formulario de revisión, así que desde esta página no se puede enviar nada.</p>
    <p class="help" data-shown-when-off="spanishReview">This copy of GEAR has no review form connected, so nothing can be sent from this page.</p>

    <section class="sect" data-needs-service="spanishReview">
      <h2 lang="es">${ICON(STEPS)}Cómo funciona</h2>
      <ol class="rv-steps" lang="es">
        <li>El trabajo está partido en <b>${chunks.length} partes</b>. Casi todas tienen entre ${MIN_LINES} y ${MAX_LINES} líneas, y cada una dice cuántos minutos lleva.</li>
        <li>Cada línea trae el inglés original y el español que sale hoy. Usted juzga el español contra ese inglés.</li>
        <li>En cada línea usted marca una de tres opciones. Si quiere, escribe una versión mejor.</li>
        <li>Si una línea le parece difícil de leer, hay una casilla para decirlo.</li>
        <li>Al final de la parte hay un comentario libre y un botón para enviarla.</li>
        <li>Puede parar donde quiera. Al volver, la página le ofrece la parte siguiente.</li>
        <li>Las partes están ordenadas por importancia. Las primeras, marcadas «${esc(PRIORITY_ES)}», son las que más falta hacen.</li>
      </ol>
      <p class="help" lang="es">No hace falta cuenta ni contraseña. No hay nada que instalar. Funciona en el teléfono.</p>
      <p class="help" lang="es">No hace falta hacerlo todo. Una sola parte ya ayuda.</p>
      <p class="help">In English: ${chunks.length} chunks, ${totalLines} lines, about ${totalMinutes} minutes in total if one person did every chunk. Nobody is expected to.</p>
    </section>

    <section class="sect" data-needs-service="spanishReview">
      <h2 lang="es">${ICON(LOCK)}Qué se guarda</h2>
      <p class="help" lang="es"><b>Se guarda solo esto:</b> la parte que usted envió, cada línea con su calificación, la versión que usted escriba, su comentario, y su nombre si decide escribirlo. Nada más.</p>
      <p class="help" lang="es"><b>No se pide correo electrónico.</b> No hay cuenta y no hay contraseña.</p>
      <p class="help" lang="es"><b>Para qué se usa:</b> solo para corregir el español de GEAR. Su nombre no se publica en ninguna página.</p>
      <p class="help" lang="es"><b>Su avance</b> (qué partes ya envió) se queda en este aparato, en la memoria del navegador. Así puede parar y volver. Si borra los datos del navegador, el avance se borra.</p>
      <p class="help">The reviewer's own progress is kept on the reviewer's own device so they can stop and come back. That is the one exception written into the persistence table in <code>docs/DESIGN_SYSTEM.md</code>. The assessment itself still stores nothing, anywhere.</p>
    </section>

    <div id="revisionRoot" data-site="housingtriage.org" data-version="${esc(site.version)}" data-needs-service="spanishReview">
      <p class="help" lang="es" id="revisionLoading">Cargando las partes…</p>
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
    <div>© 2026 Gaither Stephens · <span class="ver">GEAR v${esc(site.version)}</span><span class="ver relcand"> · ${esc(site.releaseLabel)}</span></div>
  </div>
</footer>
<button type="button" class="flagfab noprint" data-gd-flag="open" aria-label="Send feedback or flag a problem"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21.5V3.5"/><path d="M5 4.5h13.5l-2.8 4 2.8 4H5z"/></svg>Feedback</button>
<script id="gd-flag-config" type="application/json">{"site":"housingtriage.org","version":"${esc(site.version)}"}</script>
<script id="revision-chunks" type="application/json">${DATA}</script>
<script src="/prefs.js" defer></script>
<script src="/heat-flag.js" defer></script>
<script src="/glossary.js" defer></script>
<script src="/revision.js" defer></script>
</body>
</html>
`;

writeFileSync(new URL("../apps/web/revision.html", import.meta.url), html);
console.log(
  `build-spanish-review: ${chunks.length} chunks, ${totalLines} lines ` +
  `(${usedItems.size} instrument items, ${usedKeys.size} UI strings), ` +
  `priority set ${priorityCount} chunks / ${priorityMinutes} min, ` +
  `about ${totalMinutes} minutes end to end -> apps/web/revision.html`
);
