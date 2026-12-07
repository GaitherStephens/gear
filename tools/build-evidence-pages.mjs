#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   PUBLISHES THE TWO PIECES OF EVIDENCE THE SITE ALREADY CITED AND DID NOT SHOW.
   Generates apps/web/study.html and apps/web/hmis.html. Never hand-edit either
   one: change this file and run it. (Same rule as questions.html,
   evidence.html and crosswalk.html.)

   WHY. The changelog had cited a retrospective HMIS study since v0.76.0, and
   /crosswalk points an HMIS lead at a mapping document. Both existed only in
   the repository. An outside reviewer said the obvious thing on 2026-09-15: a
   site whose whole argument is "check us" was citing two documents nobody
   outside could open. They are published here.

   THE CHROME IS NOT WRITTEN HERE. It is read out of apps/web/crosswalk.html,
   which tools/coherence-check.mjs already holds byte-identical to index.html,
   and only the six things that are ABOUT a page are substituted: the title,
   the description, the canonical, the header label, aria-current (these two
   pages are not in the seven nav slots and mark nothing current) and <main>.
   A second hand-maintained copy of the shell is exactly the drift checks 4 and
   5 exist to catch, so there is not one.

   THE SOURCES ARE INVISIBLE, NOT MERELY UNNAMED (v0.100.1, decision D-165).
   The datasets behind the study are not identified anywhere in GEAR. Exact
   totals, a figure for one source or a trait of one source would be enough
   for a determined reader to work out which community it is, so the page
   prints POOLED, ROUNDED figures only, read
   from tools/study-pooled.json and from nowhere else: no per-source row or
   letter, no count of sources ("several communities" is the most it says), no
   trait of any one source, no mention of the terms the data was read under.
   tools/disclosure-check.mjs (in npm run gate) fails the build if a served
   page says otherwise.

   Run: node tools/build-evidence-pages.mjs
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";
import { communityDirectory } from "./communities.mjs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const pooled = JSON.parse(read("tools/study-pooled.json")).figures;
const crosswalkDoc = read("docs/HMIS_CROSSWALK.md");

/* ---------------------------------------------------------------------------
   1. THE FIGURES. Every study figure comes from tools/study-pooled.json and is
   checked to be in the rounded shape that file promises before it is printed:
   a count of 100 or more with at most two significant figures, "fewer than
   100", a whole percentage, or the one headline rate that keeps its tenth.
--------------------------------------------------------------------------- */
const fail = [];
const HEADLINE_RATE = "agreement";
function roundedShape(key, v) {
  if (typeof v !== "string") return "missing";
  if (v === "fewer than 100" || v === "less than 1%") return null;
  if (/^\d+%$/.test(v)) return null;
  if (/^\d+\.\d%$/.test(v)) return key === HEADLINE_RATE ? null : "a percentage with a tenth (only the headline agreement rate may keep one)";
  if (/^\d{1,3}(,\d{3})*$/.test(v)) {
    const n = Number(v.replace(/,/g, ""));
    if (n < 100) return "a count under 100 (print \"fewer than 100\")";
    if (String(n).replace(/0+$/, "").length > 2) return "a count with more than two significant figures";
    return null;
  }
  return "not a recognised rounded figure";
}
for (const [k, v] of Object.entries(pooled)) {
  const why = roundedShape(k, v);
  if (why) fail.push(`tools/study-pooled.json: ${k} = ${JSON.stringify(v)} is ${why}`);
}
const N = new Proxy(pooled, {
  get(t, k) {
    if (!(k in t)) { fail.push(`study figure ${String(k)} is not in tools/study-pooled.json`); return "?"; }
    return t[k];
  },
});
function fromCrosswalkDoc(figure) {
  if (!crosswalkDoc.includes(figure)) {
    fail.push(`crosswalk figure ${JSON.stringify(figure)} is not in the HMIS crosswalk document.`);
  }
  return figure;
}

/* ---------------------------------------------------------------------------
   2. THE SHARED COMPONENTS, copied from the pages that already carry them so
   one CSS rule and one structural check cover every instance.
--------------------------------------------------------------------------- */
const src = read("apps/web/crosswalk.html");
const PLAIN_GLYPH =
  '<svg class="picon" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' +
  '<path d="M7.5 8.4h9M7.5 12.2h5.5"/></svg>';
const plainBox = (text, indent = "    ") =>
  `${indent}<aside class="plain" lang="en" role="note" aria-label="In plain words">\n` +
  `${indent}  <p class="plain__label">${PLAIN_GLYPH}In plain words</p>\n` +
  `${indent}  <p>${text}</p>\n` +
  `${indent}</aside>`;

