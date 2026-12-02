/* ---------------------------------------------------------------------------
   READING LEVEL: THREE TIERS, ONE MACHINE.

   The owner ruling of 2026-08-28 settled that GEAR writes to three different
   readers, so one threshold cannot be right for all three. The ruling of
   2026-09-06 TIGHTENED the first two tiers without changing that shape. The
   tier is still a property of the SURFACE, not of the sentence:

     TIER 1, CLIENT-FACING, grade 6.0 or below, no string averaging more than
     16 words a sentence.
       Everything a person being assessed reads, in English and in Spanish.
       Enumerated under "(a)" to "(d)" below and gated by the MAX_GRADE tests.
       Was grade 8.0 and 20 words until 2026-09-06.

     TIER 2, CASEWORKER-FACING, grade 8.0 or below, no sentence over 20 words.
       Everything a caseworker or a CoC reader meets while USING the product:
       the worker half of the results page (the SBAR card and its prose, the
       drawers, the action plan, the one disagreement card, the
       prioritization card, the confidence lines), the landing page, the
       register page's own UI copy, and the questions page's introduction and
       audience notes. Was grade 12.0 and 28 words until 2026-09-06.

     TIER 3, REFERENCE AND DOCUMENTATION, no cap at all.
       The governance page, the Evidence Register's content, the changelog, and
       everything under docs/. These are read once, slowly, by someone who came
       looking for the exact claim; a cap there would buy nothing and would
       cost the precision the pages exist for. This file never reads them, so
       it can never quietly start policing them. Unchanged on 2026-09-06.

   So the three numbers are now 6 / 8 / reference.

   WHAT THE TIGHTENING DID NOT DO, because this is the objection it has to
   answer. It did not delete precision. The field's own vocabulary still stands
   where it is a term of art: "chronic homelessness", "coordinated entry" and
   "24 CFR 578.3" are not paraphrased anywhere, on any tier. Names are filtered
   before scoring (see below), and a term of art that has to stay on a worker
   surface is carried by a glossary entry, which is why the tightening EXTENDED
   glossary coverage rather than removing words from the page. What came down
   was sentence length and ordinary-word choice: 26-word sentences became two,
   "reconciling them resolves this" became "sorting that out resolves this",
   and every reassurance, boundary sentence, honest option and emergency
   instruction was carried across word for word in meaning.

   Why lower at all, when the old numbers already passed. Because grade 8 is
   the reading level of the median American adult, not the floor of it, and
   both of these surfaces are read under pressure: tier 1 by someone in a
   housing crisis, tier 2 by a worker on their fortieth assessment of the week.
   A gate set at the median passes text that half the readers cannot use.

   TIER 1: THE CLIENT SIDE IS WRITTEN FOR A 12-YEAR-OLD.

   The owner standard, stated on 2026-08-27: "especially for the client side of
   the assessment, even the sample card things should be easy enough that a 12
   year old could fill it out." A 12-year-old reads at roughly a 6th to 7th
   grade level. Until 2026-09-06 this file allowed grade 8.0, a full grade and
   a half of tolerance above that, and the tolerance is what the corpus drifted
   into: twenty client strings sat between 6.0 and 8.0. The threshold is now
   the standard itself, grade 6.0, with no tolerance to drift into.

   Why a gate and not a review pass. Reading level is invisible one sentence at
   a time: every individual sentence looks fine to the person who wrote it, and
   the drift is always upward, because precision is easier to add than to
   remove. The same failure already happened here with em-dashes (89 of them on
   this repo before an absolute rule was mechanised) and with stale counts on
   the landing page. So the rule is arithmetic, and the string set is
   ENUMERATED FROM ITS SOURCES rather than listed here: a new question, a new
   voice variant, a new paragraph on the participant card or a new bullet in
   the landing page's participant block is scored the day it is written,
   without anyone remembering this file exists.

   WHAT IS IN SCOPE. Everything a person being assessed reads:
     (a) every instrument item string in every voice variant (the question, the
         proxy question, all three help texts, both range hints, and the minor
         and housed variants of each), read from core.json;
     (b) the client-view strings in apps/web/src/app.ts: the participant card
         with its zones and steps, the decline reassurance, the intro screen,
         the safety stop, the diversion offer and its stop screen, and every
         string the results page shows only in client view;
     (c) the four sample personas' banner paragraphs, which are the first
         GEAR prose most people ever read (owner: "even the sample card
         things");
     (d) the participant block on the landing page ("Are you taking a GEAR
         assessment?");
     (e) THE REGISTER'S MUST-READ SURFACE (v0.94.0). Owner: "I feel like the
         register is too wordy. Think about a tired, burnt out social worker
         that reads a 6th grade level and needs to easily process things.
         That's what the register should think about. Not necessarily someone
         with a masters that can easily digest and figure this out."

         She is not the person being assessed, so this is not tier 1 by the
         old definition, and it is tier 1 anyway: the surface is read under
         more pressure than the assessment is, by somebody at the end of a
         shift with two minutes and one opinion, and a gate set for a worker
         at a desk passes text she will not read. Three pieces of it, and only
         these three: the page opening and the folded "How this works" section
         in register.html, the card-grammar copy in register.js (the wording
         pair, what happened, the one reason each way, what a vote does, the
         reopened line, the buttons, the comment control, the drawer's own
         label), and the plain fields of the real rows, read from a fixture
         because they live in D1 and this repo would otherwise never score a
         word of them.

   WHAT IS OUT OF TIER 1'S SCOPE. The worker view, the action sheet, the
   landing page outside the participant block, the rest of the register page
   and the questions page introduction: those are tier 2 and are gated lower
   down this file at grade 8. The long analysis under the register's one
   drawer is tier 2 on purpose and stays there: it is the argument a reviewer
   came to disagree with in detail, it is one tap below the short form, and
   holding a 415-word case to grade 6 would cost the precision that is the
   only reason anybody can argue with it. The governance page, the Evidence
   Register and the changelog are tier 3 and are not read here at all.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, checkEasyReadParity, localizeItem, type InstrumentSpec, type Item } from "@heat/instrument-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
const landing = readFileSync(new URL("../../../apps/web/index.html", import.meta.url), "utf8");
const glossarySource = readFileSync(new URL("../../../apps/web/glossary.js", import.meta.url), "utf8");
/* Tier 2 sources. The register page is half static HTML and half copy rendered
   by register.js, so both halves are read; the questions page is GENERATED, so
   its generator is read rather than its output (see "Generated pages: change
   the GENERATOR" in the network brief: the committed HTML is a build artifact
   and scoring it would let a stale artifact pass a fresh gate). */
const registerHtml = readFileSync(new URL("../../../apps/web/register.html", import.meta.url), "utf8");
const registerJs = readFileSync(new URL("../../../apps/web/register.js", import.meta.url), "utf8");
const questionsGen = readFileSync(new URL("../../../tools/build-questions.mjs", import.meta.url), "utf8");
/* The plain half of every register row, as shipped. These sentences live in
   the register service's database and are written by hand, one pair per proposal; this site
   renders them and builds none of them, so without this fixture the gate
   would hold the page around them to grade 6 and never read a word of the
   text that fills it. See the note inside the file for what keeps the copy
   honest. */
const registerFixture = JSON.parse(
  readFileSync(new URL("../fixtures/register-plain.json", import.meta.url), "utf8")
) as { items: Record<string, string | number | null>[] };

/* ---------------------------------------------------------------------------
   THE FORMULA

   Flesch-Kincaid Grade Level, the standard form:

       0.39 * (words / sentences) + 11.8 * (syllables / words) - 15.59

   It is used because it is the one readability formula the federal plain
   language guidance and most state health-literacy standards already name, so
   a number produced here means the same thing to a reviewer outside this
   project. It is scored PER STRING, not over the whole corpus: a person reads
   one screen, and an average would let a long, hard paragraph hide behind
   twenty short ones.

   Its known limits, stated rather than hidden:
     - It measures word length and sentence length, nothing else. It cannot see
       whether a word is FAMILIAR: "documentation" scores like "conversation".
       So passing this gate is a floor, not a certificate.
     - It rewards splitting one long sentence into two short ones, which really
       is easier to read, but it also rewards choppiness. The
       average-sentence-length check below is the counterweight in one
       direction; a human reading the result is the counterweight in the other.
     - Syllable counting is a heuristic (see syllablesIn). It undercounts
       "-tion" style endings and some diphthongs by roughly one syllable in
       twenty words, which pushes scores DOWN. The threshold is set with that
       bias known: a string that fails here would fail a hand count too. The
       bias also cuts the right way for a tightening, because it means the
       6.0 gate is if anything generous rather than pedantic.
--------------------------------------------------------------------------- */
const MAX_GRADE = 6.0;

/** A second, independent check on the same string. Flesch-Kincaid trades one
    long word against one short sentence, so a string can hold a 34-word
    sentence and still pass on short words. Plain-language guidance puts the
    ceiling for public-facing text between 15 and 20 words per sentence. This
    was set at the TOP of that band (20) until 2026-09-06 and is now near the
    bottom of it (16), which is the same move as the grade cap and made for the
    same reason. It is applied to the AVERAGE, so one longer sentence among
    several short ones is still allowed. */
const MAX_AVG_SENTENCE_WORDS = 16;

/** Fragments are not prose and Flesch-Kincaid is meaningless on them: a
    four-word range hint ("This asks about the past 3 years") has no sentence
    structure to measure, and a single polysyllabic word would swing its score
    by four grades. Strings under this many words are collected and counted but
    not scored, and the count is asserted below so the floor cannot quietly
    swallow the corpus. */
const MIN_WORDS_TO_SCORE = 6;

/* ---------------------------------------------------------------------------
   NAMES: what is filtered before scoring, and why.

   A name is not vocabulary. "HUD", "Narcan" and "Permanent Supportive Housing"
   are labels for one thing each; a reader either knows the label or taps it in
   the glossary, and their syllable count says nothing about whether the
   sentence around them is plain. Scoring them would punish the page for naming
   a program correctly, which is the one thing it must not stop doing.

   So a NAME is replaced with a single one-syllable placeholder before scoring.
   The rule for what counts as a name is mechanical and narrow:

     1. Any term defined in the shipped glossary (apps/web/glossary.js, read
        here rather than copied), matched ONLY where it appears capitalised or
        in full caps, as a name is written. This is the important half of the
        rule: "Permanent Supportive Housing" is filtered, "emergency shelter"
        in lower case is NOT, because a 12-year-old has to read the ordinary
        words in the ordinary sentence. Filtering every glossary key in every
        casing would have deleted most of the reading load from the corpus.
     2. The short explicit list below: proper nouns and emergency numbers that
        have no glossary entry. Each is a name, and nothing else goes here.

   Everything else is scored as written, including "assessment", "homelessness"
   and "documentation", which are the words that actually cost the reader.
--------------------------------------------------------------------------- */
const PROPER_NOUNS = [
  "GEAR", "HEAT", "Gaither Entry Assessment Record", "Narcan", "Social Security", "United States", "McKinney-Vento",
  "Medicaid", "Federal", "911", "988", "211",
  // Legal citations, printed as a unit and glossed on the page.
  "24 CFR 578.3", "Federal Register volume 80, page 75791", "Federal Register",
  /* The spelled-out form of an acronym the glossary defines. Added 2026-08-28
     with tier 2, which reads the glossary's own definitions, and every one of
     those begins by writing the name out: "Homeless Management Information
     System" is the same name as "HMIS" and is filtered for the same reason the
     acronym is. Without this the gate scores a program's legal name as if it
     were the writing, and the only way to pass would be to stop naming the
     program correctly, which is the one thing an entry defining it must not
     do. Each entry here is a name and nothing else. */
  "Homeless Management Information System", "Supportive Services for Veteran Families",
  "HUD-Veterans Affairs Supportive Housing", "Health Care for Homeless Veterans",
  "Supplemental Nutrition Assistance Program", "SSI/SSDI Outreach, Access, and Recovery",
  "Youth Homelessness Demonstration Program", "Violence Against Women Act",
  "Code of Federal Regulations", "Grant and Per Diem", "Continuum of Care",
  "Rapid Re-Housing", "Transitional Housing", "Victim service provider",
  "Emotional support animal", "U.S. Department of Housing and Urban Development",
  /* The Spanish forms of three names already on this list. filterNames is what
     measureEs calls too, so a name that is filtered in English and scored in
     Spanish would mean the Spanish gate punishes a translator for naming the
     United States military correctly, which is the one thing the rule above
     exists to stop. Added 2026-09-06 with the Spanish Easy Read layer, and
     only for names the list already carries in English. */
  "Estados Unidos", "Seguro Social", "Guardia Nacional"
];

/** Glossary keys, read from the file the browser loads. */
function glossaryTerms(): string[] {
  const start = glossarySource.indexOf("var TERMS = {");
  expect(start, "TERMS not found in glossary.js").toBeGreaterThan(-1);
  const block = glossarySource.slice(start, glossarySource.indexOf("\n  };", start));
  return [...block.matchAll(/^\s*"([^"]+)":/gm)].map((m) => m[1]!);
}

/** Title Case and UPPER CASE spellings of a term, longest first. */
function nameForms(term: string): string[] {
  const title = term.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  const upper = term.toUpperCase();
  return [...new Set([title, upper])];
}

const NAME_FORMS: string[] = [
  ...PROPER_NOUNS,
  ...glossaryTerms().flatMap(nameForms)
].sort((a, b) => b.length - a.length);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One-syllable, one-word stand-in for a name. */
const NAME_PLACEHOLDER = "term";

function filterNames(s: string): string {
  let out = s;
  for (const form of NAME_FORMS) {
    // Case SENSITIVE, whole word. \b does not fit terms containing "." or "-",
    // so the boundaries are written out.
    out = out.replace(
      new RegExp(`(^|[^A-Za-z0-9-])${escapeRe(form)}(?![A-Za-z0-9-])`, "g"),
      `$1${NAME_PLACEHOLDER}`
    );
  }
  return out;
}

/* ---------------------------------------------------------------------------
   COUNTING
--------------------------------------------------------------------------- */

/** Sentence split. Terminal punctuation followed by whitespace and something
    that starts a sentence. A period inside a number ("578.3") or an
    abbreviation is not followed by a space, so it never splits. */
function sentencesIn(s: string): string[] {
  return s
    .split(/(?<=[.!?])["'”’)]?\s+(?=[A-Z0-9“"(])/)
    .map((t) => t.trim())
    .filter((t) => /[A-Za-z0-9]/.test(t));
}

function wordsIn(s: string): string[] {
  return s
    .replace(/[‘’]/g, "'")
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, ""))
    .filter((w) => /[A-Za-z0-9]/.test(w));
}

/** Syllable heuristic. Vowel groups, minus a silent final "e" or "ed", plus one
    for the "-tion"/"-ious" endings the vowel-group rule merges into one.

    Limits, in the open. It undercounts words where two written vowels are two
    spoken beats ("si-tu-a-tion" scores 3, "co-or-di-nat-ed" scores 3 because
    the "-ed" strip is blind to what precedes it). It overcounts the handful
    where two vowels are one beat ("bureau"). Digits are read one at a time,
    so "911" is three beats, which is what a person does with an emergency
    number, but "36" is two where a reader says "thir-ty-six" in three. The
    "-tion" ending is right by accident and deliberately left alone: the
    vowel-group rule sees "io" as one group, and "tion" is one spoken beat.
    The net bias is DOWNWARD, which is the direction that matters: a string
    that fails this gate would fail a hand count too. */
function syllablesIn(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!w) return 0;
  if (/^[0-9]+$/.test(w)) return w.length;
  const stem = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  const groups = stem.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 0);
}

interface Measured {
  words: number;
  sentences: number;
  syllables: number;
  grade: number;
  avgSentenceWords: number;
  longestSentenceWords: number;
}

function measure(raw: string): Measured {
  /* Sentences are found in the RAW string and names filtered inside each one.
     Doing it the other way round breaks the sentence splitter: replacing
     "GEAR" at the head of a sentence with a lower-case placeholder hides the
     capital the splitter looks for, and a two-sentence paragraph is then
     measured as one 51-word sentence. */
  const sentences = sentencesIn(raw).map(filterNames);
  const s = filterNames(raw);
  const words = wordsIn(s);
  const syllables = words.reduce((n, w) => n + syllablesIn(w), 0);
  const nS = Math.max(1, sentences.length);
  const nW = Math.max(1, words.length);
  const grade = 0.39 * (nW / nS) + 11.8 * (syllables / nW) - 15.59;
  const perSentence = sentences.map((t) => wordsIn(t).length);
  return {
    words: words.length,
    sentences: sentences.length,
    syllables,
    grade: Math.round(grade * 100) / 100,
    avgSentenceWords: Math.round((nW / nS) * 10) / 10,
    longestSentenceWords: perSentence.length ? Math.max(...perSentence) : nW
  };
}

/* ---------------------------------------------------------------------------
   THE STRING SET, ENUMERATED FROM ITS SOURCES
--------------------------------------------------------------------------- */
interface Str { key: string; text: string }

/* (a) The instrument, every field a person can be shown, in every variant. */
const ITEM_FIELDS = [
  "wording", "wordingProxy", "helpText", "helpTextProxy", "helpTextSelf",
  "rangeHint", "rangeHintProxy"
] as const;

function instrumentStrings(): Str[] {
  const out: Str[] = [];
  const items: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
  for (const item of items) {
    const rec = item as unknown as Record<string, unknown>;
    for (const f of ITEM_FIELDS) {
      const v = rec[f];
      if (typeof v === "string") out.push({ key: `core.json ${item.id}.${f}`, text: v });
    }
    /* NAMED ANSWERS, in both voices (2026-08-28, the honest-answer sweep).
       These are the only answer labels this gate reads, and the reason is the
       formula rather than the surface: a named answer is a SENTENCE the person
       reads as a statement about their own life ("I have never had a permanent
       place"), so Flesch-Kincaid means something on it. An option label is a
       noun phrase with no verb, where the formula measures nothing but
       syllables: scored, "An emergency shelter or transitional housing
       program" comes out at grade 14.1 and "A hospital, jail, or treatment
       facility" at 10.3, and neither is hard reading for a 12-year-old. Adding
       them would buy two false failures and would push the unscorable
       fragments past half the corpus, which is the ratio the guard below
       exists to protect. Recorded as IR-24 rather than silently skipped. */
    for (const na of item.namedAnswers ?? []) {
      out.push({ key: `core.json ${item.id}.namedAnswer[${na.value}].label`, text: na.label });
      out.push({ key: `core.json ${item.id}.namedAnswer[${na.value}].labelProxy`, text: na.labelProxy });
    }
    for (const variant of ["minorVariant", "housedVariant"] as const) {
      const v = rec[variant] as Record<string, unknown> | undefined;
      if (!v) continue;
      for (const f of ITEM_FIELDS) {
        const t = v[f];
        if (typeof t === "string") out.push({ key: `core.json ${item.id}.${variant}.${f}`, text: t });
      }
    }
  }
  return out;
}

