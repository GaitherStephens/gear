#!/usr/bin/env node
/* PERSON-FIRST, HUD-STYLE LANGUAGE GATE (2026-09-02, government-lens audit).
 *
 * WHY THIS IS A TEST AND NOT A STYLE GUIDE. HEAT already had the right words
 * almost everywhere, because whoever wrote each sentence cared. That is
 * exactly the condition under which a regression is invisible: the next
 * sentence is written by someone in a hurry, it reads fine on its own, and
 * nobody re-reads 12,000 lines of copy to notice that "the client" came back.
 * The em-dash rule learned this the hard way (89 of them on this repo alone),
 * and the fix that worked was mechanical, not nuanced.
 *
 * WHAT IT ENFORCES. Two tiers, because the two problems are different.
 *
 *   SLUR-CLASS rules (always: true) are wording that was never acceptable in
 *   any year: "addict", "mentally ill", "illegal alien", "committed suicide",
 *   "wheelchair-bound", "housing ready". These run on EVERY surface,
 *   including the changelog and the Evidence Register.
 *
 *   HOUSE-STYLE rules (always: false) are wording that HEAT has decided
 *   against but that was not wrong when it shipped: "the client" for the
 *   person being assessed, "homeless people" for people experiencing
 *   homelessness. These are skipped on the two HISTORY surfaces (the
 *   changelog and the Evidence Register), for the same reason
 *   coherence-check.mjs exempts them from the RETIRED list: those two pages
 *   quote what shipped, and editing them would falsify the record HEAT's
 *   whole governance argument rests on. New history entries are still
 *   gated by the slur-class tier.
 *
 * THE CHOSEN TERM, stated once so it stops being re-litigated:
 *
 *   PERSON is what HEAT calls the human being assessed, in every sentence a
 *   human reads. HUD Notice CPD-17-01 says "program participant" and the HMIS
 *   Data Standards say "client"; both are HUD's, and the instrument here has
 *   always said "person" and "respondent". PARTICIPANT is correct where the
 *   notice's own term is being echoed ("participant autonomy", II.B.11).
 *   CLIENT survives only as an HMIS FIELD name and as internal code
 *   identifiers, and never in copy. That is the whole convention.
 *
 * EXEMPTIONS, stated rather than hidden. There are three kinds and each match
 * is checked against all three before it is reported:
 *
 *   1. DEFINED TERMS (allowLiteral). "the homeless definition" is a citation
 *      to 24 CFR 578.3 and "homeless individual with a disability" is the
 *      statutory phrase at McKinney-Vento 401(10) (401(9) before 2020). Naming the definition is
 *      not describing a person, and a gate that cannot tell them apart makes
 *      people stop citing the regulation. These literals are blanked out of
 *      the line (space-for-character, so reported columns stay true) before
 *      any rule runs.
 *   2. CONTEXTUAL uses (allowInContext). "victim" is wrong about a person and
 *      right in "victim service provider", which is HUD's own program
 *      category; "service resistance" is wrong as a description and right
 *      inside the recital of the factors CPD-17-01 II.B.4 FORBIDS screening
 *      on. Each entry carries the regex that has to hold nearby.
 *   3. RESIDUALS. Anything left is listed at the foot of this file with the
 *      reason it stays. The audit's rule was: if it cannot be encoded, name
 *      it. An empty residual list is the goal, not the assumption.
 *
 * SPANISH (IR-15). Person-first language is not a translation of a rule, it is
 * a different rule, because the words that hurt are different words and the
 * grammar puts them in different places. Two examples that decide the shape of
 * ES_RULES below:
 *
 *   - "personas sin hogar" is the CORRECT person-first form in Spanish. The
 *     English rule bans the adjective in front of the noun ("homeless people")
 *     because English nominalises that way; Spanish nominalises with the
 *     article instead, so what has to be banned is "los sin hogar" and "los
 *     indigentes", and banning "personas sin hogar" would ban the right answer.
 *   - "indigente" has no English twin. It is the word Spanish-language systems
 *     reach for by default and it says destitute, not unhoused; "persona sin
 *     hogar" and "persona en situación de calle" are the terms HEAT writes.
 *
 * The Spanish rules run on the SPANISH SURFACES ONLY (core.es.json's
 * translated strings, ui.es.json's translated strings, and the Spanish
 * glossary definitions), and the English rules never run on those, because an
 * English regex meeting Spanish prose produces false positives, and a gate
 * that cries wolf is a gate somebody switches off. Part 1 ships no Spanish, so
 * the Spanish surfaces are empty and the rules are proven by --selftest, the
 * same way the English ones are.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const web = "apps/web";
/* The two pages that quote history verbatim. Same carve-out, same reason, as
   coherence-check.mjs makes for retired wording. */