/* The beta badge, lifted out of the page this chrome comes from rather than
   retyped: check 6 holds it byte for byte and check 10 wants it third. */
/* The badge row carries the rename notice under it until configs/rename.json
   says otherwise (v0.100.0), so the optional notice line and its comment come
   with it. */
const BADGE = (src.match(/<p><span class="badge">[\s\S]*?<\/span><\/p>(?:\n\s*<p class="badgenote">[^<]*<\/p>(?:<!--[^>]*-->)?)?/) || [])[0];
if (!BADGE) fail.push("apps/web/crosswalk.html: no beta badge to copy. Run tools/build-crosswalk.mjs first.");

const ICON = {
  chart: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 15.5V11M12 15.5V6.5M17 15.5v-6"/></svg>',
  scale: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/></svg>',
  shield: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
  grid: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4" width="6" height="5" rx="1"/><rect x="15.5" y="4" width="6" height="5" rx="1"/><rect x="2.5" y="15" width="6" height="5" rx="1"/><rect x="15.5" y="15" width="6" height="5" rx="1"/><path d="M8.5 6.5h7M8.5 17.5h7"/></svg>',
  question: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.3 8.4a2.8 2.8 0 0 1 5.4.9c0 1.9-2.7 2.6-2.7 2.6"/><path d="M12 14.4h.01"/></svg>',
  lock: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  book: '<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>',
};

const item = (id, heading, rows) =>
  `<div class="qitem" id="${id}">\n  <h3>${heading}</h3>\n` +
  rows.map(([l, b]) => `  <p class="qhelp"><b>${l}:</b> ${b}</p>`).join("\n") +
  "\n</div>";