/* (b) apps/web/src/app.ts, by region.

   Same technique as landing.test.ts and voice.test.ts: the reference UI's copy
   is read out of its source as text. Each region below is a function or a
   const in app.ts, named by a marker that must be found (a rename fails the
   guard test rather than silently dropping its strings), and every string
   literal inside it is collected. New copy added to any of these functions is
   scored the moment it is written. */
const APP_REGIONS: { name: string; marker: string }[] = [
  // The screen before the first question. In self-administered mode this is
  // the first thing a person reads about GEAR at all.
  { name: "intro screen", marker: "function showIntro(" },
  // The two full-screen interrupts, and the closing screen after one of them.
  { name: "safety stop", marker: "function showSafetyStop(" },
  { name: "diversion offer", marker: "function showDiversionOffer(" },
  { name: "diversion stop", marker: "function showDiversionStop(" },
  // The page written to the person: card, zones, mode line, steps.
  { name: "client steps", marker: "function clientSteps(" },
  { name: "participant card", marker: "function buildParticipantCard(" },
  // The reassurance that rides every declined answer.
  { name: "decline reassurance", marker: "function declineReassurance(" },
  /* The one-answer-away prompt on check-your-answers (0.28.0-pilot). The
     review screen is read by the person in self-administered mode, so its one
     piece of NEW prose is tier 1 like every other sentence written to them.
     Two regions because the sentence and the plain names of the answers it
     can name are written apart: the leads and the reassurance live in the
     function, the item names in the table above it, and both are read to the
     person as one line. */
  { name: "chronicity gap prompt", marker: "function chronicityGapClientLines(" },
  { name: "chronicity gap item names", marker: "const GAP_ITEM_NAMES" },
  /* The mode names printed on the participant card's mode line. All three are
     two-word fragments below MIN_WORDS_TO_SCORE, so they are collected and not
     scored; the sentence they appear inside is a template literal in
     buildParticipantCard and IS scored. The region is named anyway so that
     renaming these labels into sentences cannot escape the gate. */
  { name: "mode line labels", marker: "const MODE_LABELS" },
  /* PROXY MODE, 2026-09-04. Three new surfaces, all read by a person or by
     somebody answering on a person's behalf, so all three are tier 1:
     - the neutral safety handoff, which is the screen most likely to be read
       over somebody's shoulder and therefore the one that most has to be
       plain;
     - the whole preparation-only result page, which is the only page a proxy
       session ever produces;
     - the two closed lists on the intro screen. Every option is a fragment
       below MIN_WORDS_TO_SCORE and so is collected and not scored, exactly
       like MODE_LABELS above; the region is named so that rewriting one of
       them into a sentence cannot escape the gate. */
  { name: "proxy safety handoff", marker: "function showProxyDvHandoff(" },
  { name: "preparation result", marker: "function renderPreparationResult(" },
  { name: "proxy relationship list", marker: "const PROXY_RELATIONSHIPS" },
  { name: "proxy basis list", marker: "const PROXY_BASES" },
  /* THE START OVER CONFIRMATION (v0.88.1). Read by whoever is holding the
     device in every mode, including a person answering for themselves, and it
     is the one screen in the product where somebody is being asked to decide
     whether to throw their own work away. Tier 1 like every other sentence
     written to a person. */
  { name: "start over confirmation", marker: "function startOverConfirmCard(" },
  { name: "start over control", marker: "function startOverButton(" },
  /* What a screen reader hears when either confirmation arrives. Announcements
     joined this corpus in v0.68.0 for the reason that applies here too: the
     focus move says the heading and nothing else, so this sentence is the only
     one carrying the news, and a sentence a person hears is a sentence a person
     reads. */
  { name: "confirmation announcement", marker: "function confirmAnnouncement(" },
  /* THE LINE UNDER A QUESTION WHOSE ANSWER LIST IS SHORTER HERE (v0.98.0,
     register item 17). Read by whoever is answering, in every mode, so tier 1
     in both of its forms, the standard one and the simpler-words one. */
  { name: "hidden answer guidance", marker: "function hiddenOptionGuidance(" }
];

/** The body of a function or object literal, from its marker. Strings,
    template literals and comments are skipped, so a brace inside any of them
    cannot end the block early. */
function bodyAfter(marker: string): string {
  const at = appSource.indexOf(marker);
  expect(at, `${marker} not found in app.ts`).toBeGreaterThan(-1);
  let i = appSource.indexOf("{", at);
  const start = i;
  let depth = 0;
  for (; i < appSource.length; i++) {
    const c = appSource[i]!;
    const next = appSource[i + 1];
    if (c === "/" && next === "/") { i = appSource.indexOf("\n", i); continue; }
    if (c === "/" && next === "*") { i = appSource.indexOf("*/", i) + 1; continue; }
    if (c === '"' || c === "'" || c === "`") { i = endOfString(appSource, i); continue; }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) return appSource.slice(start, i + 1); }
  }
  throw new Error(`unbalanced block for ${marker}`);
}

/** Index of the closing quote of the string that opens at `open`. Template
    literals may contain ${ ... } holding further strings, so they nest. */
function endOfString(src: string, open: number): number {
  const q = src[open]!;
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i]!;
    if (c === "\\") { i += 1; continue; }
    if (q === "`" && c === "$" && src[i + 1] === "{") {
      let depth = 1;
      i += 2;
      for (; i < src.length && depth > 0; i++) {
        const d = src[i]!;
        if (d === '"' || d === "'" || d === "`") { i = endOfString(src, i); continue; }
        if (d === "{") depth += 1;
        else if (d === "}") depth -= 1;
      }
      i -= 1;
      continue;
    }
    if (c === q) return i;
  }
  throw new Error("unterminated string in app.ts");
}

/** Every string literal in a slice of source, with template interpolations
    replaced by a one-syllable placeholder: `${payload.reassessment.staleAfter}`
    is a date at runtime, not prose, and the prose around it is what this gate
    is for. Nested literals inside the interpolation are collected separately by
    the same scan, so nothing is lost by flattening. */
interface Literal { text: string; start: number; end: number }

function scanLiterals(src: string): Literal[] {
  const out: Literal[] = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    const next = src[i + 1];
    if (c === "/" && next === "/") { i = src.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "/" && next === "*") { i = src.indexOf("*/", i) + 1; continue; }
    if (c !== '"' && c !== "'" && c !== "`") continue;
    const end = endOfString(src, i);
    const body = src.slice(i + 1, end);
    out.push({
      start: i,
      end,
      text: body
        .replace(/\$\{[\s\S]*?\}/g, " it ")
        .replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
        .replace(/\\n/g, " ")
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'")
        .replace(/\s+/g, " ")
        .trim()
    });
    i = end;
  }
  return out;
}

function literalsIn(src: string): string[] {
  return scanLiterals(src).map((l) => l.text);
}

/** The same scan, but literals joined by nothing except `+` and whitespace are
    read as the ONE sentence they are at runtime. register.js and the questions
    generator both build their paragraphs by concatenating six or seven source
    lines; scored separately those are six passing fragments and one unscored
    paragraph, which is exactly the hiding place this gate exists to close. */
function joinedLiteralsIn(src: string): string[] {
  const lits = scanLiterals(src);
  const out: string[] = [];
  let buf: string | null = null;
  for (let i = 0; i < lits.length; i++) {
    const cur = lits[i]!;
    buf = buf === null ? cur.text : `${buf} ${cur.text}`.replace(/\s+/g, " ").trim();
    const nxt = lits[i + 1];
    const between = nxt ? src.slice(cur.end + 1, nxt.start) : "";
    if (nxt && /^\s*\+\s*$/.test(between)) continue;
    out.push(buf);
    buf = null;
  }
  return out;
}

/** Class lists, icon keys, element names and href fragments are string
    literals too. Prose is what has spaces, letters and no markup or URL in it;
    anything shorter than MIN_WORDS_TO_SCORE is dropped later anyway, which
    removes every class list in the file. */
