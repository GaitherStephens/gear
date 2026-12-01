/* ---------------------------------------------------------------------------
   ONE SCREEN, ONE VOICE. The gate that keeps the 2026-08-10 defect dead.

   What happened. Only the question STEM had a third-person variant. Help text,
   range hints and answer labels had none, so a proxy assessment put a
   third-person question on screen and explained it in the second person
   directly underneath, with a first-person answer list. Six practitioner flags
   in one review round (188, 189, 190, 192, 195, 199, Elisa) were versions of
   the same complaint: reading one session, you could not tell who the
   assessment was about.

   Why a test and not a convention. The defect is invisible one item at a time.
   Every individual string reads fine; only the combination on one rendered
   screen is wrong, and nobody reviews the combination for 35 items times 3
   modes. So the rule is mechanical: reconstruct exactly what each mode
   RENDERS, using the same fallback chain apps/web/src/app.ts uses, and assert
   the voice of the result.

   Three rules, each tied to a flag:

     1. Every item has a third-person stem. Without one, proxy mode silently
        falls back to the second-person stem and the whole screen is wrong.
     2. Nothing a proxy assessment renders speaks in the first or second
        person. This is the direction the bug ran.
     3. No HELP TEXT a self-administered assessment renders refers to an
        assessor. In that mode there is no assessor: "tell the assessor"
        instructs a person sitting alone (flag 199). Rule 3 is scoped to help
        text on purpose. Help text gives instructions; an ANSWER LABEL naming a
        case manager ("A case manager or services", on what helped someone stay
        housed) describes a support the person actually had, which is a real
        answer in every mode and not an instruction to anybody.

   Two exemptions, stated rather than hidden.

   (a) Text inside curly quotes is a VERBATIM quotation of an on-screen control
       ("choose 'I do not know'"). The control keeps its own wording in every
       mode, and quoting it accurately is correct, so quoted spans are stripped
       before rule 2 is applied.

   (b) PROXY_ADDRESSES_THE_ANSWERER below: a small, named list of proxy strings
       that speak to the PROXY rather than about the person being assessed.
       "as far as you know" on the suicide-attempt item is the whole list, and
       it is right: it tells someone answering for an absent person that an
       honest limit on their knowledge is an acceptable answer. Anything added
       here needs the same kind of reason, in writing, at the entry.

   Rule 2 has no mirror image. "Do you have paperwork for them?" is correct
   second-person text about a pet, so banning third-person pronouns in
   second-person modes would fail on a sentence that is right.

   The minor path stopped being the only second axis on 2026-08-11: an item
   can also reword itself for someone who has a place tonight (housedVariant),
   and every rule below renders that path too, in all three modes. A
   third-person question with a second-person past-tense help text under it
   would be the same defect on a new screen.

   Rules 4 and 5 were added on 2026-08-10 with flag 202. The 0.46.0 fix covered
   the QUESTION screens and stopped there, so the RESULTS page still read
   answer labels straight off the instrument: a proxy assessment produced a
   third-person record that quoted "My own housing" and "A person who supported
   me" back at the worker holding it. Rules 1-3 could not see it, because the
   instrument was already correct; what was wrong was the app reading o.label
   instead of labelFor(o) on a surface nobody thought of as voiced. So rule 4
   reads apps/web/src/app.ts and fails if ANY option label is read without
   going through labelFor, and rule 5 renders the result-surface labels the way
   app.ts does and asserts the proxy voice. Rule 4 is the gate; rule 5 is the
   worked example that says what rule 4 is protecting.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CORE, InstrumentSpecSchema, type InstrumentSpec, type Item } from "@heat/instrument-schema";
import { checkConsistency, type AnswerState } from "@heat/assessment-engine";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const allItems: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

/** First and second person, whole words only. */
const FIRST_OR_SECOND = /\b(?:I|me|my|mine|myself|we|us|our|ours|ourselves|you|your|yours|yourself|yourselves)\b/i;
/** People who do not exist in a self-administered assessment. */
const ASSESSOR = /\b(?:assessor|assessors|case\s?manager|case\s?managers|caseworker|caseworkers|the\s+worker)\b/i;

/** Curly-quoted spans quote an on-screen control verbatim; see the header. */
const stripQuoted = (s: string) => s.replace(/“[^”]*”/g, " ");

/** Exemption (b). Proxy strings that address the person ANSWERING, who really
    is "you" in that mode, rather than the person the item is about. */
const PROXY_ADDRESSES_THE_ANSWERER = new Set<string>([
  // "In the past 12 months, have they tried to end their life, as far as you
  // know?" The second person is the proxy, and naming the limit of what a
  // proxy can know is the point of the clause on the most sensitive item in
  // the instrument. Removing it would ask a proxy to assert a certainty they
  // do not have.
  "health_suicide_attempt_year.wordingProxy",
  /* The Easy Read twin of the sentence above, and it is the same sentence for
     the same reason: "Answer as well as you know." tells the proxy that an
     honest limit on their knowledge is an acceptable answer, on the most
     sensitive item in the instrument. Easy Read does not get to drop a
     reassurance the standard wording carries, so the exemption travels with
     it rather than the sentence being cut to satisfy a regex. */
  "health_suicide_attempt_year.easyRead.wordingProxy"
]);