/* ---------------------------------------------------------------------------
   3. THE STUDY PAGE.
--------------------------------------------------------------------------- */
const studyMain = `<main id="main" tabindex="-1" class="wrap">
  <div class="col">
    <h1>${ICON.chart}What GEAR said when it was run over about ${N.assessed} real HMIS records</h1>
    <p class="help">A retrospective study: GEAR was fed facts that real HUD HMIS exports from several communities already held, and its answers were compared against HUD's own derivation from the same fields.</p>
${BADGE}
${plainBox("We ran GEAR over real records. This page says what it got right. It says what it could not answer. It also says what the study does not prove.")}
    <p class="help">
      <b class="lead">Read this first, because it changes what every number below means.</b>
      This is not validation. None of these records carries an independent measure of who
      needed help, so nothing here shows that GEAR finds the right people. What it shows is
      narrower and still worth publishing: fed the facts an HMIS record already holds, GEAR
      computes the chronic homelessness definition the way HUD's own reporting computes it,
      and where it cannot compute it, it says so instead of guessing.
    </p>
    <p class="help">
      <b class="lead">The ${N.agreement} figure, stated so it cannot be quoted as more than it is.</b>
      It is agreement between two systems on the about ${N.bothDecided} records where BOTH of them
      reached a determination about chronic homelessness. It is not overall accuracy, because
      neither system is a ground truth and there is no ground truth in this data. It says
      nothing about the support planning band, which is mostly unreachable from an HMIS export
      and is reported separately below. It says nothing about housing outcomes. And it is
      silent on the about ${N.unable} sessions where GEAR returned "unable to determine", which is
      the part of this study a community should read most closely. These were retrospective
      runs of instrument versions 0.35.0-pilot and 0.36.0-pilot, so the figure does not test
      the current release.
    </p>
    <p class="help">
      <b class="lead">Every figure is pooled and rounded.</b>
      The records came from several communities. They are not named, and no figure on this
      page belongs to any one of them: every number is a total across all of them, rounded so
      it cannot be matched to a count published anywhere else. Counts are given to two
      significant figures, counts under 100 print as "fewer than 100", and percentages are
      whole numbers except the headline agreement rate. No person-level record, date of birth,
      hash or identifier of any kind was copied out of the source data, and none exists in
      this repository.
    </p>
  </div>
  <div class="qgrid">
    <h2 class="qgrid__head" id="what-was-run">${ICON.grid}What was run</h2>
${plainBox("We took real records from many places. Each household record became one GEAR session. Then we ran it.")}
    <p class="qgrid__note">Two runs are reported, and each names the software it tested. The first ran on GEAR version 0.74.0, instrument 0.35.0-pilot, chronicity rules r0.5.0, local configuration beta-public-0.3.0. The second, the before-and-after in the last section, ran on GEAR version 0.76.0, instrument 0.36.0-pilot, chronicity rules r0.5.0, local configuration beta-public-0.4.0, over the same records.</p>
${item("denominator", "The denominator, pooled and rounded", [
  ["Enrolment rows read", `About ${N.rows}, from HUD HMIS CSV exports declaring CSV specification 2026 v1.0 (FY2026 HMIS Data Standards)`],
  ["In the CoC", `About ${N.inCoC}`],
  ["Assessed", `About ${N.assessed}. One GEAR session was built per head-of-household enrolment into a project typed emergency shelter (entry-exit or night-by-night), transitional housing, street outreach, safe haven, or coordinated entry. The date used is the project start date, the mode is assessor administered, and every session went through the real engine with the shipped instrument and the shipped configuration`],
  ["In scope and not head of household", `About ${N.notHoH}, excluded`],
  ["Excluded because the relationship to head of household is absent", `About ${N.roleAbsent}. Reported rather than assumed, because a pre-fill driven from HMIS would meet the same wall`],
  ["What this does not contain", "No name, no date of birth, no Social Security Number, no hash, no identifier. The data was read in place and never moved"],
])}
    <h2 class="qgrid__head" id="chronic">${ICON.scale}Chronic homelessness, against HUD's own derivation</h2>
${plainBox("HUD has its own way to work out chronic homelessness from the same fields. We compared the two answer by answer.")}
    <p class="qgrid__note">The comparator re-implements the HUD HMIS Reporting Glossary chronically homeless decision table, the one the CoC APR, the ESG CAPER and the LSA use, from 24 CFR 578.3 and the FY 2026 Data Dictionary Appendix A. It is three-valued, because HUD's own reporting carries a missing bucket and collapsing that into "no" would inflate the agreement being measured.</p>
${item("agreement", "Agreement where both systems reached a determination", [
  ["Pooled", `About ${N.bothDecided} records, ${N.agreement} agreement: about ${N.bothYes} yes in both, about ${N.bothNo} no in both, about ${N.disagree} disagreements`],
  ["What it means", `The disagreements are ${N.disagreeShare} of the records where both systems decided. On this evidence GEAR implements the definition it claims to implement. It does not follow that either system is right about any particular household`],
])}
${item("both-directions", "The disagreements, in both directions", [
  ["GEAR more inclusive than HUD's derivation", `About ${N.moreInclusive} records. About ${N.moreInclusiveR10} where GEAR returns "likely meets, documentation incomplete" because the current situation is unconfirmed and HUD's derivation returns no, and about ${N.moreInclusivePathway} where a GEAR pathway rule fires and HUD's derivation returns no`],
  ["GEAR less inclusive than HUD's derivation", `About ${N.lessInclusive} records, every one of them a GEAR "does not currently appear to meet" against a HUD yes`],
  ["By rule, on the disagreeing side", `About ${N.ruleR10} CH-R10, likely meets with the situation unconfirmed, against a HUD no. About ${N.ruleR8} CH-R8, the current situation on the record is housed or staying with others, against a HUD yes. About ${N.ruleR1b} CH-R1b, the recall tolerance applied, against a HUD no. About ${N.ruleR8b} CH-R8b, transitional housing, against a HUD yes. About ${N.ruleR4} CH-R4, a pathway met, against a HUD no. ${N.ruleR9b.replace(/^f/, "F")} CH-R9b, a facility stay of 90 days or more, against a HUD yes. These rows overlap: one record can count under more than one rule. CH-R1b never decides a result by itself. Every record it is counted on here was decided by CH-R10 or CH-R4 and is counted there too, so these counts add up to more than the about ${N.disagree} disagreements`],
  ["Three of these are deliberate readings, not errors", "CH-R8b: GEAR holds that transitional housing is category 1 literally homeless and that transitional housing time does not count toward chronic homelessness, because 24 CFR 578.3 names only the street, a safe haven and an emergency shelter. CH-R10: GEAR will not print a clean \"meets\" when the current situation is unconfirmed. CH-R8: where the record's living situation field is a housed situation and the dependent fields nonetheless establish literal homelessness at entry, the two systems read the same three fields differently. That last one is the clearest difference in the study and is open in the register rather than left silent"],
])}
${item("unresolved", "The unresolved count, which is the part worth reading closely", [
  ["GEAR could not determine", `About ${N.unable} sessions, ${N.unablePct}`],
  ["HUD's derivation could not determine", `About ${N.hmisUnknown} sessions, ${N.hmisUnknownPct}. The two are close in size and they are not the same people`],
  ["Unresolved in both", `About ${N.unresolvedBoth}`],
  ["Unresolved in GEAR while HUD's derivation says yes", `About ${N.gearUnableHudYes}`],
  ["A clean GEAR \"does not meet\" where HUD's derivation cannot decide", `About ${N.gearNoHudUnknown}`],
  ["What drives it", `About ${N.driverConflict} sessions where the two timeline answers contradict each other, about ${N.driverInsufficient} where the entered information is insufficient, about ${N.driverNoDisability} where the duration test is met and the disabling condition is absent, about ${N.driverFacility} in a facility with the stay length or prior situation absent, about ${N.driverTolerance} where a tolerance would have produced a definite no`],
  ["The finding inside the finding", `About ${N.allFieldsFilled} of those unable results, ${N.allFieldsFilledPct}, arrive on records where not one of the five relevant HMIS fields is absent. Every field is filled and GEAR still cannot answer`],
])}
    <h2 class="qgrid__head" id="scope">${ICON.question}What the study does not cover</h2>
${plainBox("The match number covers one thing. It says nothing about support planning. It says nothing about how people ended up.")}
${item("bands", "Support planning bands are mostly unreachable from an HMIS export", [
  ["The finding", `Eight of the eleven items the support-need rules read have no HMIS counterpart, so about ${N.bandIndeterminate} sessions (${N.bandIndeterminatePct}) land on "indeterminate" and about ${N.bandVeryHigh} reach "very high", which is the one band the indeterminate rule may not overwrite. This is the single largest coverage finding in the study`],
  ["What the study reports instead", "A floor band: the band the mapped facts alone reached, read off the rules that fired. It is a lower bound on the band a completed session would produce, and never the band itself"],
  ["Why it matters here", `The ${N.agreement} agreement figure is about chronic homelessness and nothing else. No part of it transfers to support planning`],
])}
${item("category", "HUD homeless category", [
  ["Pooled", `About ${N.cat1} category 1 literally homeless, about ${N.notHomeless} not HUD homeless, about ${N.catUnable} unable to determine`],
  ["Category 2 and category 4 are never returned from this mapping", `Neither is a defect in GEAR; both are absences in HMIS. The item behind category 2 corresponds to a field not collected at project start. Category 4 needs all three of its elements: fleeing, no other residence, and no resources or support networks to obtain other permanent housing (24 CFR 578.3). HMIS asks the first at project start. It asks the third in HUD's own words in one place only, 4.12 Current Living Situation Dependent D, and the study reads that answer from the contact record nearest entry, within 30 days. It asks the second nowhere`],
  ["Category 4, measured again on 2026-12-07", `About ${N.cat4Reached} sessions reported fleeing and reached the category 4 test. Dependent D was on the record for ${N.cat4DependentD.replace(/^F/, "f")} of them, because HMIS asks it only at a contact, only for someone in a housed or other non-homeless situation, and only when they must leave within 14 days. Where it said they have the resources, category 4 was ruled out (${N.cat4RuledOut.replace(/^F/, "f")}). Where it said they lack them, the second element was still missing. So about ${N.cat4Unable} still return unable to determine, the same as before Dependent D was read. Re-run with GEAR version 0.106.1, instrument 0.43.0-pilot, over the same records; the category totals above came out the same. GEAR itself asks both missing questions rather than read a record's silence as an answer`],
])}
${item("outcomes", "Housing outcomes", [
  ["What was run", "Descriptive association only: exit to a permanent destination, return within twelve months of a permanent exit, and time to a permanent-housing exit"],
  ["What it establishes", "Nothing causal, and nothing about whether GEAR helps. Housing outcomes in this data are driven by what a community had available, which is not a property of an assessment instrument. No number in this study should be read as evidence that GEAR improves an outcome"],
])}
    <h2 class="qgrid__head" id="equity">${ICON.shield}The equity check, run from the community data because GEAR holds none</h2>