function looksLikeProse(s: string): boolean {
  if (!/[a-z]/.test(s)) return false;
  if (!/\s/.test(s)) return false;
  if (/https?:|<[a-z/]|[a-z]\(\)|^#|\{|\}/.test(s)) return false;
  return true;
}

function appRegionStrings(): Str[] {
  const out: Str[] = [];
  for (const r of APP_REGIONS) {
    for (const s of literalsIn(bodyAfter(r.marker))) {
      if (looksLikeProse(s)) out.push({ key: `app.ts ${r.name}`, text: s });
    }
  }
  return out;
}

/* Client-view strings elsewhere on the results page. showResults() writes both
   documents, and the client's half is marked in exactly two shapes:

     if (v === "client") { ... }        a block of client-only nodes
     v === "client" ? "..." : "..."     a client sentence and a worker one

   Both are read here. The guard test below asserts that EVERY occurrence of
   `v === "client"` in app.ts matches one of the two shapes, so a third shape
   cannot appear and quietly ship unscored client copy. */
const CLIENT_BLOCK = /if \(v === "client"\) \{/g;
const CLIENT_TERNARY = /v === "client"\s*(?:\r?\n\s*)?\?\s*/g;

function clientBranchStrings(): { strings: Str[]; handled: number; occurrences: number } {
  const strings: Str[] = [];
  let handled = 0;
  for (const m of appSource.matchAll(CLIENT_BLOCK)) {
    handled += 1;
    const open = appSource.indexOf("{", m.index!);
    let depth = 0;
    let i = open;
    for (; i < appSource.length; i++) {
      const c = appSource[i]!;
      const next = appSource[i + 1];
      if (c === "/" && next === "/") { i = appSource.indexOf("\n", i); continue; }
      if (c === "/" && next === "*") { i = appSource.indexOf("*/", i) + 1; continue; }
      if (c === '"' || c === "'" || c === "`") { i = endOfString(appSource, i); continue; }
      if (c === "{") depth += 1;
      else if (c === "}") { depth -= 1; if (depth === 0) break; }
    }
    for (const s of literalsIn(appSource.slice(open, i + 1))) {
      if (looksLikeProse(s)) strings.push({ key: "app.ts results, client-only block", text: s });
    }
  }
  for (const m of appSource.matchAll(CLIENT_TERNARY)) {
    const at = m.index! + m[0].length;
    const q = appSource[at];
    let branch: string;
    if (q === '"' || q === "`" || q === "'") {
      branch = appSource.slice(at, endOfString(appSource, at) + 1);
    } else if (appSource.startsWith("ti`", at)) {
      /* A client branch behind the i18n accessor (IR-15). The sentence is
         still a literal in this file, which is the whole point of keying the
         table on the English text: only the shape around it moved. Both
         wrappers are read here, and the counter still moves only when the
         branch is really read, so the guard stays a guard. */
      branch = appSource.slice(at, endOfString(appSource, at + 2) + 1);
    } else if (appSource.startsWith("t(", at)) {
      let depth = 0;
      let i = at + 1;
      for (; i < appSource.length; i++) {
        const c = appSource[i]!;
        if (c === '"' || c === "'" || c === "`") { i = endOfString(appSource, i); continue; }
        if (c === "(") depth += 1;
        else if (c === ")") { depth -= 1; if (depth === 0) break; }
      }
      branch = appSource.slice(at, i + 1);
    } else if (q === "(") {
      /* A PARENTHESISED client branch: `v === "client" ? ( ... ) : ( ... )`.
         Everything inside the parens is the client's, nested ternary included,
         so the whole group is read.

         Found 2026-08-28 while building tier 2. Until then this shape counted
         itself as handled and then skipped its own strings, so the guard test
         below could not see it, and four client sentences (the victim-services
         routing paragraphs) shipped unscored. The counter now moves only when
         the branch is really read, which is what makes the guard a guard. */
      let depth = 0;
      let i = at;
      for (; i < appSource.length; i++) {
        const c = appSource[i]!;
        if (c === '"' || c === "'" || c === "`") { i = endOfString(appSource, i); continue; }
        if (c === "(") depth += 1;
        else if (c === ")") { depth -= 1; if (depth === 0) break; }
      }
      branch = appSource.slice(at, i + 1);
    } else {
      continue;
    }
    handled += 1;
    for (const s of literalsIn(branch)) {
      if (looksLikeProse(s)) strings.push({ key: "app.ts results, client branch", text: s });
    }
  }
  const occurrences = [...appSource.matchAll(/v === "client"/g)].length;
  return { strings, handled, occurrences };
}

/* (c) The four sample personas' banner paragraphs. */
function personaBanners(): Str[] {
  const start = appSource.indexOf("const SAMPLE_PERSONAS: SamplePersona[] = [");
  expect(start, "SAMPLE_PERSONAS not found in app.ts").toBeGreaterThan(-1);
  const block = appSource.slice(start, appSource.indexOf("\n];", start));
  const ids = [...block.matchAll(/^ {4}id: "([a-z_]+)",$/gm)].map((m) => m[1]!);
  const banners = [...block.matchAll(/^ {4}banner: "((?:[^"\\]|\\.)*)",$/gm)].map((m) => m[1]!);
  expect(banners.length, "a persona banner is written in a shape this gate cannot read")
    .toBe(ids.length);
  return banners.map((b, i) => ({
    key: `app.ts sample banner (${ids[i]})`,
    text: b.replace(/\\"/g, '"').replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
  }));
}

/* (d) The landing page's participant block. Everything inside the one card
   whose heading asks the reader whether they are taking an assessment.

   SPANISH INSIDE IT IS NOT SCORED HERE (v0.73.0). One bullet in this block is
   bilingual: the language bullet says, in English and then in Spanish, that
   the assessment and the participant page are in Spanish and that the
   translation is a draft. That is the one sentence in this block whose reader
   may not read English at all, so English is where it would be useless. A
   Spanish sentence measured by Flesch-Kincaid is a number about the wrong
   language, so the lang="es" spans are lifted OUT before the English string is
   scored and are handed to the Spanish gate lower down this file, which scores
   them with Fernandez-Huerta like every other Spanish sentence that ships. */
const ES_SPAN = /<span[^>]*\blang="es"[^>]*>([\s\S]*?)<\/span>/g;

/* v0.104.0: the participant card became the first of the home page's four
   doors, the one for a person who needs help with housing. It is still the one
   block on the page written to the person answering, so it is still read here,
   at tier 1. A door is a card of one heading and two short lines; it ends at
   its own closing </div>, since nothing inside it is a <div>. */
function landingParticipantBlock(): string {
  const open = landing.indexOf('<div class="card door door--person">');
  expect(open, "the person's door is not on the landing page").toBeGreaterThan(-1);
  return landing.slice(open, landing.indexOf("</div>", open));
}

const flattenHtml = (raw: string): string => raw
  .replace(/<[^>]*>/g, " ")
  .replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&mdash;/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function landingParticipantStrings(): Str[] {
  const block = landingParticipantBlock();
  const out: Str[] = [];
  for (const m of block.matchAll(/<(h2|h3|li|p)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = flattenHtml(m[2]!.replace(ES_SPAN, " "));
    if (text) out.push({ key: "index.html participant block", text });
  }
  return out;
}

/** The Spanish lifted out above, for the Spanish gate to score. */
function landingParticipantEsStrings(): Str[] {
  return [...landingParticipantBlock().matchAll(ES_SPAN)]
    .map((m) => ({ key: "index.html participant block (es)", text: flattenHtml(m[1]!) }));
}

/* ---------------------------------------------------------------------------
   (e) THE REGISTER'S MUST-READ SURFACE (v0.94.0).

   Three extractors, one for each place the copy lives, because the copy lives
   in three places and a gate that read two of them would be a gate with a
   hole exactly where the next sentence gets written.
--------------------------------------------------------------------------- */

/** bodyAfter, for a source other than app.ts. Same brace walk, same skipping
    of strings and comments, so a brace inside a quoted `<div class="{">` or a
    comment cannot end a region early. */
function bodyIn(src: string, marker: string, where: string): string {
  const at = src.indexOf(marker);
  expect(at, `${marker} not found in ${where}`).toBeGreaterThan(-1);
  let i = src.indexOf("{", at);
  const start = i;
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i]!;
    const next = src[i + 1];
    if (c === "/" && next === "/") { i = src.indexOf("\n", i); continue; }
    if (c === "/" && next === "*") { i = src.indexOf("*/", i) + 1; continue; }
    if (c === '"' || c === "'" || c === "`") { i = endOfString(src, i); continue; }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error(`unbalanced block for ${marker} in ${where}`);
}

/** A slice of a file between two markers, both of which must be there. A
    missing marker fails loudly rather than silently returning nothing, which
    is how a renamed block stops being scored and nobody finds out. */
function sliceOf(src: string, from: string, to: string, where: string): string {
  const a = src.indexOf(from);
  expect(a, `${from} not found in ${where}`).toBeGreaterThan(-1);
  const b = src.indexOf(to, a + from.length);
  expect(b, `${to} not found after ${from} in ${where}`).toBeGreaterThan(-1);
  return src.slice(a, b);
}

/* The two static blocks a reader meets: what the page is, above the list, and
   how it works, folded below it. Everything between them is rendered by
   register.js and is read by the next extractor. */
function registerPageStrings(): Str[] {
  return [
    ...htmlProse(
      sliceOf(registerHtml, '<div id="rgIntro">', "<!-- register-communities:start -->", "register.html"),
      "register.html opening"
    ),
    ...htmlProse(
      sliceOf(registerHtml, '<div id="rgAbout"', "</main>", "register.html"),
      "register.html how it works"
    )
  ];
}

/* THE CARD GRAMMAR, region by region. Named function bodies rather than the
   whole file, for the reason APP_REGIONS gives: a rename fails the guard test
   below instead of quietly dropping a region's copy out of the gate. The long
   analysis is deliberately NOT here. It is rendered by analysisBody(), it is
   tier 2, and it is one tap below the card. */
const REGISTER_CARD_REGIONS: { name: string; marker: string }[] = [
  { name: "status chip", marker: "function statusChip(" },
  { name: "scope label", marker: "function scopeLabel(" },
  { name: "wording pair", marker: "function wordingPair(" },
  { name: "one reason each way", marker: "function plainCase(" },
  { name: "what happened", marker: "function plainContext(" },
  { name: "what a vote does", marker: "function voteMeaning(" },
  { name: "reopened line", marker: "function reopenedLine(" },
  { name: "vote buttons", marker: "function voteBar(" },
  { name: "comment control", marker: "function commentLink(" },
  { name: "the one drawer", marker: "function argumentDrawer(" }
];

function registerCardStrings(): Str[] {
  const out: Str[] = [];
  for (const r of REGISTER_CARD_REGIONS) {
    for (const raw of joinedLiteralsIn(bodyIn(registerJs, r.marker, "register.js"))) {
      const text = stripTags(raw);
      if (!text || text.includes('="')) continue;
      if (!looksLikeProse(text)) continue;
      out.push({ key: `register.js ${r.name}`, text });
    }
  }
  return out;
}

/* The words in the database. The fixture is a copy of what production serves;
   the gate on the other side (the register service's own field test
   and the daily end-to-end check) is what stops a row reaching a reader
   without them at all. */
function registerPlainFields(): Str[] {
  const out: Str[] = [];
  for (const it of registerFixture.items) {
    /* FIVE FIELDS SINCE v0.94.1, AND STILL NOT proposed_text. plain_context
       ("what happened") and plain_vote ("your vote") are new copy written for
       the same reader as the other three and are scored with them: they are
       the two sentences on the card that say why the proposal exists and what
       a yes does, and text written at grade 10 in either of them would undo
       the rewrite that put them there. proposed_text stays out, for the same
       reason current_text is out: both are QUOTATIONS of
       a question's wording, shown between quotation marks under "Now it says"
       and "It would say". They are the instrument's sentences, and the
       instrument's sentences are gated where they live, by the core.json half
       of this same tier. Scoring them here would hold the register
       responsible for the reading level of a question it is quoting, and the
       only way to pass would be to misquote it. */
    for (const f of ["plain_title", "plain_for", "plain_against",
                     "plain_context", "plain_vote"] as const) {
      const text = String(it[f] ?? "").trim();
      if (text) out.push({ key: `register row ${it.id} ${f}`, text });
    }
  }
  return out;
}

const branches = clientBranchStrings();
const ALL: Str[] = [
  ...instrumentStrings(),
  ...appRegionStrings(),
  ...branches.strings,
  ...personaBanners(),
  ...landingParticipantStrings(),
  ...registerPageStrings(),
  ...registerCardStrings(),
  ...registerPlainFields()
];

/* ---------------------------------------------------------------------------
   EXEMPTIONS

   A named list, keyed by the exact string, each carrying the reason it is
   allowed above the threshold. There is no wildcard and no per-file exemption:
   an exemption names one sentence. Every entry must still be USED (the test
   below fails on a stale one), so an exemption cannot outlive the sentence it
   was written for, and the list cannot grow quietly.

   The bar for adding one: the string is at the threshold only because of a
   legal term of art or a citation that may not be paraphrased, and splitting
   or simplifying it would change what it means or weaken a safety
   instruction. "It is hard to rewrite" is not a reason.

   THE LIST IS EMPTY, and that is the honest state as of 0.25.0-pilot rather
   than an oversight. The two candidates were the ones you would expect:
   "Permanent Supportive Housing" and the 911 / 988 sentences. Neither needs an
   exemption. The program name is filtered as a NAME (see above) wherever it is
   written as one, and the emergency sentences pass on their own once each is
   one instruction per sentence ("Do you need medical help that cannot wait?
   Dial 911 now, or get to the nearest emergency room." is grade 6.0), which is
   the better outcome anyway: the shortest possible sentence is what a person
   in an emergency can read. Keep it empty if you can.
--------------------------------------------------------------------------- */
const EXEMPT: { text: string; reason: string }[] = [
  /* Empty since v0.103.0: the badge that needed the one exemption was reworded. */
];

const exemptText = new Set(EXEMPT.map((e) => e.text));

/* ---------------------------------------------------------------------------
   THE GATE
--------------------------------------------------------------------------- */
const scored = ALL.filter((s) => wordsIn(s.text).length >= MIN_WORDS_TO_SCORE);
const fragments = ALL.filter((s) => wordsIn(s.text).length < MIN_WORDS_TO_SCORE);

function report(rows: { s: Str; m: Measured }[]): string {
  return rows
    .map(({ s, m }) => `  grade ${m.grade.toFixed(1)}  avg-sentence ${m.avgSentenceWords}  [${s.key}]\n    ${s.text}`)
    .join("\n");
}

describe("reading level: the string set is the one this gate claims to cover", () => {
  it("finds every source it names", () => {
    // A floor, not an exact count: items and paragraphs are added often. If the
    // extractor breaks, this drops to near zero rather than passing silently.
    expect(ALL.length).toBeGreaterThan(120);
    expect(instrumentStrings().length).toBeGreaterThan(80);
    expect(personaBanners().length).toBe(4);
    /* Three since v0.104.0: the door's title, its promise and its Spanish
       line. It was four bullets and a pointer line before the card became a
       door. */
    expect(landingParticipantStrings().length).toBeGreaterThan(2);
    /* The bilingual bullet, both halves. If the extractor ever stops finding
       the Spanish, the English half silently absorbs it and is scored with the
       wrong formula, which is exactly the failure this split exists to stop. */
    expect(landingParticipantEsStrings().length).toBeGreaterThan(0);
    for (const s of landingParticipantStrings()) {
      expect(s.text, "Spanish left inside an English-scored string").not.toMatch(/español|página|preguntas/i);
    }
    expect(branches.strings.length).toBeGreaterThan(5);
    /* The register's three halves (v0.94.0). Floors, so new copy is covered
       without editing a number; zero means an extractor broke. */
    expect(registerPageStrings().length).toBeGreaterThan(10);
    expect(registerCardStrings().length).toBeGreaterThan(5);
    expect(registerPlainFields().length).toBeGreaterThan(70);
  });

  it("the register fixture covers every row, with all four scored fields", () => {
    /* A fixture with a row missing is a row whose wording nothing scores. The
       count is not asserted, because rows are added; what is asserted is that
       every row IN the file is complete, and that the file is not empty.
       plain_context and plain_vote joined the list in v0.94.1: a row that
       reaches a reader without them renders a card with no situation behind
       it and no consequence attached to it, which is the defect the release
       was written to fix, and the service-side probe fails on it too. */
    expect(registerFixture.items.length).toBeGreaterThan(15);
    for (const it of registerFixture.items) {
      for (const f of ["plain_title", "plain_for", "plain_against",
                       "plain_context", "plain_vote"] as const) {
        expect(String(it[f] ?? "").trim(), `register row ${it.id} has no ${f}`).not.toBe("");
      }
    }
  });

  /* THE TWO LENGTH BUDGETS THE RULING SET (v0.94.1). Owner: more context,
     "without being more complex". Grade 6 alone does not hold that line: a
     sixty-word paragraph of short sentences passes every readability gate in
     this file and is still a paragraph on a card that was rebuilt to stop
     being paragraphs. So the budgets are their own rule and they are checked
     here, where the words are, rather than trusted to whoever writes the next
     row. */
  it("what happened stays under 35 words and what a vote does under 20", () => {
    const over: string[] = [];
    for (const it of registerFixture.items) {
      const ctx = wordsIn(String(it.plain_context ?? "")).length;
      const vote = wordsIn(String(it.plain_vote ?? "")).length;
      if (ctx > 35) over.push(`row ${it.id} plain_context is ${ctx} words`);
      if (vote > 20) over.push(`row ${it.id} plain_vote is ${vote} words`);
    }
    expect(over, `\n  ${over.join("\n  ")}\n`).toEqual([]);
  });

  it("the card grammar is read from register.js, region by region", () => {
    const keys = new Set(registerCardStrings().map((s) => s.key));
    for (const r of REGISTER_CARD_REGIONS) {
      // A region with no prose in it is allowed (a chip is two words); a
      // region that cannot be FOUND is not, and bodyIn throws on that.
      expect(() => bodyIn(registerJs, r.marker, "register.js")).not.toThrow();
    }
    expect(keys.size, "no region yielded any card copy at all").toBeGreaterThan(2);
  });

  it("reads every client branch on the results page, in both shapes", () => {
    /* If this fails, a third way of writing "client view only" has appeared in
       app.ts. Add it to clientBranchStrings rather than to this number. */
    expect(branches.handled).toBe(branches.occurrences);
  });

  it("scores the prose and skips only fragments", () => {
    expect(scored.length).toBeGreaterThan(100);
    // Fragments are range hints, mode labels and short zone lines. If this
    // ratio inverts, the word floor is swallowing real prose.
    expect(fragments.length).toBeLessThan(scored.length / 2);
  });

  it("the syllable heuristic is the one documented above", () => {
    expect(syllablesIn("housing")).toBe(2);
    expect(syllablesIn("shelter")).toBe(2);
    expect(syllablesIn("emergency")).toBe(4);
    expect(syllablesIn("documentation")).toBe(5);
    expect(syllablesIn("assessment")).toBe(3);
    expect(syllablesIn("911")).toBe(3);
    expect(syllablesIn("a")).toBe(1);
  });

  it("names are filtered only where they are written as names", () => {
    expect(filterNames("Permanent Supportive Housing costs nothing"))
      .toBe("term costs nothing");
    // Ordinary words that happen to be glossary keys stay in the sentence.
    expect(filterNames("ask about emergency shelter")).toBe("ask about emergency shelter");
    expect(filterNames("dial 911 now")).toBe("dial term now");
  });
});

describe(`reading level: no client-facing string is above grade ${MAX_GRADE.toFixed(1)}`, () => {
  it("every question, help text and voice variant", () => {
    const fails = scored
      .filter((s) => s.key.startsWith("core.json") && !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });

  it("every client-view string on the results page and its screens", () => {
    const fails = scored
      .filter((s) => s.key.startsWith("app.ts") && !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });

  it("the landing page's participant block", () => {
    const fails = scored
      .filter((s) => s.key.startsWith("index.html") && !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });

  it("the register page a reader must read: its opening, its cards, its folded section", () => {
    const fails = scored
      .filter((s) => s.key.startsWith("register.") && !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });

  it("every plain title and every one-sentence reason, as the database holds them", () => {
    /* The sentences themselves, not the page they sit in. A pair written at
       grade 10 and stored in D1 would sail past every other check in this
       repo: nothing here builds them and nothing here would ever have read
       them. */
    const fails = scored
      .filter((s) => s.key.startsWith("register row") && !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });
});

describe(`reading level: sentences average ${MAX_AVG_SENTENCE_WORDS} words or fewer`, () => {
  it("no client-facing string runs long sentences", () => {
    const fails = scored
      .filter((s) => !exemptText.has(s.text))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.avgSentenceWords > MAX_AVG_SENTENCE_WORDS)
      .sort((a, b) => b.m.avgSentenceWords - a.m.avgSentenceWords);
    expect(fails.length, `\n${report(fails)}\n`).toBe(0);
  });
});

describe("reading level: the exemption list stays honest", () => {
  it("every exemption carries a reason", () => {
    for (const e of EXEMPT) {
      expect(e.reason.length, `exemption without a real reason: "${e.text}"`).toBeGreaterThan(40);
    }
  });

  it("no exemption outlives its string", () => {
    const live = new Set(ALL.map((s) => s.text));
    expect(EXEMPT.filter((e) => !live.has(e.text)).map((e) => e.text)).toEqual([]);
  });

  it("no exemption is decorative: each one is really above a threshold", () => {
    for (const e of EXEMPT) {
      const m = measure(e.text);
      expect(
        m.grade > MAX_GRADE || m.avgSentenceWords > MAX_AVG_SENTENCE_WORDS,
        `exemption is not needed, remove it: "${e.text}"`
      ).toBe(true);
    }
  });

  it("the list stays short", () => {
    expect(EXEMPT.length).toBeLessThanOrEqual(6);
  });
});

/* ===========================================================================
   TIER 2: THE CASEWORKER SURFACES

   Owner ruling, 2026-08-28. Everything below this line is the second tier: the
   copy a CoC worker reads while using GEAR, as opposed to the copy a person
   being assessed reads (tier 1, above) or the reference pages a reviewer reads
   once (tier 3, not read by this file at all).

   The threshold was grade 12 until 2026-09-06, which is where the federal
   plain-language guidance puts "general adult professional audience". The
   owner ruling of that date brought it to grade 8, two grades above tier 1
   rather than four. What did NOT change is the reason the tier exists: this
   tier is still not asking the worker view to stop saying "chronic
   homelessness under 24 CFR 578.3". The words stay, they are filtered as
   names before scoring, and where a term of art had to stay on a surface that
   could not carry it plainly, the glossary was EXTENDED to cover it rather
   than the term removed. What came down at grade 8 was sentence length and
   ordinary-word choice.

   The SECOND check is the one that does most of the work here, and it is
   stricter in shape than tier 1's: no single sentence over 20 words (28 until
   2026-09-06), applied to the LONGEST sentence rather than the average,
   because the failure mode on a worker surface is one 40-word sentence buried
   in an otherwise brisk paragraph, and an average hides exactly that.

   The same machinery scores both tiers: same Flesch-Kincaid, same syllable
   heuristic, same name filtering, so a number here means what a number above
   means. Only the thresholds and the string set differ.

   THE STRING SET, again enumerated from its sources rather than listed:
     (e) the worker half of the results page in app.ts, region by region;
     (f) the landing page's <main>, minus the participant block that tier 1
         already scores;
     (g) the register page: its static HTML and the copy register.js renders;
     (h) the questions page's introduction and per-section audience notes, read
         from tools/build-questions.mjs because that page is generated;
     (i) the glossary's own definitions, read from apps/web/glossary.js. A
         definition written above the reading level of the page it explains is
         worse than no definition: the reader has already told you, by tapping
         it, that this was the sentence they could not read.

   Anything appearing in BOTH tiers (the client branches inside showResults,
   the participant block on the landing page) is scored once, by tier 1, at the
   stricter threshold. Tier 2 subtracts them by text.
=========================================================================== */
const MAX_GRADE_WORKER = 8.0;
const MAX_SENTENCE_WORDS_WORKER = 20;

/** The fragment floor, higher than tier 1's, and this is the one number in
    this file that had to be argued for rather than adopted.

    A worker surface is not a page of paragraphs. It is dense with things that
    are not sentences: chip labels, card titles, drawer hints, and CLAUSES that
    are assembled into a sentence at runtime (evidenceOf returns a `gap`
    that the page prints as "Answers complete: no, <gap>."). Flesch-Kincaid
    on one of those measures almost nothing but syllable count, because the
    sentence-length term contributes 0.39 per word and the syllable term 11.8
    per syllable: at six words a single four-syllable noun moves the score by
    more than four grades. "self-report basis; third-party documentation still
    needed" scores 16.3 as a standalone string and is a perfectly ordinary
    half-sentence in the line it actually appears in.

    So a fragment on this tier is anything under 14 words. That is high, and
    the honest counterweights are stated rather than hidden:
      - fragments are still COLLECTED and counted, and the guard test below
        asserts they stay a minority of the corpus, so the floor cannot quietly
        swallow the worker copy the way a per-file exemption would;
      - the 28-word sentence cap is checked on every scored string, and no
        string under 14 words can breach it, so nothing is lost there;
      - a label is read as a unit and reviewed by eye. The failure this gate
        exists to catch on a worker surface is the 40-word sentence in the
        middle of a drawer, not a four-word chip. */
const MIN_WORDS_TO_SCORE_WORKER = 14;

function stripTags(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;|&ndash;|&larr;|&rarr;/g, " ")
    .replace(/&ldquo;|&rdquo;|&quot;/g, '"')
    .replace(/&lsquo;|&rsquo;|&#39;/g, "'")
    .replace(/&lt;|&gt;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Block-level text in a slice of HTML. Headings, paragraphs, list items and
    definition bodies are the elements a reader reads as a unit; a <span> or a
    <b> inside one of them is part of its sentence, not a sentence of its own,
    so nothing recurses. */
function htmlProse(block: string, key: string): Str[] {
  const out: Str[] = [];
  const cleaned = block.replace(/<!--[\s\S]*?-->/g, " ");
  for (const m of cleaned.matchAll(/<(h1|h2|h3|h4|p|li|dd|summary)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = stripTags(m[2]!);
    if (text) out.push({ key, text });
  }
  return out;
}

/** Rendered copy inside a script that builds HTML by string concatenation.
    Markup survives the join (`'<p class="x">Text'`), so tags come off first
    and anything still carrying an attribute is markup rather than prose. */
function renderedProse(src: string, key: string): Str[] {
  const out: Str[] = [];
  for (const raw of joinedLiteralsIn(src)) {
    const text = stripTags(raw);
    if (!text || text.includes('="')) continue;
    if (!looksLikeProse(text)) continue;
    out.push({ key, text });
  }
  return out;
}

/* (e) app.ts, the worker half. Same marker technique as the tier-1 regions: a
   rename fails the guard test rather than silently dropping the region's
   strings. showResults() is listed last and is the widest of them, because the
   drawers, the disagreement cards and the appeals prose are written inline
   there rather than in builders of their own. */
const WORKER_APP_REGIONS: { name: string; marker: string }[] = [
  { name: "SBAR situation line", marker: "function situationLine(" },
  { name: "SBAR background prose", marker: "function backgroundProse(" },
  { name: "chronicity meaning", marker: "function chronicMeaning(" },
  { name: "missing information line", marker: "function missingBreakdownLine(" },
  { name: "evidence", marker: "function evidenceOf(" },
  { name: "evidence line", marker: "function evidenceLine(" },
  { name: "discuss-first reason", marker: "function discussFirstWhy(" },
  { name: "action plan", marker: "function buildActionSheet(" },
  { name: "assessment card", marker: "function buildClientCard(" },
  { name: "prioritization rows", marker: "function prioritizationRows(" },
  { name: "prioritization card", marker: "function buildPrioritizationCard(" },
  { name: "disagreement card", marker: "function buildDisagreementCard(" },
  { name: "results page", marker: "function showResults(" }
];

function workerAppStrings(): Str[] {
  const out: Str[] = [];
  for (const r of WORKER_APP_REGIONS) {
    for (const s of literalsIn(bodyAfter(r.marker))) {
      if (looksLikeProse(s)) out.push({ key: `app.ts ${r.name}`, text: s });
    }
  }
  return out;
}

/* (f) The landing page's <main>. */
function landingMainStrings(): Str[] {
  const open = landing.indexOf("<main");
  expect(open, "index.html has no <main>").toBeGreaterThan(-1);
  const block = landing.slice(open, landing.indexOf("</main>", open));
  return htmlProse(block, "index.html main");
}

/* (f2) The adoption page's <main> (v0.104.0). Written to the people who run
   coordinated entry, so it is tier 2 like the landing page. */
const adoptHtml = readFileSync(new URL("../../../apps/web/adopt.html", import.meta.url), "utf8");
function adoptMainStrings(): Str[] {
  const open = adoptHtml.indexOf("<main");
  expect(open, "adopt.html has no <main>").toBeGreaterThan(-1);
  return htmlProse(adoptHtml.slice(open, adoptHtml.indexOf("</main>", open)), "adopt.html main");
}

/* (g) The register page, both halves. */
function registerStrings(): Str[] {
  const open = registerHtml.indexOf("<main");
  expect(open, "register.html has no <main>").toBeGreaterThan(-1);
  const block = registerHtml.slice(open, registerHtml.indexOf("</main>", open));
  return [
    ...htmlProse(block, "register.html"),
    ...renderedProse(registerJs, "register.js rendered copy")
  ];
}

/* (h) The questions page, read from its generator. Three hand-written note
   sets plus the introduction inside the page template. */
function questionsGenStrings(): Str[] {
  const out: Str[] = [];
  const slice = (from: string, to: string): string => {
    const a = questionsGen.indexOf(from);
    expect(a, `${from} not found in build-questions.mjs`).toBeGreaterThan(-1);
    const b = questionsGen.indexOf(to, a + from.length);
    expect(b, `${to} not found after ${from} in build-questions.mjs`).toBeGreaterThan(-1);
    return questionsGen.slice(a, b);
  };
  const noteBlocks: [string, string, string][] = [
    ["const ASK_WHEN_NOTES = {", "\nfunction askWhenNote(", "questions generator, ask-when note"],
    ["const CORE_NOTE =", "\nconst SECTION_NOTES", "questions generator, core note"],
    ["const SECTION_NOTES = {", "\nconst missingNotes", "questions generator, section note"]
  ];
  for (const [from, to, key] of noteBlocks) {
    for (const s of joinedLiteralsIn(slice(from, to))) {
      if (looksLikeProse(s)) out.push({ key, text: s });
    }
  }
  // <main> gained tabindex="-1" on 2026-09-02 so the skip link's target can
  // actually receive focus. The marker is the id, which is what identifies the
  // block, rather than the full tag, which now carries an attribute too.
  const intro = slice('<main id="main"', "${jumpHtml}")
    .replace(/\$\{[\s\S]*?\}/g, " it ");
  out.push(...htmlProse(intro, "questions generator, introduction"));
  return out;
}

/* (i) The glossary's own definitions. The ruling names them explicitly: a
   definition written above the reading level of the page it explains is worse
   than no definition, because the reader has already told you by tapping that
   this is the sentence they could not read. Read from the shipped file, the
   same one glossaryTerms() reads for the name filter. */
function glossaryDefinitions(): Str[] {
  const start = glossarySource.indexOf("var TERMS = {");
  expect(start, "TERMS not found in glossary.js").toBeGreaterThan(-1);
  const block = glossarySource.slice(start, glossarySource.indexOf("\n  };", start));
  const out: Str[] = [];
  for (const m of block.matchAll(/^\s*"([^"]+)":\s*(?:\{ d: )?"((?:[^"\\]|\\.)*)"/gm)) {
    out.push({ key: `glossary.js "${m[1]!}"`, text: m[2]!.replace(/\\"/g, '"') });
  }
  expect(out.length, "the glossary definition reader is broken").toBeGreaterThan(30);
  return out;
}

const TIER1_TEXT = new Set(ALL.map((s) => s.text));
const WORKER_ALL: Str[] = [
  ...workerAppStrings(),
  ...landingMainStrings(),
  ...adoptMainStrings(),
  ...registerStrings(),
  ...questionsGenStrings(),
  ...glossaryDefinitions()
].filter((s) => !TIER1_TEXT.has(s.text));

/* ---------------------------------------------------------------------------
   TIER 2 EXEMPTIONS. Same rules as the tier-1 list above: one sentence per
   entry, a real reason, no wildcards, and every entry must still be live and
   still be needed or the tests below fail. Legal citations do not need one:
   "24 CFR 578.3" is filtered as a name before scoring, like every other name.
--------------------------------------------------------------------------- */
const EXEMPT_WORKER: { text: string; reason: string }[] = [
  {
    text: "Permanent Supportive Housing (PSH) : discuss first Rapid Re-Housing (RRH) : consider Emergency shelter: discuss first",
    reason:
      "Not a sentence. This is the intervention row of the landing page's " +
      "sample card: three CHIPS, each a HUD program name plus its disposition, " +
      "which the block reader concatenates into one string because they share " +
      "one <dd>. A reader reads three labels. Flesch-Kincaid on a label " +
      "measures nothing but syllable count, which is the argument already " +
      "written above MIN_WORDS_TO_SCORE_WORKER; this one clears the 14-word " +
      "floor only because there are three of them. Its chip texts are not " +
      "writing anyone chose here either: landing.test.ts asserts each one " +
      "equals the engine's own label for that project type and disposition, " +
      "so the only way to move this score is to rename a HUD program."
  }
];

const exemptWorkerText = new Set(EXEMPT_WORKER.map((e) => e.text));

/** The floor that applies to a string, by source. A glossary definition is
    always a sentence and never a chip, a card title or a runtime clause, so
    the argument for the higher worker floor does not apply to it and it is
    held to the tier-1 floor instead. Everything else on this tier takes
    MIN_WORDS_TO_SCORE_WORKER, for the reasons written above that constant. */
function floorFor(s: Str): number {
  return s.key.startsWith("glossary.js") ? MIN_WORDS_TO_SCORE : MIN_WORDS_TO_SCORE_WORKER;
}

const workerScored = WORKER_ALL.filter(
  (s) => wordsIn(s.text).length >= floorFor(s) && !exemptWorkerText.has(s.text)
);
const workerFragments = WORKER_ALL.filter((s) => wordsIn(s.text).length < floorFor(s));

function workerReport(rows: { s: Str; m: Measured }[]): string {
  return rows
    .map(({ s, m }) => `  grade ${m.grade.toFixed(1)}  longest-sentence ${m.longestSentenceWords}  [${s.key}]\n    ${s.text}`)
    .join("\n");
}

describe("reading level, tier 2: the caseworker string set is the one this gate claims to cover", () => {
  it("finds every source it names", () => {
    // Floors, not exact counts: worker copy is added often. If an extractor
    // breaks, its source drops to zero rather than passing silently.
    expect(workerAppStrings().length).toBeGreaterThan(40);
    expect(landingMainStrings().length).toBeGreaterThan(25);
    expect(adoptMainStrings().length).toBeGreaterThan(25);
    expect(registerStrings().length).toBeGreaterThan(15);
    expect(questionsGenStrings().length).toBeGreaterThan(10);
    expect(glossaryDefinitions().length).toBeGreaterThan(30);
    expect(workerScored.length).toBeGreaterThan(60);
  });

  it("the fragment floor does not swallow the corpus", () => {
    /* On these surfaces the fragments really are the majority: the corpus runs
       about one part prose to two parts label, chip, drawer hint and runtime
       clause, which is the shape of a worker screen rather than a failure of
       the gate. What this asserts is that the PROSE is still a substantial
       share of it. If a change drops scored strings below a quarter of the
       corpus, the floor has started hiding paragraphs and the number above it
       needs re-arguing, not raising. */
    expect(workerScored.length).toBeGreaterThan(WORKER_ALL.length / 4);
    // Nothing falls between the cracks: every collected string is a fragment,
    // is scored, or is named in the exemption list.
    const accounted = WORKER_ALL.filter(
      (s) => wordsIn(s.text).length < floorFor(s) || exemptWorkerText.has(s.text)
    ).length + workerScored.length;
    expect(accounted).toBe(WORKER_ALL.length);
  });

  it("reads the register page from BOTH halves, static and rendered", () => {
    const keys = new Set(registerStrings().map((s) => s.key));
    expect(keys.has("register.html")).toBe(true);
    expect(keys.has("register.js rendered copy")).toBe(true);
  });

  it("joins concatenated literals into the sentence they are at runtime", () => {
    expect(joinedLiteralsIn('const a = "one two " +\n  "three four";'))
      .toEqual(["one two three four"]);
    // A non-literal in the chain ends the join: `"a " + n + " b"` is not one
    // sentence this gate can read, and pretending otherwise would invent prose.
    expect(joinedLiteralsIn('f("a b" + n + "c d")')).toEqual(["a b", "c d"]);
  });

  it("does not score a string tier 1 already scores harder", () => {
    for (const s of WORKER_ALL) expect(TIER1_TEXT.has(s.text)).toBe(false);
  });
});

describe(`reading level, tier 2: no caseworker string is above grade ${MAX_GRADE_WORKER.toFixed(1)}`, () => {
  it("the worker half of the results page", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("app.ts"))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });

  it("the landing page", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("index.html"))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });

  it("the adoption page", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("adopt.html"))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });

  it("the register page, static and rendered", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("register."))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });

  it("every glossary definition", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("glossary.js"))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });

  it("the questions page introduction and audience notes", () => {
    const fails = workerScored
      .filter((s) => s.key.startsWith("questions generator"))
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.grade > MAX_GRADE_WORKER)
      .sort((a, b) => b.m.grade - a.m.grade);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });
});

describe(`reading level, tier 2: no caseworker sentence runs past ${MAX_SENTENCE_WORDS_WORKER} words`, () => {
  it("every caseworker string, longest sentence", () => {
    const fails = workerScored
      .map((s) => ({ s, m: measure(s.text) }))
      .filter(({ m }) => m.longestSentenceWords > MAX_SENTENCE_WORDS_WORKER)
      .sort((a, b) => b.m.longestSentenceWords - a.m.longestSentenceWords);
    expect(fails.length, `\n${workerReport(fails)}\n`).toBe(0);
  });
});

describe("reading level, tier 2: the exemption list stays honest", () => {
  it("every exemption carries a reason", () => {
    for (const e of EXEMPT_WORKER) {
      expect(e.reason.length, `exemption without a real reason: "${e.text}"`).toBeGreaterThan(40);
    }
  });

  it("no exemption outlives its string", () => {
    const live = new Set(WORKER_ALL.map((s) => s.text));
    expect(EXEMPT_WORKER.filter((e) => !live.has(e.text)).map((e) => e.text)).toEqual([]);
  });

  it("no exemption is decorative: each one is really above a threshold", () => {
    for (const e of EXEMPT_WORKER) {
      const m = measure(e.text);
      expect(
        m.grade > MAX_GRADE_WORKER || m.longestSentenceWords > MAX_SENTENCE_WORDS_WORKER,
        `exemption is not needed, remove it: "${e.text}"`
      ).toBe(true);
    }
  });

  it("the list stays short", () => {
    expect(EXEMPT_WORKER.length).toBeLessThanOrEqual(6);
  });
});

/* ===========================================================================
   TIER 1, IN SPANISH (IR-15).

   THE STANDARD IS THE SAME PERSON, NOT THE SAME NUMBER. The owner standard is
   a 12-year-old, and Flesch-Kincaid grade level does not exist in Spanish:
   its coefficients were fitted to English word and sentence length, and
   Spanish is a syllable-heavier, word-longer language, so running the English
   formula on Spanish would fail correct plain Spanish and prove nothing about
   the reader.

   THE FORMULA: FERNANDEZ-HUERTA (1959), the Spanish adaptation of Flesch
   Reading Ease:

       L = 206.84 - 60 * (syllables / words) - 1.02 * (words / sentences)

   Chosen over the alternatives for one reason: its published bands map
   directly onto school grades, which is what a 12-year-old standard needs.

       90-100  muy facil          around grade 4
       80-90   facil              around grade 5
       70-80   bastante facil     around grade 6
       60-70   normal             grades 7 to 8
       50-60   bastante dificil   secondary
       below 50                   harder still

   THE MAPPING, and it is the whole point of the number. The gate has to put a
   Spanish reader and an English reader in the same seat, not give them the
   same number. The English tier 1 threshold is grade 6.0, which is the reading
   level of a 12-year-old. The Fernandez-Huerta band that lands on grade 6 is
   "bastante facil", 70 to 80, so the floor is L >= 70. It was L >= 60 until
   2026-09-06, when English tier 1 came down from grade 8.0 to 6.0: 60 is the
   floor of "normal", which the table above maps to grades 7 to 8, and that was
   the right twin of grade 8. Moving one without the other would have left the
   Spanish assessment one to two grades harder than the English one for the
   same person, which is the failure this whole file exists to make visible.

   SZIGRISZT-PAZOS (INFLESZ) is the other formula a Spanish reviewer may know,
   and it is COMPUTED AND REPORTED on every failure rather than argued away, so
   a reviewer who works in INFLESZ gets their own number without having to
   trust this file's choice:

       P = 206.835 - 62.3 * (syllables / words) - (words / sentences)

   Its bands are muy dificil below 40, arido 40-55, normal 55-65, bastante
   facil 65-80, muy facil above 80. The gate is Fernandez-Huerta; INFLESZ is
   the second opinion printed beside it.

   THE SENTENCE-LENGTH COUNTERWEIGHT is 18 words, not the English tier's 16.
   Spanish renders the same content in roughly 15 to 25 per cent more words
   than English (the standard translation expansion range), so holding a
   Spanish sentence to an English word count would push translators toward
   clipped, unnatural Spanish in the name of a number. 18 is 16 plus the low
   end of that range, computed the same way 22 was computed from 20 before
   2026-09-06, so the allowance is the same allowance and only the base moved.

   WHAT IT READS TODAY. Part 1 ships no Spanish, so the live corpus is empty,
   and a gate that has only ever run on an empty corpus is a gate nobody knows
   works. It is therefore proven the way tools/language-check.mjs proves
   itself: fixtures that MUST fail and fixtures that MUST pass, run on every
   build, next to the live scan that will pick up part 2's strings the day they
   land without anyone remembering this file exists.
=========================================================================== */
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";
import uiEsJson from "../../../apps/web/src/ui.es.json";
import { InstrumentTranslationSchema } from "@heat/instrument-schema";

const MIN_ES_SCORE = 70.0;
const MAX_AVG_SENTENCE_WORDS_ES = 18;

/* ---------------------------------------------------------------------------
   SPANISH SYLLABLES.

   Spanish syllable counting is a solved problem in a way English's is not: the
   orthography is phonemic, so the count is a vowel-group count with two
   documented exceptions, rather than the pile of endings syllablesIn() carries.

     1. A group of adjacent vowels is ONE syllable (a diphthong or a
        triphthong) unless a rule below splits it.
     2. HIATO between two strong vowels (a, e, o): "co-or-di-na-do" is five,
        not four.
     3. HIATO when a weak vowel (i, u) carries a written accent next to any
        other vowel: "pa-is" with the accent on the i is two, not one, and this
        is exactly what the written accent is there to say.

   Known limits, stated rather than hidden. It does not know that the u in
   "gue" and "qui" is silent, which happens to give the right answer anyway
   because it reads the pair as one group. It reads a digit string one digit at
   a time, like the English counter, which is what a person does with 911 and
   not what they do with 36. The h is not a vowel and is skipped, which is
   correct: "ho-gar" is two.
--------------------------------------------------------------------------- */
const ES_STRONG = "aeoáéó";
const ES_WEAK = "iuü";
const ES_ACCENTED_WEAK = "íú";
const ES_VOWELS = ES_STRONG + ES_WEAK + ES_ACCENTED_WEAK;

export function esSyllablesIn(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z0-9áéíóúüñ]/g, "");
  if (!w) return 0;
  if (/^[0-9]+$/.test(w)) return w.length;
  let syllables = 0;
  let i = 0;
  while (i < w.length) {
    if (!ES_VOWELS.includes(w[i]!)) { i += 1; continue; }
    let j = i;
    while (j < w.length && ES_VOWELS.includes(w[j]!)) j += 1;
    const group = w.slice(i, j);
    let count = 1;
    for (let k = 1; k < group.length; k += 1) {
      const a = group[k - 1]!;
      const b = group[k]!;
      const bothStrong = ES_STRONG.includes(a) && ES_STRONG.includes(b);
      const accentedWeak = ES_ACCENTED_WEAK.includes(a) || ES_ACCENTED_WEAK.includes(b);
      if (bothStrong || accentedWeak) count += 1;
    }
    syllables += count;
    i = j;
  }
  return Math.max(1, syllables);
}

