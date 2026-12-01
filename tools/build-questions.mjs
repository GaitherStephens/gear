/**
 * Generates apps/web/questions.html from the instrument: every question's
 * wording, variants, help text, and answer choices: the review surface for
 * practitioners and people with lived experience. Each section says in plain
 * words who is asked it and why (see SECTION_NOTES), because a reader who
 * cannot tell whether a question applies to them cannot review it. Scoring
 * effects and thresholds are still deliberately excluded; methodology lives in
 * the spec and the Evidence Register. Run: node tools/build-questions.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";

const inst = JSON.parse(readFileSync(new URL("../instruments/core/0.1.0-pilot/core.json", import.meta.url), "utf8"));
/* The site version is read from assessment.html, never typed here, so this
   page's footer can never drift from the rest of the site (same trick as
   build-evidence.mjs; the coherence gate checks every page agrees). */
const siteVer = (readFileSync(new URL("../apps/web/assessment.html", import.meta.url), "utf8")
  .match(/"version":"([\d.]+)"/) || [, "0.0.0"])[1];
/* The release-candidate label, read from the same page the version is read
   from, for the same reason: a label typed into three generators is a label
   that disagrees with the site the first time it changes. Empty string when
   the site is not carrying one. */
const relCand = (readFileSync(new URL("../apps/web/assessment.html", import.meta.url), "utf8")
  .match(/<span class="ver relcand">[^<]*<\/span>/) || [""])[0];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/* Every string a mode can render is shown here, not only the question stem.
   Before 2026-08-10 this page showed the third-person stem and the
   second-person help text underneath it, which is exactly the mix six
   practitioner flags reported inside the assessment itself. A review page that
   cannot show the defect cannot be used to catch it. */
/* An item whose wording, help, or range changes when the person is under 18
   ships two questions, and this page is the review surface for the questions
   themselves. Showing only the adult one would hide the half that exists
   BECAUSE the adult one was wrong for a minor. */
/* Same reasoning for the situation variant (0.23.0-pilot): an item that is
   asked in the past tense of somebody with a place tonight ships two
   questions, and the review page has to show both or it hides the half that
   exists BECAUSE the other half was false for that reader. The gate on
   episode_start is stated in the same breath: a question that is sometimes not
   asked at all is exactly the thing a reviewer needs told. */
function housedHtml(item) {
  const hv = item.housedVariant;
  const rows = [];
  if (hv?.wording) rows.push(`<p class="qproxy">When the person has a place tonight (staying with family or friends, or in their own housing): “${esc(hv.wording)}”</p>`);
  if (hv?.wordingProxy) rows.push(`<p class="qproxy">When answering for someone who has a place tonight and is not present: “${esc(hv.wordingProxy)}”</p>`);
  if (hv?.helpText) rows.push(`<p class="qproxy">${esc(hv.helpText)}</p>`);
  if (hv?.helpTextProxy) rows.push(`<p class="qproxy">${esc(hv.helpTextProxy)}</p>`);
  if (item.askWhen) rows.push(`<p class="qproxy">${esc(askWhenNote(item.id))}</p>`);
  return rows.join("\n  ");
}

/* One sentence per gated core item, written by hand and asserted against the
   instrument below, because a machine translation of a condition tree reads
   like a condition tree. */
const ASK_WHEN_NOTES = {
  episode_start:
    "Not asked of everyone. Someone who stayed with family or friends last night, or in their own housing, may skip it. That happens when they also report no time on the streets or in a shelter in the past three years. There is no such period to date. A question that cannot apply is skipped rather than answered with a guess. Skipped counts as not asked, never as a missing answer."
};
function askWhenNote(id) {
  const note = ASK_WHEN_NOTES[id];
  if (!note) {
    throw new Error(`build-questions: core item ${id} carries askWhen with no plain-language note. ` +
      "A reader cannot review a question without being told when it is asked; read the askWhen and write one.");
  }
  return note;
}