const HISTORY = new Set(["changelog.html", "evidence.html"]);

/* The instrument JSON is scanned by PATH rather than by file, because half of
   it is live and half of it is history in the same object. An entry's
   `evidence` and `reasonKept` are claims HEAT is making today and are gated in
   full; `alternatives[].reason` is the record of a decision taken on a date,
   the same kind of text as a changelog entry, and takes the history tier. This
   distinction is why evidence.html (which is GENERATED from evidence.json and
   cannot separate the two) is exempted as a whole from the house-style tier
   while its source is not. */
const HISTORY_JSON_PATH = /(^|\.)(alternatives|note|history)(\.|\[|$)/;

const RULES = [
  // ---- slur class: wrong in every year, gated on every surface ----------
  { id: "person-first-adjective", always: false,
    rx: /\b(?:homeless|unsheltered|chronically homeless)\s+(?:persons?|people|individuals?|m[ae]n|wom[ae]n|youths?|adults?|kids?|child|children|famil(?:y|ies)|households?|clients?|veterans?|population)\b/gi,
    say: 'Homelessness is a situation, not an identity. Write "people experiencing homelessness" or "a person who is unsheltered".' },
  { id: "the-homeless-as-a-group", always: true,
    rx: /\bthe homeless\b/gi,
    say: '"The homeless" makes a housing situation into a class of person. Name the people, or name the definition you mean.' },
  { id: "disability-first", always: true,
    rx: /\b(?:disabled|handicapped|crippled)\s+(?:persons?|people|individuals?|adults?|clients?|veterans?|youths?)\b/gi,
    say: 'Write "a person with a disability". Section 504 and the ADA describe people, not categories.' },
  { id: "mental-health-label", always: true,
    rx: /\b(?:mentally ill|the mentally|schizophrenics?|lunatics?|deranged|psychos?|insane|crazy people)\b/gi,
    say: 'Write "a person with a mental health condition". A diagnosis is never a noun for a person.' },
  { id: "substance-label", always: true,
    rx: /\b(?:addicts?|junkies?|substance abusers?|drug abusers?|alcoholics?|drug users?|clean and sober|dirty urine)\b/gi,
    say: 'Write "a person who uses drugs" or "a person in recovery". SAMHSA and HUD both dropped these nouns.' },
  { id: "substance-abuse-term", always: true,
    rx: /\b(?:substance|drug|alcohol) abuse\b/gi,
    say: 'HUD and SAMHSA say "substance use". "Abuse" imports a moral judgment the record does not hold.' },
  { id: "sex-trade-label", always: true,
    rx: /\b(?:prostitutes?|prostitution|hookers?)\b/gi,
    say: 'Write "trafficking", "survival sex", or "the sex trade", depending on which one is meant.' },
  { id: "deficit-framing", always: true,
    rx: /\b(?:suffers? from|suffering from|afflicted (?:with|by)|stricken with|wheelchair[- ]bound|confined to a wheelchair|special needs|able[- ]bodied|normal (?:person|people)|high[- ]functioning|low[- ]functioning)\b/gi,
    say: 'Say what is true without the pity: "has", "uses a wheelchair", "needs".' },
  { id: "suicide-verb", always: true,
    rx: /\b(?:committed suicide|successful suicide|failed suicide)\b/gi,
    say: 'Write "died by suicide" or "attempted suicide". "Committed" names a crime.' },
  { id: "immigration-label", always: true,
    rx: /\b(?:illegal (?:aliens?|immigrants?)|illegals)\b/gi,
    say: 'Write "a person without documentation" if the fact is even needed. HEAT does not ask.' },
  { id: "vagrancy-label", always: true,
    rx: /\b(?:vagrants?|derelicts?|bums|drifters?|transients?)\b/gi,
    say: 'These are words from the loitering statutes, not from housing policy.' },
  { id: "criminal-record-label", always: true,
    rx: /\b(?:ex[- ]offenders?|felons?|convicts?)\b/gi,
    say: 'Write "a person with a criminal record" if the fact is needed. CPD-17-01 II.B.4 forbids screening on it.' },
  { id: "housing-first-violation", always: true,
    rx: /\b(?:housing[- ]ready|housing readiness|treatment[- ]ready|treatment readiness|clean time|sobriety requirement|must be sober|abstinence requirement|earns? (?:housing|a placement)|deserving of (?:housing|help)|non[- ]?compliant|service[- ]resistan(?:t|ce)|hard to serve|difficult clients?)\b/gi,
    say: 'Housing First: readiness, sobriety and compliance are not conditions of housing, and HEAT never records them as if they were.' },
  // ---- house style: correct-at-the-time wording HEAT has moved off ------
  { id: "client-as-a-person", always: false,
    rx: /\bclients?\b/gi,
    say: 'HEAT calls the human being "the person" ("participant" where CPD-17-01\'s own term is meant). "Client" is an HMIS field name, not copy.' },
  { id: "victim-as-a-person", always: false,
    rx: /\bvictims?\b/gi,
    say: 'The DV and trafficking fields say "survivor" about a person. "Victim" is correct only in HUD\'s program name, victim service provider.' },
];

/* ---- SPANISH -------------------------------------------------------------
   Same two tiers, same meaning of `always`. Every `say` is written in English
   because the person reading a failed build is the person maintaining HEAT,
   and it names the term HEAT uses instead, so the fix is in the message. */
const ES_RULES = [
  { id: "es-nominalised-group", always: true,
    rx: /\b(?:los|las|l[oa]s\s+dem[áa]s)\s+sin\s+(?:hogar|techo)\b|\b(?:los|las)\s+indigentes\b|\bpoblaci[óo]n\s+indigente\b/gi,
    say: 'Spanish nominalises with the article, so "los sin hogar" is the Spanish of "the homeless". Write "las personas sin hogar" or "las personas en situación de calle".' },
  { id: "es-indigente", always: true,
    rx: /\bindigentes?\b|\bdesamparad[oa]s?\b/gi,
    say: '"Indigente" says destitute, not unhoused, and it is a description of a person rather than of a situation. HEAT writes "persona sin hogar" or "persona en situación de calle".' },
  { id: "es-vagrancy-label", always: true,
    rx: /\b(?:vagabund[oa]s?|mendig[oa]s?|pordioser[oa]s?|linyeras?|croto?s?)\b/gi,
    say: 'These come from the vagrancy statutes, not from housing policy. Name the situation: "persona sin hogar".' },
  { id: "es-disability-first", always: true,
    rx: /\b(?:discapacitad[oa]s?|minusv[áa]lid[oa]s?|inv[áa]lid[oa]s?|impedid[oa]s?|lisiad[oa]s?)\b/gi,
    say: 'Write "persona con discapacidad". The Convention on the Rights of Persons with Disabilities and every Spanish-language style guide put the person first.' },
  { id: "es-mental-health-label", always: true,
    rx: /\b(?:enferm[oa]s?\s+mentales?|esquizofr[ée]nic[oa]s?|loc[oa]s?|dementes?|psic[óo]patas?|perturbad[oa]s?\s+mentales?)\b/gi,
    say: 'Write "persona con una condición de salud mental". A diagnosis is never a noun for a person.' },
  { id: "es-substance-label", always: true,
    rx: /\b(?:adict[oa]s?|drogadict[oa]s?|alcoh[óo]lic[oa]s?|toxic[óo]man[oa]s?|borrach[oa]s?|viciados?)\b/gi,
    say: 'Write "persona que consume drogas" or "persona en recuperación".' },
  { id: "es-substance-abuse-term", always: true,
    rx: /\babuso\s+de\s+(?:sustancias|drogas|alcohol)\b/gi,
    say: 'Write "consumo de sustancias". "Abuso" imports a moral judgment the record does not hold, exactly as it does in English.' },
  { id: "es-suicide-verb", always: true,
    rx: /\b(?:cometi[óo]\s+suicidio|suicidio\s+(?:exitoso|fallido|consumado\s+con\s+[ée]xito))\b/gi,
    say: 'Write "murió por suicidio" or "intento de suicidio". "Cometer" names a crime in Spanish too.' },
  { id: "es-immigration-label", always: true,
    rx: /\b(?:ilegales?|inmigrantes?\s+ilegales?|extranjer[oa]s?\s+ilegales?)\b/gi,
    say: 'Write "persona sin documentación" if the fact is even needed. HEAT does not ask.' },
  { id: "es-sex-trade-label", always: true,
    rx: /\b(?:prostitut[oa]s?|putas?|meretrices?)\b/gi,
    say: 'Write "trata de personas", "sexo por supervivencia" or "el comercio sexual", depending on which one is meant.' },
  { id: "es-deficit-framing", always: true,
    rx: /\b(?:sufre\s+de|padece\s+de|aquejad[oa]s?\s+(?:de|por)|confinad[oa]s?\s+a\s+(?:una\s+)?silla\s+de\s+ruedas|postrad[oa]s?\s+en\s+(?:una\s+)?silla\s+de\s+ruedas|necesidades\s+especiales|persona\s+normal)\b/gi,
    say: 'Say what is true without the pity: "tiene", "usa silla de ruedas", "necesita".' },
  { id: "es-housing-first-violation", always: true,
    rx: /\b(?:list[oa]s?\s+para\s+(?:la\s+)?vivienda|preparaci[óo]n\s+para\s+la\s+vivienda|requisito\s+de\s+sobriedad|debe\s+estar\s+sobri[oa]|se\s+merece\s+(?:la\s+)?vivienda|dif[íi]cil\s+de\s+atender|resistente\s+a\s+los\s+servicios|incumplid[oa]s?)\b/gi,
    say: 'Housing First: readiness, sobriety and compliance are not conditions of housing, and HEAT never records them as if they were.' },
  { id: "es-criminal-record-label", always: true,
    rx: /\b(?:ex\s?convict[oa]s?|delincuentes?|criminales?|presidiari[oa]s?)\b/gi,
    say: 'Write "persona con antecedentes penales" if the fact is needed. CPD-17-01 II.B.4 forbids screening on it, and HEAT never asks.' },
  // ---- house style ------------------------------------------------------
  { id: "es-client-as-a-person", always: false,
    rx: /\bclientes?\b/gi,
    say: 'HEAT calls the human being "la persona" ("la persona participante" where CPD-17-01\'s own term is meant). "Cliente" is a bank\'s word.' },
  { id: "es-victim-as-a-person", always: false,
    rx: /\bv[íi]ctimas?\b/gi,
    say: 'Write "sobreviviente" about a person. "Víctima" is correct only inside HUD\'s program name, proveedor de servicios para víctimas.' },
];

/* 1. DEFINED TERMS. Citation, not description. Blanked before rules run. */
const allowLiteral = [
  ["homeless definition", "24 CFR 578.3 names the categories; citing the definition is not describing a person"],
  ["homeless and chronically homeless categories", "the same citation, in the glossary's CFR entry"],
  ["homeless individual with a disability", "verbatim statutory phrase, McKinney-Vento 401(10), 42 U.S.C. 11360(10)"],
  ["homeless assistance", "program category (Homeless Assistance Act, HUD grant names)"],
  ["homeless service provider", "an agency, not a person"],
  ["homeless services", "a system, not a person"],
  ["homeless response system", "a system, not a person"],
  ["health care for homeless veterans", "the VA program's own name (HCHV)"],
  ["runaway and homeless youth", "the federal program's own name (the Runaway and Homeless Youth Act, 34 U.S.C. 11201 et seq.; its Basic Center Program is the project type the HMIS study names)"],
  ["homeless management information system", "HMIS, the system's legal name"],
  ["victim service provider", "HUD's program category (CPD-17-01 II.B.10; 24 CFR 578.3)"],
  ["victim services", "the routing pathway's HUD name"],
  ["victim-services", "same, hyphenated"],
  ["getboundingclientrect", "a DOM method name in glossary.js, not a word anyone reads"],
  ['"client"', 'a bare quoted token is a VALUE, not a sentence: the results view is identified internally as "client" | "worker" and renamed identifiers would only hide the copy this gate is actually about'],
  ["clientsteps", "function name in app.ts (the tier-1 readability gate keys off it)"],
  ["buildclientcard", "function name in app.ts (same)"],
  ["client-facing", "the name of the READABILITY tier, a property of a string set rather than a word about a person"],
  ["client side of the assessment", "verbatim owner quotation in the Evidence Register, kept as said"],
];

/* 1b. DEFINED TERMS, SPANISH. The same idea: a program's name is not a
   description of a person. */
const allowLiteralEs = [
  ["proveedor de servicios para víctimas", "HUD's program category, victim service provider, in its Spanish rendering"],
  ["proveedores de servicios para víctimas", "the plural of the same program category"],
  ["servicios para víctimas", "the routing pathway's HUD name"],
];

/* 2. CONTEXTUAL. Right word, right place; the regex says which place. */
const allowInContext = [
  { rx: /\bvictims?\b/i, near: /self[- ]identif|without requiring|never asks|does not ask/i,
    why: 'the trauma-informed point that HEAT does not require anyone to self-identify as a victim' },
  { rx: /\bservice[- ]resistan(?:t|ce)\b/i, near: /II\.B\.4|screen(?:ed|ing)? (?:anyone )?out|never lower|forbid/i,
    why: "the recital of the factors CPD-17-01 II.B.4 forbids screening on: naming the banned factor is the point" },
  { rx: /\bcriminal record\b/i, near: /II\.B\.4|screen(?:ed|ing)? (?:anyone )?out|never lower|never asks|not (?:a )?criminal[- ]history/i,
    why: "the same banned-factor recital, and the standing promise that HEAT never asks" },
  { rx: /\bsubstance (?:abuse|use)\b/i, near: /II\.B\.4|screen(?:ed|ing)? (?:anyone )?out|never lower/i,
    why: "the same banned-factor recital" },
  { rx: /\bnon[- ]?compliant\b/i, near: /never|forbid|not a condition/i,
    why: "naming the framing in order to rule it out" },
];

/* 3. RESIDUALS. Everything the two mechanisms above cannot express, each with
   the reason it stays and the surface it is on. Anchored on the matched TEXT
   plus the file, not on a line number, so ordinary edits do not silently
   widen an exemption. Keep this list short and argued. */
const RESIDUALS = [
  // (empty at v0.65.0; the audit closed every one it found)
];

const bad = [];
/* The Spanish glossary table, blanked (space for character, so reported line
   numbers stay true) before the ENGLISH rules read glossary.js. It is added
   back below as a Spanish target. */
const blankSpanishBlock = (t) => {
  const at = t.indexOf("var TERMS_ES = {");
  if (at < 0) return t;
  const end = t.indexOf("};", at) + 2;
  return t.slice(0, at) + t.slice(at, end).replace(/[^\n]/g, " ") + t.slice(end);
};
const stripComments = (t) =>
  t.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
   .split("\n").map((l) => (/^\s*\/\//.test(l) ? "" : l)).join("\n");

const targets = [];
for (const f of readdirSync(web)) {
  if (f.endsWith(".html")) targets.push([f, readFileSync(join(web, f), "utf8")]);
  // assessment.js is the BUILT bundle of src/app.ts, which is read below; a
  // stale bundle would report the same string twice under two names.
  else if (f.endsWith(".js") && f !== "assessment.js") targets.push([f, blankSpanishBlock(stripComments(readFileSync(join(web, f), "utf8")))]);
}
targets.push(["src/app.ts", stripComments(readFileSync(join(web, "src", "app.ts"), "utf8"))]);

/* Instrument JSON: one pseudo-line per string, carrying its own tier. */
const jsonStrings = [];
for (const p of ["instruments/core/0.1.0-pilot/core.json", "instruments/core/0.1.0-pilot/evidence.json"]) {
  const walk = (node, path) => {
    if (typeof node === "string") {
      jsonStrings.push({ file: p, path, text: node, history: HISTORY_JSON_PATH.test(path) });
    } else if (Array.isArray(node)) {
      node.forEach((v, i) => walk(v, `${path}[${i}]`));
    } else if (node && typeof node === "object") {
      for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(JSON.parse(readFileSync(p, "utf8")), "");
}

const blank = (line, literals = allowLiteral) => {
  let out = line;
  for (const [lit] of literals) {
    let i = 0;
    for (;;) {
      const at = out.toLowerCase().indexOf(lit, i);
      if (at === -1) break;
      out = out.slice(0, at) + " ".repeat(lit.length) + out.slice(at + lit.length);
      i = at + lit.length;
    }
  }
  return out;
};

/* The JSON strings join the same loop as one-line surfaces, so that a rule
   added below applies to the instrument without anyone remembering to. */
for (const j of jsonStrings) targets.push([`${j.file} @ ${j.path}`, j.text, j.history, RULES]);

/* ---- SPANISH SURFACES ----------------------------------------------------
   The translated strings, and only those: an untranslated key is an English
   sentence that the English rules above have already read at its source, and
   reading it twice under Spanish rules would report the same word under two
   names. Part 1 ships none of these, which is why --selftest exists. */
const esTargets = [];
let esEasyReadTargets = 0;
{
  const esInstrument = JSON.parse(readFileSync("instruments/core/0.1.0-pilot/core.es.json", "utf8"));
  const walk = (node, path) => {
    if (typeof node === "string") {
      if (!path.endsWith("itemVersion")) {
        esTargets.push([`core.es.json @ ${path}`, node]);
        if (path.includes(".easyRead.")) esEasyReadTargets += 1;
      }
    } else if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${path}[${i}]`));
    else if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(esInstrument.items ?? {}, "");
  /* THE EASY READ LAYER IS INSIDE items, so the walk above picks it up with no
     new code, which is how it should be. That is also how it silently stops:
     nothing here would notice if the layer moved, or if the Spanish track went
     back to English, and fifteen Spanish rules would go on reporting a pass
     over a corpus that no longer contains the simplest sentences HEAT writes,
     read by the people least able to push back on a word choice. So the count
     is checked against the English instrument, which is the thing that knows
     how many Easy Read strings there are supposed to be. Added 2026-09-06
     (v0.72.1) with the Spanish Easy Read layer. */
  const enInstrument = JSON.parse(readFileSync("instruments/core/0.1.0-pilot/core.json", "utf8"));
  const enItems = [...enInstrument.core, ...enInstrument.modules.flatMap((m) => m.items)];
  const enEasyRead = enItems.filter((i) => i.easyRead).length;
  if (enEasyRead > 0 && esEasyReadTargets === 0) {
    console.error(
      `LANGUAGE CHECK FAILED: the instrument carries an Easy Read layer on ${enEasyRead} items and ` +
      `core.es.json has no Spanish Easy Read strings for the person-first rules to read. ` +
      `Either the Spanish track regressed, or this scan stopped finding it.`
    );
    process.exit(1);
  }
  if (esEasyReadTargets > 0 && esEasyReadTargets < enEasyRead * 2) {
    console.error(
      `LANGUAGE CHECK FAILED: only ${esEasyReadTargets} Spanish Easy Read strings found, and there are ` +
      `${enEasyRead} items carrying the layer. Every item renders a stem and a help text at minimum.`
    );
    process.exit(1);
  }
  const esUi = JSON.parse(readFileSync("apps/web/src/ui.es.json", "utf8"));
  for (const [key, value] of Object.entries(esUi.strings ?? {})) {
    esTargets.push([`ui.es.json @ ${JSON.stringify(key.slice(0, 40))}`, value]);
  }
  // The Spanish glossary lives inside glossary.js, which the English pass
  // reads; that pass blanks this block (see the target loop above) so one
  // definition is never reported twice under two rule sets.
  const g = readFileSync(join(web, "glossary.js"), "utf8");
  const at = g.indexOf("var TERMS_ES = {");
  if (at > -1) esTargets.push(["glossary.js TERMS_ES", g.slice(at, g.indexOf("};", at) + 2)]);
}
for (const [file, text] of esTargets) targets.push([file, text, false, ES_RULES]);

/* Matching runs over the WHOLE text, not line by line, and the context window
   for allowInContext is +/- 260 characters of that whole text. HTML wraps
   wherever the editor put a newline, so a line-scoped window decided whether a
   sentence passed based on where its words happened to break: "never require
   anyone to self-identify as a" on one line and "victim." on the next failed,
   while the identical sentence on one line passed. Line numbers are still
   reported (counted from the offset) because that is what a person needs to
   go and fix it. */
function findHits(file, text, isHistory, rules = RULES) {
  const out = [];
  const flat = blank(text, rules === ES_RULES ? [...allowLiteral, ...allowLiteralEs] : allowLiteral);
  const lineAt = (off) => flat.slice(0, off).split("\n").length;
  for (const rule of rules) {
    if (isHistory && !rule.always) continue;
    for (const m of flat.matchAll(rule.rx)) {
      const ctx = flat.slice(Math.max(0, m.index - 260), m.index + m[0].length + 260);
      if (allowInContext.some((a) => a.rx.test(m[0]) && a.near.test(ctx))) continue;
      if (RESIDUALS.some((r) => file.startsWith(r.file) && r.text === m[0])) continue;
      out.push({ file, line: lineAt(m.index), rule: rule.id, hit: m[0], say: rule.say,
        ctx: flat.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).replace(/\s+/g, " ").trim() });
    }
  }
  return out;
}

/* SELF-TEST. A gate nobody has watched fail is a gate nobody knows works, and
   this one is mostly regex. Each MUST_FAIL line is a sentence that was either
   in HEAT once or is a plausible way to write the next one; each MUST_PASS is
   a sentence that LOOKS like a violation and is correct, which is the half
   that makes a language gate liveable. CI runs this before the real scan. */
const MUST_FAIL = [
  ["the homeless in our county", "the-homeless-as-a-group"],
  ["homeless people are prioritized", "person-first-adjective"],
  ["a chronically homeless individual", "person-first-adjective"],
  ["a disabled veteran applied", "disability-first"],
  ["the mentally ill are overrepresented", "mental-health-label"],
  ["an addict who wants help", "substance-label"],
  ["a history of substance abuse", "substance-abuse-term"],
  ["she suffers from schizophrenia", "deficit-framing"],
  ["he is wheelchair-bound", "deficit-framing"],
  ["her brother committed suicide", "suicide-verb"],
  ["housing-ready before referral", "housing-first-violation"],
  ["the client declined to answer", "client-as-a-person"],
  ["a victim of domestic violence", "victim-as-a-person"],
  ["clients with special needs", "deficit-framing"],
  ["an ex-offender cannot be screened out", "criminal-record-label"],
];
const MUST_PASS = [
  "24 CFR 578.3 defines the homeless and chronically homeless categories",
  "a homeless individual with a disability (McKinney-Vento 401(10))",
  "Health Care for Homeless Veterans connects veterans to housing",
  "Connect through the victim services route where your community has one",
  "Substance use, service resistance and criminal record can never lower anyone\'s standing (CPD-17-01 II.B.4)",
  "people experiencing homelessness",
  "a person with a disability",
  "a person who is unsheltered tonight",
  "trafficking without requiring self-identification as a victim",
  "survivors of domestic violence, sexual assault, or trafficking",
];
/* The Spanish half. Part 1 ships no Spanish, so on the real surfaces these
   rules currently read nothing at all; without these fixtures the build would
   report fifteen Spanish rules passing over an empty corpus, which is not a
   pass, it is an absence. Each MUST_FAIL is a plausible way to write the next
   Spanish sentence badly; each MUST_PASS is the term HEAT actually uses, or a
   sentence that LOOKS like a violation and is correct. */
const ES_MUST_FAIL = [
  ["los sin hogar del condado", "es-nominalised-group"],
  ["un indigente pidió ayuda", "es-indigente"],
  ["atención a vagabundos en la zona", "es-vagrancy-label"],
  ["un veterano discapacitado solicitó vivienda", "es-disability-first"],
  ["los enfermos mentales están sobrerrepresentados", "es-mental-health-label"],
  ["un adicto que quiere ayuda", "es-substance-label"],
  ["antecedentes de abuso de sustancias", "es-substance-abuse-term"],
  ["su hermano cometió suicidio", "es-suicide-verb"],
  ["ella sufre de esquizofrenia", "es-deficit-framing"],
  ["debe estar sobrio antes de la referencia", "es-housing-first-violation"],
  ["el cliente prefirió no responder", "es-client-as-a-person"],
  ["una víctima de violencia doméstica", "es-victim-as-a-person"],
  ["personas con necesidades especiales", "es-deficit-framing"],
  ["un exconvicto no puede ser excluido", "es-criminal-record-label"],
  ["inmigrantes ilegales en el refugio", "es-immigration-label"],
];
const ES_MUST_PASS = [
  "las personas sin hogar tienen derecho a servicios",
  "una persona en situación de calle puede recibir ayuda esta noche",
  "una persona con discapacidad",
  "una persona con una condición de salud mental",
  "una persona que consume drogas",
  "el consumo de sustancias nunca reduce la prioridad de nadie",
  "murió por suicidio el año pasado",
  "conéctese con el proveedor de servicios para víctimas de su comunidad",
  "sobrevivientes de violencia doméstica, agresión sexual o trata de personas",
  "una persona con antecedentes penales nunca puede ser excluida",
  "¿Dónde durmió usted anoche? Cualquier respuesta sirve.",
  /* Easy Read register (2026-09-06). Short sentences, one idea per line, and
     the person-first forms written the way the simplest layer writes them:
     these are the sentences most likely to be shortened into a slur by a
     writer chasing a reading score, so they are proven to pass as written. */
  "Puede ser una discapacidad.\nNo tiene que decir cuál es.",
  "Una persona sin hogar puede pedir ayuda hoy.",
  "Puede ser un problema con el alcohol o las drogas.",
  "Puede ser un problema de salud mental.",
];
/* And the Easy Read shapes that MUST still fail: a short sentence is not an
   excuse, and "el discapacitado" is exactly what a writer reaches for when a
   line has to fit. */
const ES_EASY_MUST_FAIL = [
  ["Puede ser un discapacitado.", "es-disability-first"],
  ["Cuenta si es un adicto.", "es-substance-label"],
  ["Es para los sin hogar.", "es-nominalised-group"],
];

if (process.argv.includes("--selftest")) {
  const errs = [];
  for (const [line, rule] of MUST_FAIL) {
    const hits = findHits("selftest", line, false);
    if (!hits.some((h) => h.rule === rule)) errs.push(`MUST_FAIL not caught by ${rule}: ${line}`);
  }
  for (const line of MUST_PASS) {
    const hits = findHits("selftest", line, false);
    if (hits.length) errs.push(`MUST_PASS wrongly flagged (${hits.map((h) => h.rule).join(",")}): ${line}`);
  }
  for (const [line, rule] of ES_MUST_FAIL) {
    const hits = findHits("selftest.es", line, false, ES_RULES);
    if (!hits.some((h) => h.rule === rule)) errs.push(`ES MUST_FAIL not caught by ${rule}: ${line}`);
  }
  for (const line of ES_MUST_PASS) {
    const hits = findHits("selftest.es", line, false, ES_RULES);
    if (hits.length) errs.push(`ES MUST_PASS wrongly flagged (${hits.map((h) => h.rule).join(",")}): ${line}`);
  }
  for (const [line, rule] of ES_EASY_MUST_FAIL) {
    const hits = findHits("selftest.es", line, false, ES_RULES);
    if (!hits.some((h) => h.rule === rule)) errs.push(`ES Easy Read MUST_FAIL not caught by ${rule}: ${line}`);
  }
  if (errs.length) { console.error("LANGUAGE GATE SELF-TEST FAILED"); for (const e of errs) console.error("  " + e); process.exit(1); }
  console.log(
    `language gate self-test passed: ${MUST_FAIL.length} must-fail and ${MUST_PASS.length} must-pass in English, ` +
    `${ES_MUST_FAIL.length} must-fail and ${ES_MUST_PASS.length} must-pass in Spanish, ` +
    `plus ${ES_EASY_MUST_FAIL.length} must-fail in the Easy Read register`);
  process.exit(0);
}

for (const [file, text, forceHistory, rules] of targets) {
  bad.push(...findHits(file, text, forceHistory ?? HISTORY.has(file), rules ?? RULES));
}

if (bad.length) {
  console.error(`LANGUAGE CHECK FAILED: ${bad.length} in user-facing copy.`);
  const byRule = {};
  for (const b of bad) (byRule[b.rule] ||= []).push(b);
  for (const r of Object.keys(byRule)) {
    console.error(`\n[${r}] ${byRule[r][0].say}`);
    for (const b of byRule[r]) console.error(`  ${b.file}:${b.line}  "${b.hit}"  ...${b.ctx}...`);
  }
  console.error("\nIf a hit is a defined HUD term or a quoted regulation, add it to allowLiteral");
  console.error("or allowInContext in tools/language-check.mjs with the reason, not to a blanket skip.");
  process.exit(1);
}
console.log(
  `language check passed: ${RULES.length} English rules and ${ES_RULES.length} Spanish rules over ${targets.length} surfaces ` +
  `(${esTargets.length} of them Spanish, ${esEasyReadTargets} of those Easy Read), ` +
  `${allowLiteral.length + allowLiteralEs.length} defined terms, ` +
  `${allowInContext.length} contextual uses, ${RESIDUALS.length} residuals`);