/** Sentence split for Spanish. Adds the opening marks, which are the whole
    reason a Spanish splitter cannot be the English one: a sentence may begin
    with the inverted question or exclamation mark. */
function esSentencesIn(s: string): string[] {
  return s
    .split(/(?<=[.!?])["'”’)]?\s+(?=[¿¡A-ZÁÉÍÓÚÑ0-9“"(])/)
    .map((t) => t.trim())
    .filter((t) => /[A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]/.test(t));
}

function esWordsIn(s: string): string[] {
  return s
    .replace(/[‘’]/g, "'")
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9'áéíóúüñÁÉÍÓÚÜÑ]+|[^A-Za-z0-9'áéíóúüñÁÉÍÓÚÜÑ]+$/g, ""))
    .filter((w) => /[A-Za-z0-9áéíóúüñÁÉÍÓÚÜÑ]/.test(w));
}

interface MeasuredEs {
  words: number;
  sentences: number;
  syllables: number;
  /** Fernandez-Huerta. Higher is easier; the gate is >= MIN_ES_SCORE. */
  score: number;
  /** Szigriszt-Pazos (INFLESZ), reported beside it for a reviewer who uses it. */
  inflesz: number;
  avgSentenceWords: number;
}

function measureEs(raw: string): MeasuredEs {
  const sentences = esSentencesIn(raw).map(filterNames);
  const s = filterNames(raw);
  const words = esWordsIn(s);
  const syllables = words.reduce((n, w) => n + esSyllablesIn(w), 0);
  const nS = Math.max(1, sentences.length);
  const nW = Math.max(1, words.length);
  const perWord = syllables / nW;
  const perSentence = nW / nS;
  return {
    words: words.length,
    sentences: sentences.length,
    syllables,
    score: Math.round((206.84 - 60 * perWord - 1.02 * perSentence) * 100) / 100,
    inflesz: Math.round((206.835 - 62.3 * perWord - perSentence) * 100) / 100,
    avgSentenceWords: Math.round(perSentence * 10) / 10
  };
}