function minorHtml(item) {
  const mv = item.minorVariant;
  if (!mv) return "";
  const rows = [];
  if (mv.wording) rows.push(`<p class="qproxy">When the person is under 18: “${esc(mv.wording)}”</p>`);
  if (mv.wordingProxy) rows.push(`<p class="qproxy">When answering for someone under 18 who is not present: “${esc(mv.wordingProxy)}”</p>`);
  if (mv.helpText) rows.push(`<p class="qproxy">${esc(mv.helpText)}</p>`);
  if (mv.helpTextProxy) rows.push(`<p class="qproxy">${esc(mv.helpTextProxy)}</p>`);
  if (mv.min !== undefined) rows.push(`<p class="qproxy">Under 18, the smallest answer allowed is ${mv.min}.</p>`);
  return rows.join("\n  ");
}

/* THE EASY READ LAYER (v0.72.0). Published here for the same reason every
   other variant is: this page is the review surface for the QUESTIONS, and an
   item that can be shown in two wordings ships two wordings. A reader
   auditing whether "simpler" lost a boundary can only do that if both are on
   one screen, next to each other, which is what this draws.

   The parity map is printed with them, not hidden in the data: it is the list
   of boundaries the simpler wording is REQUIRED to carry, it is checked by
   the schema on every load, and a reviewer who disagrees with an entry can
   now say so about a specific line. Lines are drawn as written, one idea to a
   line, because that is what Easy Read means and a paragraph would hide it. */
function easyReadHtml(item) {
  const er = item.easyRead;
  if (!er) return "";
  const lines = (t) => esc(t).split("\n").join("<br>");
  const rows = [`<p class="qeasy__h">In simpler words (“Say it simpler”, the same question, the same answers, never the scored wording):</p>`];
  rows.push(`<p class="qeasy">“${lines(er.wording)}”</p>`);
  rows.push(`<p class="qeasy">When answering for someone not present: “${lines(er.wordingProxy)}”</p>`);
  rows.push(`<p class="qeasy">${lines(er.helpText)}</p>`);
  if (er.helpTextProxy) rows.push(`<p class="qeasy">${lines(er.helpTextProxy)}</p>`);
  for (const [key, label] of [["minorVariant", "under 18"], ["housedVariant", "with a place tonight"]]) {
    const v = er[key];
    if (!v) continue;
    if (v.wording) rows.push(`<p class="qeasy">Simpler words, ${label}: “${lines(v.wording)}”</p>`);
    if (v.wordingProxy) rows.push(`<p class="qeasy">Simpler words, ${label}, answering for someone not present: “${lines(v.wordingProxy)}”</p>`);
    if (v.helpText) rows.push(`<p class="qeasy">${lines(v.helpText)}</p>`);
    if (v.helpTextProxy) rows.push(`<p class="qeasy">${lines(v.helpTextProxy)}</p>`);
  }
  if (er.options?.length) {
    rows.push(`<div class="qopts">${er.options.map((o) => `<span class="qopt">${esc(o.label)}</span>`).join("")}</div>`);
  }
  rows.push(`<p class="qeasy qeasy--parity">Boundaries the simpler wording must keep: ${
    er.mustMention.map((m) => esc(m.concept)).join("; ")}.</p>`);
  return `<div class="qeasyblock">${rows.join("\n  ")}</div>`;
}