${plainBox("GEAR never asks about race or sex. So it cannot check itself. We used the community data to check it.")}
${item("determinism", "What can be said, and it is stronger than a rate comparison", [
  ["The test", `Every session was stratified by the facts the band's rules can read from an HMIS record. That produced about ${N.strata} distinct strata, and not one of them contains more than one floor band`],
  ["What follows", "The band is a function of those facts alone. No residual difference between demographic groups is possible at fixed facts, so every difference in a marginal rate is a difference in the recorded facts and not in how GEAR treats a person"],
  ["What it does not settle", "Whether the recorded facts are themselves evenly distributed. They are not, and that is a finding about housing and about recording practice rather than about this instrument. GEAR collects no race data and therefore cannot monitor this in its own results, which is why the monitoring belongs to the community's HMIS data"],
])}
    <h2 class="qgrid__head" id="after">${ICON.chart}What the study changed</h2>
${plainBox("The study found a real bug. A record can hold a range, not one number. GEAR was reading it wrong.")}
${item("ir46", "Before and after, measured on the same records", [
  ["The defect", `An HMIS record can say "more than 12 months" and nothing finer. That is an interval of 13 to 36 whose bottom is the only figure the record establishes, and the engine was reading it as a point. About ${N.intervalRecords} sessions, ${N.intervalPct}, carry one`],
  ["What moved", `About ${N.moved} sessions, ${N.movedPct}, all of them out of "unable to determine": about ${N.movedToMeets} to meets on entered information, about ${N.movedToDoesNotMeet} to does not currently appear to meet, about ${N.movedToLikely} to likely meets. Not one determination moved INTO unable to determine, and no session that already had a determination changed to a different one`],
  ["Measured", `Unable to determine fell from about ${N.unable} (${N.unablePct}) to about ${N.unableAfter} (${N.unableAfterPct}). Sessions carrying a hard conflict fell from about ${N.driverConflict} to about ${N.conflictAfter}`],
  ["What it does not show", `It does not show that the people newly recorded as meeting the duration test are chronically homeless. It shows that GEAR stops refusing to answer on records where the refusal was an artefact of how the question was stored. The documentation checklist is unchanged and 24 CFR 578.103 still governs the file`],
])}
  </div>
  <div class="col">
    <h2>${ICON.lock}How this was kept safe</h2>