/* ---------------------------------------------------------------------------
   THE SPANISH CORPUS, ENUMERATED FROM ITS SOURCES exactly like the English
   one: the instrument's translated strings and the UI table's translated
   strings. Nothing is listed here by hand, so part 2's sentences are scored
   the day they are written.
--------------------------------------------------------------------------- */
const esInstrument = InstrumentTranslationSchema.parse(esInstrumentJson);

function esInstrumentStringsOf(items: Record<string, unknown>): Str[] {
  const out: Str[] = [];
  for (const [itemId, tr] of Object.entries(items)) {
    const walk = (node: unknown, path: string): void => {
      if (typeof node === "string") {
        if (path.endsWith("itemVersion")) return;
        out.push({ key: `core.es.json ${itemId}.${path}`, text: node });
      } else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
      }
    };
    walk(tr, "");
  }
  return out;
}

function esUiStringsOf(strings: Record<string, string>): Str[] {
  return Object.entries(strings).map(([key, text]) => ({
    key: `ui.es.json ${JSON.stringify(key.slice(0, 40))}`,
    /* A placeholder stands for a value at runtime, not for prose. One plain
       Spanish word keeps the sentence measurable without inventing reading
       load, the way the English gate substitutes " it ". */
    text: text.replace(/\{\d+\}/g, " uno ")
  }));
}

const ES_ALL: Str[] = [
  ...esInstrumentStringsOf(esInstrument.items),
  ...esUiStringsOf(uiEsJson.strings as Record<string, string>),
  /* The bilingual language bullet on the landing page. It is not in ui.es.json
     because index.html has no translation table: the reference pages are
     English, and this one bullet carries its Spanish inline because it is the
     bullet a Spanish reader needs in order to find the Spanish. It is still
     Spanish that ships, so it is still scored. */
  ...landingParticipantEsStrings()
];
const esScored = ES_ALL.filter((s) => esWordsIn(s.text).length >= MIN_WORDS_TO_SCORE);

function esReport(rows: { s: Str; m: MeasuredEs }[]): string {
  return rows
    .map(({ s, m }) =>
      `  Fernandez-Huerta ${m.score.toFixed(1)}  INFLESZ ${m.inflesz.toFixed(1)}  ` +
      `avg-sentence ${m.avgSentenceWords}  [${s.key}]\n    ${s.text}`)
    .join("\n");
}

describe("reading level, Spanish: the machine is the one this gate documents", () => {
  it("counts Spanish syllables by vowel group, with both hiatos", () => {
    expect(esSyllablesIn("casa")).toBe(2);
    expect(esSyllablesIn("hogar")).toBe(2);
    expect(esSyllablesIn("vivienda")).toBe(3);
    expect(esSyllablesIn("situación")).toBe(3);
    expect(esSyllablesIn("emergencia")).toBe(4);
    // Hiato between two strong vowels.
    expect(esSyllablesIn("coordinado")).toBe(5);
    expect(esSyllablesIn("aeropuerto")).toBe(5);
    // Hiato created by a written accent on a weak vowel: that is what it means.
    expect(esSyllablesIn("país")).toBe(2);
    expect(esSyllablesIn("día")).toBe(2);
    // Triphthong stays one.
    expect(esSyllablesIn("cambiáis")).toBe(2);
    expect(esSyllablesIn("911")).toBe(3);
  });

  it("splits sentences that open with the inverted mark", () => {
    expect(esSentencesIn("¿Dónde durmió anoche? Cualquier respuesta sirve.")).toHaveLength(2);
  });

  it("scores a plain sentence as plain and a dense one as dense", () => {
    const plain = measureEs("¿Dónde durmió usted anoche? Puede dar una respuesta corta.");
    const dense = measureEs(
      "La determinación de la elegibilidad correspondiente a la situación de vivienda documentada " +
      "requiere la verificación institucional de la documentación administrativa presentada previamente."
    );
    expect(plain.score).toBeGreaterThan(MIN_ES_SCORE);
    expect(dense.score).toBeLessThan(MIN_ES_SCORE);
    // The second opinion agrees, which is the point of computing both.
    expect(plain.inflesz).toBeGreaterThan(dense.inflesz);
  });
});

describe(`reading level, Spanish: nothing a person reads scores below ${MIN_ES_SCORE.toFixed(1)}`, () => {
  /* MUST_FAIL / MUST_PASS: the gate proves itself on fixtures, because part 1
     ships no Spanish and a gate that has only ever run on an empty corpus is a
     gate nobody knows works. Each MUST_FAIL is a plausible way to write the
     next Spanish sentence badly (the officialese a translator reaches for
     under time pressure); each MUST_PASS is correct plain Spanish that a
     careless threshold would reject. */
  const MUST_FAIL = [
    "La documentación correspondiente a la determinación de la situación de vivienda deberá ser presentada por la persona solicitante ante la institución correspondiente.",
    "El procedimiento de verificación administrativa establecido por la reglamentación federal requiere documentación institucional adicional para la determinación definitiva."
  ];
  const MUST_PASS = [
    "¿Dónde durmió usted anoche? Puede dar una respuesta corta.",
    "Sus respuestas quedan en este aparato. No se guardan ni se envían a ningún lugar.",
    "Puede decir que no sabe. Nadie lo cuenta en su contra."
  ];

  it("fails dense officialese", () => {
    for (const text of MUST_FAIL) {
      expect(measureEs(text).score, `should have failed: ${text}`).toBeLessThan(MIN_ES_SCORE);
    }
  });

  it("passes correct plain Spanish", () => {
    for (const text of MUST_PASS) {
      const m = measureEs(text);
      expect(m.score, `should have passed: ${text}`).toBeGreaterThanOrEqual(MIN_ES_SCORE);
      expect(m.avgSentenceWords).toBeLessThanOrEqual(MAX_AVG_SENTENCE_WORDS_ES);
    }
  });

  it("every Spanish string that ships", () => {
    const fails = esScored
      .map((s) => ({ s, m: measureEs(s.text) }))
      .filter(({ m }) => m.score < MIN_ES_SCORE)
      .sort((a, b) => a.m.score - b.m.score);
    expect(fails.length, `\n${esReport(fails)}\n`).toBe(0);
  });

  it(`no Spanish string averages more than ${MAX_AVG_SENTENCE_WORDS_ES} words a sentence`, () => {
    const fails = esScored
      .map((s) => ({ s, m: measureEs(s.text) }))
      .filter(({ m }) => m.avgSentenceWords > MAX_AVG_SENTENCE_WORDS_ES)
      .sort((a, b) => b.m.avgSentenceWords - a.m.avgSentenceWords);
    expect(fails.length, `\n${esReport(fails)}\n`).toBe(0);
  });

  it("both readers really extract, so part 2's strings are scored the day they land", () => {
    /* Part 1 ships no Spanish, so asserting a count on the live corpus would
       assert nothing. What is asserted instead is that the two EXTRACTORS
       work, by pointing them at fixtures that do have words: an empty corpus
       and a broken reader look identical from the outside, and that is the one
       way this gate could quietly stop existing. */
    const fromInstrument = esInstrumentStringsOf({
      demo_item: {
        itemVersion: "1.0.0",
        wording: "¿Dónde durmió usted anoche?",
        options: { outside: { label: "Afuera" } }
      }
    });
    expect(fromInstrument.map((x) => x.text)).toEqual(["¿Dónde durmió usted anoche?", "Afuera"]);
    // itemVersion is data, not copy, and is never scored as a sentence.
    expect(fromInstrument.some((x) => x.text === "1.0.0")).toBe(false);

    const fromUi = esUiStringsOf({ "Everyone is asked the same {0} questions.": "A todos se les hacen las mismas {0} preguntas." });
    expect(fromUi[0]!.text).toBe("A todos se les hacen las mismas  uno  preguntas.");

    // And the gate really would fail on a bad string from either source.
    const bad = esInstrumentStringsOf({
      demo_item: {
        itemVersion: "1.0.0",
        wording: "La documentación correspondiente a la determinación de la situación de vivienda deberá ser presentada por la persona solicitante ante la institución correspondiente."
      }
    });
    expect(measureEs(bad[0]!.text).score).toBeLessThan(MIN_ES_SCORE);
  });
});


/* ===========================================================================
   THE PLAIN-WORDS BOXES (v0.71.0, owner ruling).

   THE RULING. The four reference pages, governance, the Evidence Register,
   the HUD alignment crosswalk and the changelog, keep their precise text, and
   every section of them now OPENS with a box headed "In plain words" written
   at a sixth-grade level, so anyone can use those pages and not only the
   reviewer they were written for. This does not move tier 3. The reference
   prose underneath is still uncapped and this file still never scores it; what
   is scored is the summary written above it, which is a tier-1 surface that
   happens to live on a tier-3 page. A summary written above the level of the
   thing it summarises is worse than none, because the reader has already told
   you by reading it that this was the part they could not follow.

   SO THE NUMBERS ARE TIER 1'S NUMBERS: grade 6.0 or below, and no sentence
   over 16 words. Tier 1 caps the AVERAGE sentence length because a client
   string can be a paragraph; a plain-words box is one or two short sentences
   by construction, so the cap here is on the LONGEST sentence, which is the
   stricter of the two readings and the one a reader actually meets.

   WHAT IT READS, AND WHY FROM BOTH ENDS.
     (a) THE BUILT PAGES. Every `.plain` box on the four served pages, which is
         what a person actually reads. This is the half that cannot be fooled
         by a generator that is correct and not run.
     (b) THE GENERATOR SOURCES. The `plain[key]:` lines in
         docs/COMPLIANCE_CROSSWALK.md, and `plainPage`, `plainGroups` and every
         entry's `plain` in evidence.json. Two of the four pages are build
         artifacts, so a box on them can only be changed at its source; reading
         the source too means a bad sentence fails on the commit that writes
         it rather than on the commit that happens to regenerate the page.
   The two halves are then checked against each other: every source string has
   to appear in its built page, so a stale artifact is a failure and not a
   silence.

   AND A STRUCTURAL TEST, WHICH IS THE HALF THAT LASTS. A readability gate over
   the boxes that exist says nothing about the section somebody adds next year
   with no box at all, and that section would be the one this ruling was
   written for. So the structure is asserted: on governance, the crosswalk and
   the Evidence Register, EVERY h2 section carries exactly one box, and on the
   Register every entry carries one too.

   THE CHANGELOG IS THE ONE EXCEPTION AND IT IS THE RULING'S OWN. Its h2s are
   release entries, which are immutable history: an entry says what was known
   and decided on its date, and writing a 2026 summary above a 2026-07 entry
   would be editing the record. So the changelog carries ONE page-level box and
   its history entries carry none, and the count of history h2s is asserted
   below so that the exception stays visibly an exception rather than becoming
   a page nobody checks.

   SPANISH. The reference pages are English-only today (tier 3, and the
   `REFERENCE` list in assurance/language-switch.mjs is the enforcement), so
   these boxes ship in English and are marked `lang="en"` on their own element.
   Translating them is recorded as deferred, dated, as IR-15. Nothing here fakes a Spanish reading score for
   a string that has no Spanish.
=========================================================================== */
import evidenceRegisterJson from "../../../instruments/core/0.1.0-pilot/evidence.json";

const MAX_GRADE_PLAIN = 6.0;
const MAX_SENTENCE_WORDS_PLAIN = 16;

/* v0.75.0: the seven pages a person can read. It was four until this release,
   which is exactly how the promise "there is always a plain-language version"
   ended up true of four pages and false of three. index.html, questions.html
   and register.html joined when every page gained a page-level box. */
/* v0.83.0: revision.html, the Spanish review page, joined. Its own prose is
   Spanish and is not scored here (this file scores English), but its PAGE-LEVEL
   PLAIN-WORDS BOX is English like every other page's and is held to tier 1 like
   every other page's. A page that is unlisted is exactly the page that quietly
   loses its box. */
/* v0.86.0: study.html and hmis.html, the two published evidence pages, joined.
   They are reference tier and every box on them is tier 1 like every other
   page's, for the reason revision.html joined: a page nobody arrives at by
   accident is the page that quietly loses its plain words. */
/* v0.104.0: adopt.html, the adoption page, joined the day it was written. */
const REFERENCE_PAGES = ["index.html", "questions.html", "governance.html", "evidence.html",
  "crosswalk.html", "register.html", "changelog.html", "revision.html",
  "study.html", "hmis.html", "adopt.html"] as const;
const referenceHtml = new Map<string, string>(
  REFERENCE_PAGES.map((f) => [f, readFileSync(new URL(`../../../apps/web/${f}`, import.meta.url), "utf8")])
);
const crosswalkSource = readFileSync(
  new URL("../../../docs/COMPLIANCE_CROSSWALK.md", import.meta.url), "utf8");

/** The <main> of a page, which is where a box may live. Chrome may not have
    one: a summary in the header would be a summary of the site. */
function mainOf(page: string): string {
  const html = referenceHtml.get(page)!;
  const open = html.indexOf("<main");
  expect(open, `${page} has no <main>`).toBeGreaterThan(-1);
  return html.slice(open, html.indexOf("</main>", open));
}

/** Every `.plain` box in a slice of HTML, as the sentence a reader reads. The
    label is dropped: "In plain words" is the component's own chrome, it is the
    same three words in every box, and scoring it would measure the component
    instead of the writing. */
function plainBoxesIn(block: string, key: string): Str[] {
  const out: Str[] = [];
  for (const m of block.matchAll(/<aside class="plain"[^>]*>([\s\S]*?)<\/aside>/g)) {
    const body = [...m[1]!.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/g)]
      .filter((p) => !p[1]!.includes("plain__label"))
      .map((p) => stripTags(p[2]!))
      .filter(Boolean)
      .join(" ");
    expect(body, `${key}: a plain box with no sentence in it`).not.toBe("");
    out.push({ key, text: body });
  }
  return out;
}

/** A page's <main> split at its h2s. Index 0 is what comes BEFORE the first
    h2, which is where a page-level box lives; every later entry is one h2
    section, running to the next h2. */
function h2Sections(page: string): { heading: string; body: string }[] {
  const main = mainOf(page);
  const parts = main.split(/(?=<h2\b)/);
  return parts.map((body, i) => ({
    heading: i === 0
      ? "(before the first h2)"
      : stripTags((body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/) || [, ""])[1]!).slice(0, 70),
    body
  }));
}

/** A section's OWN body: the Evidence Register nests one entry card per
    question inside each group section, and each of those carries a box of its
    own, so a group's box has to be counted without them. Every other page is
    unaffected, which is why this is applied everywhere rather than special
    cased for one file. */
function withoutEntries(body: string): string {
  return body.replace(/<section class="evd" id="[a-z0-9_]+">[\s\S]*?<\/section>/g, " ");
}

/** The boxes a page's own generator source declares, in the order the page
    prints them. Empty for the two pages that are hand-kept. */
function generatorSourceBoxes(): Str[] {
  const out: Str[] = [];
  for (const m of crosswalkSource.matchAll(/^plain\[([a-z0-9-]+)\]:[ \t]*(.+?)[ \t]*$/gm)) {
    out.push({ key: `COMPLIANCE_CROSSWALK.md plain[${m[1]!}]`, text: m[2]! });
  }
  const reg = evidenceRegisterJson as unknown as {
    plainPage: string;
    plainGroups: Record<string, string>;
    entries: { id: string; plain: string }[];
  };
  out.push({ key: "evidence.json plainPage", text: reg.plainPage });
  for (const [id, text] of Object.entries(reg.plainGroups)) {
    out.push({ key: `evidence.json plainGroups.${id}`, text });
  }
  for (const e of reg.entries) out.push({ key: `evidence.json ${e.id}.plain`, text: e.plain });
  return out;
}

const PLAIN_BUILT: Str[] = REFERENCE_PAGES.flatMap((f) => plainBoxesIn(mainOf(f), f));
const PLAIN_SOURCE: Str[] = generatorSourceBoxes();
const PLAIN_ALL: Str[] = [...PLAIN_BUILT, ...PLAIN_SOURCE];

function plainReport(rows: { s: Str; m: Measured }[]): string {
  return rows
    .map(({ s, m }) => `  grade ${m.grade.toFixed(1)}  longest-sentence ${m.longestSentenceWords}  [${s.key}]\n    ${s.text}`)
    .join("\n");
}