/* ---------------------------------------------------------------------------
   ONE QUESTION, TWO PAGES, LINKED ITEM TO ITEM (v0.74.0).

   /questions says what is asked. /evidence says why it is asked, what it
   changes and what could go wrong. They are the same list twice, and until
   this release a reader who wanted the second thing about the question in
   front of them had to open the other page and find it by eye, in a
   thirty-eight entry register, having only the wording to go on. Both pages
   now carry a link on every item, in both directions, and the nav carries
   Questions alone: two adjacent nav slots for two views of one list is the
   navigation restating a relationship the pages can state themselves, and it
   asked a reader to choose between them before knowing what either was.
--------------------------------------------------------------------------- */
function itemHtml(item, phase) {
  /* A named answer is an ANSWER to a counted or dated question ("I have never
     had a permanent place"), so it sits in the answer list with the options
     rather than in a footnote. What the rules do with it is rules reasoning
     and lives on the Evidence Register, which is where every other statement
     about what an answer changes already lives. */
  const named = item.namedAnswers ?? [];
  const opts = [
    ...(item.options ?? []).map((o) => `<span class="qopt">${esc(o.label)}</span>`),
    ...named.map((na) => `<span class="qopt">${esc(na.label)}</span>`)
  ].join("");
  const optsProxy = (item.options ?? []).some((o) => o.labelProxy) || named.length > 0
    ? [
      ...(item.options ?? []).map((o) => `<span class="qopt">${esc(o.labelProxy ?? o.label)}</span>`),
      ...named.map((na) => `<span class="qopt">${esc(na.labelProxy)}</span>`)
    ].join("")
    : "";
  const typeNote = item.responseType === "integer_count" ? '<span class="qopt">A number</span>'
    : item.responseType === "year_month_approx" ? '<span class="qopt">Month and year (estimate is fine)</span>'
      : item.responseType === "multi_select" ? '<span class="qopt">Choose as many as fit</span>' : "";
  return `<div class="qitem" id="q-${esc(item.id)}">
  <h3>${esc(item.wording)}</h3>
  <p class="qphase">Part of the conversation: ${esc(phase)}</p>
  ${item.helpText ? `<p class="qhelp">${esc(item.helpText)}</p>` : ""}
  ${item.helpTextSelf ? `<p class="qhelp">When nobody is helping: ${esc(item.helpTextSelf)}</p>` : ""}
  ${item.wordingProxy ? `<p class="qproxy">When answering for someone not present: “${esc(item.wordingProxy)}”</p>` : ""}
  ${item.helpTextProxy ? `<p class="qproxy">${esc(item.helpTextProxy)}</p>` : ""}
  ${minorHtml(item)}
  ${housedHtml(item)}
  ${easyReadHtml(item)}
  ${optsProxy ? `<div class="qopts">${optsProxy}</div>` : ""}
  <div class="qopts">${opts}${typeNote}<span class="qopt">I do not know</span><span class="qopt">I prefer not to answer</span></div>
  <p class="qwhy"><a href="/evidence#${esc(item.id)}">Why this question exists, and what it changes</a></p>
</div>`;
}

/* ---------------------------------------------------------------------------
   AUDIENCE NOTES. One per section, stating in plain words WHO is asked this
   group and WHY. Every sentence here is derived from the instrument's own
   entryCondition (or, for the core, from the fact that the core has no gate at
   all) and from the item's Evidence Register entry. This is the only place on
   the site that explains the skip logic to a reader, so a wrong sentence here
   is worse than no sentence: when a gate moves in core.json, the matching note
   moves with it, and the assertion under SECTION_NOTES below fails the build
   if a module ever appears without one.

   Gates as of instrument 0.29.0-pilot, read from core.json. One of them is on
   a CORE item rather than a module (episode_start.askWhen), which is why the
   core note no longer claims the group is never skipped:
     episode_start            living_situation is NOT doubled_up or own_housing
                              OR occasions_3yr >= 1
     pets                     pets_any = yes
     adult_context            age_category = any band except under_18
                              OR age_category IS MISSING
     chronicity_documentation months_homeless_3yr >= 12
                              OR occasions_3yr >= 4
                              OR months_since_permanent_housing >= 12
                              OR (living_situation is unsheltered, emergency
                                  shelter, a facility, or somewhere else
                                  AND any of those three is MISSING)
     institutional_stay       living_situation = institution
     safety_leaving           safety_fleeing_violence = yes
     safety_routing           safety_fleeing_violence = yes
     protective_history       housing_worked_before = yes
     housing_risk             living_situation = doubled_up | own_housing | other
     support_kinds            functional_support_need = yes
   Note that EVERY gate reads a core item and nothing else, which is what makes
   the core note's closing sentence true.
--------------------------------------------------------------------------- */
const askedOfEveryone = inst.core.filter((i) => i.askWhen === undefined).length;
/* Counted, never typed: the note said "Three of these questions are worded
   differently" for as long as exactly three of them did, and the fourth
   (housing_trajectory, 0.24.0-pilot) would have made the sentence false on a
   page whose whole job is letting a reader check the questions themselves. */
const NUM_WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const housedWorded = inst.core.filter((i) => i.housedVariant !== undefined).length;
const count = NUM_WORD[housedWorded] ?? String(housedWorded);
const CORE_NOTE =
  `Everyone is asked these, in the order they appear here. One exception is noted on the question itself: ` +
  `${askedOfEveryone} of the ${inst.core.length} are asked of every single person. Safety comes first. Then whether there is somewhere safe ` +
  "you could stay tonight. Then who you are and who is with you. Then where you stayed last night, and how long this " +
  `has been going on. Last come what has worked before and what would help. In this group, ${count} questions ` +
  "are worded differently for someone who has a place tonight. Those use the past tense. Wording written " +
  "for a current street or shelter period describes a situation they are not in. Both wordings are printed below. " +
  "The answers in this group decide whether any of the groups below get asked at all.";