${plainBox("No one person's record left the owner's machine. Every number is a rounded total, so no person and no place can be picked out.")}
    <p class="help">
      Every figure on this page is an aggregate, pooled across all the records and rounded.
      No person-level record, hash, date of birth or identifier of any kind was copied into
      the repository, into an output file or into a log. Counts under 100 print as "fewer
      than 100". The source data was read in place on the owner's machine and never left it.
      The communities are not named, and nothing on this page describes any one of them.
    </p>
    <h2>${ICON.book}Where to check this</h2>
    <p class="help">
      The mapping between a GEAR answer and an HMIS field, with every place the mapping loses
      something, is published at <a href="/hmis">GEAR and HMIS</a>. Why each question exists is
      on the <a href="/evidence">Evidence Register</a>, question by question. How GEAR reads the
      HUD coordinated entry rules is at <a href="/crosswalk">HUD alignment</a>, and what GEAR
      claims the authority to do is on the <a href="/about">About page</a>. Disagree with
      anything here? Use the Feedback button, bottom left. A study nobody can argue with is a
      claim, not a check.
    </p>
  </div>
</main>`;

/* ---------------------------------------------------------------------------
   4. THE HMIS CROSSWALK PAGE.
--------------------------------------------------------------------------- */
/* THE ITEM COUNT IS READ FROM THE INSTRUMENT, NOT TYPED (v0.106.0). The page
   said "37 (24 core, 13 across 8 modules)" for twelve instrument versions after
   a 38th item arrived, because the figure was a string copied from the
   pinned document. Now the count and its version come from core.json, the
   document's section 6 has to carry the same count, the four fidelity counts
   have to add up to it, and every item has to have a row in section 1. */
const instrumentFile = JSON.parse(read("instruments/core/0.1.0-pilot/core.json"));
const coreCount = instrumentFile.core.length;
const moduleItems = instrumentFile.modules.reduce((n, m) => n + m.items.length, 0);
const itemCount = coreCount + moduleItems;
const itemsFigure = `${itemCount} (${coreCount} core, ${moduleItems} across ${instrumentFile.modules.length} modules)`;
function crosswalkCount(label) {
  const m = new RegExp(`^\\| ${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\| (\\d+) \\|$`, "m").exec(crosswalkDoc);
  if (!m) { fail.push(`crosswalk count "${label}" is not in section 6 of the HMIS crosswalk document.`); return "?"; }
  return m[1];
}
const C = {
  items: fromCrosswalkDoc(`| GEAR items in the instrument at ${instrumentFile.instrumentVersion} (r3) | ${itemsFigure} |`) && itemsFigure,
  close: crosswalkCount("Items with a CLOSE mapping to an FY2026 element"),
  lossy: crosswalkCount("Items with a LOSSY mapping"),
  none: crosswalkCount("Items with no HMIS counterpart"),
  dnm: crosswalkCount("Items marked DO NOT MAP"),
  dets: fromCrosswalkDoc("| GEAR determinations with a direct HMIS element | 0 |"),
};
{
  const sum = [C.close, C.lossy, C.none, C.dnm].reduce((n, v) => n + Number(v), 0);
  if (sum !== itemCount) {
    fail.push(`HMIS crosswalk section 6: CLOSE ${C.close} + LOSSY ${C.lossy} + NONE ${C.none} + DO NOT MAP ${C.dnm} = ${sum}, but instrument ${instrumentFile.instrumentVersion} has ${itemCount} items. Map every item, then recount.`);
  }
  const section1 = crosswalkDoc.slice(crosswalkDoc.indexOf("# 1. GEAR items to HMIS data elements"), crosswalkDoc.indexOf("# 2. GEAR determinations to HMIS"));
  for (const it of [...instrumentFile.core, ...instrumentFile.modules.flatMap((m) => m.items)]) {
    const rows = section1.split("\n").filter((l) => l.startsWith("|") && l.includes(`\`${it.id}\``));
    if (rows.length === 0) fail.push(`HMIS crosswalk section 1 has no table row naming item ${it.id}.`);
  }
}