/* An item can also vary by whether the person is under 18 (minorVariant),
   which is a second axis on top of voice, not a fourth mode. Every rule below
   applies to what the MINOR path renders too: a third-person question with a
   second-person minor help text under it is the same defect as before, and it
   would be a new one on the screen most likely to be read by someone with the
   least practice at questionnaires. `minor` selects that path; the fallback
   chain mirrors app.ts wordingFor/helpFor/rangeHintFor exactly. */
function rendered(
  item: Item,
  mode: "self" | "assessor" | "proxy",
  minor = false,
  housed = false
): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [];
  const suffix = `${minor ? "(minor)" : ""}${housed ? "(housed)" : ""}`;
  const push = (where: string, text?: string) => { if (text) out.push({ where: `${item.id}.${where}${suffix}`, text }); };
  const mv = minor ? item.minorVariant : undefined;
  const hv = housed ? item.housedVariant : undefined;
  if (mode === "proxy") {
    push("wordingProxy", mv?.wordingProxy ?? hv?.wordingProxy ?? item.wordingProxy ?? mv?.wording ?? hv?.wording ?? item.wording);
    push("helpTextProxy", mv?.helpTextProxy ?? mv?.helpText ?? hv?.helpTextProxy ?? hv?.helpText ?? item.helpTextProxy ?? item.helpText);
    push("rangeHintProxy", mv?.rangeHintProxy ?? mv?.rangeHint ?? hv?.rangeHintProxy ?? hv?.rangeHint ?? item.rangeHintProxy ?? item.rangeHint);
    for (const o of item.options ?? []) push(`option[${o.value}].labelProxy`, o.labelProxy ?? o.label);
    /* Named answers (0.26.0-pilot) are answer labels on a question with no
       option list, and they are the labels most likely to carry the defect:
       every phrasing of "I have never had a permanent place" is first person,
       so a missing twin renders "I" under a question about "them". The schema
       makes labelProxy required for exactly that reason and this reads what
       the mode actually renders, with no fallback to fall through. */
    for (const na of item.namedAnswers ?? []) push(`namedAnswer[${na.value}].labelProxy`, na.labelProxy);
    return out;
  }
  push("wording", mv?.wording ?? hv?.wording ?? item.wording);
  push("helpText", mv?.helpText ?? hv?.helpText ?? (mode === "self" ? item.helpTextSelf ?? item.helpText : item.helpText));
  push("rangeHint", mv?.rangeHint ?? hv?.rangeHint ?? item.rangeHint);
  for (const o of item.options ?? []) push(`option[${o.value}].label`, o.label);
  for (const na of item.namedAnswers ?? []) push(`namedAnswer[${na.value}].label`, na.label);
  return out;
}

/* ---------------------------------------------------------------------------
   THE EASY READ LAYER RENDERS ON THE SAME SCREENS, SO IT TAKES THE SAME RULES.

   v0.72.0 added a second wording for every item, behind a button on the
   question screen. That is a new set of strings on the surface this whole file
   exists to protect, and the failure mode is identical and just as invisible:
   an Easy Read stem in the third person over an Easy Read help text in the
   second person is the 2026-08-10 defect, on a control whose whole purpose is
   to serve the reader least able to work out who the question is about.

   The resolution below mirrors app.ts shownWordingFor / shownHelpFor /
   shownLabelFor exactly, including the per-string fallback out of the Easy
   Read layer into the standard one: a voice or a variant with no Easy Read
   string renders its ordinary string, so the FALLBACK is a rendered path too
   and is read here like any other.
--------------------------------------------------------------------------- */
function renderedEasy(
  item: Item,
  mode: "self" | "assessor" | "proxy",
  minor = false,
  housed = false
): { where: string; text: string }[] {
  const er = item.easyRead;
  if (!er) return [];
  const out: { where: string; text: string }[] = [];
  const suffix = `${minor ? "(minor)" : ""}${housed ? "(housed)" : ""}`;
  const push = (where: string, text?: string) => { if (text) out.push({ where: `${item.id}.easyRead.${where}${suffix}`, text }); };
  const mv = minor ? er.minorVariant : undefined;
  const hv = housed ? er.housedVariant : undefined;
  if (mode === "proxy") {
    push("wordingProxy", mv?.wordingProxy ?? hv?.wordingProxy ?? er.wordingProxy ?? mv?.wording ?? hv?.wording ?? er.wording);
    push("helpTextProxy", mv?.helpTextProxy ?? mv?.helpText ?? hv?.helpTextProxy ?? hv?.helpText ?? er.helpTextProxy ?? er.helpText);
    for (const o of er.options ?? []) push(`option[${o.value}].labelProxy`, o.labelProxy ?? o.label);
    return out;
  }
  push("wording", mv?.wording ?? hv?.wording ?? er.wording);
  push("helpText", mv?.helpText ?? hv?.helpText ?? er.helpText);
  for (const o of er.options ?? []) push(`option[${o.value}].label`, o.label);
  return out;
}

/** Every path a mode can render: plain, minor, housed. Voice is not the only
    axis any more, and a variant nobody renders in a test is a variant nobody
    checked: the housed wording is read by the group least likely to be told
    the questions are about somebody else. */
const everyPath = (item: Item, mode: "self" | "assessor" | "proxy") => [
  ...rendered(item, mode),
  ...rendered(item, mode, true),
  ...rendered(item, mode, false, true),
  /* The Easy Read layer is drawn on the same screens by the same modes, so it
     is the same corpus. Adding it here rather than in a suite of its own is
     deliberate: every rule in this file, including the ones written years from
     now, then applies to it without anyone remembering that it exists. */
  ...renderedEasy(item, mode),
  ...renderedEasy(item, mode, true),
  ...renderedEasy(item, mode, false, true)
];