const SECTION_NOTES = {
  pets:
    "Asked only when the core question about a pet or animal that stays with you was answered yes. A pet changes " +
    "which options really work. Many programs and shelters cannot take animals, and people turn down help " +
    "rather than give up a pet. Asking it here means help getting a support-animal letter is offered only where it " +
    "would be useful. The answer changes no determination.",
  adult_context:
    "Asked of adults only. Anyone who gives their age as under 18 skips both of these. They are about military " +
    "service and about an eviction case in court, and neither one applies to them. HUD's own coordinated entry " +
    "guidance uses this exact skip as its worked example. A question that is skipped counts as not asked, never as " +
    "a no. So no one loses a veteran pathway by not being asked about it. Only an answered under 18 skips them. " +
    "If the age question is skipped, not known, or declined, these two are asked anyway. That was added in " +
    "instrument 0.29.0-pilot. The old rule did the opposite of what it should. An adult veteran who did not answer " +
    "the age question was never asked about military service either. The record ended with two gaps where it had " +
    "one. The veteran pathway was lost to a blank age field. Nobody is worse off for being asked. Neither answer " +
    "changes any result on the page. They raise a flag and offer help, and nothing else.",
  support_kinds:
    "Asked only of people who answered yes to the core question about needing regular help. That is help from " +
    "another person, to keep housing. It comes directly after it. It is the one question in the assessment where " +
    "more than one answer can be chosen. More than one kind of help is usually the truth. Nothing here is scored: " +
    "no rule reads it, no result moves, and it is not a disability assessment. It exists so the list of what would " +
    "really help reaches the person doing the planning. Without it, that list has to be rebuilt later from a yes.",
  chronicity_documentation:
    "Asked when the housing-history answers point to a long or repeated time without housing. It is also asked " +
    "when one of those answers is missing. Any one of three answers opens it. Twelve months or more in the past " +
    "three years. Four or more separate times in those three years. Or twelve months or more since the last " +
    "permanent place. It opens a fourth way as well, and that way is for a missing answer. Say last night was " +
    "spent outside, in an emergency shelter, in a hospital, jail or treatment facility, or somewhere else. Then " +
    "say one of those three housing-history answers was skipped, not known, or declined. The question is asked " +
    "anyway. That fourth way was added in instrument 0.28.0-pilot. The old rule did the opposite of what it " +
    "should. A person who could not answer one history question was never asked this one either. A record with " +
    "one gap ended with two. " +
    "Nobody is worse off for being asked. " +
    "The answer can still be skipped or declined. In that situation one more fact decides what paperwork a " +
    "community has to gather. The question is yes or no only. It never asks what the condition is.",
  institutional_stay:
    "Asked only of people who answered that last night was spent in a hospital, jail, or treatment facility. Three " +
    "things change what has to be arranged before the discharge date. How long the stay has run. Where the person " +
    "was staying just before it. And whether they expect to leave within days. The point is that nobody leaves a " +
    "facility to the street.",
  safety_leaving:
    "Asked right after the core safety question, and only of people who answered yes to it. That is the one " +
    "about someone hurting them or scaring them. It also covers being made to do things they do not want to " +
    "do. The one question here asks what the person wants to happen next. It sits next to the answer it " +
    "belongs to, rather than at the end. A person who stops part way should still have been asked it. " +
    "It can be skipped. Skipping is never written down as a no. Every housing option stays open either way.",
  safety_routing:
    "Asked only of people who answered yes to the core safety question. That is the one about someone hurting " +
    "them or scaring them. It also covers being made to do things they do not want to do. These two are the " +
    "planning half, so they wait until the rest of the questions are done. Both are " +
    "about what the person wants, not about who is eligible. One asks what money or people could get them " +
    "into another place to live. The other " +
    "asks whether working with an advocate would feel better. Every " +
    "housing option stays open either way, and either answer can be changed later.",
  protective_history:
    "Asked only of people who answered yes to the core question about a stable place. That is the one about ever " +
    "having had a stable place for six months or longer. If something worked once, naming it, and roughly when it " +
    "was, gives the next plan somewhere to start. Anyone without that experience is never asked to produce one. " +
    "Neither answer changes any " +
    "determination: both are printed on the result for the people doing the planning. The question about when that " +
    "stable time was exists so that \u201cever\u201d can stay open to everyone. A stable place in childhood still " +
    "counts. A worker can see which kind of stability the plan is being built on.",
  housing_risk:
    "Asked only of people who still have a place tonight. That means staying with family or friends, in their own " +
    "housing, or somewhere else they described. The one question is whether that place is about to end within two " +
    "weeks. That is what opens a prevention and diversion talk rather than a shelter one. People who answered that they " +
    "stayed outside, in a shelter, or in a facility are not asked it."
};