describe("plain words: the box set is the one this gate claims to cover", () => {
  it("finds a box on every reference page, from the page itself", () => {
    // Exact counts, not floors: the structural tests below own the shape, and
    // a count that drifts silently is how a page loses a box.
    expect(plainBoxesIn(mainOf("index.html"), "i").length).toBe(1);
    expect(plainBoxesIn(mainOf("questions.html"), "q").length).toBe(1);
    expect(plainBoxesIn(mainOf("register.html"), "r").length).toBe(1);
    expect(plainBoxesIn(mainOf("revision.html"), "v").length).toBe(1);
    expect(plainBoxesIn(mainOf("adopt.html"), "a").length).toBe(1);
    /* 1 page + 9 sections. One of the nine is "This community's settings"
       (v0.76.0), which is GENERATED into the page from the deployment's own
       local-config.json by tools/build-community-settings.mjs and by the
       deployment builder, so its box is held to the same grade as every box a
       person types by hand. A generated section is not an exemption. The
       eighth is "The ten GEAR principles" (v0.77.0). The ninth section is
       "Offered as is" (v0.101.0), the notice every footer links to. */
    expect(plainBoxesIn(mainOf("governance.html"), "g").length).toBe(10);
    // 1 page + 4 sections.
    expect(plainBoxesIn(mainOf("crosswalk.html"), "c").length).toBe(5);
    expect(plainBoxesIn(mainOf("changelog.html"), "l").length).toBe(1);
    // 1 page + 10 groups + 38 entries. The tenth group is safety_leaving
    // (0.37.0-pilot, IR-55), which is the same 38 questions in nine groups
    // plus one: the safety follow-ups were split so that the one asking what
    // the person wants next is asked beside the disclosure.
    expect(plainBoxesIn(mainOf("evidence.html"), "e").length).toBe(49);
  });

  it("reads the two generated pages from their SOURCES as well", () => {
    const keys = PLAIN_SOURCE.map((s) => s.key);
    expect(keys.filter((k) => k.startsWith("COMPLIANCE_CROSSWALK.md")).length).toBe(5);
    expect(keys.filter((k) => k === "evidence.json plainPage").length).toBe(1);
    expect(keys.filter((k) => k.startsWith("evidence.json plainGroups.")).length).toBe(10);
    expect(keys.filter((k) => k.endsWith(".plain")).length).toBe(38);
  });

  it("every source string is really on the built page, so a stale artifact fails", () => {
    const built = new Set(PLAIN_BUILT.map((s) => s.text));
    const missing = PLAIN_SOURCE.filter((s) => !built.has(s.text));
    expect(missing.map((s) => s.key), "regenerate the page: its source moved and it did not").toEqual([]);
  });

  it("the label is not scored and the sentence is", () => {
    const one = plainBoxesIn(
      '<aside class="plain" lang="en" role="note" aria-label="In plain words">' +
      '<p class="plain__label"><svg aria-hidden="true"></svg>In plain words</p>' +
      "<p>The dog sat down.</p></aside>", "fixture");
    expect(one.map((s) => s.text)).toEqual(["The dog sat down."]);
  });

  /* v0.75.0. The box is ONE component. It was drawn by three generators and
     typed by hand on three pages, and by v0.74.0 one of the six had given it a
     second label ("What this question is for, in plain words"), which is how a
     shared component quietly becomes two. The label is the only visible part a
     writer can retype, so the label is what this reads. */
  it("every box wears the same label, on every page", () => {
    const labels = new Set<string>();
    for (const page of REFERENCE_PAGES) {
      for (const m of mainOf(page).matchAll(/<p class="plain__label">([\s\S]*?)<\/p>/g)) {
        labels.add(stripTags(m[1]!).trim());
      }
    }
    expect([...labels], "one component, one label").toEqual(["In plain words"]);
  });

  /* The box restates the block it opens, so it opens the block. A section's
     box is the first thing after that section's heading; the page's box is the
     last thing in the page opening, which is the h1, one sentence, the beta
     badge, then this (tools/coherence-check.mjs check 10 holds that order).
     Nowhere else. Before v0.75.0 the Evidence Register's page box sat at the
     foot of a five-paragraph introduction, which is a summary a reader meets
     after the thing it was meant to save them from. */
  it("every box opens the block it summarises", () => {
    const stray: string[] = [];
    for (const page of REFERENCE_PAGES) {
      const main = mainOf(page);
      for (const m of main.matchAll(/<aside class="plain"/g)) {
        const before = main.slice(0, m.index).trimEnd();
        const afterHeading = /<\/h[123]>$/.test(before);
        /* The badge row may carry one quiet notice line under the badge
           (configs/rename.json, v0.100.0), and the page opening still ends
           there. */
        const closesThePageOpening = /Offered as is\.<\/span><\/p>(?:\s*<p class="badgenote">[^<]*<\/p>(?:<!--[^>]*-->)?)?$/.test(before);
        if (!afterHeading && !closesThePageOpening) {
          stray.push(`${page}: ${stripTags(before.slice(-90))}`.slice(0, 120));
        }
      }
    }
    expect(stray, "plain-words box(es) that do not open a block").toEqual([]);
  });

  it("the gate really would fail dense writing", () => {
    const dense = measure(
      "Notwithstanding the aforementioned determination, documentation substantiating " +
      "the applicant's continuous residential instability must accompany any subsequent " +
      "prioritization referral submitted to the administrative entity."
    );
    expect(dense.grade).toBeGreaterThan(MAX_GRADE_PLAIN);
    expect(dense.longestSentenceWords).toBeGreaterThan(MAX_SENTENCE_WORDS_PLAIN);
  });
});

describe(`plain words: no box is above grade ${MAX_GRADE_PLAIN.toFixed(1)}`, () => {
  it("every box, on the page and in the source it came from", () => {
    const bad = PLAIN_ALL.map((s) => ({ s, m: measure(s.text) })).filter((r) => r.m.grade > MAX_GRADE_PLAIN);
    expect(
      bad.length,
      `${bad.length} plain-words box(es) above grade ${MAX_GRADE_PLAIN.toFixed(1)}:\n${plainReport(bad)}`
    ).toBe(0);
  });

  it(`no sentence in a box runs past ${MAX_SENTENCE_WORDS_PLAIN} words`, () => {
    const bad = PLAIN_ALL.map((s) => ({ s, m: measure(s.text) }))
      .filter((r) => r.m.longestSentenceWords > MAX_SENTENCE_WORDS_PLAIN);
    expect(
      bad.length,
      `${bad.length} plain-words sentence(s) over ${MAX_SENTENCE_WORDS_PLAIN} words:\n${plainReport(bad)}`
    ).toBe(0);
  });
});

/* The half that outlives the copy: a section added next year cannot ship
   without its box, because this test reads the built page and counts. */
describe("plain words: every reference section opens with one", () => {
  for (const page of ["governance.html", "crosswalk.html", "evidence.html"] as const) {
    it(`${page}: exactly one box under every h2`, () => {
      const sections = h2Sections(page);
      expect(sections.length - 1, `${page} has no h2 sections`).toBeGreaterThan(0);
      const wrong = sections
        .slice(1)
        .map((s) => ({ heading: s.heading, boxes: plainBoxesIn(withoutEntries(s.body), page).length }))
        .filter((s) => s.boxes !== 1);
      expect(wrong, `${page}: section(s) without exactly one plain-words box`).toEqual([]);
    });
  }

  it("evidence.html: every entry carries its own plain sentence too", () => {
    const main = mainOf("evidence.html");
    const entries = [...main.matchAll(/<section class="evd" id="([a-z0-9_]+)">([\s\S]*?)<\/section>/g)];
    expect(entries.length, "the entry reader is broken").toBe(38);
    const wrong = entries
      .map((m) => ({ id: m[1]!, boxes: plainBoxesIn(m[2]!, "evidence.html").length }))
      .filter((e) => e.boxes !== 1);
    expect(wrong, "entries without exactly one plain-words box").toEqual([]);
  });

  /* v0.75.0 inverted this test. It used to assert that governance.html and
     crosswalk.html carry NO page-level box, which was a description of what
     those two pages happened to do rather than a rule, and it froze the site
     into three different answers to "where does the plain-language summary
     live": under the h1 on two pages, under each h2 on two others, and nowhere
     at all on three. Every page opens with one now, and
     tools/coherence-check.mjs check 10 holds it in the opening order as
     well. */
  it("every page opens with exactly one page-level box, above its first h2", () => {
    for (const page of REFERENCE_PAGES) {
      expect(plainBoxesIn(h2Sections(page)[0]!.body, page).length, page).toBe(1);
    }
  });

  /* The ruling's own exception, asserted in both directions so it cannot
     quietly become "the changelog has no boxes" or "the changelog got 60". */
  it("changelog.html: one page-level box, and none on any release entry", () => {
    const sections = h2Sections("changelog.html");
    expect(plainBoxesIn(sections[0]!.body, "changelog.html").length).toBe(1);
    const withBoxes = sections
      .slice(1)
      .filter((s) => plainBoxesIn(s.body, "changelog.html").length > 0)
      .map((s) => s.heading);
    expect(withBoxes, "release history is immutable: entries take no summary").toEqual([]);
    /* The reader must find every entry the page carries, however many that is
       (a copy may start its history later than this repository does). */
    const entries = (mainOf("changelog.html").match(/<section class="sect sect--entry"/g) ?? []).length;
    expect(entries, "the changelog carries no release entry").toBeGreaterThan(0);
    expect(sections.length - 1, "the changelog history reader is broken").toBe(entries);
  });
});

describe("plain words: the component is one component", () => {
  it("every box on every page carries the same wrapper, label and role", () => {
    for (const page of REFERENCE_PAGES) {
      const main = mainOf(page);
      const opens = [...main.matchAll(/<aside class="plain"[^>]*>/g)].map((m) => m[0]!);
      expect(opens.length, page).toBeGreaterThan(0);
      for (const tag of opens) {
        expect(tag, page).toBe(
          '<aside class="plain" lang="en" role="note" aria-label="In plain words">');
      }
      // The glyph repeats the label, so it is hidden; the label is text, so the
      // box is never identified by its colour alone.
      const labels = [...main.matchAll(/<p class="plain__label">([\s\S]*?)<\/p>/g)];
      expect(labels.length, page).toBe(opens.length);
      for (const l of labels) {
        expect(l[1]!, page).toContain('aria-hidden="true"');
        expect(stripTags(l[1]!), page).toMatch(/in plain words$/i);
      }
    }
  });

  it("both generators emit the same wrapper, so a regenerated page keeps it", () => {
    for (const g of ["build-evidence.mjs", "build-crosswalk.mjs"]) {
      const src = readFileSync(new URL(`../../../tools/${g}`, import.meta.url), "utf8");
      expect(src, g).toContain('<aside class="plain" lang="en" role="note" aria-label="In plain words">');
      expect(src, g).toContain('<p class="plain__label">');
    }
  });
});

/* ===========================================================================
   TIER 0: EASY READ. The simplest words GEAR writes, and the tightest gate.

   Owner-approved 2026-09-06 (v0.72.0). Every question screen carries a "Say it
   simpler" button, and pressing it swaps the wording and the help for the
   instrument's Easy Read layer (item.easyRead). This is the gate on that
   layer, and it is a THIRD number rather than a stricter reading of tier 1,
   because it is a different promise made to a different reader.

   Tier 1 says: a 12-year-old can fill this out. Tier 0 says: somebody with a
   cognitive disability, or somebody reading in a second language, or somebody
   reading it at 3am after a night outside, can fill this out. The conventions
   are the UK Easy Read ones and the US plain-language-for-cognitive-disability
   ones, and three of them are countable, so three of them are counted:

     GRADE 4.0 OR BELOW, Flesch-Kincaid, the same formula and the same
       name-filtering tier 1 uses, so the two numbers are comparable. Grade 3
       to 4 is the Easy Read target the owner named.
     NO SENTENCE OVER 10 WORDS. A MAXIMUM, not an average, and that is the
       difference from tier 1, which caps the average at 16. An average lets
       one 24-word sentence hide behind three short ones, and the reader this
       layer is for meets that sentence alone, on the screen, with nothing
       around it to soften it.
     NO WORD OVER 3 SYLLABLES, unless it is on the allowlist below. This is the
       check Flesch-Kincaid cannot make: the formula trades word length against
       sentence length, so "documentation" in a 5-word sentence passes. It is
       the closest countable proxy for "familiar words", which is the Easy Read
       convention that actually decides whether somebody understands a page.

   THE ALLOWLIST is short, argued, and every entry is a DEFINED TERM: a word
   the question cannot be asked without, that carries a specific meaning a
   paraphrase would lose, and that the layer therefore keeps and explains in
   its own short sentences. It is not an escape hatch for long words; an entry
   that is merely convenient does not belong here.

   MEANING PARITY is the fourth check and the one that matters most, and it
   does not live in this file: it lives in the instrument, as each item's
   easyRead.mustMention list, and it is enforced by checkEasyReadParity in
   @heat/instrument-schema, which InstrumentSpecSchema runs on every load. It
   is exercised here as well, so that a failure names the boundary in the same
   report as the scores.

   WHAT IS NOT SCORED HERE. Answer LABELS, for the same reason tier 1 does not
   score them (IR-24): Flesch-Kincaid measures nothing on a noun phrase with no
   verb, and "An emergency shelter or transitional housing program" scores
   grade 14 while being no trouble at all to read. The Easy Read labels ARE run
   through the syllable check, which is the part of this tier that does mean
   something on a label.
=========================================================================== */

/** Long words the Easy Read layer keeps on purpose. Each is a defined term the
    question is about, and each is explained in the layer's own sentences. */
const EASY_READ_ALLOWED_LONG_WORDS: { word: string; why: string }[] = [
  { word: "emergency", why: "names the thing being asked about on three items (a medical emergency, an emergency shelter, an emergency room) and has no shorter synonym that means the same" },
  { word: "homelessness", why: 'only ever inside "chronic homelessness", the 24 CFR 578.3 term of art the timeline items exist to establish' },
  { word: "transitional", why: 'only ever inside "transitional housing", the 24 CFR 578.3 category whose exclusion from the chronic clock is a boundary the layer must not lose' },
  { word: "military", why: 'the United States military: the question is about service, and no shorter word names it' },
  { word: "hypothermia", why: "named in the cold-injury question because it is what a person who has had one was told they had" },
  { word: "dehydration", why: "same reason, on the heat-injury question" },
  { word: "disability", why: "the word people use about themselves, and the word the disabling-condition item is about" },
  { word: "emotional", why: 'only ever inside "emotional support animal", which is a legal category and cannot be renamed' },
  { word: "certificate", why: 'only ever inside "birth certificate", one of the three documents the ID item lists' },
  { word: "facility", why: "the word the institutional items use for a hospital, jail or treatment place, and the word on their answer list" }
];
const easyAllowed = new Set(EASY_READ_ALLOWED_LONG_WORDS.map((e) => e.word));

const MAX_GRADE_EASY = 4.0;
const MAX_SENTENCE_WORDS_EASY = 10;
const MAX_SYLLABLES_EASY = 3;

/** Every long word in a string, after the same name filtering the scores use:
    "911" and "Social Security" are names, not vocabulary, on this tier too. */
function longWordsIn(raw: string): string[] {
  const words = wordsIn(filterNames(raw));
  return [...new Set(words.filter((w) => syllablesIn(w) > MAX_SYLLABLES_EASY).map((w) => w.toLowerCase()))];
}

const easyItems: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

const EASY_FIELDS = ["wording", "wordingProxy", "helpText", "helpTextProxy"] as const;

/** Every Easy Read PROSE string, from the instrument. Labels are collected
    separately below, because they take the syllable check and not the score. */
function easyReadStrings(): Str[] {
  const out: Str[] = [];
  for (const item of easyItems) {
    const er = item.easyRead;
    if (!er) continue;
    const rec = er as unknown as Record<string, unknown>;
    for (const f of EASY_FIELDS) {
      const v = rec[f];
      if (typeof v === "string") out.push({ key: `core.json ${item.id}.easyRead.${f}`, text: v });
    }
    for (const v of ["minorVariant", "housedVariant"] as const) {
      const variant = rec[v] as Record<string, unknown> | undefined;
      if (!variant) continue;
      for (const f of EASY_FIELDS) {
        const t = variant[f];
        if (typeof t === "string") out.push({ key: `core.json ${item.id}.easyRead.${v}.${f}`, text: t });
      }
    }
  }
  return out;
}

function easyReadLabels(): Str[] {
  const out: Str[] = [];
  for (const item of easyItems) {
    for (const o of item.easyRead?.options ?? []) {
      out.push({ key: `core.json ${item.id}.easyRead.option[${o.value}].label`, text: o.label });
      if (o.labelProxy) out.push({ key: `core.json ${item.id}.easyRead.option[${o.value}].labelProxy`, text: o.labelProxy });
    }
  }
  return out;
}

const EASY_ALL = easyReadStrings();
const EASY_LABELS = easyReadLabels();

describe("reading level, tier 0: the Easy Read corpus is the one this gate claims to cover", () => {
  it("every item carries an Easy Read layer, in both voices", () => {
    const without = easyItems.filter((i) => !i.easyRead).map((i) => i.id);
    expect(without, "an item with no Easy Read layer is a question the button cannot simplify").toEqual([]);
    const halfVoiced = easyItems
      .filter((i) => i.easyRead && (!i.easyRead.wording || !i.easyRead.wordingProxy || !i.easyRead.helpText))
      .map((i) => i.id);
    expect(halfVoiced).toEqual([]);
  });

  it("scores every string the button can put on a screen", () => {
    /* 38 items, four fields each at most, plus the variants. The floor is the
       item count times two (a stem in each voice), so a refactor that silently
       stopped reading the help texts fails here rather than passing quietly. */
    expect(EASY_ALL.length).toBeGreaterThanOrEqual(easyItems.length * 2);
    expect(EASY_ALL.every((s) => s.text.length > 0)).toBe(true);
  });

  it("every allowlisted long word carries a reason, and is really long", () => {
    for (const e of EASY_READ_ALLOWED_LONG_WORDS) {
      expect(e.why.length, e.word).toBeGreaterThan(20);
      expect(syllablesIn(e.word), `${e.word} is not over ${MAX_SYLLABLES_EASY} syllables; it does not need an exemption`)
        .toBeGreaterThan(MAX_SYLLABLES_EASY);
    }
  });

  it("no allowlisted word outlives its use in the corpus", () => {
    const used = new Set(EASY_ALL.concat(EASY_LABELS).flatMap((s) => longWordsIn(s.text)));
    const dead = EASY_READ_ALLOWED_LONG_WORDS.filter((e) => !used.has(e.word)).map((e) => e.word);
    expect(dead, "an exemption for a word nobody writes any more").toEqual([]);
  });
});