const hmisMain = `<main id="main" tabindex="-1" class="wrap">
  <div class="col">
    <h1>${ICON.grid}How GEAR answers map to the FY2026 HMIS data standards</h1>
    <p class="help">Written for an HMIS lead who is asked to record a GEAR result in HMIS, or to fill GEAR in from HMIS, and needs to know which data element and which value code each answer belongs to.</p>
${BADGE}
${plainBox("HMIS is the database your community already uses. This page says which GEAR answers fit it, and which do not.")}
    <p class="help">
      <b class="lead">The scope line, first, because it is the one a plan gets wrong.</b>
      A field mapping does not make integration free. This page says which questions the two
      systems ask in common and where the answers correspond; it does not say that a GEAR
      result can be reconstructed from an HMIS record, and it does not say that pre-filling
      GEAR from HMIS is a configuration task. The overlap is small, well defined, and enough to
      enroll from and report from. Outside it, GEAR asks things HMIS does not ask and HMIS
      records things GEAR deliberately never asks. Building anything on top of this costs real
      work, and a community that budgets a field map has budgeted the easy half.
    </p>
    <p class="help">
      Value codes were read directly from the FY 2026 HMIS Data Dictionary, released October
      2025 for reporting beginning 1 October 2025. Nothing below is a guess. Where a mapping is
      uncertain, the uncertainty is in the mapping and is stated, not hidden in a code. This is
      GEAR's reading, not a HUD determination and not an approval.
    </p>
  </div>
  <div class="qgrid">
    <h2 class="qgrid__head" id="how-to-read">${ICON.question}How to read a mapping</h2>
${plainBox("Each answer gets a rating. It says how well the two systems really match, and where they do not.")}
    <p class="qgrid__note">The direction is always GEAR answer to HMIS value: it tells you what to write in HMIS when a person gave a particular GEAR answer. The reverse direction is not symmetric and is not claimed, because several HMIS elements carry distinctions GEAR never asked about.</p>
${item("fidelity", "The five ratings", [
  ["EXACT", "The two questions ask the same thing and the answer sets correspond one to one. Safe in both directions"],
  ["CLOSE", "The same idea, with a wording or scope difference that matters at the edges. Safe to write with a note; check before filling GEAR in from it"],
  ["LOSSY", "GEAR's answer does not settle a single HMIS value, or the HMIS answer does not settle a single GEAR value. Something has to be asked again"],
  ["NONE", "No HMIS data element asks this. The answer has no coded home and belongs in a locally defined field or a case note"],
  ["DO NOT MAP", "A mapping is technically available and would be wrong. The reason is stated in every case"],
])}
${item("absence", "The three absence codes, which are the same in both systems", [
  ["Why it is the cleanest correspondence in the document", "GEAR records a decline, a do-not-know and a not-asked as three different things and never collapses them into a no. HMIS carries the same three, as data not collected, participant refused, and participant does not know. So the one thing GEAR most needs to survive a write into HMIS survives it"],
])}
    <h2 class="qgrid__head" id="coverage">${ICON.chart}Coverage, stated as a summary rather than argued</h2>
${plainBox("Most GEAR questions have no home in HMIS. That is the honest shape of the overlap.")}
${item("counts", "The instrument against FY2026", [
  ["GEAR items", `${C.items} at instrument ${instrumentFile.instrumentVersion}, the version this site runs`],
  ["CLOSE mapping to an FY2026 element", C.close],
  ["LOSSY mapping", C.lossy],
  ["No HMIS counterpart at all", C.none],
  ["DO NOT MAP", C.dnm],
  ["GEAR determinations with a direct HMIS element", "0. Not one of the six determinations GEAR produces has a field of its own in HMIS"],
  ["EXACT", "No GEAR item is EXACT end to end, because even the closest ones carry a wording or scope difference. Four individual option values are: unsheltered to 116, safe haven to 118, transitional housing to 302, and the three absence codes"],
])}
${item("region", "Where the two systems actually overlap", [
  ["The region", "Living situation, the three chronic homelessness history fields, the disabling condition, veteran status, whether any income comes in, the domestic violence element, and the institutional stay dependencies"],
  ["What that is enough for", "Enrolling from, and reporting from"],
  ["What it is not enough for", "Reconstructing a GEAR result from an HMIS record. This page does not claim otherwise"],
])}
${item("prioritization-status", "One field an HMIS lead must not set from a GEAR result", [
  ["Field 7, prioritization status, on the coordinated entry assessment record", "GEAR produces no score, no rank and no queue position, so it has nothing to put there. A community sets that field from its own adopted written standards, applied by the people the standards name. Writing it from a GEAR output would invent a prioritization decision GEAR did not make and is not entitled to make"],
])}
    <h2 class="qgrid__head" id="not-collected">${ICON.lock}What GEAR deliberately does not collect</h2>
${plainBox("GEAR never asks for some things on purpose. None of it is missing by accident.")}
    <p class="qgrid__note">None of the following is an oversight and none of it is on a roadmap to be added. Several are excluded by a test that fails the build if they reappear.</p>
${item("identity", "Identity", [
  ["Name, Social Security Number, date of birth", "The public beta is memory-only: GEAR creates no record and transmits no answer. Every age rule reads a band rather than a date, and a date is more than any rule needs. CPD-17-01 III.C directs that a tool gather only necessary information"],
  ["What follows, and an HMIS lead should hear it plainly", "A completed GEAR cannot be used to create a record for a person. It holds no name, no date of birth and no Social Security Number, so it cannot be matched or de-duplicated. It is an assessment a worker attaches to a record that already exists"],
])}
${item("protected", "Protected characteristics", [
  ["Race and ethnicity, sex, gender, sexual orientation", "Permanently excluded from every item and from every determination, enforced by a property test. Two of these are FY2026 changes and neither changes GEAR's position: gender was retired and sex is a new element, and sexual orientation was retired"],
  ["The cost, published rather than buried", "GEAR cannot monitor its own disparities, because the characteristics that would be needed to measure them are not in it. That monitoring belongs to the community's HMIS data, where the demographics actually live"],
  ["Specific diagnoses and the six disability elements", "GEAR asks the yes-or-no disabling condition question the chronic homelessness definition requires, and tells the person they need not say what the condition is. It asks about events, never about disorders (CPD-17-01 II.B.12(f))"],
])}
${item("program", "Program facts that belong to an enrolment, not an assessment", [
  ["Income sources and amounts", "GEAR asks only whether any money comes in each month. Income and employment are excluded from the support need determination entirely: they are program-fit facts rather than vulnerability, and they carry differential disclosure bias"],
  ["CoC code, project start, exit, destination, move-in date", "GEAR is an assessment, not an enrolment. It has no project, and it is location-agnostic so that it never narrows coverage"],
  ["Verification of the living situation", "GEAR is self-report throughout and verifies nothing. Verification is the worker's act"],
])}
  </div>
  <div class="col">
    <h2>${ICON.book}Where to check this</h2>
    <p class="help">
      What GEAR said when it was run over real HMIS records, and where it disagreed with HUD's
      own derivation, is published at <a href="/study">the HMIS study</a>. Every question and
      the reason it exists are on <a href="/questions">Questions</a> and the
      <a href="/evidence">Evidence Register</a>. How GEAR reads the HUD coordinated entry
      rules is at <a href="/crosswalk">HUD alignment</a>. Found a value code you would map
      differently? Use the Feedback button, bottom left.
    </p>
  </div>
</main>`;