const missingNotes = inst.modules.filter((m) => !SECTION_NOTES[m.id]).map((m) => m.id);
if (missingNotes.length) {
  throw new Error(`build-questions: no audience note for module(s): ${missingNotes.join(", ")}. ` +
    "Every section must say who is asked it and why; read the module's entryCondition and write one.");
}

/* ---------------------------------------------------------------------------
   SECTION MARKS (2026-08-07). One icon per group, and the SAME icon rides the
   jump-menu pill and the heading it jumps to, so the menu and the page are
   visibly the same list rather than two lists that happen to agree. Every mark
   is aria-hidden and every label stays in text: the icon adds a second way to
   find a group, never the only way. Same 24-viewBox, stroke-2 family as the
   rest of the site.

   A module with no mark falls back to the core mark instead of failing the
   build: a new module should ship its questions on the day it is written, and
   an unremarkable icon is a smaller problem than a blocked release. The
   audience note, which a reader genuinely cannot do without, keeps its hard
   assertion below.
--------------------------------------------------------------------------- */
const ICON = (paths) =>
  `<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ` +
  `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
/* The plain-words box, byte-identical to the one build-evidence.mjs and
   build-crosswalk.mjs emit and to the hand-written ones on the three static
   pages. tools/coherence-check.mjs check 7 compares them, because a shared
   component that is retyped on each page is not shared. */
const PLAIN_GLYPH =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';
const MARKS = {
  core: ICON('<circle cx="9" cy="7.5" r="3.2"/><path d="M3 20c0-3.2 2.7-5 6-5s6 1.8 6 5"/><circle cx="17.5" cy="8.5" r="2.4"/><path d="M15 20c0-2.2 1.6-3.6 3.4-3.6S21.8 17.8 21.8 20"/>'),
  pets: ICON('<circle cx="6.5" cy="10" r="2"/><circle cx="11" cy="6.5" r="2"/><circle cx="16" cy="7.5" r="2"/><circle cx="19.5" cy="12" r="2"/><path d="M12.4 12.2c2.6 0 4.6 2.4 4.6 4.6 0 2-1.6 3.2-3.4 3.2h-3.6c-1.8 0-3.4-1.2-3.4-3.2 0-2.2 2-4.6 4.6-4.6z"/>'),
  adult_context: ICON('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16.5c.6-1.7 1.7-2.5 3-2.5s2.4.8 3 2.5M14.5 10h4M14.5 13.5h4"/>'),
  chronicity_documentation: ICON('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>'),
  support_kinds: ICON('<path d="M20.8 8.6a4.6 4.6 0 0 0-7.9-2.6L12 6.9l-.9-.9a4.6 4.6 0 0 0-6.5 6.5l6.8 6.9a.9.9 0 0 0 1.2 0l6.8-6.9a4.6 4.6 0 0 0 1.4-3.9z"/>'),
  institutional_stay: ICON('<path d="M4 21V6a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v15"/><path d="M15 10h4a1 1 0 0 1 1 1v10"/><path d="M2 21h20"/><path d="M9.5 8v4M7.5 10h4"/>'),
  safety_leaving: ICON('<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="M9.2 12.2c0-1.5 1.2-2.6 2.8-1.4 1.6-1.2 2.8-.1 2.8 1.4 0 1.6-2.8 3.4-2.8 3.4s-2.8-1.8-2.8-3.4z"/>'),
  safety_routing: ICON('<path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="M9.2 12.2c0-1.5 1.2-2.6 2.8-1.4 1.6-1.2 2.8-.1 2.8 1.4 0 1.6-2.8 3.4-2.8 3.4s-2.8-1.8-2.8-3.4z"/>'),
  protective_history: ICON('<circle cx="8" cy="14" r="4"/><path d="m11 11 8-8 2 2-2 2 2 2-2 2-2-2-2 2z"/>'),
  housing_risk: ICON('<path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/><path d="M12 11.5v3.5M12 17.6h.01"/>'),
};

/* Sections in the order a reader meets them: the ungated core, then the
   modules in instrument order. Counts are computed, never typed. */
const SECTIONS = [
  { anchor: "s-core", title: "Questions everyone gets", count: inst.core.length, note: CORE_NOTE, mark: MARKS.core },
  ...inst.modules.map((m) => ({
    anchor: `s-${m.id}`, title: m.title, count: m.items.length, note: SECTION_NOTES[m.id],
    mark: MARKS[m.id] ?? MARKS.core
  }))
];

/* The jump menu. Eight sections and thirty-odd cards is more than a reader
   should have to scroll blind, and the menu doubles as a table of contents:
   the counts tell you before you click that "About your pet" is one question
   and the core is twenty-three. It is a block on the page's single left rail,
   like every other block on the site, and its links wear the same pill shape
   as the answer choices below so it reads as part of the instrument rather
   than as another strip of site chrome. */
const jumpHtml = `<nav class="qjump" aria-label="Jump to a group of questions">
    <h2 class="qjump__h">${ICON('<path d="M4 6h16M4 12h16M4 18h10"/><path d="m18 15 3 3-3 3"/>')}Jump to a group</h2>
    <ul class="qjump__list">