describe(`reading level, tier 0: no Easy Read string is above grade ${MAX_GRADE_EASY.toFixed(1)}`, () => {
  it("every Easy Read question, help text and variant", () => {
    const rows = EASY_ALL.map((s) => ({ s, m: measure(s.text) })).filter((r) => r.m.grade > MAX_GRADE_EASY);
    expect(report(rows), `${rows.length} Easy Read string(s) above grade ${MAX_GRADE_EASY}`).toBe("");
  });
});

describe(`reading level, tier 0: no Easy Read sentence runs past ${MAX_SENTENCE_WORDS_EASY} words`, () => {
  it("every Easy Read string, longest sentence", () => {
    const rows = EASY_ALL
      .map((s) => ({ s, m: measure(s.text) }))
      .filter((r) => r.m.longestSentenceWords > MAX_SENTENCE_WORDS_EASY);
    expect(
      rows.map((r) => `${r.s.key}: longest sentence ${r.m.longestSentenceWords} words`).join("\n"),
      "a maximum, not an average: the reader meets the long sentence alone"
    ).toBe("");
  });
});

describe(`reading level, tier 0: no Easy Read word runs past ${MAX_SYLLABLES_EASY} syllables`, () => {
  it("every Easy Read string", () => {
    const bad: string[] = [];
    for (const s of EASY_ALL) {
      for (const w of longWordsIn(s.text)) {
        if (!easyAllowed.has(w)) bad.push(`${s.key}: "${w}"`);
      }
    }
    expect(bad.join("\n"), "add a shorter word, or add a reasoned entry to EASY_READ_ALLOWED_LONG_WORDS").toBe("");
  });

  it("every Easy Read answer label", () => {
    const bad: string[] = [];
    for (const s of EASY_LABELS) {
      for (const w of longWordsIn(s.text)) {
        if (!easyAllowed.has(w)) bad.push(`${s.key}: "${w}"`);
      }
    }
    expect(bad.join("\n")).toBe("");
  });
});

describe("reading level, tier 0: simpler words are not a smaller question", () => {
  it("every item declares the boundaries its wording carries", () => {
    const without = easyItems.filter((i) => i.easyRead && i.easyRead.mustMention.length === 0).map((i) => i.id);
    expect(without).toEqual([]);
    /* The schema requires min(1); this asserts the corpus is not sitting at
       that floor, which would be a map that exists to satisfy a validator. */
    const total = easyItems.reduce((n, i) => n + (i.easyRead?.mustMention.length ?? 0), 0);
    expect(total, "the parity map is thinner than one boundary per item").toBeGreaterThan(easyItems.length * 2);
  });

  it("carries every declared boundary into every Easy Read voice and variant", () => {
    /* The same function InstrumentSpecSchema runs on load, called here so a
       lost boundary is reported next to the scores rather than as a parse
       error thirty frames deep. */
    const problems = easyItems.flatMap((i) => checkEasyReadParity(i));
    expect(problems.join("\n")).toBe("");
  });

  it("refuses a boundary the standard wording does not have, and one the simple wording drops", () => {
    /* Both directions, on fixtures, because a gate nobody has watched fail is
       a gate nobody knows works. */
    const base = {
      id: "demo", version: "1.0.0", construct: "gating", purpose: "fixture",
      wording: "Have you stayed outside in the past 3 years?",
      wordingProxy: "Have they stayed outside in the past 3 years?",
      responseType: "boolean", allowUnknown: true, allowDecline: true, sensitivity: "low",
      telemetryEligible: false, translationKey: "core.demo",
      readingLevelStatus: "pending", cognitiveTestingStatus: "pending", reviewStatus: "placeholder"
    } as unknown as Item;

    const invented = {
      ...base,
      easyRead: {
        wording: "Did you stay outside?", wordingProxy: "Did they stay outside?",
        helpText: "Think about the past 3 years.",
        mustMention: [{ concept: "a safe haven counts", any: ["safe haven"] }]
      }
    } as unknown as Item;
    expect(checkEasyReadParity(invented).join("\n")).toMatch(/is in no standard string/);

    const dropped = {
      ...base,
      easyRead: {
        wording: "Did you stay outside?", wordingProxy: "Did they stay outside?",
        helpText: "Any time counts.",
        mustMention: [{ concept: "the past 3 years", any: ["3 years"] }]
      }
    } as unknown as Item;
    expect(checkEasyReadParity(dropped).join("\n")).toMatch(/the boundary "the past 3 years" .* is gone/s);

    const honest = {
      ...base,
      easyRead: {
        wording: "Did you stay outside?", wordingProxy: "Did they stay outside?",
        helpText: "Think about the past 3 years.",
        mustMention: [{ concept: "the past 3 years", any: ["3 years"] }]
      }
    } as unknown as Item;
    expect(checkEasyReadParity(honest)).toEqual([]);
  });
});

/* ===========================================================================
   TIER 0, SPANISH: LECTURA FACIL. The same promise tier 0 makes, kept in the
   language the reader is actually reading.

   v0.72.1, 2026-09-06. The Easy Read layer shipped in v0.72.0 with its Spanish
   deferred and all 169 strings named on core.es.json's second completeness
   track. This section is what closing that deferral cost. It sits here, next
   to the English tier 0 and downstream of the Spanish machinery above, because
   both of its neighbours are things it must not drift from.

   IT REUSES THE SPANISH MACHINE, IT DOES NOT BUILD A SECOND ONE. measureEs,
   esSyllablesIn, esSentencesIn and esWordsIn are the ones the Spanish tier
   above documents and proves on fixtures, and they are called unchanged here.
   Two implementations of one rule is one rule that is wrong half the time. All
   this tier adds is a HIGHER FLOOR, a per-sentence MAXIMUM where the tier
   above caps an average, and a long-word rule the tier above does not have.

   THE FLOOR IS FERNANDEZ-HUERTA 85, and the honest way to say what that means
   is this. The English tier 0 caps Flesch-Kincaid at grade 4.0, and that
   number cannot be carried across: its syllable term is calibrated on English
   morphology, and Spanish spends more syllables to say the same thing. The
   reviewed Spanish standard wording in this instrument averages 1.89
   syllables a word where plain English averages about 1.5, so scoring Spanish
   with the English formula would fail correct, plain Spanish and the only way
   to pass would be to write worse Spanish. The Spanish index runs the other
   way (higher is easier), and the band table this file already documents for
   tier 1 reads:

       90-100  muy facil          around grade 4
       80-90   facil              around grade 5

   85 is the midpoint of "facil" and the floor set for this layer: it is not a
   translation of "grade 4", because there is no such translation, it is the
   Spanish-side setting that lands between the two easiest published bands and
   is therefore the closest thing to the grade 3 to 4 seat the English tier
   puts its reader in. Tier 1 Spanish sits at 70 ("bastante facil", grade 6),
   so tier 0 is a full two bands above the tier that already gates everything a
   person reads, which is the same relationship the two English tiers have.
   The shipped corpus clears it with room: worst string 85.3, mean 92.8.

   NO SENTENCE OVER 10 WORDS. The English tier 0 number, unchanged, and
   deliberately NOT widened by the 15 to 25 per cent Spanish expansion the
   tier-1 average allowance is widened by. The expansion argument is about
   holding a TRANSLATION to a source-language word count. Easy Read is not a
   translation of the standard sentence, it is a rewriting against a reading
   level, so the writer is free to split, and 10 words is the number that
   matters to the reader rather than to the translator.

   NO WORD OVER 4 SYLLABLES, unless it is on the allowlist below. FOUR, where
   the English tier caps at three, and that is not a slackening: it is the same
   rule measured in a language whose ordinary words are longer. "emergencia",
   "tratamiento" and "emocional" are four beats each and are all words a
   Spanish speaker uses without thinking, while a three-beat cap would ban
   "vivienda", "albergue" and "persona", which is most of what these questions
   are about. The allowlist is therefore tiny by construction, and it is: two
   words, both of them defined terms.

   MEANING PARITY runs through the SAME function the English half calls,
   checkEasyReadParity, with lang "es" and on the LOCALIZED item, so the
   Spanish standard wording and the Spanish Easy Read are held to each other in
   both directions exactly as the English pair is. The spellings come from each
   mustMention entry's anyEs list. Two English boundaries share one Spanish
   spelling because the reviewed Spanish question merges them (heat stroke and
   heat exhaustion are both "golpe de calor"; boot camp and basic training are
   both "entrenamiento basico"), which is written down in core.es.json's
   easyReadNote rather than papered over with a Spanish term the question does
   not use.
=========================================================================== */

/** Long Spanish words the Easy Read layer keeps on purpose. Same rule as the
    English list: a defined term the question is about, with no shorter word
    that means it. */
const ES_EASY_ALLOWED_LONG_WORDS: { word: string; why: string }[] = [
  { word: "discapacidad", why: 'the word Spanish speakers use about themselves and the word the disabling-condition item is about; "persona con discapacidad" is also the person-first form the language gate requires, so no shorter noun is available' },
  { word: "entrenamiento", why: 'only ever inside "entrenamiento basico", which is what the United States military calls basic training and the boundary the veteran-status question turns on' }
];
const esEasyAllowed = new Set(ES_EASY_ALLOWED_LONG_WORDS.map((e) => e.word));

const MIN_FERNANDEZ_HUERTA_EASY = 85;
const MAX_SENTENCE_WORDS_ES_EASY = 10;
const MAX_SYLLABLES_ES_EASY = 4;

/** Longest sentence in words, Spanish, through the same splitter and the same
    name filtering the scores use. */
function esLongestSentenceWords(raw: string): number {
  const lengths = esSentencesIn(raw).map((t) => esWordsIn(filterNames(t)).length);
  return lengths.length ? Math.max(...lengths) : esWordsIn(filterNames(raw)).length;
}

function esLongWordsIn(raw: string): string[] {
  const words = esWordsIn(filterNames(raw));
  return [...new Set(words.filter((w) => esSyllablesIn(w) > MAX_SYLLABLES_ES_EASY).map((w) => w.toLowerCase()))];
}

/** The instrument as a Spanish reader meets it: every item overlaid, so what
    is scored below is what the app really draws. A per-string fallback to
    English would show up here as an English string inside a Spanish corpus,
    which the second test in this block is what catches. */
const esEasyItems: Item[] = easyItems.map((i) => localizeItem(i, esInstrument.items[i.id]));

function esEasyReadStrings(): Str[] {
  const out: Str[] = [];
  for (const item of esEasyItems) {
    const er = item.easyRead;
    if (!er) continue;
    const rec = er as unknown as Record<string, unknown>;
    for (const f of EASY_FIELDS) {
      const v = rec[f];
      if (typeof v === "string") out.push({ key: `core.es.json ${item.id}.easyRead.${f}`, text: v });
    }
    for (const v of ["minorVariant", "housedVariant"] as const) {
      const variant = rec[v] as Record<string, unknown> | undefined;
      if (!variant) continue;
      for (const f of EASY_FIELDS) {
        const t = variant[f];
        if (typeof t === "string") out.push({ key: `core.es.json ${item.id}.easyRead.${v}.${f}`, text: t });
      }
    }
  }
  return out;
}

function esEasyReadLabels(): Str[] {
  const out: Str[] = [];
  for (const item of esEasyItems) {
    for (const o of item.easyRead?.options ?? []) {
      out.push({ key: `core.es.json ${item.id}.easyRead.option[${o.value}].label`, text: o.label });
      if (o.labelProxy) out.push({ key: `core.es.json ${item.id}.easyRead.option[${o.value}].labelProxy`, text: o.labelProxy });
    }
  }
  return out;
}

const ES_EASY_ALL = esEasyReadStrings();
const ES_EASY_LABELS = esEasyReadLabels();

describe("reading level, tier 0 Spanish: the corpus is Spanish, and it is all of it", () => {
  it("scores exactly the strings the English tier does, one for one", () => {
    /* The overlay is per string, so a half-translated item would leave English
       in this corpus and every score below would be measuring English with a
       Spanish formula. Comparing the two counts is the structural half. */
    expect(ES_EASY_ALL.length).toBe(EASY_ALL.length);
    expect(ES_EASY_LABELS.length).toBe(EASY_LABELS.length);
    expect(ES_EASY_ALL.length + ES_EASY_LABELS.length).toBe(168);
    expect(ES_EASY_ALL.every((s) => s.text.length > 0)).toBe(true);
  });

  it("no scored string is the English one it replaced", () => {
    const english = new Set(EASY_ALL.concat(EASY_LABELS).map((s) => s.text));
    const untranslated = ES_EASY_ALL.concat(ES_EASY_LABELS).filter((s) => english.has(s.text)).map((s) => s.key);
    expect(untranslated, "an English string inside the Spanish Easy Read corpus").toEqual([]);
  });

  it("every allowlisted Spanish word carries a reason, is really long, and is really used", () => {
    for (const e of ES_EASY_ALLOWED_LONG_WORDS) {
      expect(e.why.length, e.word).toBeGreaterThan(20);
      expect(esSyllablesIn(e.word), `${e.word} is not over ${MAX_SYLLABLES_ES_EASY} syllables; it does not need an exemption`)
        .toBeGreaterThan(MAX_SYLLABLES_ES_EASY);
    }
    const used = new Set(ES_EASY_ALL.concat(ES_EASY_LABELS).flatMap((s) => esLongWordsIn(s.text)));
    const dead = ES_EASY_ALLOWED_LONG_WORDS.filter((e) => !used.has(e.word)).map((e) => e.word);
    expect(dead, "an exemption for a word nobody writes any more").toEqual([]);
  });
});

describe(`reading level, tier 0 Spanish: nothing scores below Fernandez-Huerta ${MIN_FERNANDEZ_HUERTA_EASY}`, () => {
  it("every Spanish Easy Read question, help text and variant", () => {
    const rows = ES_EASY_ALL
      .map((s) => ({ s, m: measureEs(s.text) }))
      .filter((r) => r.m.score < MIN_FERNANDEZ_HUERTA_EASY)
      .sort((a, b) => a.m.score - b.m.score);
    expect(
      esReport(rows),
      `${rows.length} Spanish Easy Read string(s) below ${MIN_FERNANDEZ_HUERTA_EASY}. Shorter words, or one idea per line.`
    ).toBe("");
  });

  it("proves the floor on fixtures, in both directions", () => {
    /* A floor two bands above tier 1 has to be shown to reject Spanish that
       tier 1 would pass, or it is not a different gate at all. */
    const tierOneWouldPass =
      "Permanente es un lugar donde usted podía quedarse todo el tiempo que quisiera, " +
      "con su nombre en el contrato o sin él.";
    expect(measureEs(tierOneWouldPass).score).toBeGreaterThanOrEqual(MIN_ES_SCORE);
    expect(measureEs(tierOneWouldPass).score).toBeLessThan(MIN_FERNANDEZ_HUERTA_EASY);
    const easyRead = "Use la edad de hoy.\nNo use una edad que viene pronto.";
    expect(measureEs(easyRead).score).toBeGreaterThanOrEqual(MIN_FERNANDEZ_HUERTA_EASY);
  });
});

describe(`reading level, tier 0 Spanish: no sentence runs past ${MAX_SENTENCE_WORDS_ES_EASY} words`, () => {
  it("every Spanish Easy Read string, longest sentence", () => {
    const rows = ES_EASY_ALL
      .map((s) => ({ s, longest: esLongestSentenceWords(s.text) }))
      .filter((r) => r.longest > MAX_SENTENCE_WORDS_ES_EASY);
    expect(
      rows.map((r) => `${r.s.key}: longest sentence ${r.longest} words`).join("\n"),
      "a maximum, not an average: the reader meets the long sentence alone"
    ).toBe("");
  });

  it("counts the longest sentence and not the average", () => {
    const hidden = "Sí. No. Puede ser. Esto es sobre la noche de ayer y no sobre la noche de hoy ni la de mañana.";
    expect(measureEs(hidden).avgSentenceWords).toBeLessThanOrEqual(MAX_AVG_SENTENCE_WORDS_ES);
    expect(esLongestSentenceWords(hidden)).toBeGreaterThan(MAX_SENTENCE_WORDS_ES_EASY);
  });
});

describe(`reading level, tier 0 Spanish: no word runs past ${MAX_SYLLABLES_ES_EASY} syllables`, () => {
  it("every Spanish Easy Read string", () => {
    const bad: string[] = [];
    for (const s of ES_EASY_ALL) {
      for (const w of esLongWordsIn(s.text)) if (!esEasyAllowed.has(w)) bad.push(`${s.key}: "${w}"`);
    }
    expect(bad.join("\n"), "use a shorter word, or add a reasoned entry to ES_EASY_ALLOWED_LONG_WORDS").toBe("");
  });

  it("every Spanish Easy Read answer label", () => {
    const bad: string[] = [];
    for (const s of ES_EASY_LABELS) {
      for (const w of esLongWordsIn(s.text)) if (!esEasyAllowed.has(w)) bad.push(`${s.key}: "${w}"`);
    }
    expect(bad.join("\n")).toBe("");
  });

  it("catches the long words this layer is most likely to reach for", () => {
    /* Every one of these is a word the reviewed STANDARD Spanish uses and the
       Easy Read layer had to find a way around, so the rule is doing work
       rather than describing what was written anyway. */
    for (const w of ["organización", "obligatorio", "aproximado", "veterinario", "adolescencia", "abandonado"]) {
      expect(esSyllablesIn(w), w).toBeGreaterThan(MAX_SYLLABLES_ES_EASY);
      expect(esEasyAllowed.has(w), `${w} is exempt, and it should not be`).toBe(false);
      expect(esLongWordsIn(`Esto cuenta como algo ${w} aquí.`)).toContain(w);
    }
    // ... and the ordinary four-beat words it is allowed to keep.
    for (const w of ["emergencia", "tratamiento", "emocional", "vivienda", "albergue", "persona"]) {
      expect(esLongWordsIn(`Esto cuenta como una ${w} aquí.`), w).toEqual([]);
    }
  });
});