/* ---------------------------------------------------------------------------
   5. THE SHELL. Read from a page that already passes the chrome gate, with the
   six page-specific things substituted and nothing else touched.
--------------------------------------------------------------------------- */
function page({ file, label, description, canonical, main }) {
  let html = src;
  const one = (re, to, what) => {
    if (!re.test(html)) { fail.push(`${file}: cannot substitute ${what}; the shell has moved`); return; }
    html = html.replace(re, to);
  };
  one(/<title>[^<]*<\/title>/, `<title>${label} · GEAR (formerly HEAT)</title>`, "the title");
  one(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${description}">`, "the description");
  one(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="https://housingtriage.org/${canonical}">`, "the canonical");
  /* These two pages are NOT in the seven nav slots, by the standing rule, so
     they mark nothing current. Both navs lose the attribute together, which is
     what check 5 compares. */
  html = html.split(' aria-current="page"').join("");
  const m = html.match(/<main[\s\S]*?<\/main>/);
  if (!m) { fail.push(`${file}: no <main> in the shell`); return html; }
  return html.replace(m[0], main);
}

const pages = [
  { file: "study.html", label: "HMIS study", canonical: "study",
    description: `What GEAR determined when it was run over about ${N.assessed} real HUD HMIS records, where it agreed with HUD's own derivation, where it disagreed, and where it could not answer.`,
    main: studyMain },
  { file: "hmis.html", label: "GEAR and HMIS", canonical: "hmis",
    description: "Which GEAR answers map to which FY2026 HMIS data elements and value codes, where the mapping loses something, and what GEAR deliberately never collects.",
    main: hmisMain },
];

/* ---------------------------------------------------------------------------
   6. THE HYGIENE SCAN, over the finished pages. The owner's standing rule, and
   on these two pages the anonymisation as well. Same shape as the crosswalk
   generator's, including the two authored footer literals it has to lift out
   before it can run honestly.
--------------------------------------------------------------------------- */
const AUTHORED_NAME_LITERALS = [
  '<p class="attrib">Created by Gaither Stephens · <a href="https://gaitherdyn.com">GaitherDyn.com</a> · <a href="https://gaitherresearch.org">GaitherResearch.org</a> · <a href="https://gaitherstephens.com">GaitherStephens.com</a></p>',
  "<div>© 2026 Gaither Stephens · ",
  /* The name spelled out in the header logo, on every page (v0.105.1). */
  '<span class="brandfull">Gaither Entry Assessment Record</span>',
];
/* Every real community deployment's own name (configs/<name>/deployment.json,
   demos excluded), as patterns. Read rather than typed, so no community is
   named in this file (v0.102.0): a copy with no community has none to find. */
const COMMUNITY_NAMES = Object.entries(communityDirectory()).flatMap(([key, d]) => [
  [new RegExp(String(d.name).replace(/\s+CoC$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "pilot community not publicly confirmed"],
  [new RegExp(`\\b${key.replace(/-/g, "\\W?")}\\b`, "i"), "pilot community not publicly confirmed"],
]);
const FORBIDDEN = [
  [/\b[A-Z]{2}-\d{3}\b/, "a CoC number. The communities in the study are not named"],
  [/\bCoC [A-E]\b/, "a per-source label. The study page prints pooled figures only"],
  [/data agreement/i, "a data-sharing agreement, which says where data came from"],
  [/\bIR-\d+\b/, "an improvement-register id (internal to-do list)"],
  ...COMMUNITY_NAMES,
  [/security review/i, "security-review contents"],
  [/north[ -]?star/i, "the internal architecture"],
  [/\bModel [0-9]\b/, "internal product-scope shorthand"],
  [/\bGaither\b(?!Dyn)/, "a person's name"],
  [/\bElisa\b/, "a person's name"],
  [/\bD. Gore\b/, "a person's name"],
  [/[A-Z_]{4,}\.md\b/, "a path to an internal document"],
  [/\bdocs\//, "a path into the internal documentation"],
  [/\btools\/simulate\b/, "a path into the internal harness"],
  [/HEAT_HMIS_DATA_ROOT|HEAT_HMIS_SOURCES/, "an environment variable naming where the source data sits"],
];

const written = [];
for (const p of pages) {
  const html = page(p);
  let scanned = html;
  for (const lit of AUTHORED_NAME_LITERALS) {
    if (!scanned.includes(lit)) { fail.push(`${p.file}: authored footer literal missing, so the hygiene scan cannot run honestly`); continue; }
    scanned = scanned.split(lit).join("");
  }
  for (const [rx, why] of FORBIDDEN) {
    const m = scanned.match(rx);
    if (m) fail.push(`${p.file}: PUBLIC-HYGIENE SCAN: the page would have carried ${JSON.stringify(m[0])} (${why})`);
  }
  written.push([p.file, html]);
}

if (fail.length) {
  console.error("BUILD-EVIDENCE-PAGES FAILED:");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
for (const [file, html] of written) {
  writeFileSync(new URL(`../apps/web/${file}`, import.meta.url), html);
}
console.log(`build-evidence-pages: ${written.map(([f]) => f).join(", ")} generated, ` +
  `${Object.keys(pooled).length} pooled study figures checked rounded, ${Object.keys(C).length} crosswalk figures asserted, ` +
  `${FORBIDDEN.length} forbidden patterns absent`);