${SECTIONS.map((s) =>
  `      <li><a href="#${s.anchor}">${s.mark}${esc(s.title)} <span class="qjump__n">${s.count}</span></a></li>`
).join("\n")}
    </ul>
  </nav>`;

/* Section headings and their audience notes are full-width members of the same
   grid, so a section always starts a fresh row instead of stranding itself in
   the left column, and the note sits directly under its heading rather than
   beside the first card. */
function sectionHead(s) {
  return `<h2 class="qgrid__head" id="${s.anchor}">${s.mark}${esc(s.title)} <span class="qgrid__count">${s.count} ${s.count === 1 ? "question" : "questions"}</span></h2>
    <p class="qgrid__note">${esc(s.note)}</p>`;
}

/* The phase is the part of the conversation a question belongs to, and it is
   read from the instrument (0.35.0-pilot) rather than written here: a module
   item inherits its module's phase unless it names its own. It is shown for
   the same reason the variants are: it is on the screen a person meets, so it
   belongs on the page that publishes what they meet. */
const PHASE_FALLBACK = "Assessment";
const coreHtml = `${sectionHead(SECTIONS[0])}\n${inst.core.map((i) => itemHtml(i, i.phase ?? PHASE_FALLBACK)).join("\n")}`;
const moduleHtml = inst.modules.map((m, i) =>
  `${sectionHead(SECTIONS[i + 1])}\n${m.items.map((it) => itemHtml(it, it.phase ?? m.phase ?? PHASE_FALLBACK)).join("\n")}`
).join("\n");

const html = `<!doctype html>
<html lang="en" data-theme="dark" data-vision="default">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Questions · GEAR (formerly HEAT)</title>
<meta name="description" content="The complete list of GEAR assessment questions, published for community review.">
<link rel="canonical" href="https://housingtriage.org/questions">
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
  <span class="brandname">Questions</span>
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
  <a href="/questions" aria-current="page"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a>
  <a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a>
  <a href="/crosswalk"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a>
  <a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a>
  <a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a>
</div></nav></header>
<!-- Two behaviours, exactly as everywhere else on the site: the introduction is
     prose and rides the centred column (no card around it, so it never fights
     the grid below it for a left edge), and the questions themselves are
     structure, so they are cards in a two-column grid across the full
     container. A single 860px stack of hairline-separated blocks was the shape
     the owner called "retreating to narrow"; thirty-six questions want the
     width. -->