/** The app's own resolution, mirrored: apps/web/src/app.ts labelFor(). */
const labelFor = (o: { label: string; labelProxy?: string | undefined }, proxy: boolean): string =>
  (proxy && o.labelProxy ? o.labelProxy : o.label);

/** Items whose ANSWER LABELS are read back on the results page or the printed
    card, with where. Adding a result surface that renders an option label means
    adding it here; rule 4 is what makes forgetting expensive. */
const RESULT_SURFACE_ITEMS: { id: string; where: string }[] = [
  { id: "housing_worked_factor", where: "participant card, assessment card background prose, action plan" },
  { id: "living_situation", where: "situation line and status band (read as facts, labels available to any future surface)" },
  { id: "housing_trajectory", where: "assessment card background prose" },
  /* Both added 2026-08-11 with the two unscored follow-ups. They are display
     items: printing the label IS the whole point of asking, so the label is
     read back on a results page in every mode and has to carry the voice.
     "When I was a child or teenager" under a third-person record is exactly
     the defect rule 5 exists for. */
  { id: "housing_worked_when", where: "participant card, when-that-was line" },
  { id: "support_types_needed", where: "What they said would help card on the case manager view" }
];

const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");

describe("administration-mode voice", () => {
  it("every item carries a third-person stem, so proxy mode never falls back", () => {
    const missing = allItems.filter((i) => !i.wordingProxy).map((i) => i.id);
    expect(missing).toEqual([]);
  });

  it("the Easy Read layer is really in the corpus these rules read", () => {
    /* A rule that silently reads nothing passes. renderedEasy() is wired into
       everyPath(), so this asserts the wiring rather than trusting it: every
       item contributes Easy Read strings to every mode, and the proxy mode
       contributes a stem and a help text for each. */
    const withLayer = allItems.filter((i) => i.easyRead);
    expect(withLayer.length).toBe(allItems.length);
    for (const mode of ["self", "assessor", "proxy"] as const) {
      const easy = allItems.flatMap((i) => everyPath(i, mode)).filter((h) => h.where.includes(".easyRead."));
      expect(easy.length, `${mode} renders no Easy Read strings`).toBeGreaterThanOrEqual(allItems.length * 2);
    }
    const noTwin = withLayer.filter((i) => !i.easyRead!.wordingProxy).map((i) => i.id);
    expect(noTwin, "an Easy Read stem with no third-person twin falls back to the second person in proxy mode").toEqual([]);
  });

  it("nothing a proxy assessment renders speaks in the first or second person", () => {
    const bad: string[] = [];
    for (const item of allItems) {
      for (const { where, text } of everyPath(item, "proxy")) {
        // The exemption is a property of the STRING, not of the path that
        // reached it: the minor path can fall back to the same wordingProxy.
        if (PROXY_ADDRESSES_THE_ANSWERER.has(where.replace(/\((?:minor|housed)\)$/, ""))) continue;
        const m = FIRST_OR_SECOND.exec(stripQuoted(text));
        if (m) bad.push(`${where}: "${m[0]}" in ${JSON.stringify(text)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("no help text a self-administered assessment renders names an assessor", () => {
    const bad: string[] = [];
    for (const item of allItems) {
      for (const { where, text } of everyPath(item, "self")) {
        if (!/\.(helpText|helpTextSelf|rangeHint)$/.test(where)) continue;
        const m = ASSESSOR.exec(text);
        if (m) bad.push(`${where}: "${m[0]}" in ${JSON.stringify(text)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("every option label the app renders goes through labelFor(), never o.label", () => {
    /* One line, one lookup: `item.options?.find(...)?.label` is the shape the
       results page used, and it silently ignores labelProxy. labelFor is the
       only place allowed to touch .label (it holds the ?? chain). */
    const raw = [...appSource.matchAll(/^.*\.options[^\n]*\.label\b.*$/gm)].map((m) => m[0].trim());
    expect(raw).toEqual([]);
  });

  it("every named-answer label the app renders goes through namedLabelFor()", () => {
    /* Rule 4's twin, for the answers added in 0.26.0-pilot. Same failure mode,
       one control later: a named answer read as `na.label` renders "I have
       never had a permanent place" on a proxy screen and on the review screen
       that reads it back. namedLabelFor holds the mode switch, so nothing else
       may touch .label on a namedAnswers entry. */
    const raw = [...appSource.matchAll(/^.*\bnamedAnswers?\b[^\n]*\.label\b(?!Proxy)[^\n]*$/gm)]
      .map((m) => m[0].trim())
      .filter((line) => !line.includes("namedLabelFor") && !line.includes("labelProxy: string"));
    expect(raw).toEqual([]);
    expect(appSource).toMatch(/function namedLabelFor\(/);
    expect(appSource).toMatch(/mode === "proxy_administered" \? na\.labelProxy : na\.label/);
  });

  it("result-surface answer labels read in the third person in proxy mode", () => {
    const bad: string[] = [];
    for (const { id, where } of RESULT_SURFACE_ITEMS) {
      const item = allItems.find((i) => i.id === id);
      if (!item) { bad.push(`${id}: no such item (rename? remove it from RESULT_SURFACE_ITEMS)`); continue; }
      for (const o of item.options ?? []) {
        const text = labelFor(o, true);
        const m = FIRST_OR_SECOND.exec(stripQuoted(text));
        if (m) bad.push(`${id}.option[${o.value}] on the ${where}: "${m[0]}" in ${JSON.stringify(text)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("a mode variant is never identical to the text it overrides (dead variant)", () => {
    const dead: string[] = [];
    for (const item of allItems) {
      if (item.wordingProxy === item.wording) dead.push(`${item.id}.wordingProxy`);
      if (item.helpTextProxy !== undefined && item.helpTextProxy === item.helpText) dead.push(`${item.id}.helpTextProxy`);
      if (item.helpTextSelf !== undefined && item.helpTextSelf === item.helpText) dead.push(`${item.id}.helpTextSelf`);
      if (item.rangeHintProxy !== undefined && item.rangeHintProxy === item.rangeHint) dead.push(`${item.id}.rangeHintProxy`);
      for (const o of item.options ?? []) {
        if (o.labelProxy !== undefined && o.labelProxy === o.label) dead.push(`${item.id}.option[${o.value}].labelProxy`);
      }
      for (const na of item.namedAnswers ?? []) {
        if (na.labelProxy === na.label) dead.push(`${item.id}.namedAnswer[${na.value}].labelProxy`);
      }
      /* THE EASY READ LAYER (v0.72.0), by the same rule: a simpler wording
         identical to the wording it replaces is a button that does nothing,
         and a screen that claims to have been made simpler and was not is
         worse than one that never offered. */
      const er = item.easyRead;
      if (er) {
        if (er.wording === item.wording) dead.push(`${item.id}.easyRead.wording (same as the standard stem)`);
        if (er.wordingProxy === item.wordingProxy) dead.push(`${item.id}.easyRead.wordingProxy (same as the standard stem)`);
        if (er.wordingProxy === er.wording) dead.push(`${item.id}.easyRead.wordingProxy (same as its own stem)`);
        if (er.helpText === item.helpText) dead.push(`${item.id}.easyRead.helpText (same as the standard help)`);
        if (er.helpTextProxy !== undefined && er.helpTextProxy === er.helpText) {
          dead.push(`${item.id}.easyRead.helpTextProxy (same as its own help)`);
        }
        for (const v of ["minorVariant", "housedVariant"] as const) {
          const ev = er[v];
          if (!ev) continue;
          for (const f of ["wording", "wordingProxy", "helpText", "helpTextProxy"] as const) {
            if (ev[f] !== undefined && ev[f] === er[f]) dead.push(`${item.id}.easyRead.${v}.${f}`);
          }
        }
      }
      const hv = item.housedVariant;
      if (hv) {
        // A situation variant that repeats the string it overrides claims the
        // case was thought about when nothing about it changed.
        const echoH = (field: "wording" | "wordingProxy" | "helpText" | "helpTextProxy" | "rangeHint" | "rangeHintProxy") => {
          if (hv[field] !== undefined && hv[field] === item[field]) dead.push(`${item.id}.housedVariant.${field}`);
        };
        (["wording", "wordingProxy", "helpText", "helpTextProxy", "rangeHint", "rangeHintProxy"] as const).forEach(echoH);
        if (hv.wording !== undefined && hv.wordingProxy === hv.wording) dead.push(`${item.id}.housedVariant.wordingProxy (same as its own stem)`);
        if (hv.helpText !== undefined && hv.helpTextProxy === hv.helpText) dead.push(`${item.id}.housedVariant.helpTextProxy (same as its own help)`);
      }
      const mv = item.minorVariant;
      if (mv) {
        // A minor variant that repeats what it overrides is worse than none:
        // it says the case was considered when nothing about it changed.
        const echo = (field: "wording" | "wordingProxy" | "helpText" | "helpTextProxy" | "rangeHint" | "rangeHintProxy") => {
          if (mv[field] !== undefined && mv[field] === item[field]) dead.push(`${item.id}.minorVariant.${field}`);
        };
        (["wording", "wordingProxy", "helpText", "helpTextProxy", "rangeHint", "rangeHintProxy"] as const).forEach(echo);
        if (mv.min !== undefined && mv.min === item.min) dead.push(`${item.id}.minorVariant.min`);
        if (mv.wording !== undefined && mv.wordingProxy === mv.wording) dead.push(`${item.id}.minorVariant.wordingProxy (same as its own stem)`);
        if (mv.helpText !== undefined && mv.helpTextProxy === mv.helpText) dead.push(`${item.id}.minorVariant.helpTextProxy (same as its own help)`);
      }
    }
    expect(dead).toEqual([]);
  });

  /* -------------------------------------------------------------------------
     WHICH STRING EACH SITUATION AND MODE ACTUALLY RENDERS.

     rendered() proves each path reads in the right voice; this proves the
     right path is chosen. Two axes, six cells per item: three modes against
     housed and not housed. The resolution below is app.ts wordingFor() and
     helpFor(), mirrored, and guards.test.ts holds app.ts to reading the same
     fields, so the mirror cannot drift silently.
  ------------------------------------------------------------------------- */
  it("the situation picks the wording, and the mode picks the voice", () => {
    const wordingFor = (item: Item, proxy: boolean, housed: boolean) => {
      const hv = housed ? item.housedVariant : undefined;
      return proxy
        ? (hv?.wordingProxy ?? item.wordingProxy ?? hv?.wording ?? item.wording)
        : (hv?.wording ?? item.wording);
    };
    const helpFor = (item: Item, mode: "self" | "assessor" | "proxy", housed: boolean) => {
      const hv = housed ? item.housedVariant : undefined;
      if (mode === "proxy") return hv?.helpTextProxy ?? hv?.helpText ?? item.helpTextProxy ?? item.helpText;
      if (hv?.helpText) return hv.helpText;
      return mode === "self" ? item.helpTextSelf ?? item.helpText : item.helpText;
    };
    /* Every item that carries a housed variant, read from the instrument
       rather than listed here: the fourth one (housing_trajectory, 0.24.0-pilot)
       would otherwise have shipped with no cell of this matrix checked, which
       is exactly the hole the matrix exists to close. */
    const housedItems = allItems.filter((i) => i.housedVariant !== undefined);
    expect(housedItems.map((i) => i.id)).toEqual([
      "housing_trajectory", "episode_start", "occasions_3yr", "months_homeless_3yr"
    ]);
    for (const item of housedItems) {
      const id = item.id;
      const hv = item.housedVariant!;
      // Housed: the past-tense stem, in both voices.
      expect(wordingFor(item, false, true), `${id} housed/second`).toBe(hv.wording);
      expect(wordingFor(item, true, true), `${id} housed/third`).toBe(hv.wordingProxy);
      // Not housed: the street-tense stem, in both voices, unchanged.
      expect(wordingFor(item, false, false), `${id} street/second`).toBe(item.wording);
      expect(wordingFor(item, true, false), `${id} street/third`).toBe(item.wordingProxy);
      // Help follows the same two axes, and never falls back past its own
      // variant into the street-tense explanation.
      for (const mode of ["self", "assessor"] as const) {
        expect(helpFor(item, mode, true), `${id} housed/${mode} help`).toBe(hv.helpText);
        expect(helpFor(item, mode, false), `${id} street/${mode} help`).toBe(item.helpTextSelf && mode === "self" ? item.helpTextSelf : item.helpText);
      }
      expect(helpFor(item, "proxy", true), `${id} housed/proxy help`).toBe(hv.helpTextProxy ?? hv.helpText);
      expect(helpFor(item, "proxy", false), `${id} street/proxy help`).toBe(item.helpTextProxy ?? item.helpText);
    }
  });

  /* -------------------------------------------------------------------------
     Rule 6, added 2026-08-11 with the cross-check voice fix. A conflict
     message is rendered on the question screen, in the same box as the item's
     own strings, and until this round it had no voice at all: proxy mode read
     "your only time without housing" about a person who was not in the room.
     The messages are engine strings rather than instrument strings, so the
     check renders them the way the app does (mode picks the variant) and
     applies rule 2 to the result.
  ------------------------------------------------------------------------- */
  it("no cross-check message a proxy assessment renders speaks about the person in the second person", () => {
    const A = (value: string | number): AnswerState => ({ state: "answered", value });
    const ASOF = "2026-07-15";
    /* Every rule that has a subject clause, with an answer set that fires it.
       A rule missing from here is a rule nobody voiced; the count assertion
       below is what makes adding one without voicing it fail. */
    const cases: { ruleId: string; itemId: string; candidate: AnswerState; existing: Record<string, AnswerState> }[] = [
      { ruleId: "XC-R1", itemId: CORE.monthsHomeless3yr, candidate: A(4), existing: { [CORE.episodeStart]: A("2024-02") } },
      { ruleId: "XC-R2", itemId: CORE.monthsHomeless3yr, candidate: A(20), existing: { [CORE.episodeStart]: A("2026-04"), [CORE.occasions3yr]: A(1) } },
      { ruleId: "XC-R3", itemId: CORE.monthsSincePermanentHousing, candidate: A(4), existing: { [CORE.episodeStart]: A("2024-02") } },
      { ruleId: "XC-R4", itemId: CORE.occasions3yr, candidate: A(0), existing: { [CORE.livingSituation]: A("emergency_shelter") } },
      { ruleId: "XC-R5", itemId: CORE.monthsHomeless3yr, candidate: A(0), existing: { [CORE.livingSituation]: A("unsheltered"), [CORE.occasions3yr]: A(2) } },
      { ruleId: "XC-R6", itemId: CORE.monthsHomeless3yr, candidate: A(8), existing: { [CORE.occasions3yr]: A(0) } },
      { ruleId: "XC-R7", itemId: CORE.monthsSincePermanentHousing, candidate: A(400), existing: { [CORE.ageCategory]: A("18_24") } },
      { ruleId: "XC-R8", itemId: CORE.episodeStart, candidate: A("1996-06"), existing: { [CORE.ageCategory]: A("18_24") } }
    ];
    const bad: string[] = [];
    const covered = new Set<string>();
    for (const c of cases) {
      const conflicts = checkConsistency(c.itemId, c.candidate, c.existing, ASOF, "third");
      expect(conflicts.map((x) => x.ruleId), c.ruleId).toContain(c.ruleId);
      for (const conflict of conflicts) {
        covered.add(conflict.ruleId);
        /* "You said" and "you entered" address the ANSWERER, who is a real
           second person in every mode including proxy. Everything else must
           not be: strip the answerer clauses, then apply rule 2. */
        const aboutTheSubject = conflict.message
          .replace(/\b[Yy]ou (said|entered|gave)\b/g, "")
          .replace(/\bthis question counts months, so 24 means two years\b/gi, "");
        const m = FIRST_OR_SECOND.exec(stripQuoted(aboutTheSubject));
        if (m) bad.push(`${conflict.ruleId}: "${m[0]}" in ${JSON.stringify(conflict.message)}`);
      }
    }
    expect(bad).toEqual([]);
    // Every rule the engine can emit is exercised above.
    const declared = [...readFileSync(new URL("../../assessment-engine/src/crossChecks.ts", import.meta.url), "utf8")
      .matchAll(/ruleId: "(XC-R\d+)"/g)].map((m) => m[1]!);
    expect([...covered].sort()).toEqual([...new Set(declared)].sort());
  });
});

/* ===========================================================================
   THE SAME RULES, IN SPANISH (IR-15).

   Voice is not a property of English. A Spanish proxy screen can carry exactly
   the defect the 2026-08-10 flags described, and it has one more way to carry
   it, because Spanish marks the second person in the VERB as well as in the
   pronoun. So the Spanish strings are enumerated through the same
   rendered()/everyPath() machinery, over the instrument LOCALIZED by
   core.es.json, and three decisions are written down here rather than left to
   whoever translates the next item.

   DECISION 1: USTED, NEVER TU, in everything a person being assessed reads.

   Reasons, in the order they matter:
     - It is the register every US public benefits and health system writes in,
       so it is the one a person meeting GEAR has already met at the shelter
       door, at the clinic and on the HUD form. Consistency with the system a
       person is inside beats a translator's preference.
     - Tuteo carries an assumed familiarity that an assessor does not have and
       has not earned, and this instrument asks about violence, overdose and a
       suicide attempt. Distance is the courteous setting for those questions.
     - It is regionally safe. Voseo, tuteo and ustedeo divide the Spanish
       speaking world; usted is understood as respectful everywhere and rude
       nowhere, which is not true of the alternatives.
   The cost is honest: usted reads more formal, and a reading-level formula
   does not see register at all. That is the trade, taken deliberately.

   DECISION 2: THIRD PERSON FOR PROXY, exactly as in English. "esa persona",
   verbs in the third person, no usted about the SUBJECT. Note the trap this
   creates and which rule 2b below exists for: in proxy mode the person holding
   the device really is "usted", so usted is not banned outright, it is banned
   where it refers to the person being assessed. The same named exemption list
   the English rule uses carries the strings where addressing the answerer is
   the point.

   DECISION 3: GENDER-NEUTRAL BY CONSTRUCTION, not by typography.

   Spanish forces a gender on most adjectives and on every article, and the
   instrument does not know the person's gender and must never need to.
   The strategy, in order of preference:
     1. Write around it with a noun that carries its own gender and applies to
        everybody: "la persona", "quien responde", "la persona que responde".
        "¿Está usted en peligro?" needs no adjective at all.
     2. Prefer verbs and nouns to adjectives: "tiene una discapacidad" rather
        than any inflected adjective about the person.
     3. Where an adjective is unavoidable, restructure the sentence.
   What is FORBIDDEN, and gated below: the typographic devices (l@s, todxs,
   amigues) and the slash pair (usuario/a). Not on style grounds. A screen
   reader cannot pronounce "l@s", and a person with low literacy meets a token
   that is not a word; both of those are the readers this instrument is for.

   WHAT IT READS TODAY. Part 1 ships no Spanish, so, like the Spanish reading
   level gate, the live scan runs beside fixtures that MUST fail and fixtures
   that MUST pass, and it will pick up part 2's strings the day they land.
=========================================================================== */
import {
  InstrumentTranslationSchema,
  localizeItem,
  type InstrumentTranslation,
  type ItemTranslation
} from "@heat/instrument-schema";
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";

const esTranslation: InstrumentTranslation = InstrumentTranslationSchema.parse(esInstrumentJson);

/** First person, and direct address in either register. In Spanish the
    pronoun is often dropped, so the possessives and the clitics carry as much
    of the load as the subject pronouns do and are all named here. */
const ES_FIRST_OR_SECOND =
  /\b(?:yo|mí|mis|mi|me|conmigo|nosotr[oa]s|nuestr[oa]s?|nos|usted(?:es)?|tú|ti|tus|tu|contigo|vosotr[oa]s|vuestr[oa]s?)\b/i;

/** People who do not exist in a self-administered assessment. */
const ES_ASSESSOR =
  /\b(?:evaluador(?:a|es|as)?|entrevistador(?:a|es|as)?|trabajador(?:a|es|as)?\s+social(?:es)?|gestor(?:a|es|as)?\s+de\s+casos?|asesor(?:a|es|as)?|personal\s+del\s+programa)\b/i;

/** Tuteo and voseo, which decision 1 rules out in client-facing copy. */
const ES_TUTEO = /\b(?:tú|ti|tus|tu|contigo|vos|vosotr[oa]s|vuestr[oa]s?)\b/i;

/** Typographic gender hacks, which decision 3 rules out. */
const ES_GENDER_HACK = /(?:\b\w*[@]\w*\b|\b\w+xs?\b|\b\w+es\/as\b|\b\w+o\/a\b|\b\w+a\/o\b)/i;

/** Spanish quotes a control verbatim the same way English does. */
const esStripQuoted = (s: string) => s.replace(/[“«][^”»]*[”»]/g, " ");

/** Every Spanish string this translation actually carries, so the rules below
    are applied to SPANISH and never to an English string that a partly
    translated item fell back to. Enumerating the fallbacks as if they were
    Spanish would fail the build on correct English, which is the fastest way
    to get a gate switched off. */
function spanishStringsOf(tr: InstrumentTranslation): Set<string> {
  const out = new Set<string>();
  const walk = (node: unknown, path: string): void => {
    if (typeof node === "string") { if (!path.endsWith("itemVersion")) out.add(node); return; }
    if (node && typeof node === "object") for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
  };
  walk(tr.items, "");
  return out;
}

/** The instrument as Spanish renders it: every item overlaid, so rendered()
    walks the SAME voice and situation fallback chain in both languages. */
function localizedItems(tr: InstrumentTranslation): Item[] {
  return allItems.map((i) => localizeItem(i, tr.items[i.id] as ItemTranslation | undefined));
}

interface EsHit { where: string; text: string }

function esViolations(
  tr: InstrumentTranslation,
  mode: "self" | "assessor" | "proxy",
  rule: (hit: EsHit) => string | null
): string[] {
  const spanish = spanishStringsOf(tr);
  const bad: string[] = [];
  for (const item of localizedItems(tr)) {
    for (const hit of everyPath(item, mode)) {
      if (!spanish.has(hit.text)) continue;
      const why = rule(hit);
      if (why) bad.push(`${hit.where}: ${why} in ${JSON.stringify(hit.text)}`);
    }
  }
  return bad;
}

/* A fixture translation used to prove each rule really fires. It is built
   against the REAL first core item so the localization path under test is the
   production one, not a mock of it. */
const firstItem = allItems[0]!;
const esFixture = (over: Partial<ItemTranslation>): InstrumentTranslation =>
  InstrumentTranslationSchema.parse({
    standard: "HEAT",
    language: "es",
    instrumentVersion: esTranslation.instrumentVersion,
    status: "draft",
    completeness: "incomplete",
    note: "fixture used by voice.test.ts to prove the Spanish rules fire",
    items: { [firstItem.id]: { itemVersion: firstItem.version, ...over } },
    untranslated: []
  });

describe("administration-mode voice, Spanish", () => {
  const proxyRule = (hit: EsHit): string | null => {
    if (PROXY_ADDRESSES_THE_ANSWERER.has(hit.where.replace(/\((?:minor|housed)\)$/, ""))) return null;
    const m = ES_FIRST_OR_SECOND.exec(esStripQuoted(hit.text));
    return m ? `first or second person "${m[0]}"` : null;
  };
  const selfRule = (hit: EsHit): string | null => {
    if (!/\.(helpText|helpTextSelf|rangeHint)$/.test(hit.where)) return null;
    const m = ES_ASSESSOR.exec(hit.text);
    return m ? `names an assessor "${m[0]}"` : null;
  };
  const ustedRule = (hit: EsHit): string | null => {
    const m = ES_TUTEO.exec(esStripQuoted(hit.text));
    return m ? `tuteo or voseo "${m[0]}", and this instrument writes usted` : null;
  };
  const genderRule = (hit: EsHit): string | null => {
    const m = ES_GENDER_HACK.exec(hit.text);
    return m ? `typographic gender device "${m[0]}", which a screen reader cannot pronounce` : null;
  };

  it("nothing a Spanish proxy assessment renders speaks in the first or second person", () => {
    expect(esViolations(esTranslation, "proxy", proxyRule)).toEqual([]);
  });

  it("no Spanish help text a self-administered assessment renders names an assessor", () => {
    expect(esViolations(esTranslation, "self", selfRule)).toEqual([]);
  });

  it("Spanish client-facing copy uses usted, never tuteo or voseo", () => {
    for (const mode of ["self", "assessor"] as const) {
      expect(esViolations(esTranslation, mode, ustedRule)).toEqual([]);
    }
  });

  it("no Spanish string reaches for a typographic gender device", () => {
    for (const mode of ["self", "assessor", "proxy"] as const) {
      expect(esViolations(esTranslation, mode, genderRule)).toEqual([]);
    }
  });

  it("a Spanish variant is never identical to the Spanish it overrides", () => {
    const dead: string[] = [];
    for (const [id, tr] of Object.entries(esTranslation.items)) {
      const t = tr as ItemTranslation;
      if (t.wordingProxy !== undefined && t.wordingProxy === t.wording) dead.push(`${id}.wordingProxy`);
      if (t.helpTextProxy !== undefined && t.helpTextProxy === t.helpText) dead.push(`${id}.helpTextProxy`);
      if (t.helpTextSelf !== undefined && t.helpTextSelf === t.helpText) dead.push(`${id}.helpTextSelf`);
      if (t.rangeHintProxy !== undefined && t.rangeHintProxy === t.rangeHint) dead.push(`${id}.rangeHintProxy`);
      for (const [value, pair] of Object.entries(t.options ?? {})) {
        if (pair.labelProxy !== undefined && pair.labelProxy === pair.label) dead.push(`${id}.options[${value}].labelProxy`);
      }
      for (const [value, pair] of Object.entries(t.namedAnswers ?? {})) {
        if (pair.labelProxy !== undefined && pair.labelProxy === pair.label) dead.push(`${id}.namedAnswers[${value}].labelProxy`);
      }
    }
    expect(dead).toEqual([]);
  });

  /* ------------------------------------------------------------------------
     THE RULES ABOVE RUN ON AN EMPTY CORPUS TODAY. These prove each of them
     really fires, through the same localization and the same enumeration, so
     part 1 does not ship four assertions that pass because there is nothing
     to check.
  ------------------------------------------------------------------------ */
  it("the proxy rule fires on first-person Spanish under a third-person stem", () => {
    const bad = esViolations(esFixture({ wordingProxy: "¿Está esa persona en peligro, o alguien me está amenazando?" }), "proxy", proxyRule);
    expect(bad.join(" ")).toMatch(/first or second person/);
    // ... and stays quiet on correct third-person Spanish.
    expect(esViolations(esFixture({ wordingProxy: "¿Está esa persona en peligro, o alguien la está amenazando?" }), "proxy", proxyRule)).toEqual([]);
  });

  it("the assessor rule fires on help text that names somebody who is not there", () => {
    const bad = esViolations(esFixture({ helpText: "Puede decirle al evaluador lo que quiera agregar." }), "self", selfRule);
    expect(bad.join(" ")).toMatch(/names an assessor/);
    expect(esViolations(esFixture({ helpText: "Puede agregar lo que quiera. No hace falta dar detalles." }), "self", selfRule)).toEqual([]);
  });

  it("the usted rule fires on tuteo and leaves usted alone", () => {
    const bad = esViolations(esFixture({ wording: "¿Estás en peligro ahora mismo, o tu pareja te está amenazando?" }), "self", ustedRule);
    expect(bad.join(" ")).toMatch(/tuteo or voseo/);
    expect(esViolations(esFixture({ wording: "¿Está usted en peligro ahora mismo, o alguien le está amenazando?" }), "self", ustedRule)).toEqual([]);
  });

  it("the gender rule fires on l@s and todxs and leaves persona constructions alone", () => {
    expect(esViolations(esFixture({ helpText: "Esto es para tod@s las personas del hogar." }), "self", genderRule).join(" "))
      .toMatch(/typographic gender device/);
    expect(esViolations(esFixture({ helpText: "Esto es para todas las personas del hogar." }), "self", genderRule)).toEqual([]);
  });

  /* ------------------------------------------------------------------------
     AND THE FOUR RULES ABOVE REALLY READ THE EASY READ LAYER (v0.72.1).

     everyPath() has included renderedEasy() since v0.72.0, so when the Spanish
     Easy Read landed it came under all four rules without a line being added
     here, which was the whole point of putting it there. That is exactly the
     kind of coverage that is true until somebody refactors, and silent when it
     stops being true: four rules passing over a corpus they no longer read
     look identical to four rules passing. So the corpus is counted.
  ------------------------------------------------------------------------ */
  it("the Spanish rules really are reading the Easy Read strings, not just the standard ones", () => {
    const spanish = spanishStringsOf(esTranslation);
    const seen = new Set<string>();
    for (const mode of ["self", "assessor", "proxy"] as const) {
      for (const item of localizedItems(esTranslation)) {
        for (const hit of everyPath(item, mode)) {
          if (hit.where.includes(".easyRead.") && spanish.has(hit.text)) seen.add(hit.where);
        }
      }
    }
    /* 38 items, and every one of them renders an Easy Read stem and help in
       each of the three modes plus the variant paths. The floor is two per
       item, the same floor the English tier-0 corpus test uses. */
    expect(seen.size, "the Spanish voice rules are running over an Easy Read corpus of nothing")
      .toBeGreaterThanOrEqual(allItems.length * 2);
    const items = new Set([...seen].map((w) => w.split(".easyRead.")[0]!));
    expect(items.size, "an item whose Spanish Easy Read no voice rule reads").toBe(allItems.length);
  });

  it("the Easy Read layer takes the same four rules, and passes them", () => {
    /* Stated separately from the corpus count above so a failure says which
       half broke: the rules not reading the layer, or the layer not obeying
       them. Each rule is re-run with the hits narrowed to Easy Read paths. */
    const onlyEasy = (rule: (hit: EsHit) => string | null) => (hit: EsHit) =>
      hit.where.includes(".easyRead.") ? rule(hit) : null;
    expect(esViolations(esTranslation, "proxy", onlyEasy(proxyRule))).toEqual([]);
    expect(esViolations(esTranslation, "self", onlyEasy(selfRule))).toEqual([]);
    for (const mode of ["self", "assessor"] as const) {
      expect(esViolations(esTranslation, mode, onlyEasy(ustedRule))).toEqual([]);
    }
    for (const mode of ["self", "assessor", "proxy"] as const) {
      expect(esViolations(esTranslation, mode, onlyEasy(genderRule))).toEqual([]);
    }
  });

  it("Spanish strings are the only ones these rules read", () => {
    /* The English fallbacks are full of "you" and "my", correctly, and a rule
       that could not tell them apart from Spanish would fail the build on
       correct English the first time somebody translated one item. */
    const tr = esFixture({ wording: "¿Está usted en peligro ahora mismo?" });
    expect(spanishStringsOf(tr).has("¿Está usted en peligro ahora mismo?")).toBe(true);
    expect(spanishStringsOf(tr).has(firstItem.wording)).toBe(false);
    expect(spanishStringsOf(tr).has(firstItem.version)).toBe(false);
  });
});