describe("reading level, tier 0 Spanish: simpler words are not a smaller question, in Spanish either", () => {
  it("every boundary the map declares is written in Spanish too", () => {
    const without: string[] = [];
    for (const item of easyItems) {
      for (const entry of item.easyRead?.mustMention ?? []) {
        if (!entry.anyEs || entry.anyEs.length === 0) without.push(`${item.id}: "${entry.concept}"`);
      }
    }
    expect(without.join("\n"), "a boundary with no anyEs is a boundary the Spanish layer is not held to").toBe("");
    const total = easyItems.reduce((n, i) => n + (i.easyRead?.mustMention.length ?? 0), 0);
    expect(total).toBe(164);
  });

  it("carries every declared boundary into every Spanish voice and variant", () => {
    const problems = esEasyItems.flatMap((i) => checkEasyReadParity(i, "es"));
    expect(problems.join("\n")).toBe("");
  });

  it("refuses a Spanish boundary the Spanish wording lacks, one the simple Spanish drops, and a missing anyEs", () => {
    const base = {
      id: "demo", version: "1.0.0", construct: "gating", purpose: "fixture",
      wording: "¿Se quedó usted afuera en los últimos 3 años?",
      wordingProxy: "¿Se quedó esa persona afuera en los últimos 3 años?",
      responseType: "boolean", allowUnknown: true, allowDecline: true, sensitivity: "low",
      telemetryEligible: false, translationKey: "core.demo",
      readingLevelStatus: "pending", cognitiveTestingStatus: "pending", reviewStatus: "placeholder"
    } as unknown as Item;

    const invented = { ...base, easyRead: {
      wording: "¿Se quedó usted afuera?", wordingProxy: "¿Se quedó esa persona afuera?",
      helpText: "Un refugio seguro cuenta.",
      mustMention: [{ concept: "a safe haven counts", any: ["safe haven"], anyEs: ["refugio seguro"] }]
    } } as unknown as Item;
    expect(checkEasyReadParity(invented, "es").join("\n")).toMatch(/is in no standard string/);

    const dropped = { ...base, easyRead: {
      wording: "¿Se quedó usted afuera?", wordingProxy: "¿Se quedó esa persona afuera?",
      helpText: "Cuenta cualquier tiempo.",
      mustMention: [{ concept: "the past 3 years", any: ["3 years"], anyEs: ["3 años"] }]
    } } as unknown as Item;
    expect(checkEasyReadParity(dropped, "es").join("\n")).toMatch(/is gone/);

    const honest = { ...base, easyRead: {
      wording: "¿Se quedó usted afuera?", wordingProxy: "¿Se quedó esa persona afuera?",
      helpText: "Piense en los últimos 3 años.",
      mustMention: [{ concept: "the past 3 years", any: ["3 years"], anyEs: ["3 años"] }]
    } } as unknown as Item;
    expect(checkEasyReadParity(honest, "es")).toEqual([]);

    const noSpanish = { ...base, easyRead: {
      wording: "¿Se quedó usted afuera?", wordingProxy: "¿Se quedó esa persona afuera?",
      helpText: "Piense en los últimos 3 años.",
      mustMention: [{ concept: "the past 3 years", any: ["3 years"] }]
    } } as unknown as Item;
    expect(checkEasyReadParity(noSpanish, "es").join("\n")).toMatch(/carries no anyEs/);
    // The English direction of the same item never asks for anyEs at all.
    expect(checkEasyReadParity(noSpanish, "en").join("\n")).not.toMatch(/carries no anyEs/);
  });
});

/* ---------------------------------------------------------------------------
   THE OUT-LOUD TEST, THE PART A MACHINE CAN HOLD (v0.97.0).

   Owner, 2026-10-02, on "Where were you staying just before this time without
   housing began?": "This is a terribly worded question. We need to go through
   [both sites] and make sure there are no stupidly worded questions
   like that, or just sentences in general."

   That sentence passed every gate in this file. It is grade 4, it is twelve
   words, and nobody would ever say it out loud. Reading level measures how
   long the words and sentences are; it cannot hear a stacked time clause, a
   noun doing a verb's work, or a question that makes the listener hold a
   condition before they know what is being asked. So the rule above
   readability is a human one, written in docs/DESIGN_SYSTEM.md section 6b:
   would a tired shelter worker say this out loud, to a tired person, in one
   breath, without rereading it; would the person understand it the first
   time; does it ask one thing.

   What follows is only the cheap mechanical half of that test: the specific
   constructions the 2026-10-02 pass found and removed, so the obvious ones
   cannot come back one sentence at a time. It does not certify that anything
   reads well. A sentence can pass all of this and still fail the human test,
   and the human test wins.

   Three kinds of check, each proven to fire on a fixture before it is trusted:
     1. A denylist of phrases, English and Spanish, each one a construction the
        pass actually removed, with the reason beside it.
     2. Prepositional chains: three prepositional phrases stacked one inside
        the next ("for these questions in English at any time"), or three
        prepositions in a row.
     3. Front-loaded questions: a question that opens with a condition (If,
        When, Before, In the past 12 months...) and runs more than six words
        before the listener reaches what is being asked.

   Scope is everything a person being assessed reads or hears (tier 1 and the
   Easy Read layer, English and Spanish, every voice, every answer label) plus
   the worker strings for the phrase list. The register rows are not here: a
   decided row is a record of what a reviewer read and is never rewritten.
--------------------------------------------------------------------------- */
const OUT_LOUD_DENY_EN: { rx: RegExp; why: string }[] = [
  { rx: /\bthis time without\b/i, why: "a noun phrase standing in for 'since you lost your place' (the screenshot question)" },
  { rx: /\bthis (?:current )?period\b/i, why: "'this period' as a stand-in for now; say what it is" },
  { rx: /\bjust before this\b/i, why: "a time clause with no anchor the listener can hold" },
  { rx: /\bprior to\b/i, why: "nobody says 'prior to' out loud; say 'before'" },
  { rx: /\bthe time (?:you are|they are|the person is) in now\b/i, why: "'the time you are in now' is 'this stretch', said the long way" },
  { rx: /\b(?:in|during|over) the (?:past|last) (?:\d+|one|two|three|six|twelve) (?:days?|weeks?|months?|years?),? (?:have|has|did|do|does|were|was|are|is) (?:you|they|the person)\b/i, why: "the time window before the question: ask first, or say 'Think about the past 12 months.' as its own sentence" },
  { rx: /\bnot what this asks about\b/i, why: "say 'This is not about ...'" },
  { rx: /\bmade it possible for\b/i, why: "a nominal chain for 'helped'" },
  { rx: /\bexpected to be long-lasting\b/i, why: "passive plus an adjective for 'long-term'" },
  { rx: /\bthis takes in\b/i, why: "'takes in' for 'means'" },
  { rx: /\bThat holds when\b/, why: "a written-English hinge; say 'That is true if'" },
  { rx: /\bbeing without housing is a\b/i, why: "a gerund subject doing a verb's work" },
  { rx: /\b(?:the|an?) unsafe situation\b/i, why: "an abstract noun for a person or a place" },
  { rx: /(?:^|[.!?]\s+)Noting\b/, why: "a sentence that opens on a gerund ('Noting what kind of animals...')" },
  { rx: /\bnights housed\b/i, why: "'nights housed' for 'nights in housing'" },
  { rx: /\bphone call\b/i, why: "never 'call' in this network's copy; 'a phone' is what is offered" },
  { rx: /\bIf leaving is\b/i, why: "a gerund subject; say who is leaving" },
  { rx: /\bnot the same answer\b/i, why: "tell the person which answer to pick instead" }
];
const OUT_LOUD_DENY_ES: { rx: RegExp; why: string }[] = [
  { rx: /\beste tiempo sin vivienda\b/i, why: "the Spanish twin of 'this time without housing'" },
  { rx: /\beste per[íi]odo\b/i, why: "'este período' as a stand-in for now" },
  { rx: /\bjusto antes de este\b/i, why: "a time clause with no anchor" },
  { rx: /\bes el tiempo (?:en el que está|de ahora)(?![\wáéíóúñ])/i, why: "'the time you are in now', in Spanish" },
  { rx: /\bno es lo que pregunta esto\b/i, why: "say 'Esto no es sobre ...'" },
  { rx: /\bhizo posible que\b/i, why: "a nominal chain for 'le ayudó'" },
  { rx: /\besa situaci[óo]n que no es segura\b/i, why: "an abstract noun for a person or a place" },
  { rx: /\babarca\b/i, why: "officialese for 'es sobre' or 'cuenta'" },
  { rx: /\bdel bolsillo\b/i, why: "tell the person which answer to pick instead" }
];
const OUT_LOUD_PREPS = "of|in|on|at|for|from|with|without|about|before|after|during|into|under|over|between|through|within|across|near|behind|beside|among|around|against|along|toward|upon|onto";
const OUT_LOUD_DETS = "the|a|an|this|that|these|those|my|your|their|his|her|its|our|some|any|each|every|one";
/* PREP (det) word PREP (det) word PREP: three phrases, each inside the next.
   The word between two prepositions may not itself be a preposition or a
   conjunction, so "with or without your name" is one phrase and not two. */
const OUT_LOUD_CHAIN = new RegExp(
  `\\b(?:${OUT_LOUD_PREPS})\\s+(?:(?:${OUT_LOUD_DETS})\\s+)?(?!(?:${OUT_LOUD_PREPS}|or|and)\\b)[\\w'’-]+\\s+` +
  `(?:${OUT_LOUD_PREPS})\\s+(?:(?:${OUT_LOUD_DETS})\\s+)?(?!(?:${OUT_LOUD_PREPS}|or|and)\\b)[\\w'’-]+\\s+(?:${OUT_LOUD_PREPS})\\b`,
  "i"
);
const OUT_LOUD_RUN = new RegExp(`\\b(?:${OUT_LOUD_PREPS})\\s+(?:${OUT_LOUD_PREPS})\\s+(?:${OUT_LOUD_PREPS})\\b`, "i");
const OUT_LOUD_MAX_FRONT_WORDS = 6;
const FRONT_EN = /^(?:If|When|Before|After|Since|Although|Because|Once|While|Unless|Just before|Right before|In the (?:past|last|next)|Over the (?:past|last)|During)\b[^,?]*,[^?]*\?$/;
const FRONT_ES = /^(?:Si|Cuando|Antes de|Después de|Justo antes de|Desde que|Aunque|Porque|Mientras|En (?:los|las) (?:últim[oa]s|próxim[oa]s))\b[^,¿?]*,\s*¿[^?]*\?$/;

/** The front-loaded clause, if this sentence is a question that opens on one
    and runs past the limit before it gets to the question. */
function frontLoaded(sentence: string, lang: "en" | "es"): string | null {
  const t = sentence.trim();
  if (!(lang === "en" ? FRONT_EN : FRONT_ES).test(t)) return null;
  const head = t.slice(0, t.indexOf(","));
  const n = (lang === "en" ? wordsIn(head) : esWordsIn(head)).length;
  return n > OUT_LOUD_MAX_FRONT_WORDS ? `${n} words before the question: "${head}"` : null;
}

/** Every instrument answer label, in both languages, standard and Easy Read. */
function outLoudLabels(): { en: Str[]; es: Str[] } {
  const en: Str[] = [];
  const es: Str[] = [];
  const esItems = esInstrument.items as Record<string, Record<string, unknown>>;
  for (const it of [...instrument.core, ...instrument.modules.flatMap((m) => m.items)]) {
    for (const o of it.options ?? []) {
      en.push({ key: `${it.id}.options.${o.value}`, text: o.label });
      if (o.labelProxy) en.push({ key: `${it.id}.options.${o.value}.proxy`, text: o.labelProxy });
    }
    for (const na of it.namedAnswers ?? []) {
      en.push({ key: `${it.id}.namedAnswers.${na.value}`, text: na.label });
      en.push({ key: `${it.id}.namedAnswers.${na.value}.proxy`, text: na.labelProxy });
    }
    const tr = esItems[it.id];
    const walk = (o: unknown, path: string) => {
      if (typeof o === "string") { if (/label/i.test(path)) es.push({ key: `core.es.json ${it.id}${path}`, text: o }); return; }
      if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
    };
    walk(tr?.options, ".options");
    walk(tr?.namedAnswers, ".namedAnswers");
  }
  return { en, es };
}

const OUT_LOUD_LABELS = outLoudLabels();
const OUT_LOUD_EN: Str[] = [
  ...instrumentStrings(), ...appRegionStrings(), ...branches.strings, ...personaBanners(),
  ...landingParticipantStrings(), ...EASY_ALL, ...EASY_LABELS, ...OUT_LOUD_LABELS.en
];
const OUT_LOUD_ES: Str[] = [...ES_ALL, ...ES_EASY_ALL, ...ES_EASY_LABELS, ...OUT_LOUD_LABELS.es];

function outLoudFindings(corpus: Str[], lang: "en" | "es", structural: boolean): string[] {
  const deny = lang === "en" ? OUT_LOUD_DENY_EN : OUT_LOUD_DENY_ES;
  const out: string[] = [];
  for (const s of corpus) {
    for (const d of deny) if (d.rx.test(s.text)) out.push(`${s.key}: ${d.rx} (${d.why})\n    ${s.text}`);
    const sentences = lang === "en" ? sentencesIn(s.text) : esSentencesIn(s.text);
    for (const sentence of sentences) {
      if (structural && lang === "en") {
        const c = OUT_LOUD_CHAIN.exec(sentence) ?? OUT_LOUD_RUN.exec(sentence);
        if (c) out.push(`${s.key}: prepositional chain "${c[0]}"\n    ${sentence}`);
      }
      const f = frontLoaded(sentence, lang);
      if (f) out.push(`${s.key}: front-loaded question, ${f}\n    ${sentence}`);
    }
  }
  return out;
}

describe("the out-loud test: the constructions the 2026-10-02 pass removed stay removed", () => {
  it("reads a real corpus in both languages, every voice, every answer label", () => {
    expect(OUT_LOUD_EN.length).toBeGreaterThan(600);
    expect(OUT_LOUD_ES.length).toBeGreaterThan(600);
    expect(OUT_LOUD_EN.some((s) => s.key.includes("housing_trajectory.wording"))).toBe(true);
    expect(OUT_LOUD_ES.some((s) => s.key.includes("housing_trajectory") && s.key.includes("wording"))).toBe(true);
    expect(OUT_LOUD_EN.some((s) => s.key.endsWith(".options.own_housing_eviction"))).toBe(true);
    expect(OUT_LOUD_ES.some((s) => s.key.includes(".options.own_housing_eviction"))).toBe(true);
  });

  it("no English sentence a person reads or hears uses a denied construction", () => {
    expect(outLoudFindings(OUT_LOUD_EN, "en", true).join("\n")).toBe("");
  });

  it("no Spanish sentence a person reads or hears uses a denied construction", () => {
    expect(outLoudFindings(OUT_LOUD_ES, "es", true).join("\n")).toBe("");
  });

  it("the worker's half of the results page carries none of the time stand-ins either", () => {
    /* Tier 2 is held to the phrases that misstate WHEN, which is the defect
       that started this, and to the network's no-"call" rule. The rest of the
       list is tier 1's: "That holds when" still appears twice in worker prose
       and is a style note there, not a misreading. */
    const timeRules = new Set(OUT_LOUD_DENY_EN.slice(0, 6).map((d) => String(d.rx)).concat(String(/\bphone call\b/i)));
    const findings = outLoudFindings(WORKER_ALL, "en", false)
      .filter((f) => !/front-loaded/.test(f) && [...timeRules].some((r) => f.includes(r)));
    expect(findings.join("\n")).toBe("");
  });

  it("every check fires on the sentence it was written for, and passes its rewrite", () => {
    const en = (text: string) => outLoudFindings([{ key: "fixture", text }], "en", true);
    const es = (text: string) => outLoudFindings([{ key: "fixture", text }], "es", true);
    // The screenshot, and what replaced it.
    expect(en("Where were you staying just before this time without housing began?")).not.toEqual([]);
    expect(en("Where were you staying right before you ended up with no place to live?")).toEqual([]);
    expect(es("¿Dónde se quedaba usted justo antes de este tiempo sin vivienda?")).not.toEqual([]);
    expect(es("¿Dónde estaba usted justo antes de quedarse sin un lugar donde vivir?")).toEqual([]);
    // One must-fail per English phrase, so a pattern that has rotted is caught.
    const enBad = [
      "Think about this time without housing.", "Short stays do not restart this period.", "Where were you just before this?", "Prior to entry, where did you stay?",
      "This means the time you are in now.", "In the past 12 months, have you tried to end your life?",
      "Court orders are not what this asks about.", "What made it possible for you to stay housed?",
      "A condition that is expected to be long-lasting.", "This takes in every child.", "That holds when the stay was short.",
      "Being without housing is a danger to life.", "Do you want help leaving the unsafe situation?",
      "Noting how many helps too.", "Two times count when 7 nights housed came between them.",
      "Help can be a ride or a phone call.", "If leaving is close, planning starts now.", "A paid room is not the same answer."
    ];
    expect(enBad.length).toBe(OUT_LOUD_DENY_EN.length);
    for (const s of enBad) expect(en(s), s).not.toEqual([]);
    const esBad = [
      "Piense en este tiempo sin vivienda.", "No reinician este período.", "Justo antes de este, ¿dónde estaba?",
      "Es el tiempo en el que está ahora.", "Un lugar así no es lo que pregunta esto.", "¿Qué hizo posible que usted siguiera?",
      "¿Quiere ayuda para salir de esa situación que no es segura?", "Esto abarca a todo hijo.", "Un cuarto pagado del bolsillo."
    ];
    expect(esBad.length).toBe(OUT_LOUD_DENY_ES.length);
    for (const s of esBad) expect(es(s), s).not.toEqual([]);
    // The structural checks.
    expect(en("You can ask for these questions in English at any time.")).not.toEqual([]);
    expect(en("You can ask for these questions in English any time.")).toEqual([]);
    expect(en("Permanent means a place you could stay, with or without your name on a lease.")).toEqual([]);
    expect(en("If you have stayed outside or in a shelter more than once in three years, how many times?")).not.toEqual([]);
    expect(en("Just before you went in, were you staying outside?")).toEqual([]);
    expect(en("In the next two weeks, will you lose the place where you are staying?")).toEqual([]);
    expect(es("Si usted se ha quedado afuera más de una vez en tres años, ¿cuántas veces?")).not.toEqual([]);
    expect(es("En las próximas dos semanas, ¿va a perder usted el lugar donde se queda?")).toEqual([]);
  });
});