<main id="main" tabindex="-1" class="wrap">
  <div class="col">
    <h1>${ICON('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/>')}Every question GEAR asks</h1>
    <p class="help">This page lists every question GEAR asks, in the order it asks them. Read them all before you answer any of them.</p>
    <p><span class="badge"><svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-st-beta"/></svg><b>Public beta in development.</b> Not for production decision making.</span></p>
    <p class="badgenote">GEAR used to be named HEAT. The name changed on November 30, 2026.</p><!-- rename notice: remove after 2027-01-29 (configs/rename.json noticeUntil; tools/name-check.mjs fails the gate after that date) -->
    <aside class="plain" lang="en" role="note" aria-label="In plain words">
      <p class="plain__label">${PLAIN_GLYPH}In plain words</p>
      <p>Here is every question, word for word. Read them first if you want to. Any question can be answered with "I do not know" or "I prefer not to answer."</p>
    </aside>
    <p>Staff, researchers, and people who have lived this are all welcome here. You can read the wording, the choices, and what we leave out on purpose. Instrument version ${esc(inst.instrumentVersion)} (placeholder wording, before cognitive testing).</p>
    <p class="qtoevidence"><a href="/evidence">The evidence behind every question</a>. Why each one exists, what it changes, what was rejected, and what could go wrong. Every question below links straight to its own entry, and every entry links back.</p>
    <p class="help">GEAR never asks for a diagnosis. It never asks for details of a criminal record, or for anything that could be used against you. It collects no names and nothing that points to one person. <a href="/governance#principles">The ten principles</a> say what GEAR does with the rest, and what it will never do.</p>
    <p class="help" data-needs-service="feedback">See something confusing, missing, or wrong? Use the Feedback button, bottom left. That is exactly what this page is for.</p>
    <p class="help">Not everyone answers all of them. ${askedOfEveryone} questions are asked of everyone. The rest are grouped, and each group below says who is asked it and why. The most anyone is ever asked is ${inst.questionCap}.</p>
    ${jumpHtml}
  </div>
  <div class="qgrid">
    ${coreHtml}
    ${moduleHtml}
  </div>
</main>
<footer class="site">
  <div class="wrap">
    <nav class="footnav" aria-label="Site sections, footer"><ul>
      <li><a href="/"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.4l8.5 7.1"/><path d="M5.8 9.4V20a1 1 0 0 0 1 1h10.4a1 1 0 0 0 1-1V9.4"/></svg>Home</a></li>
      <li><a href="/assessment"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/></svg>Assessment</a></li>
      <li><a href="/questions" aria-current="page"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>Questions</a></li>
      <li><a href="/governance"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>Governance</a></li>
      <li><a href="/crosswalk"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>HUD alignment</a></li>
      <li><a href="/register"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 6h11M8 12h11M8 18h11"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>Register</a></li>
      <li><a href="/changelog"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5"/><path d="M12 7.4V12l3.4 2"/></svg>Changelog</a></li>
    </ul></nav>
    <p class="attrib">Created by Gaither Stephens · <a href="https://gaitherresearch.org">GaitherResearch.org</a></p>
    <p class="hudnote">GEAR is not approved or endorsed by HUD. It is a beta decision-support tool and is not for production decisions.</p>
    <p class="asisnote"><a href="/governance#as-is">Offered as is: read the limits</a></p>
    <div>Instrument ${esc(inst.instrumentVersion)} · <a href="/assessment">try the assessment</a></div>
    <div>© 2026 Gaither Stephens · <span class="ver">GEAR v${siteVer}</span>${relCand}</div>
  </div>
</footer>
<button type="button" class="flagfab noprint" data-gd-flag="open" aria-label="Send feedback or flag a problem"><svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21.5V3.5"/><path d="M5 4.5h13.5l-2.8 4 2.8 4H5z"/></svg>Feedback</button>
<script id="gd-flag-config" type="application/json">{"site":"housingtriage.org","version":"questions-${esc(inst.instrumentVersion)}"}</script>
<script src="/prefs.js" defer></script>
<script src="/heat-flag.js" defer></script>
<script src="/glossary.js" defer></script>
</body>
</html>
`;
writeFileSync(new URL("../apps/web/questions.html", import.meta.url), html);
console.log("questions.html generated:", inst.core.length, "core +", inst.modules.reduce((n, m) => n + m.items.length, 0), "module items");
