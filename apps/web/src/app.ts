/**
 * GEAR assessment beta preview UI, v0.2.0-a11y.
 * Patterns per GOV.UK Design System + WCAG 2.2 AA:
 * one thing per page; question as h1/legend; radios (never pre-selected)
 * with "I do not know / prefer not to answer" after an "or" divider;
 * numbers as text + inputmode=numeric (never type=number); month/year as
 * two separate fields; validate on Continue only (novalidate, fields never
 * cleared); error summary "There is a problem" with anchor links + focus;
 * "Error: " title prefix; check-your-answers with Change links; focus moved
 * to h1 on every screen change; 44px+ targets.
 * Memory-only: answers live in JS variables. Nothing persists or transmits.
 */
import {
  InstrumentSpecSchema,
  InstrumentTranslationSchema,
  englishValueForKey,
  isPausedEpisodeSituation,
  localizeInstrument,
  resolveOptionLabel,
  resolveVariant,
  type VariantContext,
  type Item,
  type InstrumentSpec,
  type Phase
} from "@heat/instrument-schema";
import {
  runAssessment,
  evalCondition,
  pruneUnaskedAnswers,
  checkConsistency,
  isCountingRule,
  isPreparationOnly,
  resolvingItemsForChronicity,
  CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD,
  type AssessmentInput,
  type AnswerState,
  type AnswerSource
} from "@heat/assessment-engine";
import type { AdministrationMode, AssessmentResultPayload, FlagId, InterventionOption, LocalConfig, MissingKind, PrioritizationFact } from "@heat/output-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
// Deployment-selected local config. "@deployment/local-config.json" is an
// esbuild alias (see build:app in package.json and tools/build-deployment.mjs);
// tsc resolves it to beta-public via tsconfig paths. Every deployment build
// swaps ONLY this file: shared code stays byte-identical across communities
// (the pilot plan, section 4, no-silent-divergence rule).
import configJson from "@deployment/local-config.json";
/* The Spanish instrument (IR-15). A PARALLEL file: it can restate a question,
   and it cannot touch an id, a version, an option value, a condition or a
   rule, because InstrumentTranslationSchema has nowhere to say any of those.
   Parsed here for the same reason the English one is: a malformed translation
   should fail on the first line of the bundle, not on somebody's screen. */
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";
/* The answers a community configuration may hide, each with its twin. Shared
   with tools/build-deployment.mjs, which refuses any other. */
import hideableJson from "./hideable-options.json";
/* The words a community configuration may keep out of help text, with every
   form each takes, and the one sentence filter the build tools use as well. */
import hideableTermsJson from "./hideable-terms.json";
import { dropHiddenSentences, resolveHiddenTerms, type HideableTermRow } from "./hidden-terms.mjs";
import { LANGS, clearStoredLang, getLang, isLang, readStoredLang, setLang, t, ti, untranslatedKeys, type Lang } from "./i18n";

const baseInstrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const esInstrument = InstrumentTranslationSchema.parse(esInstrumentJson);
/* The ONE instrument every screen reads. Localizing the ITEM rather than each
   accessor is deliberate: wordingFor, helpFor, rangeHintFor, labelFor and
   namedLabelFor keep their single voice-and-situation fallback chain, so a
   Spanish screen can never select a different variant from the English one,
   and a field with no Spanish simply keeps its English string. */
setLang(readStoredLang());
let instrument: InstrumentSpec = localizeInstrument(baseInstrument, esInstrument, getLang());
const localConfig = configJson as LocalConfig;
/* ---------------------------------------------------------------------------
   SPANISH FOR THE ASSESSMENT IS A DEPLOYMENT DECISION. READING ABOUT GEAR
   IS NOT.

   GEAR's Spanish is published as a draft: written to the register's own voice
   rules, gated for parity and for person-first Spanish, and never put in front
   of a certified reviewer or a Spanish-speaking reader in a cognitive test.
   That is an honest state for a page somebody reads about the tool, and it is
   not an honest state for the instrument itself, where a mistranslated
   question changes what a person answers and therefore what the engines
   determine. A community whose first pilot will meet real households is
   entitled to say "not until somebody has reviewed it", and until this release
   it had no way to say it: the language control is shared chrome on all eight
   pages and switched everything at once.

   So the gate is on the ROUTE, not on the site. The informational pages keep
   both languages everywhere, on every deployment, because a Spanish speaker
   deciding whether to trust this tool should be able to read what it claims,
   what it refuses to do and what their rights are, in Spanish, whatever the
   local pilot has decided about the questionnaire. Only /assessment narrows,
   and it says why in both languages rather than hiding the control.

   Absent means every language the build ships, which is what the public beta
   is: en and es. */
const PARTICIPANT_LANGUAGES: readonly Lang[] =
  (localConfig.participantLanguages as readonly Lang[] | undefined) ?? LANGS;
/** Whether the ASSESSMENT may render in Spanish on this deployment. */
const assessmentSpanishOffered = PARTICIPANT_LANGUAGES.includes("es");
/** The stored preference, narrowed to what this route is allowed to render. */
const routeLang = (pref: Lang): Lang => (assessmentSpanishOffered || pref !== "es" ? pref : "en");
const root = document.getElementById("app")!;
const docEl = document.documentElement;

const answers = new Map<string, AnswerState>();
/* ---------------------------------------------------------------------------
   WHERE AN ANSWER CAME FROM, AND WHAT THE PERSON IS OWED BEFORE IT COUNTS
   (0.36.0-pilot, IR-49).

   GEAR has no pre-fill yet: nothing in this build writes into these two, and a
   public session leaves both empty. They exist because the RULE has to exist
   before the feature does, and because a rule added afterwards is a rule some
   pre-fill has already shipped without.

   The rule is one sentence. An answer that arrived from a record is shown to
   the worker as "from the record, confirm or change", and it does not count
   as the person's answer until they have seen it. A record is what somebody
   wrote down on an earlier day. The person is in the room now, and they are
   the authority on their own life.
--------------------------------------------------------------------------- */
const answerSources = new Map<string, AnswerSource>();
const recordConfirmed = new Set<string>();
/** Answers still waiting to be confirmed with the person. Empty today. */
function unconfirmedRecordAnswers(): string[] {
  return [...answerSources.entries()]
    .filter(([id, src]) => src === "record" && answers.has(id) && !recordConfirmed.has(id))
    .map(([id]) => id);
}
let index = 0;
let returnToReview = false;
let mode: AdministrationMode | null = null;
let isSample = false;
/** Which sample persona is on screen, when one is. Always set and cleared
    together with isSample. */
let samplePersona: SamplePersona | null = null;
/** Results view: the client's page and the case manager's page are different
    documents. null = derive from administration mode on first render. */
let view: "client" | "worker" | null = null;
/** Set when danger-now or medical-now was answered yes and the person chose to
    continue. Drives a persistent red strip on every remaining screen. */
let dangerAcknowledged = false;
/** Set once the stop-after-diversion offer has been shown, so someone who
    changes an answer and comes back through natural_support is not offered the
    same thing twice. Reset when a new assessment starts. */
let diversionOffered = false;
/* One completion ping per finished assessment; reset when a new one starts. */
let completedCounted = false;
/** Optional free words for the next worker. Displayed and printed only;
    never scored, never analyzed, never in the downloaded record. */
let noteForWorker = "";
/* Flag 202 (Elisa, 2026-08-10): "the client will have no clue what the
   'outcome' of this was for ... the staff will have no way to tie this to a
   specific client/household." A finished page that names nobody cannot travel:
   the person cannot see it is theirs, and a worker cannot file it. The answer
   is NOT to collect identity. This label is typed on the results page by
   whoever is holding the device, lives in memory exactly like the answers and
   the assessor judgment, prints with the page, and is never saved, sent, or
   written into the downloadable record. Starting over erases it. */
let recordLabel = "";
/** Structured assessor judgment note (enumerated reason + required free text +
    optional case-conference escalation marker). Same memory-only contract as
    noteForWorker: displayed and printed only, never saved, never sent, never in
    the downloaded record, hidden on the sample, cleared on start-over. It
    changes no determination anywhere on the page. */
let assessorJudgmentReason = "";
let assessorJudgmentText = "";
let assessorJudgmentFlagged = false;
let assessorJudgmentRecorded = false;

/* ---------------------------------------------------------------------------
   EASY READ: "SAY IT SIMPLER" (owner-approved 2026-09-06, v0.72.0).

   Every question screen carries one button. Pressing it swaps the wording, the
   help text and, on the one item where the plain labels are genuinely hard,
   the answer labels, for the Easy Read layer the instrument carries
   (item.easyRead; see the block comment above EasyReadSchema in
   @heat/instrument-schema for what that layer is and what it may never be).
   Pressing it again puts the standard wording back.

   WHAT THIS IS, IN ONE SENTENCE THE RECORD HAS TO BE ABLE TO STAND BEHIND: a
   presentation choice, like the theme and the colour-vision mode, made by the
   person reading the screen. It is NOT a second instrument, a second item, or
   a second scoring path.

   So, in this file, three rules, and every one of them is load-bearing:

     1. Only showQuestion() and the intro's reassurance block read it. Every
        other surface, and the check-your-answers screen above all, keeps
        calling wordingFor() and gets the STANDARD wording. That is why the
        accessors below are additional functions rather than a flag inside the
        existing ones: a conditional inside wordingFor() would have put simple
        wording into the review read-back, the conflict messages, the results
        page and the printed record, and the promise this feature makes is
        precisely that it does not.
     2. Nothing about an ANSWER changes. Same item id, same item version, same
        option values, same engines, same payload. The only thing written down
        is one per-session boolean on the downloaded record (easyReadUsed),
        sitting beside the sensitive-fields tick because it is the same kind of
        fact: a decision about presentation, not about a person.
     3. Off is byte-identical to before this feature existed. The accessors
        return the standard string when the toggle is off, so the DOM of a
        session that never presses the button is what it was in v0.71.0.

   KEPT FOR THE VISIT, NOT FOR THE DEVICE (revised v0.79.0). It was stored
   like the theme, on the reasoning that somebody who needs simpler words needs
   them on the next visit too. That reasoning is right about the person and
   wrong about the machine: GEAR runs on the shared computer in a housing help
   office, and the next person sat at it is not the person who needed simpler
   words. Easy Read changes the WORDS a question is asked in, so it follows the
   same rule the language does and lasts one visit. It survives every screen,
   every redraw and every reload of this tab, which is the span the person who
   turned it on is actually here for. The rule, and the decision for every
   stored key, is at the head of apps/web/prefs.js and in
   docs/DESIGN_SYSTEM.md section 7.
--------------------------------------------------------------------------- */
const EASY_READ_KEY = "heat.gaitherdyn:easyread";
const EASY_TOGGLE_ID = "easyread-toggle";
let easyReadOn = false;
/** True once the person has turned it on at any point in this session. This,
    and only this, is what reaches the downloaded record. It is deliberately
    STICKY: a session where somebody read four questions in Easy Read and then
    switched back is still a session that used it, and a flag that flipped back
    to false would say the opposite. */
let easyReadUsed = false;

function readStoredEasyRead(): boolean {
  try { return sessionStorage.getItem(EASY_READ_KEY) === "on"; } catch { return false; }
}
function storeEasyRead(on: boolean): void {
  try { sessionStorage.setItem(EASY_READ_KEY, on ? "on" : "off"); } catch { /* private mode */ }
}

/* ---------------------------------------------------------------------------
   PROXY MODE: WHO IS ANSWERING, AND HOW THEY KNOW.

   Two required fields, asked once on the intro screen, and they live exactly
   where the write-in name and the assessor judgment live: in a JavaScript
   variable, in memory, for this tab. They are never stored, never transmitted,
   never in the payload, never in the printed page and never in the downloaded
   record. Nothing reads them; no determination can, because a proxy session
   has no determinations (docs/PROXY_MODE_POLICY.md). They exist so the person
   answering has to stop and say what they are doing before they do it, which
   is the only thing a form can do about the risk that a stranger's guess gets
   filed as somebody's housing history. Starting over erases both.
--------------------------------------------------------------------------- */
let proxyRelationship = "";
let proxyBasis = "";
/** Set once the neutral safety handoff has been shown in a proxy session, so
    a back-edit through the same question does not show it twice. */
let proxyDvHandoffShown = false;
/** Self-administered sessions open on the person's own page and stay there
    until somebody says out loud that they are staff. Reset by Start over,
    which is what makes it a per-session confirmation rather than a setting. */
let staffViewConfirmed = false;
let staffViewPromptOpen = false;
/** Set while the "are you sure" for Start over is on the screen. Nothing is
    erased while it is true; see confirmCard() for why this app has exactly one
    of these and why the safe half is the primary button. */
let startOverPromptOpen = false;

/* ---------------------------------------------------------------------------
   ONE OPT-IN, TWO ARTIFACTS THAT LEAVE THE ROOM (2026-09-04).

   v0.68.0 gave the DOWNLOAD an opt-in for the safety fields and left the
   PRINTOUT alone above the survivor-safe redactions, on the reasoning that a
   worker's sheet of paper is a case record. The same reasoning was retired for
   the Category 4 leak a day earlier and it was no better here: the facts card
   is the whole prioritization picture of one household, and the outstanding
   document count is a statement about their paperwork, printed by default onto
   a page that a worker hands across a desk, leaves on it, or drops in a shared
   file. Neither is a safety disclosure and neither is anybody's business by
   accident.

   It is the SAME checkbox as the download. Two boxes labelled almost the same
   thing, one for paper and one for the file, is how a worker ends up ticking
   the wrong one and believing they ticked both. The label says it covers both,
   because a control that governs two things and names one of them is a control
   that lies about half its job. Default off, reset by Start over. */
let includeStaffFieldsInOutput = false;

/** N whole months before today, as "YYYY-MM". The day is pinned to the 1st
    first: subtracting months from a 31st overflows into the next month and
    would quietly shorten an episode by one on some dates. Every persona's
    dates are computed this way, so no sample ever goes stale. */
function monthsAgo(n: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - n);
  return localYmd(d).slice(0, 7);
}

/** A date on the DEVICE'S OWN CALENDAR, as YYYY-MM-DD (v0.96.0).

    Every date this page wrote used to come from toISOString(), which is the
    date in Greenwich. On the US east coast that is tomorrow from 8pm (7pm
    in winter). So an assessment finished at 9:30 on the evening of 30 September
    was dated 1 October, and every month count moved with it: a person who
    became homeless in October 2025 was "about 12 months into this period"
    instead of 11, which is the chronic-duration line. The same slip dated a
    New Year's Eve record next year, a leap-day record 1 March, made the
    current month "in the future" on the morning of the 1st east of
    Greenwich, and let next month through as a start date on the last
    evening of this one. The engines take the date as an input and were
    always right about the date they were handed; this is the one place the
    page decides what today is. */
function localYmd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A made-up example person for the sample view. Nothing here is a canned
    result: the answers are fed to the same engines a real assessment uses,
    so every chip, number, and reasoning step on the page is computed. */
interface SamplePersona {
  /** Deep-link key: /assessment#sample=<id>. */
  id: string;
  /** Name of the situation, used in the heading. */
  name: string;
  /** Short label on the switcher row (four buttons must fit a phone). */
  short: string;
  /** SECT_ICONS key: the same mark rides the switcher pill and the banner
      heading, so the pill and the page it opens read as one thing. */
  ic: string;
  /** One line, carried as the switcher pill's title attribute. */
  summary: string;
  /** The paragraph on that persona's own sample banner. */
  banner: string;
  /** string[] is a multi-select answer (support_types_needed); the sample
      feeds these to the same engines a real assessment does. */
  answers: Record<string, string | number | string[]>;
}

/** Four situations, chosen because between them they exercise every path
    the tool has: chronicity met and not met, HUD Category 1 and a possible
    Category 2, all four support bands but one, the veteran, youth, family,
    and diversion routes, and the age-gated, protective-history, and
    housing-risk modules. Answers a gate prunes (disabling_condition where
    nothing triggers the chronicity module) are kept in the data anyway, so
    the persona reads as a whole person; buildInput drops them exactly as it
    does for a real assessment.

    Living situations are deliberately spread the way real assessment volume
    is: most of it happens on street outreach and at access points, not in
    shelter. One of the four is in an emergency shelter (the young adult,
    because youth shelters do assess their own residents), one is unsheltered
    and long-term, one is unsheltered in a vehicle, one is doubled up. */
/* i18n-keys[banner]: the four banner paragraphs are the first GEAR prose most people
   ever read (the tier-1 reading-level gate says so out loud), so they are
   client copy and are read through t() where the banner is rendered. */
const SAMPLE_PERSONAS: SamplePersona[] = [
  {
    id: "chronic",
    name: "Long-term homelessness",
    short: "Long-term",
    ic: "clockcal",
    summary: "Outside for more than a year with a disabling condition: the situation HUD defines as chronic.",
    banner: "A made-up example, so you can see what GEAR produces. This person is in their forties. They have been sleeping outside for about 13 months, since leaving a treatment program. In the past year they have been to the emergency room five times, and they were once hurt by the cold. This is chronic homelessness as HUD defines it. Permanent supportive housing is built for it.",
    /* Written in the order the questions are asked (instrument 0.20.0-pilot
       onward), so a reviewer can read a persona as a session rather than as a
       lookup table. Module answers follow the core item that opens them. */
    answers: {
      safety_danger_now: "no",
      safety_medical_now: "no",
      safety_fleeing_violence: "no",
      natural_support: "no",
      age_category: "45_54",
      household_adults: 1,
      household_children: 0,
      children_elsewhere: "no",
      living_situation: "unsheltered",
      housing_trajectory: "institutional_discharge",
      months_since_permanent_housing: 30,
      episode_start: monthsAgo(13),
      occasions_3yr: 2,
      months_homeless_3yr: 14,
      income_any: "no",
      housing_worked_before: "yes",
      disabling_condition: "yes",
      functional_support_need: "yes",
      support_types_needed: ["money_benefits", "health", "home_upkeep"],
      crisis_contacts_12mo: 5,
      health_cold_injury: "yes",
      health_heat_injury: "no",
      health_overdose_year: "no",
      health_suicide_attempt_year: "no",
      barrier_missing_id: "no",
      pets_any: "no",
      military_service: "no",
      barrier_active_eviction: "no",
      housing_worked_factor: "services",
      housing_worked_when: "longer_ago"
    }
  },
  {
    id: "veteran",
    name: "Veteran household",
    short: "Veteran",
    ic: "star",
    summary: "Two months sleeping in a car, first time, not chronic: the veteran doors still open.",
    banner: "A made-up example: a veteran who has been sleeping in their car. It has been about two months, since they lost an apartment. They have money coming in. No long-lasting condition was reported. A car is a place not meant for people to live in, so they count as unsheltered. They are nowhere near chronic homelessness, and they do not need to be. Help for veterans depends on having served, not on how long someone has been homeless.",
    answers: {
      safety_danger_now: "no",
      safety_medical_now: "no",
      safety_fleeing_violence: "no",
      natural_support: "no",
      age_category: "35_44",
      household_adults: 1,
      household_children: 0,
      children_elsewhere: "no",
      living_situation: "unsheltered",
      housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 3,
      episode_start: monthsAgo(2),
      occasions_3yr: 1,
      months_homeless_3yr: 2,
      income_any: "yes",
      housing_worked_before: "yes",
      disabling_condition: "no",
      functional_support_need: "no",
      crisis_contacts_12mo: 0,
      health_cold_injury: "no",
      health_heat_injury: "no",
      health_overdose_year: "no",
      health_suicide_attempt_year: "no",
      barrier_missing_id: "yes",
      pets_any: "no",
      military_service: "yes",
      barrier_active_eviction: "no",
      housing_worked_factor: "steady_money",
      housing_worked_when: "past_3_years"
    }
  },
  {
    id: "youth",
    name: "Young adult",
    short: "Young adult",
    ic: "sprout",
    summary: "Homeless for the first time at 21, with a friend they could safely stay with.",
    banner: "A made-up example: a 21-year-old who has been staying at a youth shelter for about three months. It is their first time homeless, and they have never had a place of their own to look back on. Shelter staff filled this out with them. There is someone they could safely stay with. So the first talk is about whether that stay can be made to work, before any program.",
    answers: {
      safety_danger_now: "no",
      safety_medical_now: "no",
      safety_fleeing_violence: "no",
      natural_support: "yes",
      age_category: "18_24",
      household_adults: 1,
      household_children: 0,
      children_elsewhere: "no",
      living_situation: "emergency_shelter",
      housing_trajectory: "doubled_up",
      months_since_permanent_housing: 4,
      episode_start: monthsAgo(3),
      occasions_3yr: 1,
      months_homeless_3yr: 3,
      income_any: "no",
      housing_worked_before: "no",
      disabling_condition: "no",
      functional_support_need: "no",
      crisis_contacts_12mo: 0,
      health_cold_injury: "no",
      health_heat_injury: "no",
      health_overdose_year: "no",
      health_suicide_attempt_year: "no",
      barrier_missing_id: "yes",
      pets_any: "no",
      military_service: "no",
      barrier_active_eviction: "no"
    }
  },
  {
    id: "family",
    name: "Family losing housing",
    short: "Family",
    ic: "family",
    summary: "A parent and two children staying with a friend, asked to leave within two weeks.",
    banner: "A made-up example: a parent and two children. They lost their own apartment eight months ago and have been staying with a friend since. Now they have been asked to leave within two weeks. They have never stayed outside or in a shelter. So the time questions are asked about the past, and answered 0. Most families reach a housing help office looking just like this. They are not homeless tonight under the federal rules. So the first talk is about keeping them housed, not about shelter. Whichever HUD category applies, the children have school rights under McKinney-Vento.",
    answers: {
      safety_danger_now: "no",
      safety_medical_now: "no",
      safety_fleeing_violence: "no",
      natural_support: "no",
      age_category: "25_34",
      household_adults: 1,
      household_children: 2,
      children_elsewhere: "no",
      living_situation: "doubled_up",
      /* Coherence, fixed 2026-08-11 with the situation-aware wording. This
         persona used to say it was doubled up now AND doubled up before, and
         then answer a three-month "current period on the streets or in a
         shelter" that the same question's help text excludes ("time staying
         with family or friends does not count here"). The story it is here to
         teach is prevention and diversion: they lost their own place eight
         months ago, moved in with a friend, and have never been outside or in
         a shelter. So the trajectory is the place they lost, the two timeline
         counts are 0, and the start-date question is not asked of them at all
         (episode_start.askWhen). Nothing about them is treated as missing. */
      housing_trajectory: "own_housing_eviction",
      months_since_permanent_housing: 8,
      occasions_3yr: 0,
      months_homeless_3yr: 0,
      income_any: "yes",
      housing_worked_before: "yes",
      disabling_condition: "no",
      functional_support_need: "no",
      crisis_contacts_12mo: 0,
      health_cold_injury: "no",
      health_heat_injury: "no",
      health_overdose_year: "no",
      health_suicide_attempt_year: "no",
      barrier_missing_id: "yes",
      pets_any: "no",
      military_service: "no",
      barrier_active_eviction: "no",
      housing_worked_factor: "steady_money",
      housing_worked_when: "past_3_years",
      imminent_housing_loss: "yes"
    }
  }
];

/** The sample opens on an example, never on a menu: a first-time visitor sees
    what GEAR actually produces, with the switcher above it as the way to the
    other three. Bare "#sample" and any hash that names no persona land here. */
const DEFAULT_PERSONA: SamplePersona = SAMPLE_PERSONAS[0]!;

/** Which persona a sample hash names, defaulting to the long-term example. */
function personaFromHash(): SamplePersona {
  const id = /^#sample=(.+)$/.exec(location.hash)?.[1];
  return SAMPLE_PERSONAS.find((p) => p.id === id) ?? DEFAULT_PERSONA;
}

/** Every persona is assisted (someone helping a person who is present), so
    the results page opens in the case manager view, exactly as it does after
    a real assisted assessment. */
function showSample(persona: SamplePersona) {
  renderCurrent = () => { showSample(persona); };
  answers.clear();
  mode = "assessor_administered";
  isSample = true;
  samplePersona = persona;
  for (const [id, value] of Object.entries(persona.answers)) {
    answers.set(id, { state: "answered", value });
  }
  const want = `${location.pathname}#sample=${persona.id}`;
  if (location.pathname + location.hash !== want) history.replaceState(null, "", want);
  showResults();
}

/* ---------------------------------------------------------------------------
   MINOR VARIANTS.

   A second, independent axis from voice, applied on top of it. Voice asks who
   is being spoken to; this asks whether a claim the item makes is TRUE of the
   person it is about. "How many adults, including you" with a minimum of 1 is
   not badly worded for a 16-year-old sleeping in a car alone, it is false, and
   a minor answering honestly could not leave the screen: 0 was out of range.
   The instrument carries the replacement strings (item.minorVariant) so they
   are reviewable data like every other question string; this reads them.

   Order matters and is fixed by the instrument: age_category is asked before
   the two household questions (2026-08-11 reorder, pinned by personas.test),
   so the answer is always in hand by the time a variant is needed. If it is
   not (age declined, unknown, or a future reorder), every accessor falls back
   to the adult string, which is the only safe default: it is right for
   everyone the fallback can actually reach.
--------------------------------------------------------------------------- */
function isMinor(): boolean {
  const a = answers.get("age_category");
  return a?.state === "answered" && a.value === "under_18";
}
/** The minor overrides in force for this item, or undefined. */
function minorFor(item: Item): NonNullable<Item["minorVariant"]> | undefined {
  return isMinor() ? item.minorVariant : undefined;
}

/* ---------------------------------------------------------------------------
   SITUATION VARIANTS. The second axis of the same idea, added 2026-08-11.

   Three timeline questions were written in the present tense of a street or
   shelter period ("the time you are in now", and before the 0.25.0-pilot
   readability pass, "this current period of...") and were asked of everyone,
   including the person who had just answered that last
   night was spent with family or friends. For them the question is not
   awkwardly worded, it is false, and the neighbouring help text says so in the
   next breath ("time staying with family or friends does not count here").
   The instrument carries the past-tense replacements (item.housedVariant) so
   they are reviewable data like every other question string; this reads them.

   Order matters and the instrument guarantees it: living_situation is asked
   before all three, so the answer is always in hand. If it is not (declined,
   unknown, "somewhere else", or a facility, where the period may still be
   running) every accessor falls back to the item's own string, which is the
   safe default: the street-tense question is right for everyone the fallback
   can reach.

   Minor wins over housed where an item ever carries both: age falsity is the
   stronger claim, and a 16-year-old staying with friends is told the truth
   about the adult count first. No item carries both today; guards.test says so
   out loud, so the precedence is declared rather than silently untested.
--------------------------------------------------------------------------- */
/* Named for what it decides rather than for one of the answers that reaches
   it: whether the street, shelter or safe-haven period the three timeline
   questions ask about is RUNNING tonight. Staying with family or friends and
   own housing end it, and so does a transitional housing program: that person
   is still HUD Category 1, and 24 CFR 578.3's chronic definition still does not
   count the time, so the present-tense question is as false for them as it is
   for someone on a friend's couch. See PAUSED_EPISODE_SITUATIONS in
   @heat/instrument-schema, which is the one place the list lives. */
function isEpisodePaused(): boolean {
  const a = answers.get("living_situation");
  return a?.state === "answered" && isPausedEpisodeSituation(a.value);
}
/** The housed overrides in force for this item, or undefined. */
function housedFor(item: Item): NonNullable<Item["housedVariant"]> | undefined {
  return isEpisodePaused() ? item.housedVariant : undefined;
}

/* ---------------------------------------------------------------------------
   ONE RESOLVER, AND THIS FILE ONLY SAYS WHICH CONTEXT IT IS IN.

   Which of an item's twelve possible forms a screen draws is decided by
   resolveVariant() in @heat/instrument-schema, which holds the whole
   precedence table and nothing else does. Read its block comment for the
   table; what lives here is the CONTEXT: who is answering, whether the person
   is under 18, whether they have a place tonight, and whether simpler words
   are on. Until v0.74.0 seven functions in this file each carried their own
   copy of the chain and two of the copies had already drifted apart.

   The accessors below are the vocabulary the rest of the file speaks in, and
   they are one line each on purpose. The split that matters is the one between
   them: wordingFor, helpFor, rangeHintFor and labelFor are the STANDARD
   strings, which is what check-your-answers, the conflict messages, the
   results page and the printed record read, and the three shown* accessors are
   the question screen, which is the only surface that may draw simpler words.
--------------------------------------------------------------------------- */
/** Everything that decides which string this item renders, right now. The
    `simpler` argument is the one thing a caller chooses; every other axis is a
    fact about the session. */
function variantContext(item: Item, simpler: boolean): VariantContext {
  return {
    proxy: mode === "proxy_administered",
    selfService: mode === "self_administered",
    minor: minorFor(item) !== undefined,
    housed: housedFor(item) !== undefined,
    simple: simpler
  };
}

/** Question text follows who is answering: third person when the person
    being assessed is not present. */
function wordingFor(item: Item): string {
  /* item.wording is required and is the last source, so the resolver always
     answers; the fallback is here because its type cannot know that. */
  return resolveVariant(item, "wording", variantContext(item, false)) ?? item.wording;
}

/* ---------------------------------------------------------------------------
   ONE SCREEN, ONE VOICE.

   Until 2026-08-10 wordingFor() was the whole of it: the question stem
   switched to third person in proxy mode and every other string on the screen
   stayed in second person, so a proxy assessment asked "Is someone hurting
   THEM?" and then explained underneath that "YOU never have to give details",
   with an answer list offering "My own housing". Six practitioner flags (188,
   189, 190, 192, 195, 199) were versions of the same complaint: a reviewer
   read one session and could not tell who the assessment was about.

   Every string an item renders now goes through one of these three, and
   voice.test.ts fails the build if the string a mode selects carries the wrong
   voice, so a new item cannot reintroduce the split.
--------------------------------------------------------------------------- */

/** Help text follows BOTH axes: voice, and whether an assessor exists at all.
    In self-administered mode nobody is present to be told anything, so an item
    whose help says "tell the assessor" needs its own variant there (flag 199).
    Falling back to helpText is safe only because the test proves the fallback
    reads correctly in the mode that takes it. */
function helpFor(item: Item): string | undefined {
  return withoutHiddenTerms(resolveVariant(item, "helpText", variantContext(item, false)));
}

/** Range hints are shown inside validation messages, so they carry voice too
    ("Include yourself, so at least 1" is wrong when the person is not here). */
function rangeHintFor(item: Item): string | undefined {
  return withoutHiddenTerms(resolveVariant(item, "rangeHint", variantContext(item, false)));
}

/** The floor in force for an integer item. A minor variant that reworded the
    stem and left the minimum alone would not have fixed anything: the range is
    half of what the old question asserted. */
function minFor(item: Item): number | undefined {
  return minorFor(item)?.min ?? item.min;
}

/** Answer labels. A first-person label under a third-person question is the
    most jarring version of the defect, because the reader has to decide who
    "my" is while choosing. */
function labelFor(o: { label: string; labelProxy?: string | undefined }): string {
  return mode === "proxy_administered" && o.labelProxy ? o.labelProxy : o.label;
}

/* ---------------------------------------------------------------------------
   THE TRUTHFUL ANSWER TO A COUNTED QUESTION.

   A number box has no answer list, so for two questions there was no way to
   say the true thing. "About how many months has it been since you had a
   permanent place?" told anyone who had never had one to choose "I do not
   know" (practitioner flag #225), and "about when did you start staying
   outside, in an emergency shelter, or a place not meant for people to live
   in?" is still asked of someone in a hospital who has never done any of
   those, with nothing on the screen that is true for them.

   The instrument now carries those answers as data (Item.namedAnswers) and
   they render HERE, above the "or" that separates answers from non-answers,
   because that is what they are: answers. They ride the "alt" radio group so
   the existing exclusivity rules apply unchanged (typing clears the choice,
   choosing clears the box), and they come back out of getAnswer as an ordinary
   answered value, which is the whole point: isMissing() is false for them.
--------------------------------------------------------------------------- */
function namedAnswersFor(item: Item): NonNullable<Item["namedAnswers"]> {
  return item.namedAnswers ?? [];
}
/** Same voice rule as labelFor, and labelProxy is required on a named answer
    rather than optional: every phrasing of "I have never..." is first person. */
function namedLabelFor(na: { label: string; labelProxy: string }): string {
  return mode === "proxy_administered" ? na.labelProxy : na.label;
}
/** The named answer this state carries, if any. Read by the renderer to
    restore a choice and by the review screen to print it. */
function namedAnswerOf(item: Item, a: AnswerState | undefined): { label: string; labelProxy: string } | undefined {
  if (a?.state !== "answered" || typeof a.value !== "string") return undefined;
  return namedAnswersFor(item).find((na) => na.value === a.value);
}

/* ---------------------------------------------------------------------------
   THE EASY READ ACCESSORS. Three functions, and the fallback chain in each one
   is the standard chain with one more layer on the outside.

   Read the chain in wordingFor() first: minor beats housed beats the item, and
   proxy picks the third-person twin of whichever of those won. shownWordingFor
   asks the SAME question of item.easyRead and falls back, per string, to the
   standard answer. Per-string fallback is the whole reason this is safe: an
   item, a voice or a situation with no Easy Read wording renders its ordinary
   wording rather than nothing, so the toggle can never blank a screen.

   Every one of these is called from showQuestion() and from nowhere else, by
   design. See rule 1 in the block comment near the top of this file.
--------------------------------------------------------------------------- */

/** The Easy Read layer in force for this item, or undefined when the toggle is
    off, the deployment's instrument has no layer, or this item has none. */
function easyFor(item: Item): NonNullable<Item["easyRead"]> | undefined {
  return easyReadOn ? item.easyRead : undefined;
}

/** The question stem actually drawn on the question screen. */
function shownWordingFor(item: Item): string {
  return resolveVariant(item, "wording", variantContext(item, easyFor(item) !== undefined)) ?? item.wording;
}

/** The help text actually drawn on the question screen. There is no
    easyRead.helpTextSelf: an Easy Read help text that named an assessor would
    fail voice.test.ts rule 3 in self-administered mode, so the layer is
    written without one and the fallback below can only ever reach a string
    that is right in every mode. */
function shownHelpFor(item: Item): string | undefined {
  return withoutHiddenTerms(resolveVariant(item, "helpText", variantContext(item, easyFor(item) !== undefined)));
}

/** The answer label actually drawn on the question screen. The simpler-words
    twin of an option, where the item carries one, resolves over the same
    source stack as every other string: see resolveOptionLabel in
    @heat/instrument-schema. It replaced easyOptionFor(), which existed only to
    hand an option to labelFor() so that the mode switch stayed in one place;
    there is one place now and it is the resolver. */
function shownLabelFor(item: Item, o: { value: string; label: string; labelProxy?: string | undefined }): string {
  return resolveOptionLabel(item, o, variantContext(item, easyFor(item) !== undefined));
}

/** The quiet line that says who the assessment is about, on every question
    screen and on check-your-answers (flags 188/192/195: the mode was chosen
    once on the intro and then never shown again, so a session that changed
    hands, or a printed page read later, had nothing to say who it was for).

    Written in the SAME words the person picked on the intro screen, and
    addressed to whoever is holding the device, because in assessor and proxy
    mode that is not the person being assessed. No field jargon: the strings
    are the intro's own answers, restated. Deliberately NOT .noprint. */
/* i18n-keys: read at the USE site (modeLine), never wrapped here. A const is
   evaluated once at module load, so a t() inside this literal would freeze the
   language the page happened to boot in. tools/build-i18n.mjs collects the
   values of any table carrying this marker. */
const MODE_LINES: Record<AdministrationMode, string> = {
  self_administered: "You are answering for yourself.",
  assessor_administered: "You are helping someone who is here with you.",
  proxy_administered: "You are answering for someone who is not here."
};
function modeLine(): HTMLElement | null {
  return mode ? el("p", "modeline", t(MODE_LINES[mode])) : null;
}

/* Display preferences are wired by the shared /prefs.js on every page. */

/* ---------------- helpers ---------------- */

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function button(text: string, cls: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", cls, text);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

/** The site nav is part of the page shell, so it is served with a fixed
    aria-current and cannot know which screen the app went on to render.

    SIMPLER SINCE v0.73.0. The nav used to carry a separate "Samples" item
    pointing at /assessment#sample, which is the SAME document as Assessment,
    so the marker had to be moved between two links that were one destination.
    The item is gone (the two "see samples" links on the landing page and the
    intro screen are how a reader gets there), and what is left is one link
    that is always the current page while the app is running. This is still
    the only code on the site that writes aria-current inside .sitenav. */
function syncNavCurrent(_itemId: string | null) {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("nav.sitenav a")) {
    if (link.getAttribute("href") === "/assessment") link.setAttribute("aria-current", "page");
  }
}

/* ---------------------------------------------------------------------------
   LEAVING BY ACCIDENT (v0.105.4).

   Answers live in memory and nowhere else, on purpose. Until v0.105.4 that
   also meant a refresh, the browser's Back button or a swipe back on a phone
   threw the whole assessment away with no warning, half way through and on
   the finished page. The person was then asked the violence, overdose and
   suicide questions a second time.

   Two things close it, and NEITHER STORES AN ANSWER ANYWHERE:

   1. THE BROWSER ASKS BEFORE THE PAGE IS LEFT. While a real assessment holds
      at least one answer, a `beforeunload` listener is attached, so a
      refresh, a closed tab or a link to another page gets the browser's own
      "leave this page?" question. It is attached only while there is
      something to lose and removed the moment there is not (a sample is
      nobody's, and the intro holds nothing). The words are the browser's, in
      the browser's language; this file cannot set them. Some phones never ask
      (iOS Safari does not run this event), which is what the second half is
      for.

   2. BACK STAYS INSIDE THE ASSESSMENT. Every screen after the intro adds one
      entry to the tab's history, so the browser's Back button and a swipe
      back show the screen before this one, with every answer kept, and
      Forward goes the other way. An entry carries three small numbers and
      nothing else: which page load made it, which step it is, and how many
      steps sit behind it. No answer, no question id and no address change:
      the address bar says /assessment on every step. What each step SHOWS is
      held here, in memory, with the answers.

   BACK FROM THE FIRST QUESTION never erases by itself. With answers in hand
   it shows the first question and asks the same "Start over?" question the
   Back link on that screen asks. With none, it is the intro again.

   LEAVE QUICKLY STILL LEAVES AT ONCE. It never asks, it erases the answers
   and the screen first, and it steps back out of this assessment's own
   entries before it swaps the page for the neutral one, so the Back button on
   that page does not come back here. See quickExit() at the foot of the file.

   STARTING OVER, and a page that was reloaded part way, step back out of the
   old entries the same way, so Back on the intro leaves the page as it always
   did instead of walking through thirty screens that no longer exist.
--------------------------------------------------------------------------- */
interface NavMark { boot: string; id: number; pos: number }
interface NavStep { key: string; render: () => void }
/** The screens that are not a question. Any other key is a question's id. */
const NAV_SCREEN_KEYS = new Set(["safety-stop", "proxy-handoff", "diversion-offer", "diversion-stop", "check-answers", "results", "sample"]);
/** A word made fresh by each page load, so an entry left by an earlier load of
    this tab is never mistaken for a step of this one. It is not kept anywhere
    but the tab's own history, and it says nothing about anybody. */
const NAV_BOOT = Math.random().toString(36).slice(2, 10);
/** What each of this session's history entries shows. Memory only. */
const navSteps = new Map<number, NavStep>();
let navNextId = 1;
/** True while a Back or Forward press is being answered: the screen drawn for
    it belongs to the entry the browser just moved to, so no entry is added. */
let navRestoring = false;
/** Set by Leave quickly. From then on nothing asks, nothing redraws. */
let leavingNow = false;
/** A phone number, a text message link and the record download all look like
    leaving the page to some browsers. None of them is, so none of them asks. */
let leaveQuietUntil = 0;

function navMarkOf(state: unknown): NavMark | null {
  const g = (state as { gear?: Partial<NavMark> } | null | undefined)?.gear;
  return g && typeof g.boot === "string" && typeof g.id === "number" && typeof g.pos === "number"
    ? { boot: g.boot, id: g.id, pos: g.pos }
    : null;
}
/** How many of this tool's own entries sit behind the one the tab is on. Read
    from the entry itself at load, so a page reloaded part way knows it. */
let navPos = ((): number => {
  try { return navMarkOf(history.state)?.pos ?? 0; } catch { return 0; }
})();

/** Called by setScreen for every screen drawn. */
function navRecord(key: string | null, changed: boolean): void {
  // The intro and the samples are never steps: there is nothing to go back to.
  // Nor is the worked example ("Show me how"): it is put away when it ends.
  if (key === null || isSample || exampleOn) return;
  const step: NavStep = { key, render: renderCurrent };
  try {
    const here = navMarkOf(history.state);
    const mine = here !== null && here.boot === NAV_BOOT && navSteps.has(here.id);
    if (changed && !navRestoring) {
      if (navSteps.size === 0) {
        // The entry this assessment started from. Everything counts from here.
        history.replaceState({ gear: { boot: NAV_BOOT, id: 0, pos: 0 } }, "");
        navPos = 0;
      }
      const id = navNextId++;
      history.pushState({ gear: { boot: NAV_BOOT, id, pos: navPos + 1 } }, "");
      navPos += 1;
      navSteps.set(id, step);
    } else if (mine && here !== null) {
      navSteps.set(here.id, step);
    } else if (navRestoring) {
      // A Back press landed on an entry that showed nothing of this session;
      // it shows this screen from now on.
      const id = navNextId++;
      history.replaceState({ gear: { boot: NAV_BOOT, id, pos: navPos } }, "");
      navSteps.set(id, step);
    }
  } catch {
    /* A browser that refuses history writes (some embedded views, or Safari
       past its hundred writes in thirty seconds) keeps working without the
       steps. The leave question below still stands. */
  }
}

/** Forget every step and step back out of this tool's own entries. */
function navReset(): void {
  navSteps.clear();
  const behind = navPos;
  navPos = 0;
  if (behind > 0) {
    try { history.go(-behind); } catch { /* nothing to step out of */ }
  }
}

/** A Back or Forward press reached a step of this session: show it again. */
function navRestore(step: NavStep): void {
  navRestoring = true;
  try {
    returnToReview = false;
    const queue = buildQueue();
    const complete = queue.every((q) => answers.has(q.id));
    if (!NAV_SCREEN_KEYS.has(step.key)) {
      const qi = queue.findIndex((q) => q.id === step.key);
      // A question a later answer closed is not asked again: go to what is next.
      if (qi < 0) { advance(); return; }
      index = qi;
      showQuestion();
    } else if (step.key === "check-answers" || step.key === "results") {
      // Both need every answer. With one missing, the next question comes first.
      if (!complete) { advance(); return; }
      if (step.key === "results") showResults(); else showReview();
    } else {
      step.render();
    }
    focusConfirmOrHeading();
  } finally {
    navRestoring = false;
  }
}

/** A Back press went past the first step of this session. */
function navBeforeStart(): void {
  if (answers.size === 0) {
    if (docEl.dataset.heatItem !== undefined) { showIntro(); focusHeading(); }
    else navReset();
    return;
  }
  // Never erase on a Back press. Show the first question and ask.
  navRestoring = true;
  try {
    returnToReview = false;
    index = 0;
    showQuestion();
  } finally {
    navRestoring = false;
  }
  askStartOver(QUESTION_BACK_ID);
}

const onBeforeUnload = (e: BeforeUnloadEvent): void => {
  if (leavingNow || Date.now() < leaveQuietUntil) return;
  e.preventDefault();
  // Older browsers ask only when this is set. The text is never shown.
  e.returnValue = true;
};
let leaveGuardOn = false;
/** The browser asks before the page is left only while there is something to
    lose. Called on every screen and by Leave quickly. */
function syncLeaveGuard(): void {
  const want = !leavingNow && !isSample && answers.size > 0;
  if (want === leaveGuardOn) return;
  leaveGuardOn = want;
  if (want) window.addEventListener("beforeunload", onBeforeUnload);
  else window.removeEventListener("beforeunload", onBeforeUnload);
}

function setScreen(title: string, hasError: boolean, itemId: string | null, ...nodes: HTMLElement[]) {
  /* AN "ARE YOU SURE" BELONGS TO THE SCREEN THAT RAISED IT. Leaving that
     screen answers it by leaving, so the flag is dropped here rather than in
     every control that can navigate away. A redraw of the SAME screen (a
     language change, simpler words, the view toggle) keeps it, which is the
     whole reason this is keyed on the screen and not on the render. */
  const screenChanged = itemId !== (docEl.dataset.heatItem ?? null);
  if (screenChanged) {
    startOverPromptOpen = false;
    staffViewPromptOpen = false;
    confirmReturnId = null;
  }
  document.title = `${hasError ? "Error: " : ""}${title} · GEAR assessment (formerly HEAT)`;
  if (itemId) docEl.dataset.heatItem = itemId; else delete docEl.dataset.heatItem;
  syncNavCurrent(itemId);
  root.replaceChildren(...nodes);
  /* One history entry per screen, and the leave question on or off, both
     decided here because every screen comes through here (see LEAVING BY
     ACCIDENT above). */
  navRecord(itemId, screenChanged);
  syncLeaveGuard();
  /* The ONE tooltip system (apps/web/glossary.js). Two calls, and the split
     between them is the whole rule: annotate() wraps glossary terms in prose
     and is withheld on question screens, because question wording must never
     be visually altered in the scored record. upgrade() only makes elements
     that already carry data-tip reachable by keyboard, which alters no
     wording, so it runs on every screen. */
  const tip = (window as unknown as {
    __heatTip?: { annotate: (c: Element) => void; upgrade: (c: Element) => void };
  }).__heatTip;
  if (itemId === null || itemId === "results" || itemId === "sample" || itemId === "check-answers") {
    tip?.annotate(root);
  } else {
    tip?.upgrade(root);
  }
  markEnglishFallbacks(root);
  /* A NEW SCREEN STARTS AT THE TOP, AT ONCE (v0.96.0). heat.css asks for
     smooth scrolling for anchor links, and a bare scrollTo(0, 0) obeys it, so
     in Chromium the results page arrived with the bottom of the long
     check-your-answers list still on the screen and then slid a whole page
     of text past the reader for about a second. Firefox and WebKit jumped.
     "instant" overrides the stylesheet for this one scroll; a browser too old
     to know the option object gets the plain call, which it treats the same. */
  try { window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior }); }
  catch { window.scrollTo(0, 0); }
}

function focusHeading() {
  const h = root.querySelector("h1");
  if (h) { h.setAttribute("tabindex", "-1"); (h as HTMLElement).focus(); }
}

/* WHAT A SCREEN CHANGE SOUNDS LIKE.

   Moving focus to the new h1 is the right half of this and it has been in
   place since 2026-08-07: the reader hears the new question. What it does NOT
   carry is everything drawn ABOVE that heading, because a screen reader
   starts reading at the focus, not at the top: "Question 14 of about 31,
   housing history" and the mode line ("Read this question aloud to them")
   were on the screen and inaudible on every one of thirty-odd transitions.

   So the focus move stays, and this adds the context the focus move cannot
   reach, in a polite region shared with the rest of the site (prefs.js). It
   deliberately does NOT repeat the heading: the focus move is already saying
   that, and a region that echoes it makes every screen change announce twice.

   Verified in assurance/a11y-local.mjs, which after each transition asserts
   that focus landed on the new screen's h1 AND that this region changed. It
   has not been heard by a person using NVDA, JAWS or VoiceOver; that is
   IR-43 and it is stated as an open limitation in the conformance report. */
function announceScreen(context: string): void {
  const say = (window as unknown as { __heatSay?: (m: string, l?: string) => void }).__heatSay;
  if (say && context) say(context, getLang());
}

/* ---------------------------------------------------------------------------
   THE ONE "ARE YOU SURE" IN THIS APP (v0.88.1).

   Two controls in GEAR ask a person to confirm before they act, and until
   v0.88.1 only one of them existed and it was written out by hand inside
   showResults(). The second one, the confirmation before Start over throws an
   assessment away, is built on the SAME card rather than beside it: two
   implementations of one behaviour is how the two stop matching, which is the
   finding that took the quick exit down to one implementation in v0.84.0.

   WHAT THE PATTERN IS, and every part of it is load-bearing.

   - It is a card on the screen the reader is already on, not a dialog over it.
     The card is `.divertcard`, the brand accent, which this stylesheet reserves
     for "the flow has paused to offer you something" and deliberately NOT
     `.alertcard`, which is the alert colour and belongs to danger. Losing an
     afternoon of typing is a nuisance; it is not an emergency, and dressing it
     as one spends the alarm this site keeps for a person's safety.
   - THE SAFE HALF IS FIRST AND IT IS THE PRIMARY BUTTON. First in the DOM, so
     it is one Tab from the heading and the top button of the stack under a
     thumb; primary, so it is the loud one. The half that cannot be undone is
     second and quiet. A confirmation whose destructive half is the easy one to
     hit is a confirmation that has taught the reader to hit it.
   - Focus moves onto the card's heading, which is what makes it findable at
     all: the card is drawn near the control that raised it, and a reader using
     a screen reader or a magnifier is otherwise told nothing.
   - ESCAPE PRESSES CANCEL, by finding the cancel button and clicking it, so
     the key and the button can never do two different things. The Escape that
     closes a confirmation does not count toward the two-Escape quick exit,
     which is the same rule a glossary tip and the feedback dialog already
     follow (see the quick-exit handler at the foot of this file).
   - CANCEL PUTS THE KEYBOARD BACK on the control that opened the card, because
     the redraw would otherwise dump focus on the page heading and a person
     working by keyboard would have to walk the whole screen again.
   - No preference, no "do not ask me again", nothing stored. An answer to this
     question is good for this press and no longer.
--------------------------------------------------------------------------- */
const CONFIRM_ID = "confirmask";
const CONFIRM_HEAD_ID = "confirmask-title";
/** The id of the control that raised the card, so cancelling can hand the
    keyboard back to it. Null when nothing is open. */
let confirmReturnId: string | null = null;

/** Named rather than inline for the reason spelled out at startOverConfirmCard:
    the source scanners take the first brace after a function's name as the
    start of its body, and an inline parameter type is a brace. */
interface ConfirmAsk {
  title: string;
  lines: HTMLElement[];
  cancelLabel: string;
  onCancel: () => void;
  confirmLabel: string;
  onConfirm: () => void;
}

function confirmCard(opts: ConfirmAsk): HTMLElement {
  const c = el("div", "card divertcard noprint");
  c.id = CONFIRM_ID;
  c.setAttribute("role", "group");
  c.setAttribute("aria-labelledby", CONFIRM_HEAD_ID);
  const h = el("h2", "", opts.title);
  h.id = CONFIRM_HEAD_ID;
  h.setAttribute("tabindex", "-1");
  c.append(h, ...opts.lines);
  const cancel = button(opts.cancelLabel, "primary", opts.onCancel);
  /* A data hook rather than a class: the Escape handler needs to find this
     button, and a class here would read as a style that does not exist. */
  cancel.dataset.confirmCancel = "";
  c.append(cancel, button(opts.confirmLabel, "secondary", opts.onConfirm));
  return c;
}

/** The heading of an open confirmation, or the screen's own heading. Every
    screen that can draw one calls this instead of focusHeading(). */
function focusConfirmOrHeading(): void {
  const h = document.getElementById(CONFIRM_HEAD_ID);
  if (h) {
    /* FOCUS FIRST, THEN PUT THE WHOLE CARD ON THE SCREEN. Letting focus() do
       the scrolling scrolls the minimum, which lands the heading on the bottom
       edge with both buttons below the fold and the last line of the card
       under the fixed quick-exit bar. A question nobody can see the answers to
       is not a question. Measured at 390 and at 1440 before this line existed:
       neither button was on the screen at either width. */
    h.focus({ preventScroll: true });
    document.getElementById(CONFIRM_ID)?.scrollIntoView({ block: "center" });
    return;
  }
  focusHeading();
}

/** What a screen reader hears when a confirmation arrives, or null when none
    is open and the screen should announce itself as usual. */
function confirmAnnouncement(): string | null {
  if (startOverPromptOpen) return t("Nothing is erased yet. You can keep the answers or start over.");
  if (staffViewPromptOpen) return t("Nothing changes either way. Your page stays exactly as it is.");
  return null;
}

/** Escape presses the card's own cancel button, so the key and the button can
    never drift apart. True when there was a card to close. */
function escapeConfirm(): boolean {
  const cancel = document.querySelector<HTMLButtonElement>(`#${CONFIRM_ID} [data-confirm-cancel]`);
  if (!cancel) return false;
  cancel.click();
  return true;
}

/** Redraw the screen without the card, and hand the keyboard back. The caller
    clears its own flag first; this does the two things every cancel shares. */
function dismissConfirm(): void {
  const back = confirmReturnId;
  confirmReturnId = null;
  renderCurrent();
  if (back) (document.getElementById(back) as HTMLElement | null)?.focus();
}

/* ---------------------------------------------------------------------------
   ONE IDEA PER LINE, which is half of what Easy Read means.

   The Easy Read help texts are stored with a newline between each idea,
   because that is content rather than styling: "A short stay in a facility
   does not restart it." and "That means under 90 days." are two ideas, and
   which words sit on which line is a decision a reviewer takes about the
   question, not one a stylesheet takes about a viewport. So the data carries
   the breaks and this draws them.

   ONE paragraph, not one paragraph per line, on purpose: the hint sweep at the
   foot of showQuestion names every help paragraph in the fieldset's
   aria-describedby, and six paragraphs would make a screen reader announce
   six separate descriptions where a person reading sees one block.

   The lang attribute is set HERE rather than left to markEnglishFallbacks,
   which only looks at leaf elements: a paragraph made of spans has children,
   so it would be skipped. The Spanish Easy Read is complete as of v0.72.1, so
   an English string inside a Spanish document is no longer the ordinary case
   for this control, but the marking stays: the next item added to the
   instrument arrives in English on both tracks, and this is the line that
   keeps a Spanish synthesizer from reading it with Spanish phonemes on the
   day it does. ------------------------------------------------------------ */
function linedParagraph(text: string, cls = "help"): HTMLParagraphElement {
  const p = el("p", cls);
  if (englishFallbacks.has(text)) p.setAttribute("lang", "en");
  const lines = text.split("\n");
  if (lines.length === 1) { p.textContent = text; return p; }
  p.classList.add("easylines");
  for (const line of lines) p.append(el("span", "easyline", line));
  return p;
}

/* ---------------------------------------------------------------------------
   THE CONTROL. One button, aria-pressed, on the question screens and on the
   intro's reassurance block.

   NEVER OFFER A DEAD CHOICE, the same rule the language switch learned in
   v0.69.0: a deployment whose instrument carries no Easy Read layer does not
   render the button at all, rather than rendering one that changes nothing.

   Pressing it redraws the screen through captureScreenState + renderCurrent,
   which is exactly what the language switch does and for the same reason:
   somebody who has typed a number and then asks for simpler words must not
   lose the number for asking. Focus is put back on the button afterwards,
   because renderCurrent moves it to the new heading and a control that throws
   focus away is a control nobody presses twice.
--------------------------------------------------------------------------- */
const instrumentOffersEasyRead = [...baseInstrument.core, ...baseInstrument.modules.flatMap((m) => m.items)]
  .some((i) => i.easyRead !== undefined);

function easyReadToggle(): HTMLElement | null {
  if (!instrumentOffersEasyRead) return null;
  const row = el("p", "easyreadrow noprint");
  const b = el("button", "linkbtn easyreadbtn", t("Say it simpler")) as HTMLButtonElement;
  b.type = "button";
  b.id = EASY_TOGGLE_ID;
  b.setAttribute("aria-pressed", easyReadOn ? "true" : "false");
  b.addEventListener("click", () => {
    easyReadOn = !easyReadOn;
    if (easyReadOn) easyReadUsed = true;
    storeEasyRead(easyReadOn);
    captureScreenState?.();
    renderCurrent();
    (document.getElementById(EASY_TOGGLE_ID) as HTMLElement | null)?.focus();
    announceScreen(easyReadOn ? t("Simpler words on.") : t("Simpler words off."));
  });
  row.append(b);
  return row;
}

/* Every visually hidden run of text in this file. One class in heat.css,
   instead of the two hand-written inline styles this used to have. */
function hiddenText(text: string): HTMLSpanElement {
  return el("span", "vh", text);
}

/* An arrow is not a word. "\u2190 Back" was announced as "left pointing arrow,
   Back"; the glyph is decoration beside a label that already says everything.

   It takes the TRANSLATED string and splits the arrow off it, rather than
   composing the arrow and the word separately, because the i18n key list is
   generated from the t() call sites and keyed on the English sentence: split
   at the call site and "\u2190 Back" stops being a key and its Spanish
   ("\u2190 Atr\u00e1s") is orphaned. One string in, two nodes out. */
/* ONE h1 PER SCREEN, on the four sample screens too.

   The sample view stacks two documents: the banner that says "this is a
   made-up example" and, under it, the assessment card. Both opened with an
   h1, so every sample screen had two, focusHeading() landed on the first and
   the outline said the card was a second top-level document rather than the
   thing the banner is about. Demoting the CARD (rather than the banner) is
   what keeps the focus move meaningful: a reader arriving on a sample must
   hear "this is not about you" before they hear a determination.

   Done as a transform over the built nodes instead of a level parameter
   threaded through twenty builders, so a heading added later is demoted by
   existing rather than by being remembered. */
function demoteHeadings(scope: HTMLElement): void {
  for (const h of [...scope.querySelectorAll("h1, h2, h3, h4, h5")]) {
    const next = document.createElement("h" + Math.min(6, Number(h.tagName[1]) + 1));
    next.className = h.className;
    if (h.id) next.id = h.id;
    while (h.firstChild) next.appendChild(h.firstChild);
    h.replaceWith(next);
  }
}

function arrowText(label: string): (HTMLElement | Text)[] {
  const m = /^([\u2190\u2192\u2b05\u27a1]\s*)(.*)$/.exec(label);
  if (!m) return [document.createTextNode(label)];
  const g = el("span", "", m[1]!);
  g.setAttribute("aria-hidden", "true");
  return [g, document.createTextNode(m[2]!)];
}

/* ---------------------------------------------------------------------------
   LANGUAGE (IR-15).

   The control lives in the shared header (prefs.js, byte-identical on all
   eight pages) because it is a display preference like the theme and the
   colour-vision mode, and it is stored the same way. This half of it is what
   the assessment does when the preference changes:

     1. re-localize the instrument, so every question, help text, range hint,
        option label and named answer is resolved again through the same
        voice-and-situation fallback chain, in the new language;
     2. render the screen the person is on again, rather than sending them back
        to the start. Answers live in memory and are untouched: switching
        language mid-assessment must never cost somebody their answers, which
        is exactly the moment a person who needed Spanish would try it.

   WHAT SPANISH COVERS IN THIS PHASE, said out loud rather than discovered: the
   assessment itself and the participant page. The case manager's half of the
   results page, the printed action sheet and every reference page stay
   English. GEAR's Spanish is a DRAFT pending certified review; the language
   access note on the governance page states both facts.
--------------------------------------------------------------------------- */

/** The screen currently on the page, so a language change can redraw exactly
    it. Set by every show* entry point; the guard test in guards.test.ts holds
    the list complete. */
let renderCurrent: () => void = () => { showIntro(); };

/** The current question screen's "keep what they typed" capture, when there is
    one. A language change redraws the screen, and a redraw that silently
    cleared a radio the person had just pressed would punish them for using the
    control at the one moment they most need it. */
let captureScreenState: (() => void) | null = null;

/* Every English string that a Spanish page still renders in English, as the
   sentences themselves. Both tables key on the English text (see i18n.ts), so
   the UI half is the untranslated list verbatim and the instrument half is
   that list resolved back through the English spec. Used to put lang="en" on
   the elements that hold them: marking a whole document Spanish while half of
   it is English is not a fallback, it is an English sentence read aloud with
   Spanish phonemes. */
let englishFallbacks = new Set<string>();
/** Set once the quick-exit button exists (it is built at the foot of this
    file, after every screen function it has to outlive). */
let relabelQuickExit: (() => void) | null = null;
function rebuildEnglishFallbacks() {
  englishFallbacks = new Set<string>();
  if (getLang() === "en") return;
  for (const s of untranslatedKeys(getLang())) englishFallbacks.add(s);
  for (const key of esInstrument.untranslated) {
    const v = englishValueForKey(baseInstrument, key);
    if (v) englishFallbacks.add(v);
  }
  /* THE SECOND TRACK (v0.72.0, completed in v0.72.1). The Easy Read Spanish
     is now translated in full and this list is empty, so the loop below is a
     no-op today. It stays, and it is asserted in easyRead.test.ts, because the
     list is not a record of one deferral: it is the mechanism. The next item
     added to the instrument arrives in English on both tracks, and on that day
     an Easy Read string a Spanish reader turns on is English again. Reading
     the list is what puts lang="en" on those elements, and a layer that
     renders English inside a Spanish document without saying so is the exact
     defect this set exists to prevent. Deleting a guard because it currently
     has nothing to guard is how the defect comes back. */
  for (const key of esInstrument.untranslatedEasyRead ?? []) {
    const v = englishValueForKey(baseInstrument, key);
    if (v) englishFallbacks.add(v);
  }
}

function markEnglishFallbacks(scope: HTMLElement) {
  if (englishFallbacks.size === 0) return;
  for (const node of scope.querySelectorAll<HTMLElement>("*")) {
    if (node.childElementCount > 0) continue;
    const text = (node.textContent ?? "").trim();
    if (text && englishFallbacks.has(text)) node.setAttribute("lang", "en");
  }
}

/* THE CHROME IS ENGLISH AND THE DOCUMENT SAYS SPANISH (WCAG 3.1.2).

   applyLang sets <html lang="es">, and everything this file draws is then
   genuinely Spanish. Everything it does NOT draw is not: the emergency banner
   ("GEAR is not an emergency service. If you are in danger right now, dial
   911"), the header controls, the site nav, the footer and the two floating
   buttons are all shared chrome, all English, and all inside a document
   declared Spanish. A Spanish synthesizer reads them with Spanish phonemes,
   which is unintelligible, and the worst-affected sentence is the one about
   dialling 911. markEnglishFallbacks() only ever walked #app, so it could
   never have caught this.

   These are the containers, not their words: the whole subtree is English,
   so one attribute per container is the whole fix, and it comes back off
   when the reader switches back. .quickexit is excluded on purpose: it is
   drawn by this file and IS translated. */
const CHROME_EN = [".topbanner", "header.site", "footer.site", ".flagfab", ".backtop", ".gd-flag-wrap"];
function markChromeLanguage(lang: Lang): void {
  for (const sel of CHROME_EN) {
    for (const node of document.querySelectorAll<HTMLElement>(sel)) {
      if (lang === "en") node.removeAttribute("lang");
      else node.setAttribute("lang", "en");
    }
  }
}

/** Apply a language to this document. Idempotent, and safe to call before any
    screen has been drawn. */
function applyLang(next: Lang, redraw: boolean) {
  if (next !== getLang()) window.ShowMe?.stop();
  const changed = setLang(next);
  docEl.lang = getLang();
  markChromeLanguage(getLang());
  if (!changed && englishFallbacks.size > 0) return;
  instrument = localizeInstrument(baseInstrument, esInstrument, getLang());
  rebuildEnglishFallbacks();
  /* The quick-exit button is chrome this file owns and is not redrawn by a
     screen render, so it is relabelled here or it stays in whatever language
     the page booted in. It is a safety control; it does not get to be the one
     English sentence on a Spanish page. */
  relabelQuickExit?.();
  if (changed && redraw) { captureScreenState?.(); renderCurrent(); }
}

/* ---------------------------------------------------------------------------
   THE WAY OUT, WRITTEN IN THE LANGUAGE OF THE PERSON WHO IS LOST (v0.79.0).

   THE DEFECT. Until v0.79.0 a click on the header's ES LINK, which is a
   navigation link on every page that has no Spanish, wrote the language
   preference to the device. The owner clicked it once, and from then on every
   visit to a clean /assessment opened entirely in Spanish: "I just clicked on
   assessment and it took me to the spanish part?" The click is fixed at its
   source (apps/web/prefs.js) and the preference now lasts one visit
   (apps/web/src/i18n.ts). This is the third part, and it is the one that is
   not about how the language was set.

   A PAGE MUST NEVER TRAP A READER IN A LANGUAGE THEY CANNOT READ, however
   they got there: a mis-click, a shared computer, a link somebody sent them,
   a bug nobody has found yet. The header control is EN and ES, two
   two-letter abbreviations in small chrome, and an abbreviation is not a
   sentence: it is exactly the thing somebody scanning a wall of Spanish does
   not see. So the assessment, when it is Spanish, opens with one short line of
   ENGLISH, above the fold at every width, that says in words what it does.

   ONE CLICK, AND IT FORGETS RATHER THAN CHOOSES. clearStoredLang() rather than
   storeLang("en"): a person undoing something they did not ask for is not
   making a choice worth writing down.

   THE MIRROR CASE IS ALREADY HELD, which is why there is no second line here
   and no growth on the English screen. A Spanish reader on the English
   assessment reaches Spanish in one click from the ES radio in the header,
   which is offered on this page precisely because this page has Spanish, and
   from the Spanish-named ES link inside the same control on every other page.
   The trap only exists in one direction, so only one direction gets a line.

   NOT A BANNER AND NOT A NEW SHAPE. It is a paragraph and a link, drawn with
   .help and .linkbtn, which is what every other quiet control on this screen
   is drawn with; docs/DESIGN_SYSTEM.md still has five containers. It is drawn
   ONLY when the screen is Spanish, so the English intro is byte-for-byte what
   it was and the length the owner ruled on is untouched. Written up for a
   reader in docs/DESIGN_SYSTEM.md section 8.

   THE SENTENCE IS A LITERAL, NOT A KEY, and that is the entire point: a string
   behind t() would be translated into Spanish on the one screen where it has
   to be English. It carries lang="en" so a Spanish synthesizer does not read
   English words with Spanish phonemes, for the same reason markChromeLanguage
   exists above. */
const LANG_ESCAPE_ID = "lang-escape";
function englishEscape(): HTMLElement | null {
  if (getLang() !== "es") return null;
  const row = el("p", "help");
  row.setAttribute("lang", "en");
  const b = el("button", "linkbtn", "Switch to English") as HTMLButtonElement;
  b.type = "button";
  b.id = LANG_ESCAPE_ID;
  b.addEventListener("click", () => {
    clearStoredLang();
    /* The header control is the other half of the same state; leaving ES
       pressed under an English page is the dead choice this site removed
       everywhere else. */
    for (const input of document.querySelectorAll<HTMLInputElement>("#langSeg input")) {
      input.checked = input.value === "en";
    }
    docEl.dataset.lang = "en";
    applyLang(routeLang("en"), true);
    announceScreen("Language set to English.");
  });
  row.append(b);
  return row;
}


/** The asked sequence: core in instrument order, with each open module's items
    either sitting directly after the core item it names (insertAfter) or, by
    default, at the end. A module that only makes sense beside another question
    is asked beside it (register items 2 and 14, 2026-08-11); everything else
    keeps the old behaviour of following the universal set. Order is display
    only: no engine reads the queue, and guards.test.ts proves a determination
    cannot move when the order does. */
function buildQueue(): Item[] {
  const input = buildInput();
  const open = instrument.modules
    .filter((m) => evalCondition(m.entryCondition, input))
    /* -----------------------------------------------------------------------
       A SURVIVOR-DIRECTED MODULE DOES NOT RUN IN A PROXY SESSION. EVER.

       Two modules carry the flag: safety_leaving asks whether the person wants
       help leaving, and safety_routing asks what other resources they have and
       whether they would rather work with an advocate. All of it is the
       person's own to answer, and all of it is what VAWA
       (34 U.S.C. 12291(b)(2), 24 CFR 578.103(b)) and CPD-17-01 II.B.10 build
       survivor-directed confidential access around. Asking a third party for
       the answers routes a survivor's safety information through somebody the
       survivor did not choose, which is the disclosure those rules exist to
       prevent.

       READ OFF THE MODULE, NOT TYPED HERE (0.37.0-pilot, IR-55). This line
       used to name safety_routing by id. IR-55 split that module in two, and a
       typed id would have protected one half and quietly stopped protecting
       the other; the id survives a split, the property does not. The
       instrument declares survivorDirected, so the protection travels with the
       questions.

       Unconditional rather than conditional on the answer. Both gates open
       only on "yes", so a rule written as "stop it when they said yes" would
       be identical today and would quietly stop being identical the first time
       a gate widened. What replaces it on screen is showProxyDvHandoff(): one
       neutral sentence, no details, no accusation.
    ----------------------------------------------------------------------- */
    .filter((m) => !(mode === "proxy_administered" && m.survivorDirected === true));
  const q: Item[] = [];
  for (const item of instrument.core) {
    /* A core item can carry its own gate since 0.23.0-pilot (askWhen).
       episode_start is the only one: a person staying with family or friends
       who has had no street or shelter time in the window is not asked when
       "this current period" started, because there is no such period. The
       total on the progress line moves when the gate opens, which is what
       "about" has always been there for. */
    if (item.askWhen === undefined || evalCondition(item.askWhen, input)) q.push(item);
    // An anchored module keeps its place even when the item it names is not
    // asked: the anchor is a position, and losing a whole module because one
    // core question was skipped would be a silent, expensive bug.
    for (const m of open) if (m.insertAfter === item.id) q.push(...m.items);
  }
  for (const m of open) if (m.insertAfter === undefined) q.push(...m.items);
  return q;
}

function buildInput(): AssessmentInput {
  const a: AssessmentInput["answers"] = {};
  for (const [itemId, answer] of answers) {
    const src = answerSources.get(itemId);
    a[itemId] = {
      itemId, answer,
      provenance: src === "record" ? "document_reviewed" : "participant_reported",
      ...(src === undefined ? {} : { source: src })
    };
  }
  const input: AssessmentInput = {
    instrumentVersion: instrument.instrumentVersion,
    mode: mode ?? "self_administered",
    asOf: localYmd(),
    answers: a
  };
  /* Prune stale answers of module items whose gate no longer passes (e.g. the
     user changed months homeless from 13 to 2 after answering the disabling
     question): the engine must see those as not asked, never as lingering
     data. The rule moved into the engine on 2026-08-11 so it is a property of
     the standard rather than of this one client, and so it can be tested
     against the real code path instead of a copy. */
  return pruneUnaskedAnswers(input, instrument);
}

/** A failure the reader is deliberately not shown, put somewhere the OWNER
 *  will see it (v0.91.0). heat-flag.js attaches the last few entries of
 *  __gdErrLog to every piece of feedback anybody sends, so a beacon that has
 *  been refused all month arrives with the next flag instead of nowhere.
 *  prefs.js defines the same function; this is the copy the bundle can reach,
 *  and both write the same capped array. */
function noteQuiet(what: string): void {
  try {
    const w = window as any;
    if (!w.__gdErrLog) w.__gdErrLog = [];
    w.__gdErrLog.push(String(what).slice(0, 200));
    if (w.__gdErrLog.length > 10) w.__gdErrLog.shift();
  } catch { /* a logger that throws is worse than a logger that does not */ }
}

/** The site key THIS deployment files feedback under.
 *
 *  Read from gd-flag-config, which tools/build-deployment.mjs rewrites per
 *  deployment, because it was the literal string "housingtriage.org" until
 *  v0.91.0. Every thumbs-up and every "this question is confusing" a
 *  pilot reviewer sent was therefore filed against the parent site: the
 *  feedback was not lost, it was filed under the wrong pilot, which is worse,
 *  because a board showing none of it reads as a pilot nobody is rating. Same
 *  class as the register allowlist and RUM_SITES, in the other direction: a
 *  host written by hand where the deployment already knows its own name. */
function flagSiteKey(): string {
  try {
    const cfg = JSON.parse(document.getElementById("gd-flag-config")?.textContent ?? "{}");
    const site = String(cfg.site ?? "");
    if (site) return site;
  } catch { /* fall through to the host we are actually served from */ }
  return location.hostname || "housingtriage.org";
}

/* ---------------------------------------------------------------------------
   THE OUTSIDE SERVICES, READ FROM ONE PLACE (v0.102.0).
   apps/web/services.js loads before this bundle and sets window.GEAR_SERVICES.
   An empty value means this copy has no such service connected: nothing is
   sent, and the controls that would need it are not drawn (the stylesheet
   hides the ones that live in the page shell). A missing file reads as
   everything off, which is the safe direction to fail.
--------------------------------------------------------------------------- */
function service(name: "feedback" | "counter" | "visits"): string {
  const all = (window as unknown as { GEAR_SERVICES?: Record<string, unknown> }).GEAR_SERVICES;
  const v = all ? all[name] : "";
  return typeof v === "string" ? v : "";
}

/** One-tap question rating: thumbs feed the same flag pipeline as the modal,
    category positive / confusing-question, question id attached. */
/* ---------------------------------------------------------------------------
   A THUMB NEVER SAYS WHAT SOMEBODY ANSWERED (v0.105.4).

   The rating names the question, because "question 9 confused people" is the
   only use of it. But a question that is asked only after a certain answer
   gives that answer away by its name: the question about help leaving is
   shown only to someone who said a person is hurting them, so a rating that
   named it told the feedback service what they had answered. "Your answers
   are never kept or sent" has to hold for what a name implies, too.

   So a rating names a question only when everybody is asked it: a core
   question with no condition of its own. Every question inside a module, and
   a core question with a condition, is sent as "a follow-up question" and
   nothing more. That costs knowing WHICH follow-up was unclear. The written
   Feedback form is the place for that, where the person chooses what to say.
--------------------------------------------------------------------------- */
function askedOfEverybody(itemId: string): boolean {
  return instrument.core.some((i) => i.id === itemId && i.askWhen === undefined);
}

function sendQuickRate(kind: "up" | "down", itemId: string, container: HTMLElement) {
  const named = askedOfEverybody(itemId) ? itemId : null;
  let version = "";
  try { version = JSON.parse(document.getElementById("gd-flag-config")?.textContent ?? "{}").version ?? ""; } catch { /* ignore */ }
  /* IT SAID THANKS BEFORE IT KNEW (v0.91.0). "Thanks, noted." was written
     into the page the instant the request left, and the only handler on the
     promise was an empty catch. A rating refused with a 403, which is exactly
     what the register did to the pilot reviewers for a month, thanked
     the person for something that never arrived. A success message that does
     not wait for the success is not a message, it is decoration. */
  container.replaceChildren(el("span", "help", t("Sending...")));
  /* A service that never answers used to leave "Sending..." under the
     question for good (v0.96.0). 15 seconds, then it says it did not send. */
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? window.setTimeout(() => ctl.abort(), 15000) : 0;
  fetch(service("feedback"), {
    ...(ctl ? { signal: ctl.signal } : {}),
    method: "POST", mode: "cors", credentials: "omit",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      site: flagSiteKey(),
      version,
      page_url: named ? `/assessment#item=${named}` : "/assessment",
      category: kind === "up" ? "positive" : "confusing-question",
      note: `quick rating: thumbs ${kind} (${named ?? "a follow-up question"})`,
      context: { theme: `${docEl.dataset.theme}/${docEl.dataset.vision}` }
    })
  }).then((r) => {
    window.clearTimeout(timer);
    if (!r.ok) throw new Error("HTTP " + r.status);
    container.replaceChildren(el("span", "help", t("Thanks, noted.")));
  }).catch((e) => {
    window.clearTimeout(timer);
    noteQuiet("quick rating refused: " + (e && e.message ? e.message : e));
    container.replaceChildren(el("span", "help",
      t("That did not send. The Feedback button at the bottom of the page still works.")));
  });
}

function flagLine(itemId?: string): HTMLElement {
  const p = el("p", "flagline noprint");
  /* No feedback service connected: an empty line, never a control that
     cannot send. (The stylesheet also hides it, for the same reason.) */
  if (!service("feedback")) {
    p.setAttribute("data-needs-service", "feedback");
    return p;
  }
  if (itemId) {
    const rate = el("span", "raterow");
    rate.append(el("span", "help", t("Was this question clear? ")));
    const up = el("button", "ratebtn") as HTMLButtonElement;
    up.type = "button"; up.setAttribute("aria-label", t("Yes, this question was clear"));
    up.innerHTML = ICONS.thumbUp!;
    up.addEventListener("click", () => sendQuickRate("up", itemId, rate));
    const down = el("button", "ratebtn") as HTMLButtonElement;
    down.type = "button"; down.setAttribute("aria-label", t("No, this question was confusing"));
    down.innerHTML = ICONS.thumbDown!;
    down.addEventListener("click", () => sendQuickRate("down", itemId, rate));
    rate.append(up, down);
    p.append(rate, el("span", "", " · "));
  }
  const b = el("button", "gd-flag-trigger", itemId ? t("More feedback") : t("Feedback on this page"));
  b.type = "button";
  b.setAttribute("data-gd-flag", "open");
  p.append(b);
  return p;
}

/* ---------------- intro ---------------- */

/* ---------------------------------------------------------------------------
   THE TWO PROXY QUESTIONS, AS CLOSED LISTS.

   Closed on purpose. A free-text "how do you know this?" invites a paragraph
   about somebody who is not there to read it, and a paragraph is the one shape
   of answer this product cannot promise to keep out of a record. Six
   relationships and four bases of knowledge cover the sessions that actually
   happen at an access point, and "other" and "not sure" are real answers
   rather than escape hatches: not knowing how well you know something is the
   most useful thing a proxy can say.

   Neither list is scored, ordered or read by any rule. Both are memory-only
   (see proxyRelationship / proxyBasis above).
--------------------------------------------------------------------------- */
/* i18n-keys[label]: read through t() in showIntro. */
const PROXY_RELATIONSHIPS: { value: string; label: string }[] = [
  { value: "family_member", label: "Family member" },
  { value: "friend", label: "Friend" },
  { value: "outreach_worker", label: "Outreach worker" },
  { value: "shelter_staff", label: "Shelter staff" },
  { value: "case_manager", label: "Case manager" },
  { value: "other", label: "Someone else" }
];
/* i18n-keys[label]: read through t() in showIntro. */
const PROXY_BASES: { value: string; label: string }[] = [
  { value: "told_me_recently", label: "They told me recently" },
  { value: "seen_myself", label: "I have seen it myself" },
  { value: "records_paperwork", label: "Records or paperwork" },
  { value: "not_sure", label: "I am not sure" }
];

/** Whether this deployment offers the third way to answer at all. Read once,
    from the deployment's own local config, so a community that turned it off
    cannot reach it by any route on the page. */
const proxyOffered = localConfig.proxyMode === "preparation";

/** Whether this build exists to walk MADE-UP households through the tool.
    Read from the deployment's own configuration, never decided here, and kept
    in step with deployment.json by a build gate (tools/build-deployment.mjs,
    checkScenarioAgreement). */
const scenarioTesting = localConfig.scenarioTesting === true;

/* ---------------------------------------------------------------------------
   AN ANSWER FOR A KIND OF PLACE THIS COMMUNITY DOES NOT HAVE (v0.98.0,
   register item 17, scoped to one pilot community).

   The owner\'s ruling, in short: that community has no safe haven, so take
   the answer out of its assessment. localConfig.hiddenOptions names the
   answer; this file only stops DRAWING it. The instrument, the option values,
   the engines and the HUD mapping are the same on every deployment, which is
   why the twin exists: a person who stayed in a safe haven somewhere else
   last night can still be written down truthfully, under the answer every
   engine treats the same way (apps/web/src/hideable-options.json, proven over
   the whole answer sweep by hiddenOptions.test.ts). The line under the
   question says which one to pick, and the reasoning trace says the choice
   was hidden here, so an answer never offered never reads as one refused.

   The public beta configures nothing and draws every answer.
--------------------------------------------------------------------------- */
const HIDEABLE = (hideableJson as { items: Record<string, Record<string, { instead: string }>> }).items;
const HIDDEN_OPTIONS: ReadonlyMap<string, ReadonlySet<string>> = new Map(
  Object.entries(localConfig.hiddenOptions ?? {}).map(([itemId, values]) => [itemId, new Set(values)])
);

/** The answers drawn for an item on this deployment, in instrument order. */
function shownOptionsFor<O extends { value: string }>(item: Item, options: readonly O[] | undefined): O[] {
  const hidden = HIDDEN_OPTIONS.get(item.id);
  return (options ?? []).filter((o) => !hidden?.has(o.value));
}

/** The line under a question whose answer list is shorter here: what to pick
    instead, and why. One table entry per hideable answer, and the build will
    not hide an answer that has none. */
function hiddenOptionGuidance(item: Item): string | null {
  const hidden = HIDDEN_OPTIONS.get(item.id);
  if (!hidden) return null;
  if (item.id === "living_situation" && hidden.has("safe_haven")) {
    return easyReadOn
      ? t("There is no safe haven here.\nIf it was one, pick “An emergency shelter”.\nHUD counts them the same.")
      : t("If it was a safe haven, pick “An emergency shelter”; HUD counts them the same.");
  }
  return null;
}

/* ---------------------------------------------------------------------------
   AND THE HELP TEXT THAT EXPLAINS IT (v0.98.1, same register item, same scope).

   Hiding the answer left the help explaining what a safe haven is and saying
   that one counts, in standard words, Easy Read and Spanish, on five
   questions. localConfig.hiddenTerms names the term; hidden-terms.mjs drops
   every sentence that names it, whole sentences only, and the build drops the
   same sentences from the questions page with the same code.
   The instrument is untouched and the public beta passes no terms, so every
   string there is returned exactly as written.

   NOT FILTERED, on purpose: the line under the question from
   hiddenOptionGuidance() above (it is the one sentence that has to name the
   place, to say what to pick instead), and the reasoning trace, which is the
   record and not help.
--------------------------------------------------------------------------- */
const HIDDEN_TERMS = resolveHiddenTerms(
  localConfig.hiddenTerms,
  (hideableTermsJson as { terms: Record<string, HideableTermRow> }).terms
);

/** A help string as this deployment draws it. undefined when nothing is left,
    so the caller draws no empty box. An English fallback stays marked as
    English after a sentence is taken out of it. */
function withoutHiddenTerms(text: string | undefined): string | undefined {
  if (text === undefined || HIDDEN_TERMS.matcher === null) return text;
  const out = dropHiddenSentences(text, HIDDEN_TERMS).text;
  if (out === "") return undefined;
  if (out !== text && englishFallbacks.has(text)) englishFallbacks.add(out);
  return out;
}

/** The reasoning-trace line for each hidden answer on an item the session
    reached. Written here and not in the engine, because the engine is the
    same on every deployment and this is a fact about one deployment's screen. */
function hiddenOptionTrace(order: number): AssessmentResultPayload["reasoningTrace"] {
  const out: AssessmentResultPayload["reasoningTrace"] = [];
  const items = [...baseInstrument.core, ...baseInstrument.modules.flatMap((m) => m.items)];
  for (const [itemId, values] of HIDDEN_OPTIONS) {
    if (!answers.has(itemId)) continue;
    const item = items.find((i) => i.id === itemId);
    if (!item) continue;
    for (const value of values) {
      const opt = item.options?.find((o) => o.value === value);
      const twinValue = HIDEABLE[itemId]?.[value]?.instead;
      const twin = item.options?.find((o) => o.value === twinValue);
      if (!opt || !twin) continue;
      out.push({
        order: order++,
        construct: "configuration",
        ruleId: "CFG-HIDDEN",
        itemIds: [itemId],
        statement:
          `${itemId}: answer choice hidden in this community per configuration ` +
          `(${localConfig.cocName}, localConfig ${localConfig.localConfigVersion}). ` +
          `“${opt.label}” was not shown. A stay in one somewhere else is entered as “${twin.label}”, ` +
          "which every GEAR rule treats the same way."
      });
    }
  }
  return out;
}

/** The payload with this deployment's configuration notes appended. On the
    public beta it is the engine's payload, untouched. */
function withConfigurationNotes(p: AssessmentResultPayload): AssessmentResultPayload {
  const notes = hiddenOptionTrace(p.reasoningTrace.length);
  return notes.length === 0 ? p : { ...p, reasoningTrace: [...p.reasoningTrace, ...notes] };
}

/** The label on every control that invites somebody to begin an assessment
    from a sample or from a finished result.

    ONE FUNCTION RATHER THAN A TERNARY AT EACH CALL SITE, because there were
    two call sites and an outside reviewer found that both of them said the
    same untrue thing on a scenario deployment: "Start a real assessment", on a
    build whose settings page says it is not ready for real households. Both
    strings are t() literals so both are collected by tools/build-i18n.mjs and
    both are translated; the one a reader sees is the deployment's own answer
    about what it is. */
function startAssessmentLabel(): string {
  return scenarioTesting ? t("Try a test assessment") : t("Start a real assessment");
}

/* ---------------------------------------------------------------------------
   START OVER ASKS FIRST (v0.88.1).

   Start over erases a whole assessment: every answer, and the page those
   answers produced. It used to do that on one press, from a control that sits
   in a row of ordinary buttons at the foot of the result page, and a reviewer
   who had just answered thirty-two questions on a phone could lose all of it
   to one mis-tap with nothing in between and no way back. Nothing is saved
   anywhere, so there is nothing to restore: the only place the work exists is
   the page in front of them.

   WHAT THIS CHANGES AND WHAT IT DOES NOT. It adds a question. It does not
   change what Start over erases, it stores nothing, and there is no "do not
   ask me again": a preference that quietly turns a safeguard off is worse than
   not having it, because the reader who most needs it is the one who switched
   it off weeks ago and forgot.

   TWO CONTROLS RAISE IT, because two controls end a session:
     - "Start over (erases everything)", on the result page, the preparation
       page and the stop-after-diversion page;
     - "Back" on the FIRST question, which is a Start over wearing a different
       word. It is reachable in two taps from the check-your-answers screen
       (Change the first answer, then Back), which is exactly the path somebody
       takes when they want to fix one thing, so it is the one most likely to
       be pressed by a person with a full assessment behind them.

   NOTHING TO LOSE, NOTHING TO ASK. With no answers yet, both controls go
   straight through. The sample is not asked either: its answers are nobody's.
--------------------------------------------------------------------------- */
const START_OVER_ID = "startover";
const QUESTION_BACK_ID = "qback";

/** The one Start over control. Every screen that offers one builds it here. */
function startOverButton(cls: string): HTMLButtonElement {
  const b = button(t("Start over (erases everything)"), cls, () => { askStartOver(START_OVER_ID); });
  b.id = START_OVER_ID;
  return b;
}

function askStartOver(returnId: string): void {
  // Nothing has been answered, so there is nothing to weigh up.
  if (answers.size === 0) { showIntro(); return; }
  confirmReturnId = returnId;
  startOverPromptOpen = true;
  renderCurrent();
}

/** `fromBack` says the reader pressed Back on the first question rather than
    Start over; `hasPage` says a finished page goes with the answers.

    Declared as a named type rather than inline, because the source scanners
    that read this file for reading level and for translation coverage take the
    FIRST brace after the function's name as the start of its body: an inline
    parameter type is a brace, and every sentence below it would have been
    silently unread by both gates. */
interface StartOverAsk { fromBack: boolean; hasPage: boolean }

/** The card, on the four screens that can raise it. */
function startOverConfirmCard(opts: StartOverAsk): HTMLElement | null {
  if (!startOverPromptOpen) return null;
  const n = answers.size;
  const lines: HTMLElement[] = [];
  if (opts.fromBack) lines.push(el("p", "", t("Going back from the first question starts over.")));
  lines.push(el("p", "", ti`You have answered ${n} question${n === 1 ? "" : "s"} so far.`));
  lines.push(el("p", "", t("If you start over, those answers are erased.")));
  if (opts.hasPage) lines.push(el("p", "", t("The page you were given is erased too.")));
  lines.push(el("p", "", t("Nothing is erased yet.")));
  return confirmCard({
    title: t("Start over?"),
    lines,
    cancelLabel: t("Keep the answers"),
    onCancel: () => { startOverPromptOpen = false; dismissConfirm(); },
    confirmLabel: t("Erase and start over"),
    onConfirm: () => {
      startOverPromptOpen = false;
      confirmReturnId = null;
      showIntro();
      focusHeading();
    }
  });
}

function showIntro(modeError = false, proxyFieldErrors: string[] = []) {
  renderCurrent = () => { showIntro(modeError, proxyFieldErrors); };
  dangerAcknowledged = false;
  diversionOffered = false;
  completedCounted = false;
  /* Starting over resets the per-session RECORD of Easy Read, not the
     PREFERENCE. Somebody who reads in simpler words still reads in simpler
     words on the next assessment, and a session that begins with it already on
     is a session that used it. */
  easyReadUsed = easyReadOn;
  noteForWorker = "";
  recordLabel = "";
  assessorJudgmentReason = "";
  assessorJudgmentText = "";
  assessorJudgmentFlagged = false;
  assessorJudgmentRecorded = false;
  proxyRelationship = "";
  proxyBasis = "";
  proxyDvHandoffShown = false;
  staffViewConfirmed = false;
  staffViewPromptOpen = false;
  startOverPromptOpen = false;
  confirmReturnId = null;
  includeStaffFieldsInOutput = false;
  answers.clear();
  index = 0;
  returnToReview = false;
  isSample = false;
  samplePersona = null;
  /* The session is over, so its history entries show nothing any more. Step
     back out of them, so Back on this screen leaves the page as it always
     did. A no-op on the first load and on every redraw of this screen. */
  navReset();
  if (location.hash.startsWith("#sample")) history.replaceState(null, "", location.pathname);
  const c = el("div", "card");
  const h = el("h1", "", t("Before you start"));
  // Emergency routing lives in the persistent top banner; never duplicated here.
  c.append(h);
  /* The English way out, drawn only when this screen is Spanish, and drawn
     HERE because an escape a reader has to scroll for is not an escape. See
     englishEscape() for what it is and why it is not behind t(). */
  const escape = englishEscape();
  if (escape) c.append(escape);
  const example = exampleButton();
  if (example) {
    c.append(el("p", "", t("You answer one question at a time. Press the button to see how it works first. Nothing you see there is saved.")), example);
  }
  c.append(
    el("p", "", t("This is GEAR, the Gaither Entry Assessment Record. It is a beta, offered as it is. The questions are real. GEAR does not decide who gets housing. Your community decides that.")),
    /* THE NAME CHANGE NOTICE (v0.100.0). One quiet line for the pilot group who
       knew the old name. REMOVE AFTER 2027-01-29: configs/rename.json holds the
       date and tools/name-check.mjs fails the gate once it has passed. */
    el("p", "fine", t("GEAR used to be named HEAT. The name changed on November 30, 2026.")),
    el("p", "", t("Why these questions? They set out facts. That means safety needs, housing history, and what support would help. Every result explains just how each answer was used. GEAR never gives a score or a ranking. Your community decides which options it offers, and in what order, in its own written rules.")),
    /* What it costs and what you get, before anyone starts (2026-08-07).
       A person deciding whether to begin had no way to know how long this
       takes or what is at the end of it. Both numbers are READ FROM THE
       INSTRUMENT rather than typed, so this sentence cannot go stale when a
       question is added or removed. */
    /* Read from the instrument, never typed, and now counting only the core
       items with no gate of their own: one core question (when the most recent
       street or shelter period started) is skipped for people who have a place
       tonight and no such period, so "the same N questions" would be false if
       it counted that one. */
    /* WHAT IT COSTS AND WHAT YOU GET, IN ONE PARAGRAPH (v0.73.0). The counts
       and the thing you walk away with were two paragraphs, and the second of
       them ended by repeating the sentence the paragraph above it had already
       made: GEAR gives no score and the community decides. Seven paragraphs
       became five here: this merge, and the two privacy paragraphs below. */
    el("p", "", ti`Everyone is asked the same ${instrument.core.filter((i) => i.askWhen === undefined).length} questions. A few more depend on the answers, and no one is ever asked more than ${instrument.questionCap}. At the end you get a page that explains what your answers mean. You can print it, or hand it to a housing help office, so you do not have to tell the whole story again.`),
    /* PRIVACY, ONCE (2026-09-04, merged into one paragraph v0.73.0).
       What happens to the ANSWERS and what the PAGE ITSELF loads were two
       paragraphs, read one after the other, both opening on the same promise.
       They are one paragraph now and no claim was dropped. The page loads no
       third-party script (until 2026-09-04 it loaded three, and saying
       "nothing is sent anywhere" beside them was a sentence a reader would
       feel misled by with the network tab open); the three are switched off
       here rather than explained away, and this says exactly what is left.
       assurance/telemetry-off.mjs walks a whole session in every mode and
       fails the release on a single request to anywhere else. */
    /* With no counter and no page-view record connected (services.js),
       the sentence about the two counts would be untrue, so the copy says
       what it does instead: it counts nothing. */
    !service("counter") && !service("visits")
      ? (easyReadOn
        ? linedParagraph(t("Your answers stay on this device.\nThey are never saved.\nThey are never sent.\nClosing this page erases them.\nThis page loads nothing from other companies.\nThis page counts nothing.\nA page you print is your own copy.\nIt stays after this page is gone."))
        : el("p", "", t("Your answers stay on this device. They are never saved and they are never sent. Closing this page erases them. This page loads nothing from other companies. No page tracking, no session recording, no error reporting, and no counts. A page you print or save is your own copy, and it stays after this page is gone.")))
      : easyReadOn
      ? linedParagraph(t("Your answers stay on this device.\nThey are never saved.\nThey are never sent.\nClosing this page erases them.\nThis page loads nothing from other companies.\nGEAR counts that a page was opened.\nGEAR counts that an assessment was done.\nThose counts hold no answers.\nOther pages here keep a little more.\nThis page does not.\nA page you print is your own copy.\nIt stays after this page is gone."), "")
      : el("p", "", t("Your answers stay on this device. They are never saved and they are never sent. Closing this page erases them. This page loads nothing from other companies. No page tracking, no session recording, no error reporting. GEAR does send two counts: one that this page was opened, one that an assessment was finished. Neither carries an answer or anything about you. Other pages on this site keep a fuller record of being opened. This page does not. A page you print or save is your own copy, and it stays after this page is gone.")),
    /* THE REASSURANCE BLOCK, which is the one paragraph on this screen the
       Easy Read toggle reaches. It is here rather than on the question screens
       because it is the sentence that decides whether somebody starts at all,
       and because a person who needs simpler words needs to know before the
       first question that "I do not know" is a real answer.

       The two forms are separate keys rather than one key with a variant,
       so that both are collected by tools/build-i18n.mjs, both are scored by
       the tier 1 readability gate, and both are translated. Since v0.72.1
       the instrument's own Easy Read layer is Spanish too, so nothing behind
       this button is English on a Spanish screen. */
    easyReadOn
      ? linedParagraph(t("You can say you do not know.\nYou can say you do not want to answer.\nThere is no penalty.\nNot answering is never counted as a no.\nYou can change any answer.\nYou can stop at any time."), "")
      : el("p", "", t("Every question accepts “I do not know” and “I prefer not to answer.” There is no penalty, and declining is never counted as a “no.” You can also change any answer, or leave, at any time."))
  );
  const introEasy = easyReadToggle();
  if (introEasy) c.append(introEasy);
  /* WHAT STATE THE SPANISH IS IN, ON THE SCREEN THAT USES IT (2026-09-04).
     ui.es.json has said "draft, pending certified review and cognitive
     testing" since it shipped, and it said it in a JSON field and in a
     paragraph on the governance page, which is not where the person answering
     the questions is. A reader is entitled to know, before the first question,
     that the words they are about to answer have not been checked by an
     outside reviewer, and that English is there for the asking. English
     readers are not shown this: it is a statement about the Spanish. */
  if (getLang() === "es") {
    c.append(el("p", "help", t("The Spanish here is a draft. No outside reviewer has checked it yet. You can ask for these questions in English any time.")));
  }

  const fieldset = el("fieldset");
  fieldset.style.border = "0"; fieldset.style.padding = "0"; fieldset.style.marginTop = "6px";
  const legend = el("legend");
  legend.append(el("h2", "", t("Who is answering these questions?")));
  fieldset.append(legend);
  /* The one validation error on this screen. It was a bare <p>: no role, no
     id, and no tabindex, so the .focus() call in the Start handler below
     silently did nothing and a screen-reader user who pressed Start without
     choosing got no announcement, no focus move, and a page that looked
     unchanged. It now behaves like the question screens' error summary:
     role="alert", focusable, and named as the fieldset's description so the
     radio group carries it too. The visually hidden "Error:" is the same
     device used on the question screens (found 2026-09-02, government-lens
     audit; WCAG 3.3.1 and 4.1.3). */
  if (modeError) {
    const me = el("p", "fielderror");
    me.id = "mode-error";
    me.setAttribute("role", "alert");
    me.setAttribute("tabindex", "-1");
    me.append(hiddenText(t("Error: ")), document.createTextNode(t("Select who is answering before you start")));
    fieldset.append(me);
  }
  const radios = el("div", "radios");
  radios.append(
    radioRow("mode", "self_administered", t("I am answering for myself"), mode === "self_administered", "mode-input", "self"),
    radioRow("mode", "assessor_administered", t("I am helping someone who is here with me"), mode === "assessor_administered", undefined, "together")
  );
  /* THE THIRD WAY TO ANSWER EXISTS ONLY WHERE THE DEPLOYMENT SAYS SO.
     Not hidden with CSS and not disabled: not rendered. A community that set
     proxyMode to "off" gets two options and one sentence saying why, because
     an option a person can see and cannot use is a worse answer than an option
     that was never offered. */
  if (proxyOffered) {
    radios.append(
      radioRow("mode", "proxy_administered", t("I am answering for someone who is not here"), mode === "proxy_administered", undefined, "proxy")
    );
  }
  fieldset.append(radios);
  if (!proxyOffered) {
    fieldset.append(el("p", "help", t("Answering for someone who is not here is switched off here. The person has to be part of it, because the answers are theirs.")));
  }
  /* The sentence that says what choosing here DOES sat inside the group and
     outside its accessible description, so it was never read to anyone who
     arrived on the radios rather than at the top of the page. A fieldset's
     aria-describedby is announced when the group is entered, which is exactly
     when this sentence is useful. */
  const modeHelp = el("p", "help", proxyOffered
    ? t("The questions change to match. It is “you” when you answer for yourself, or together. It is “they” when the person is not here.")
    : t("The questions say “you” either way, because the person is part of it either way."));
  modeHelp.id = "mode-help";
  fieldset.append(modeHelp);
  /* Joined rather than written out: a space-separated literal reads as prose
     to the source scanner that freezes this screen's copy (source-scan.ts),
     and an id list is not copy. */
  fieldset.setAttribute("aria-describedby", (modeError ? ["mode-error", "mode-help"] : ["mode-help"]).join(" "));
  c.append(fieldset);

  /* -------------------------------------------------------------------------
     THE PROXY BLOCK. Rendered into the page and hidden with the `hidden`
     attribute rather than built on demand, so choosing the third option
     reveals it without a re-render: a redraw here would take focus off the
     radio the person just pressed, which is the one moment focus must not
     move. `hidden` removes it from the accessibility tree as well as from the
     page, so a screen reader never meets a question that is not being asked.
  ------------------------------------------------------------------------- */
  const proxyBlock = el("div", "proxydetail");
  proxyBlock.hidden = !(proxyOffered && mode === "proxy_administered");
  if (proxyOffered) {
    proxyBlock.append(el("p", "", t("Two more things before you start, because you are answering for someone else. Neither is saved or sent, and neither changes anything on the result.")));
    const subgroup = (
      legendText: string, name: string,
      opts: { value: string; label: string }[],
      current: string, errId: string, errText: string
    ): HTMLFieldSetElement => {
      const fs = el("fieldset") as HTMLFieldSetElement;
      fs.style.border = "0"; fs.style.padding = "0"; fs.style.marginTop = "6px";
      const lg = el("legend");
      lg.append(el("h2", "", legendText));
      fs.append(lg);
      if (proxyFieldErrors.includes(name)) {
        const e = el("p", "fielderror");
        e.id = errId;
        e.setAttribute("role", "alert");
        e.setAttribute("tabindex", "-1");
        e.append(hiddenText(t("Error: ")), document.createTextNode(errText));
        fs.append(e);
        fs.setAttribute("aria-describedby", errId);
      }
      const rr = el("div", "radios");
      for (const o of opts) rr.append(radioRow(name, o.value, t(o.label), current === o.value));
      fs.append(rr);
      return fs;
    };
    proxyBlock.append(subgroup(
      t("How do you know this person?"), "proxy-rel", PROXY_RELATIONSHIPS, proxyRelationship,
      "proxy-rel-error", t("Choose how you know this person")
    ));
    proxyBlock.append(subgroup(
      t("How do you know these answers?"), "proxy-basis", PROXY_BASES, proxyBasis,
      "proxy-basis-error", t("Choose how you know these answers")
    ));
    proxyBlock.append(el("p", "help", t("“I am not sure” is a real answer here. A guess that says it is a guess is worth more than one that does not.")));
    for (const inp of Array.from(radios.querySelectorAll("input[name=\"mode\"]"))) {
      inp.addEventListener("change", () => {
        proxyBlock.hidden = (inp as HTMLInputElement).value !== "proxy_administered";
      });
    }
  }
  c.append(proxyBlock);

  c.append(button(t("Start"), "primary", () => {
    const chosen = (c.querySelector('input[name="mode"]:checked') as HTMLInputElement | null)?.value;
    if (!chosen) { showIntro(true); (root.querySelector("#mode-error") as HTMLElement | null)?.focus(); return; }
    if (chosen === "proxy_administered") {
      const rel = (c.querySelector('input[name="proxy-rel"]:checked') as HTMLInputElement | null)?.value ?? "";
      const basis = (c.querySelector('input[name="proxy-basis"]:checked') as HTMLInputElement | null)?.value ?? "";
      proxyRelationship = rel;
      proxyBasis = basis;
      const missing: string[] = [];
      if (rel === "") missing.push("proxy-rel");
      if (basis === "") missing.push("proxy-basis");
      if (missing.length > 0) {
        mode = "proxy_administered";
        showIntro(false, missing);
        const first = missing[0] === "proxy-rel" ? "#proxy-rel-error" : "#proxy-basis-error";
        (root.querySelector(first) as HTMLElement | null)?.focus();
        return;
      }
    } else {
      proxyRelationship = "";
      proxyBasis = "";
    }
    mode = chosen as AdministrationMode;
    showQuestion();
    focusHeading();
  }));
  const samples = button(t("New here? See four sample results first"), "secondary", () => { showSample(DEFAULT_PERSONA); });
  samples.id = "sample-link";
  c.append(samples);
  const introHasError = modeError || proxyFieldErrors.length > 0;
  setScreen(t("Before you start"), introHasError, null, c);
  focusHeading();
  announceScreen(modeError
    ? t("There is a problem. Select who is answering before you start.")
    : proxyFieldErrors.length > 0
      ? t("There is a problem. Answer the two questions about how you know this person.")
      : t("Start of the assessment. Choose who is answering, then press Start."));
}

/* ---------------- "Show me how" ----------------
   One worked example on the real screens, one step for each press (the network
   standard, STD-53; the bar and the ring are apps/web/show-me.js). For somebody
   who learns from being shown rather than from reading.

   FOUR PROMISES IT KEEPS.
   1. It records nothing. An answer is recorded by Continue, and Continue, like
      every other control in the assessment, does nothing while the example is
      open. No entry is added to the tab's history and neither count is sent.
   2. LEAVE QUICKLY WORKS THE WHOLE TIME, both the button and the line on the
      safety question. They are the only two controls that do.
   3. The first screen comes back exactly as the person had it.
   4. The one answer it picks is "I prefer not to answer", because the thing a
      nervous reader most needs to see is that it is allowed. */
interface ShowMeKit {
  define(name: string, walk: unknown): void;
  words(w: Record<string, string>): void;
  stop(): void;
}
declare global { interface Window { ShowMe?: ShowMeKit } }
let exampleOn = false;
interface ExampleState {
  nodes: ChildNode[]; radios: { input: HTMLInputElement; checked: boolean }[];
  mode: AdministrationMode | null; render: () => void;
}

function exampleButton(): HTMLElement | null {
  const kit = window.ShowMe;
  if (!kit) return null; // the file did not load: no dead button
  kit.words({
    name: t("Show me how"), back: t("Back"), read: t("Read to me"), close: t("Close"),
    next: t("Next step"), done: t("Done"), look: t("Look here"),
    step: ti`Step ${"{i}"} of ${"{n}"}`
  });
  const first = (s: ExampleState): void => {
    if (docEl.dataset.heatItem !== undefined) setScreen(t("Before you start"), false, null, ...(s.nodes as HTMLElement[]));
    for (const r of s.radios) r.input.checked = r.input.id === "mode-input";
  };
  const question = (declined: boolean) => (): void => {
    if (docEl.dataset.heatItem === undefined) { mode = "self_administered"; index = 0; showQuestion(); }
    for (const i of Array.from(root.querySelectorAll<HTMLInputElement>('input[name="answer"]'))) {
      i.checked = declined && i.value === ALT_DECLINED;
    }
  };
  const label = (value: string): string => `#app .radio:has(input[value="${value}"])`;
  kit.define("main", {
    keep: ".quickexit",
    begin: (): ExampleState => {
      exampleOn = true;
      root.addEventListener("click", holdStill, true);
      root.addEventListener("submit", holdStill, true);
      return {
        nodes: Array.from(root.childNodes),
        radios: Array.from(root.querySelectorAll<HTMLInputElement>("input[type=radio]"))
          .map((input) => ({ input, checked: input.checked })),
        mode, render: renderCurrent
      };
    },
    steps: [
      { at: label("self_administered"), act: first, say: t("First, say who is answering. This example picks “I am answering for myself.”") },
      { at: "#app .primary", act: first, say: t("Then press Start.") },
      { at: "#app form legend", act: question(false), say: t("You see one question at a time. Read it. Take as long as you need.") },
      { at: `#${EASY_TOGGLE_ID}`, act: question(false), say: t("Are the words too hard? Press this for simpler words.") },
      { at: label(ALT_DECLINED), act: question(true), say: t("Pick one answer. This example picks “I prefer not to answer.” That is always okay. It is never counted as a “no.”") },
      { at: "#app form .primary", act: question(true), say: t("Press Continue for the next question. You can go back and change an answer.") },
      { at: "#sample-link", act: first, say: t("At the end you get a page that explains what your answers mean. Press here later to see samples. The example is over. Nothing was saved.") }
    ],
    end: (s: ExampleState): void => {
      root.removeEventListener("click", holdStill, true);
      root.removeEventListener("submit", holdStill, true);
      first(s);
      for (const r of s.radios) r.input.checked = r.checked;
      mode = s.mode; renderCurrent = s.render; captureScreenState = null;
      exampleOn = false;
    }
  });
  const b = button(t("Show me how"), "secondary", () => { /* show-me.js starts it */ });
  b.dataset.showMe = "main";
  return b;
}
/** While the example is open, the assessment's own controls do nothing. The
    way out is the exception, always. */
function holdStill(e: Event): void {
  if (e.target instanceof Element && e.target.closest("[data-leave]")) return;
  e.preventDefault();
  e.stopImmediatePropagation();
}

/* ---------------- question rendering ---------------- */

/* `lang` names the language the MESSAGE is written in, and it exists for one
   message set: the consistency conflicts, which are produced by
   @heat/assessment-engine rather than by this file. The engine is the scored
   source and is not language-aware; translating it is a separate decision with
   its own gates, recorded in the improvement register. Until it is made, an
   engine sentence on a Spanish screen is marked as English on its own element,
   which is the same rule the rest of this file follows: a screen reader must
   not read an English sentence with Spanish phonemes, and marking it is not
   the same as pretending it is translated. Undefined means "this file wrote
   it", which means it is already in the reader's language. */
interface FieldError { anchor: string; message: string; action?: () => void; lang?: Lang; }

const ALT_UNKNOWN = "__unknown";
const ALT_DECLINED = "__declined";

/** Safety-area questions that carry an inline quick-exit affordance under the
    help text. A practitioner testing on mobile never saw the fixed "Leave
    quickly" button, so the offer is repeated exactly where it matters. */
const SAFETY_EXIT_ITEMS = new Set([
  "safety_danger_now",
  "safety_fleeing_violence",
  "safety_leave_help",
  "dv_provider_pref"
]);

/* ---------------- phases ----------------
   People answer better when they know which part of the conversation they are
   in (HUD Core Elements III.C names the phases; GOV.UK section headings do the
   same job). The name is display only: nothing reads it, and an item with no
   phase of its own inherits its module's rather than failing.

   THE MAP LIVES IN THE INSTRUMENT (0.35.0-pilot). Until this release it was
   two hand-maintained tables right here, one keyed by item id and one by
   module id, and that put a reviewable fact about the questions in the one
   file no reviewer of the questions reads. Moving an item between blocks in
   core.json left its phase label behind until somebody remembered to edit the
   UI too, and nothing anywhere would have said so. The phase is now data on
   the item and the module, validated against a closed set on every load, and
   this file only resolves and prints it.
--------------------------------------------------------------------------- */
/* i18n-keys: the phase name is printed on every question screen and on
   check-your-answers, and is read through t() at both. The names are the
   instrument's closed set (PHASES in @heat/instrument-schema), restated here
   as literals because this is where tools/build-i18n.mjs can see them and a
   phase nobody can translate is a phase a Spanish reader meets in English.
   guards.test.ts fails the build if the two lists ever differ, which is what
   makes restating them safe. Nothing reads this table at runtime and esbuild
   drops it from the bundle: it exists to be READ, by the key generator and by
   anyone asking which phase names the app can print. */
const PHASE_NAMES: readonly Phase[] = [
  "Safety",
  "Tonight's options",
  "Who this is about",
  "Housing history",
  "Strengths and resources",
  "Health and safety needs",
  "Practical needs",
  "Assessment"
];
/** The fallback, for an item the instrument does not place at all. */
const PHASE_DEFAULT: Phase = "Assessment";

/* ---------------------------------------------------------------------------
   ONE MARK PER PART OF THE CONVERSATION (v0.80.0). Owner: "can we add
   appropriate icons to the assessments? Any best practice on icons in
   assessments?"

   The best practice, and the reason this table is short: a mark on a HEADING
   is wayfinding and nothing in the survey-methodology literature implicates
   it, while a mark beside a RESPONSE OPTION is a visual cue that has been
   shown to move what people answer (Couper, Conrad & Tourangeau 2007;
   Tourangeau, Couper & Conrad 2007). So the assessment gains marks on the
   part-of-the-conversation headings and on the section headings it already
   had, and it gains no per-option pictures at all. The one exception is the
   neutral yes/no pair, which restates a label that stays on the screen: the
   condition under which three independent studies found no shift. The whole
   argument, with the citations and the limits, is
   docs/VISUAL_ENCODING_RESEARCH.md section 1.

   Every mark here is a shape the site already uses for the same idea, from
   SECT_ICONS. A second shape for one idea is the drift the sprite exists to
   stop. */
const PHASE_MARKS: Record<string, string> = {
  "Safety": "siren",
  "Tonight's options": "moon",
  "Who this is about": "person",
  "Housing history": "home",
  "Strengths and resources": "star",
  "Health and safety needs": "pulse",
  "Practical needs": "wallet",
  "Assessment": "clipboard"
};

function phaseFor(itemId: string): string {
  const core = instrument.core.find((i) => i.id === itemId);
  if (core) return core.phase ?? PHASE_DEFAULT;
  for (const m of instrument.modules) {
    const item = m.items.find((i) => i.id === itemId);
    if (item) return item.phase ?? m.phase;
  }
  return PHASE_DEFAULT;
}

/** Raw widget state preserved across an error re-render (GOV.UK: never clear
    what the user typed, even when rejecting it). Consumed once. */
let pendingRaw: {
  itemId: string;
  text?: string | undefined;
  month?: string | undefined;
  year?: string | undefined;
  radio?: string | undefined;
  /** Every ticked box on a multi-select screen, so rejecting the screen never
      clears work the person already did (GOV.UK: never empty what they typed). */
  checks?: string[] | undefined;
} | null = null;

/** Flat wireframe icons (stroke = currentColor). Static trusted strings. */
const ICONS: Record<string, string> = {
  self: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.5 3.1-5.6 7-5.6s7 2.1 7 5.6"/></svg>',
  together: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c0-3 2.5-4.7 5.5-4.7s5.5 1.7 5.5 4.7"/><circle cx="17" cy="9.5" r="2.4"/><path d="M15.6 14.6c2.8.2 4.9 1.8 4.9 4.4"/></svg>',
  proxy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.4" stroke-dasharray="3 2.4"/><path d="M3.5 19.5c0-3.2 2.6-5 5.5-5s5.5 1.8 5.5 5" stroke-dasharray="3 2.4"/><path d="M16 8h5M18.5 5.5v5"/></svg>',
  print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 8V4h10v4M7 17h10v4H7zM5 8h14a1.5 1.5 0 0 1 1.5 1.5V16H17M7 16H3.5V9.5A1.5 1.5 0 0 1 5 8"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 11l4.5 4.5L16.5 11M4.5 19.5h15"/></svg>',
  thumbUp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 10.5v9.5H4.5a1 1 0 0 1-1-1v-7.5a1 1 0 0 1 1-1zM7.5 11l3.4-6.8a1.9 1.9 0 0 1 3.6.9v3.4h4a1.9 1.9 0 0 1 1.9 2.2l-1.1 6.6a1.9 1.9 0 0 1-1.9 1.6H7.5"/></svg>',
  thumbDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 13.5V4H19.5a1 1 0 0 1 1 1v7.5a1 1 0 0 1-1 1zM16.5 13l-3.4 6.8a1.9 1.9 0 0 1-3.6-.9v-3.4h-4a1.9 1.9 0 0 1-1.9-2.2l1.1-6.6A1.9 1.9 0 0 1 6.6 5.1h9.9"/></svg>',
  /* Door with an arrow leaving it. Every "leave quickly" affordance carries
     this same mark so the escape route looks the same wherever it appears. */
  exit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 20.5H6a1.5 1.5 0 0 1-1.5-1.5v-14A1.5 1.5 0 0 1 6 3.5h8.5"/><path d="M17 8.5 20.5 12 17 15.5M10 12h10.5"/></svg>',
  /* Same arrow as the SECT "steps" mark: forward motion into the real flow. */
  steps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h12M12 6l6 6-6 6"/></svg>'
};

/* ONE INSTANCE OF THE SHARED SPRITE (v0.77.0). The set itself is
   tools/sprite.mjs and every page carries it, injected between its markers by
   tools/build-sprite.mjs, so the app never ships a second copy of a shape the
   static pages already draw. Static trusted string; the width and height are
   attributes as well as CSS for the reason given in heat.css. */
const UICON = (id: string): string =>
  `<svg class="uicon" width="18" height="18" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/** One sprite instance as an ELEMENT, for the places that build DOM rather
    than a string. A mark takes its size and its colour from the SLOT it sits
    in (`.catline .uicon`, `h3.ivrow .uicon`), so `extra` is left off almost
    everywhere: putting the slot's own class on the SVG as well made the mark
    inherit the slot's border and padding, which drew the HUD category mark as
    a 4px dot with a rule down its left edge. The one class that does belong
    on the mark is `ansg`, because the neutral answer pair is a mark rather
    than a container. */
function uiconEl(id: string, extra?: string): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", extra ? `uicon ${extra}` : "uicon");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `#i-${id}`);
  svg.append(use);
  return svg;
}

/* ---------------------------------------------------------------------------
   THE NEUTRAL ANSWER PAIR (v0.80.0). Owner: "Can we differentiate things like
   Yes No with more than just letters? icon for checkmark or 'x'? Color? I
   don't want to do this willy nilly, but best practice and readability."

   A check for yes, a short bar for no, both in the same neutral ink, and
   NEVER an X. Principle 6 is "Nothing you say can screen you out"; a red X
   beside a person's own answer tells them they failed a question that cannot
   be failed, and it would be the loudest thing on the screen.

   ONLY ON A REAL YES/NO ITEM. isBinary() requires the option set to be
   exactly yes and no, so safety_leave_help (yes / no / not sure) and
   dv_provider_pref (yes / no / either) get no marks at all. Marking two of
   three options is a hint about which two answers matter, which is precisely
   the visual cue the survey-methodology literature warns about
   (docs/VISUAL_ENCODING_RESEARCH.md section 1).

   The mark is aria-hidden and the word is always beside it, so a screen
   reader hears "Yes" and never "check mark, yes". */
function isBinary(item: Item): boolean {
  const vals = (item.options ?? []).map((o) => o.value);
  return vals.length === 2 && vals.includes("yes") && vals.includes("no");
}
function answerGlyph(value: string): SVGSVGElement | null {
  if (value !== "yes" && value !== "no") return null;
  return uiconEl(value === "yes" ? "ans-yes" : "ans-no", "ansg");
}

function icon(name: string): HTMLSpanElement {
  const s = el("span", "radio__icon");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[name] ?? "";
  return s;
}

function radioRow(name: string, value: string, labelText: string, checked: boolean, idAttr?: string, iconName?: string, glyph?: SVGSVGElement | null): HTMLLabelElement {
  const lab = el("label", "radio");
  const input = el("input") as HTMLInputElement;
  input.type = "radio"; input.name = name; input.value = value; input.checked = checked;
  if (idAttr) input.id = idAttr;
  lab.append(input);
  if (iconName) lab.append(icon(iconName));
  if (glyph) lab.append(glyph);
  lab.append(el("span", "", labelText));
  return lab;
}

/** A checkbox row. Same shell as radioRow (same 56px target, same border and
    checked treatment) with a square control, because "choose as many as fit"
    must not look like "choose one". The exclusive alternatives ("I do not
    know", "I prefer not to answer") are checkboxes too, wired to clear the
    list and each other: GOV.UK's exclusive-option pattern, which keeps one
    control type per group instead of mixing radios into a checkbox list. */
function checkboxRow(name: string, value: string, labelText: string, checked: boolean, idAttr?: string): HTMLLabelElement {
  const lab = el("label", "radio radio--check");
  const input = el("input") as HTMLInputElement;
  input.type = "checkbox"; input.name = name; input.value = value; input.checked = checked;
  if (idAttr) input.id = idAttr;
  lab.append(input, el("span", "", labelText));
  return lab;
}

function showQuestion(errors: FieldError[] = []) {
  renderCurrent = () => { showQuestion(errors); };
  const queue = buildQueue();
  if (index >= queue.length) { showReview(); return; }
  const item = queue[index]!;
  const existing = answers.get(item.id);
  const raw = pendingRaw && pendingRaw.itemId === item.id ? pendingRaw : null;
  pendingRaw = null;

  const back = el("button", "backlink") as HTMLButtonElement;
  back.id = QUESTION_BACK_ID;
  back.append(...arrowText(t("← Back")));
  back.type = "button";
  back.addEventListener("click", () => {
    /* Back from the FIRST question is a Start over with a smaller word on it:
       it lands on the intro screen, and the intro screen clears the session.
       So it asks the same question, from the same card. */
    if (index === 0) { askStartOver(QUESTION_BACK_ID); return; }
    index -= 1;
    showQuestion();
    focusHeading();
  });

  const form = el("form") as HTMLFormElement;
  form.noValidate = true;

  // Error summary (GOV.UK: shown even for one error; focus moves to it).
  let summary: HTMLDivElement | null = null;
  if (errors.length > 0) {
    summary = el("div", "errorsummary");
    summary.setAttribute("role", "alert");
    summary.setAttribute("tabindex", "-1");
    summary.append(el("h2", "", t("There is a problem")));
    const list = el("ul");
    for (const e of errors) {
      const li = el("li");
      const a = el("a", "", e.message);
      if (e.lang && e.lang !== getLang()) a.setAttribute("lang", e.lang);
      a.setAttribute("href", `#${e.anchor}`);
      a.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (e.action) { e.action(); return; }
        (document.getElementById(e.anchor) as HTMLElement | null)?.focus();
      });
      li.append(a);
      list.append(li);
    }
    summary.append(list);
    form.append(summary);
  }

  const fieldset = el("fieldset");
  fieldset.style.border = "0"; fieldset.style.padding = "0";
  const legend = el("legend");
  legend.append(el("h1", "", shownWordingFor(item)));
  fieldset.append(legend);
  // Who-is-answering guidance so the wording never reads strangely (assessor
  // reads aloud in second person; proxy answers in third person).
  if (mode === "assessor_administered") {
    fieldset.append(el("p", "modehint", t("Read this question aloud to them.")));
    // Trauma-informed practice: sensitive history is asked privately, never
    // within earshot of others or a partner (HUD PIT GBV guidance concept).
    if (item.sensitivity === "high") {
      fieldset.append(el("p", "modehint", t("Ask this privately, never within earshot of others. Asking directly is safe and recommended. They can skip it.")));
    }
  } else if (mode === "proxy_administered") {
    fieldset.append(el("p", "modehint", t("Answer for them, as well as you know.")));
    /* Proxy mode got no privacy guidance at all, on the reasoning that the
       person is not in the room. The reasoning does not hold: the SUBJECT is
       absent, everybody else is not, and a helper reading a question about
       somebody's safety out loud in a shared office, a waiting room or a van
       exposes the person who is not there to defend the disclosure. The
       wording differs from the assessor line because the risk differs: an
       assessor is protecting the person in front of them from being overheard
       by a companion, and a proxy is protecting an absent person's
       information from a room. Round B decides proxy policy; this is the
       hint. */
    if (item.sensitivity === "high") {
      fieldset.append(el("p", "modehint", t("This is sensitive information about someone who is not here. Answer it privately, never within earshot of others, and leave it blank if you are not sure. Nothing is held against them either way.")));
    }
  }
  const helpNow = shownHelpFor(item);
  if (helpNow) fieldset.append(linedParagraph(helpNow));
  const hiddenNote = hiddenOptionGuidance(item);
  if (hiddenNote) fieldset.append(linedParagraph(hiddenNote));
  if (item.sensitivity === "high" && SAFETY_EXIT_ITEMS.has(item.id)) {
    const exitLine = el("p", "help noprint");
    const exitBtn = el("button", "linkbtn", t("Need to leave this page fast? “Leave quickly” erases everything.")) as HTMLButtonElement;
    exitBtn.type = "button";
    exitBtn.dataset.leave = ""; // works during the worked example too
    exitBtn.addEventListener("click", () => quickExit());
    exitLine.append(exitBtn);
    fieldset.append(exitLine);
  }

  const inline = errors.length > 0 ? el("p", "fielderror") : null;
  if (inline) {
    inline.id = "field-error";
    const hidden = hiddenText(t("Error: "));
    const first = errors[0]!;
    if (first.lang && first.lang !== getLang()) {
      const marked = el("span", "", first.message);
      marked.setAttribute("lang", first.lang);
      inline.append(hidden, marked);
    } else {
      inline.append(hidden, document.createTextNode(first.message));
    }
    fieldset.append(inline);
  }

  const radios = el("div", "radios");
  let getAnswer: () => AnswerState | FieldError[];

  if (item.responseType === "single_select") {
    const binary = isBinary(item);
    shownOptionsFor(item, item.options).forEach((o, i) => {
      radios.append(radioRow("answer", o.value, shownLabelFor(item, o),
        raw ? raw.radio === o.value : existing?.state === "answered" && existing.value === o.value,
        i === 0 ? "answer-input" : undefined, undefined,
        binary ? answerGlyph(o.value) : null));
    });
    radios.append(el("p", "ordivider", t("or")));
    radios.append(radioRow("answer", ALT_UNKNOWN, t("I do not know"), raw ? raw.radio === ALT_UNKNOWN : existing?.state === "unknown"));
    /* -----------------------------------------------------------------------
       THE SKIP THAT READS AS UNABLE, NEVER AS NO (0.36.0-pilot, IR-49).

       On the two elements of 24 CFR 578.3 "homeless" (4) that no HMIS record
       holds, the question is being asked of somebody who has just said they
       are fleeing violence. "I prefer not to answer" is the right STATE (it
       records as declined, which every engine treats as an absence and never
       as a no) and it is the wrong WORDS there: it asks a survivor to frame a
       thing they may not be able to say as a preference. The control says
       "Skip this one" instead. Nothing about what is recorded changes, and the
       item's own help text carries the promise in full: skipping is never
       written down as a no.
    ----------------------------------------------------------------------- */
    radios.append(radioRow("answer", ALT_DECLINED,
      CATEGORY_4_ELEMENTS_NOT_IN_ANY_RECORD.includes(item.id) ? t("Skip this one") : t("I prefer not to answer"),
      raw ? raw.radio === ALT_DECLINED : existing?.state === "declined"));
    fieldset.append(radios);
    getAnswer = () => {
      const v = (new FormData(form).get("answer") ?? "") as string;
      if (v === ALT_UNKNOWN) return { state: "unknown" };
      if (v === ALT_DECLINED) return { state: "declined" };
      if (v) return { state: "answered", value: v };
      return [{ anchor: "answer-input", message: t("Select an answer, or choose “I do not know”") }];
    };
  } else if (item.responseType === "integer_count") {
    const row = el("div", "numrow");
    const group = el("div", "numgroup");
    const lab = el("label", "", t("Number"));
    lab.setAttribute("for", "answer-input");
    const input = el("input", "textinput w6") as HTMLInputElement;
    input.type = "text"; input.inputMode = "numeric"; input.pattern = "[0-9]*";
    input.id = "answer-input"; input.autocomplete = "off"; input.spellcheck = false;
    const named = namedAnswersFor(item);
    const chosenNamed = namedAnswerOf(item, existing);
    if (raw?.text !== undefined) input.value = raw.text;
    // A named answer is not a number, so it never goes in the number box.
    else if (existing?.state === "answered" && !chosenNamed) input.value = String(existing.value);
    if (errors.length > 0) input.setAttribute("aria-invalid", "true");
    group.append(lab, input);
    row.append(group);
    /* A REASSURANCE GETS AN EASY READ FORM TOO. Both halves are ordinary UI
       keys, so both are translated on the same track as the rest of the
       interface, and since v0.72.1 the instrument's Easy Read layer is on its
       own completed track beside it. */
    fieldset.append(row, el("p", "help",
      easyReadOn ? t("For example, 3. Put 0 for none.") : t("For example, 3. Enter 0 for none.")));
    for (const na of named) {
      radios.append(radioRow("alt", na.value, namedLabelFor(na),
        raw ? raw.radio === na.value : existing?.state === "answered" && existing.value === na.value));
    }
    radios.append(el("p", "ordivider", t("or")));
    radios.append(radioRow("alt", ALT_UNKNOWN, t("I do not know"), existing?.state === "unknown"));
    radios.append(radioRow("alt", ALT_DECLINED, t("I prefer not to answer"), existing?.state === "declined"));
    fieldset.append(radios);
    // Typing clears the alternative choice; choosing an alternative is allowed with text present (alt wins is confusing; clear input instead).
    input.addEventListener("input", () => {
      for (const r of form.querySelectorAll<HTMLInputElement>('input[name="alt"]')) r.checked = false;
    });
    radios.addEventListener("change", () => { input.value = ""; });
    getAnswer = () => {
      const alt = (new FormData(form).get("alt") ?? "") as string;
      if (alt === ALT_UNKNOWN) return { state: "unknown" };
      if (alt === ALT_DECLINED) return { state: "declined" };
      // Answered, not absent: the named answer is a value like any other.
      if (named.some((na) => na.value === alt)) return { state: "answered", value: alt };
      const raw = input.value.replace(/[\s,]/g, "");
      if (raw === "") return [{ anchor: "answer-input", message: t("Enter a number, or choose “I do not know”") }];
      /* Six digits, not three. The old bound rejected "1000" with "Enter a
         whole number using digits, like 3", which is not true of 1000 and
         leaves someone retyping the same digits: the number IS whole and IS
         in digits, it is simply too big. Shape and range are different
         complaints and now get different messages, with the range message
         naming the actual limit. Six is well past every max in the instrument
         (600) and still short enough that the field cannot be used as a
         notepad. */
      if (!/^[0-9]{1,6}$/.test(raw)) return [{ anchor: "answer-input", message: t("Enter a whole number using digits, like 3") }];
      const n = Number(raw);
      const rh = rangeHintFor(item);
      const hint = rh ? ` (${rh.toLowerCase()})` : "";
      const lo = minFor(item);
      if (lo !== undefined && n < lo) {
        return [{ anchor: "answer-input", message: ti`Enter ${lo} or more${hint}` }];
      }
      if (item.max !== undefined && n > item.max) {
        return [{ anchor: "answer-input", message: ti`Enter ${item.max} or less${hint}` }];
      }
      return { state: "answered", value: n };
    };
  } else if (item.responseType === "multi_select") {
    /* Unscored by contract: the only multi-select in the instrument is the
       support-kinds follow-up, which no rule reads. The value is the ticked
       values in INSTRUMENT ORDER (FormData follows the DOM), so two identical
       sessions produce byte-identical records. */
    const chosen = new Set<string>(
      raw?.checks ? raw.checks
        : existing?.state === "answered" && Array.isArray(existing.value) ? existing.value as string[]
          : []
    );
    shownOptionsFor(item, item.options).forEach((o, i) => {
      radios.append(checkboxRow("answer", o.value, shownLabelFor(item, o), chosen.has(o.value),
        i === 0 ? "answer-input" : undefined));
    });
    radios.append(el("p", "ordivider", t("or")));
    radios.append(checkboxRow("alt", ALT_UNKNOWN, t("I do not know"), raw ? raw.radio === ALT_UNKNOWN : existing?.state === "unknown"));
    radios.append(checkboxRow("alt", ALT_DECLINED, t("I prefer not to answer"), raw ? raw.radio === ALT_DECLINED : existing?.state === "declined"));
    fieldset.append(radios);
    if (errors.length > 0) {
      (radios.querySelector("#answer-input") as HTMLInputElement | null)?.setAttribute("aria-invalid", "true");
    }
    // Exclusive behaviour, both directions: an alternative clears the list,
    // and picking from the list clears the alternatives.
    const boxes = () => [...radios.querySelectorAll<HTMLInputElement>('input[name="answer"]')];
    const alts = () => [...radios.querySelectorAll<HTMLInputElement>('input[name="alt"]')];
    radios.addEventListener("change", (ev) => {
      const t = ev.target as HTMLInputElement;
      if (!t.checked) return;
      if (t.name === "alt") { for (const b of boxes()) b.checked = false; for (const a of alts()) if (a !== t) a.checked = false; }
      else for (const a of alts()) a.checked = false;
    });
    getAnswer = () => {
      const fd = new FormData(form);
      const alt = fd.getAll("alt") as string[];
      if (alt.includes(ALT_UNKNOWN)) return { state: "unknown" };
      if (alt.includes(ALT_DECLINED)) return { state: "declined" };
      const picked = fd.getAll("answer") as string[];
      if (picked.length === 0) {
        return [{ anchor: "answer-input", message: t("Select every kind of help that fits, or choose \u201cI do not know\u201d") }];
      }
      return { state: "answered", value: picked };
    };
  } else {
    // year_month_approx: two separate text fields (GOV.UK/USWDS memorable date; no picker, no auto-advance).
    const row = el("div", "numrow");
    const mGroup = el("div", "numgroup");
    const mLab = el("label", "", t("Month")); mLab.setAttribute("for", "answer-input");
    const mInput = el("input", "textinput w2") as HTMLInputElement;
    mInput.type = "text"; mInput.inputMode = "numeric"; mInput.pattern = "[0-9]*";
    mInput.id = "answer-input"; mInput.autocomplete = "off";
    const yGroup = el("div", "numgroup");
    const yLab = el("label", "", t("Year")); yLab.setAttribute("for", "answer-year");
    const yInput = el("input", "textinput w4") as HTMLInputElement;
    yInput.type = "text"; yInput.inputMode = "numeric"; yInput.pattern = "[0-9]*";
    yInput.id = "answer-year"; yInput.autocomplete = "off";
    if (raw) {
      if (raw.month !== undefined) mInput.value = raw.month;
      if (raw.year !== undefined) yInput.value = raw.year;
    } else if (existing?.state === "answered" && typeof existing.value === "string") {
      const m = /^(\d{4})-(\d{2})$/.exec(existing.value);
      if (m) { yInput.value = m[1]!; mInput.value = String(Number(m[2])); }
    }
    if (errors.length > 0) { mInput.setAttribute("aria-invalid", "true"); yInput.setAttribute("aria-invalid", "true"); }
    mGroup.append(mLab, mInput); yGroup.append(yLab, yInput);
    row.append(mGroup, yGroup);
    fieldset.append(row, el("p", "help",
      easyReadOn ? t("A guess is fine. For example, 3 2025.") : t("An estimate is fine. For example, 3 2025.")));
    const namedDates = namedAnswersFor(item);
    for (const na of namedDates) {
      radios.append(radioRow("alt", na.value, namedLabelFor(na),
        raw ? raw.radio === na.value : existing?.state === "answered" && existing.value === na.value));
    }
    radios.append(el("p", "ordivider", t("or")));
    radios.append(radioRow("alt", ALT_UNKNOWN, t("I do not know"), existing?.state === "unknown"));
    radios.append(radioRow("alt", ALT_DECLINED, t("I prefer not to answer"), existing?.state === "declined"));
    fieldset.append(radios);
    const clearAlts = () => {
      for (const r of form.querySelectorAll<HTMLInputElement>('input[name="alt"]')) r.checked = false;
    };
    mInput.addEventListener("input", clearAlts);
    yInput.addEventListener("input", clearAlts);
    radios.addEventListener("change", () => { mInput.value = ""; yInput.value = ""; });
    getAnswer = () => {
      const alt = (new FormData(form).get("alt") ?? "") as string;
      if (alt === ALT_UNKNOWN) return { state: "unknown" };
      if (alt === ALT_DECLINED) return { state: "declined" };
      if (namedDates.some((na) => na.value === alt)) return { state: "answered", value: alt };
      const m = mInput.value.trim(); const y = yInput.value.trim();
      if (m === "" && y === "") return [{ anchor: "answer-input", message: t("Enter a month and year, or choose “I do not know”") }];
      if (!/^[0-9]{1,2}$/.test(m) || Number(m) < 1 || Number(m) > 12) {
        return [{ anchor: "answer-input", message: t("Month must be a number from 1 to 12") }];
      }
      if (!/^[0-9]{4}$/.test(y) || Number(y) < 1940 || Number(y) > 2100) {
        return [{ anchor: "answer-year", message: t("Year must be 4 digits, like 2025") }];
      }
      const val = `${y}-${String(Number(m)).padStart(2, "0")}`;
      if (val > localYmd().slice(0, 7)) {
        return [{ anchor: "answer-input", message: t("The date cannot be in the future") }];
      }
      return { state: "answered", value: val };
    };
  }

  /* EVERY HINT ON THIS SCREEN, NAMED AS THE GROUP'S DESCRIPTION.

     A fieldset's legend is announced with each control inside it; a paragraph
     sitting next to the legend is not. That silently swallowed the help text
     on twenty-odd questions, the "Read this question aloud to them" mode line,
     the "Ask this privately" instruction on every high-sensitivity item, and
     the range hints ("For example, 3. Enter 0 for none."). All of them were on
     the screen and none of them reached anyone who was not reading it. The
     sweep runs after every branch above has appended its own hints, so a new
     hint is covered by existing it rather than by remembering to list it.

     Paragraphs containing a control are skipped: the safety-exit line holds a
     button, and pulling a button's words into a description reads it out as
     prose while leaving it unreachable from there. */
  const describedBy: string[] = [];
  let hintSeq = 0;
  for (const node of [...fieldset.children]) {
    if (node.tagName !== "P") continue;
    if (node.querySelector("button, a, input, textarea, select")) continue;
    if (!/(^|\s)(help|modehint|fielderror)(\s|$)/.test(node.className)) continue;
    if (!node.id) node.id = `q-hint-${hintSeq++}`;
    describedBy.push(node.id);
  }
  if (describedBy.length > 0) fieldset.setAttribute("aria-describedby", describedBy.join(" "));

  const cont = el("button", "primary", t("Continue")) as HTMLButtonElement;
  cont.type = "submit";
  // Progress: position in the CURRENTLY active sequence (queue reflects the
  // module gates as answered so far). "about" is honest, because answering a
  // gating question can open or close a module and change the total. The phase
  // name says which part of the conversation this is, so a hard question never
  // arrives out of nowhere.
  const prog = el("p", "qprogress", ti`Question ${index + 1} of about ${queue.length} · ${t(phaseFor(item.id))}`);
  const progBar = el("div", "qprogressbar");
  progBar.setAttribute("aria-hidden", "true");
  const progFill = el("span");
  progFill.style.width = `${Math.round(((index + 1) / queue.length) * 100)}%`;
  progBar.append(progFill);
  const ml = modeLine();
  /* The toggle sits between the progress line and the question, which is where
     somebody who cannot read the question needs to meet it: after "where am I"
     and before the sentence they are stuck on. */
  const easyRow = easyReadToggle();
  form.append(prog, progBar, ...(ml ? [ml] : []), ...(easyRow ? [easyRow] : []), fieldset, cont);
  /* Also handed to the language switch (see captureScreenState), so changing
     language does not throw away a half-made choice. Safe to call from a
     later screen: pendingRaw carries the item id and showQuestion only
     restores it onto the SAME item. */
  const captureRaw = () => {
    const fd = new FormData(form);
    pendingRaw = {
      itemId: item.id,
      radio: ((fd.get("answer") ?? fd.get("alt")) as string) || undefined,
      checks: item.responseType === "multi_select" ? (fd.getAll("answer") as string[]) : undefined,
      text: (document.getElementById("answer-input") as HTMLInputElement | null)?.value,
      month: item.responseType === "year_month_approx"
        ? (document.getElementById("answer-input") as HTMLInputElement | null)?.value : undefined,
      year: (document.getElementById("answer-year") as HTMLInputElement | null)?.value
    };
  };
  captureScreenState = captureRaw;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const result = getAnswer();
    if (Array.isArray(result)) {
      captureRaw();
      showQuestion(result);
      (root.querySelector(".errorsummary") as HTMLElement | null)?.focus();
      return;
    }
    // Point-of-entry contradiction prevention (spec decision #12): a computer
    // can notice impossible combinations the moment they are entered, so it does.
    const existing: Record<string, AnswerState> = {};
    for (const [id, a] of answers) if (id !== item.id) existing[id] = a;
    /* Conflict messages talk about two people at once: the person who just
       typed (always "you") and the person the assessment is about (not the
       same person in proxy mode). checkConsistency writes both sentences; the
       mode picks. Without this a proxy assessment read "your only time without
       housing" about someone who is not in the room, which is flags 188-199
       exactly, on the one surface voice.test could not see. */
    const conflicts = checkConsistency(
      item.id, result, existing, localYmd(),
      mode === "proxy_administered" ? "third" : "second"
    );
    if (conflicts.length > 0) {
      const errs: FieldError[] = [];
      for (const c of conflicts) {
        errs.push({ anchor: "answer-input", message: c.message, lang: "en" });
        const other = buildQueue().find((q) => q.id === c.otherItemId);
        if (other) {
          errs.push({
            anchor: "answer-input",
            message: ti`Or change your earlier answer: “${shownWordingFor(other)}”`,
            action: () => {
              const qi = buildQueue().findIndex((q) => q.id === other.id);
              if (qi >= 0) { index = qi; showQuestion(); focusHeading(); }
            }
          });
        }
      }
      captureRaw();
      showQuestion(errs);
      (root.querySelector(".errorsummary") as HTMLElement | null)?.focus();
      return;
    }
    answers.set(item.id, result);
    // Safety interrupt (Gaither's now-now-now rule): a yes on danger-now or
    // medical-now stops the flow HERE, not 24 questions later. Interrupt,
    // triage, informed choice, never ejection: forcing people out would
    // teach the most endangered to answer no, and quitting erases everything.
    const isYes = (result as { state?: string; value?: unknown }).state === "answered" &&
      (result as { value?: unknown }).value === "yes";
    if (isYes && (item.id === "safety_danger_now" || item.id === "safety_medical_now") && !dangerAcknowledged) {
      showSafetyStop(item.id === "safety_medical_now");
      return;
    }
    /* THE PROXY SAFETY HANDOFF. Fires on yes, on "I do not know" and on "I
       prefer not to answer", because all three mean the same thing here: the
       one person who can safely answer the questions that come next is not in
       the room. A rule that fired only on "yes" would let a proxy's shrug open
       nothing and close nothing, which is the worst of the three outcomes.
       Only "no" continues without it. */
    const answerState = (result as { state?: string }).state;
    if (
      mode === "proxy_administered" &&
      item.id === "safety_fleeing_violence" &&
      !proxyDvHandoffShown &&
      (isYes || answerState === "unknown" || answerState === "declined")
    ) {
      proxyDvHandoffShown = true;
      showProxyDvHandoff();
      return;
    }
    // Diversion offer (HUD Core Elements III.C: the diversion conversation
    // comes before housing history, and it is a conversation, not a form).
    // A safe option tonight is worth more than a finished questionnaire, so
    // the offer to go try it arrives HERE, once, and stopping costs nothing.
    if (isYes && item.id === "natural_support" && !diversionOffered) {
      diversionOffered = true;
      showDiversionOffer();
      return;
    }
    advance();
  });

  const wrap = el("div");
  if (dangerAcknowledged) {
    wrap.append(el("p", "warn dangerstrip noprint",
      t("Danger was reported. 911 any time; 988 for crisis. The Leave quickly button erases everything.")));
  }
  wrap.append(back);
  /* Directly under the Back link that raised it, which is where the reader is
     looking, and above the question so the page does not shift under them. */
  const backAsk = startOverConfirmCard({ fromBack: true, hasPage: false });
  if (backAsk) wrap.append(backAsk);
  wrap.append(el("div", "card"));
  wrap.lastElementChild!.append(form, flagLine(item.id));
  setScreen(shownWordingFor(item), errors.length > 0, item.id, wrap);
  if (errors.length === 0) {
    focusConfirmOrHeading();
    /* The two things the focus move cannot reach, because both are drawn
       above the heading it lands on: where you are in the sequence, and who
       is answering. Not the question itself: focusHeading has just said it. */
    const where = (prog.textContent ?? "") + (ml ? ". " + (ml.textContent ?? "") : "");
    announceScreen(confirmAnnouncement() ?? where);
  }
}

/** Full-screen STOP. Nothing is lost behind it; the flow waits. */
function showSafetyStop(medical: boolean) {
  renderCurrent = () => { showSafetyStop(medical); };
  const proxy = mode === "proxy_administered";
  const c = el("div", "card alertcard stopcard");
  c.append(el("h1", "", t("Stop. Get help first.")));
  /* ONE ADDRESSEE PER SCREEN (v0.88.0). This had three. In assisted mode the
     biggest line on the screen said "they", the line under it said "you", and
     the button said "I am safe enough at this moment", about one human being,
     on the screen that can least afford a reader working out who is being
     spoken to. Assisted mode is the person answering with somebody beside
     them, which is why every question in it already says "you"; the intro
     screen states that contract out loud ("It is you when you answer for
     yourself, or together"). So assisted takes the self wording here too, and
     only proxy, where the person is genuinely absent, says "they". The one
     worker-addressed line on a question screen ("Read this question aloud to
     them") stays as it is: it is an instruction to the worker and is marked
     as one. */
  c.append(el("p", "stopbig", medical
    ? (proxy ? t("Do they need medical help that cannot wait? Dial 911 now, or get them to the nearest emergency room.") :
       t("Do you need medical help that cannot wait? Dial 911 now, or get to the nearest emergency room."))
    : (proxy ? t("If someone is hurting or threatening them right now, dial 911 first.") :
       t("If you are in danger from someone right here and now, dial 911 first."))));
  c.append(el("p", "help", t("For crisis support any hour, dial or text 988. This page will wait: nothing you entered is lost, and nothing is sent anywhere.")));
  const dial = el("a", "cta stopcall") as HTMLAnchorElement;
  dial.href = "tel:911";
  dial.textContent = t("Dial 911 now");
  c.append(dial);
  c.append(el("p", "help", proxy
    ? t("If they are safe enough to keep answering, continue below. We will keep reminding you both that getting help comes first.")
    : t("If you are safe enough to keep answering, continue below. We will keep reminding you that getting help comes first.")));
  c.append(button(
    proxy ? t("They are safe enough at this moment, continue") : t("I am safe enough at this moment, continue"),
    "secondary",
    () => { dangerAcknowledged = true; advance(); }));
  c.append(el("p", "help", t("Continuing is okay. Being safe at this moment and being in danger in general can both be true. The rest of this page keeps working on the housing side, and help numbers stay one tap away.")));
  const safetyExit = button(t("Leave quickly (erases everything)"), "secondary", () => { quickExit(); });
  safetyExit.prepend(icon("exit"));
  c.append(safetyExit);
  setScreen(t("Stop. Get help first."), false, "safety-stop", c);
  focusHeading();
  announceScreen(t("The assessment has paused. Nothing you entered is lost."));
}

/* ---------------------------------------------------------------------------
   THE NEUTRAL HANDOFF (proxy sessions only).

   What it must NOT do, and each one is a real way to get this wrong:
     - accuse. It never says what the answer was, and it names nobody. A person
       standing behind the helper reads this screen too.
     - explain. "Because of domestic violence rules" tells a room something the
       absent person did not choose to tell it. Nothing here says violence,
       safety, danger, or advocate.
     - punish. The rest of the questions still run, still as preparation, and
       the person answering is not sent away.
     - imply a finding. A proxy session determines nothing, and this screen is
       the moment that becomes visible rather than the moment it starts.

   What it does: says that this part is the person's own, asks for it to happen
   privately with them, and offers to carry on with the rest.

   Tier 1 and translated, like every other screen a person meets.
--------------------------------------------------------------------------- */
function showProxyDvHandoff() {
  renderCurrent = () => { showProxyDvHandoff(); };
  const c = el("div", "card divertcard noprint");
  c.append(el("h1", "", t("Continue this part in private with the person")));
  c.append(el("p", "stopbig", t("The next few questions are the person\u2019s own to answer. Please go through them with them, in private, when you can.")));
  c.append(el("p", "", t("This is not about anything you did. It is how these questions work here.")));
  c.append(el("p", "", t("The rest of the questions still help. They get the paperwork ready, so the person has less to repeat later.")));
  c.append(button(t("Keep going with the rest"), "primary", () => { advance(); }));
  c.append(el("p", "help", t("Nothing is saved or sent. Closing this page erases everything.")));
  setScreen(t("Continue this part in private with the person"), false, "proxy-handoff", c);
  focusHeading();
  announceScreen(t("Some questions are for the person to answer. The rest continue."));
}

/** Stop-after-diversion offer. Same interrupt pattern as the safety stop:
    the flow waits, nothing is lost, and the choice is the person's. Shown once
    per assessment, in every real mode; the sample never reaches a question. */
function showDiversionOffer() {
  renderCurrent = () => { showDiversionOffer(); };
  const proxy = mode === "proxy_administered";
  // Same three-way split showSafetyStop uses, and for the same reason found in
  // the 2026-08-10 flag round (199): this screen named "the assessor" in every
  // non-proxy mode, including self-administered, where there is no assessor to
  // name. It is the one screen outside the instrument that had the defect.
  const alone = mode === "self_administered";
  // Brand accent, never the alert colour: a safe option tonight is good news,
  // and must not be dressed up as an emergency.
  const c = el("div", "card divertcard noprint");
  c.append(el("h1", "", t("A possible option for tonight")));
  // One message, set in two paragraphs: the offer leads, the reassurance
  // follows. Long emphatic text is harder to read than it looks.
  c.append(el("p", "stopbig", proxy
    ? t("They said there may be someone they could safely stay with. If that could work, even for a short time, the assessor can help work out what it would take. That might be a ride or a phone.")
    : alone
      ? t("You said there may be someone you could safely stay with. If that could work, even for a short time, getting there can be part of the help. That might be a ride or a phone.")
      : t("You said there may be someone you could safely stay with. If that could work, even for a short time, the assessor can help work out what it would take. That might be a ride or a phone.")));
  c.append(el("p", "", proxy
    ? t("You can stop here and try that, or keep going with the questions. Stopping now never affects their place in line, or their options later. They can come back any time.")
    : t("You can stop here and try that, or keep going with the questions. Stopping now never affects your place in line, or your options later. You can come back any time.")));
  c.append(button(t("Continue the assessment"), "primary", () => { advance(); }));
  c.append(button(t("Stop here for now"), "secondary", () => { showDiversionStop(); }));
  setScreen(t("A possible option for tonight"), false, "diversion-offer", c);
  focusHeading();
  announceScreen(t("The assessment has paused to offer an option. Nothing you entered is lost."));
}

/** The closing screen after choosing to go try the safe option. */
function showDiversionStop() {
  renderCurrent = () => { showDiversionStop(); };
  const proxy = mode === "proxy_administered";
  const c = el("div", "card noprint");
  c.append(el("h1", "", t("Stopped for now")));
  c.append(el("p", "", t("The answers so far stay on this device only. Nothing was saved or sent anywhere, and closing this page erases them.")));
  c.append(el("p", "", proxy
    ? t("If that place does not work out, they can start again any time. Nothing about stopping here counts against them.")
    : t("If that place does not work out, you can start again any time. Nothing about stopping here counts against you.")));
  c.append(startOverButton("primary"));
  const stopExit = button(t("Leave quickly (erases everything)"), "secondary", () => { quickExit(); });
  stopExit.prepend(icon("exit"));
  c.append(stopExit);
  c.append(flagLine());
  /* No finished page on this screen, so the card does not claim one goes. */
  const stopAsk = startOverConfirmCard({ fromBack: false, hasPage: false });
  setScreen(t("Stopped for now"), false, "diversion-stop", ...(stopAsk ? [c, stopAsk] : [c]));
  focusConfirmOrHeading();
  announceScreen(confirmAnnouncement() ?? t("The assessment has stopped. Nothing was saved or sent."));
}

function advance() {
  const queue = buildQueue();
  const firstUnanswered = queue.findIndex((q) => !answers.has(q.id));
  if (returnToReview && firstUnanswered === -1) {
    returnToReview = false;
    showReview();
    focusHeading();
    return;
  }
  if (firstUnanswered === -1) { showReview(); focusHeading(); return; }
  index = firstUnanswered;
  showQuestion();
  focusHeading();
}

/* ---------------- check your answers ---------------- */

/* i18n-keys: read through t() in monthLabel. A month printed back to somebody
   checking their own answers is copy, not data. */
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];

/** "2025-06" as "June 2025". Every surface that prints a month reads this, so
    a bare month number can never reach a page (2026-08-07 review). */
function monthLabel(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  return m ? `${t(MONTH_NAMES[Number(m[2]) - 1] ?? m[2]!)} ${m[1]}` : ym;
}

function answerText(a: AnswerState | undefined, item: Item): string {
  if (!a) return t("Not answered");
  if (a.state === "answered") {
    if (Array.isArray(a.value)) {
      // Multi-select: the chosen labels, in instrument order, through labelFor
      // like every other answer read back on a screen (voice.test rule 4).
      return a.value.map((v) => {
        const opt = item.options?.find((o) => o.value === v);
        return opt ? labelFor(opt) : String(v);
      }).join(", ");
    }
    if (item.responseType === "single_select") {
      const opt = item.options?.find((o) => o.value === a.value);
      return opt ? labelFor(opt) : String(a.value);
    }
    /* A named answer prints its own label, in the mode's voice. Without this
       the review screen read back the raw value ("never") to the person
       checking their own answers, on the two questions where the whole point
       of the change was that the true answer finally has words. */
    const na = namedAnswerOf(item, a);
    if (na) return namedLabelFor(na);
    if (item.responseType === "year_month_approx" && typeof a.value === "string") {
      // "June 2026", not "6 2026" (2026-08-07). The review screen exists to be
      // checked, and a bare month number is a small decoding task on the one
      // screen whose whole job is to be read back quickly.
      return monthLabel(a.value);
    }
    return String(a.value);
  }
  if (a.state === "unknown") return t("Not known");
  if (a.state === "declined") return t("Prefer not to answer");
  return t("Not provided");
}

/* ---------------------------------------------------------------------------
   ONE ANSWER AWAY (check-your-answers, client voice).

   Display only, and derived rather than decided here: the assessment engine's
   resolvingItemsForChronicity() reads the chronicity engine's own terminal
   rule and its own missing-input list, and this function does nothing but put
   plain names on what came back. No rule is re-implemented on a screen.

   Why it exists, from the 2026-09-02 simulation study (VALIDATION_PLAN §13):
   an "unable to determine" that names nothing leaves a person no way to close
   it, and the study found a third of one synthetic population coming back
   undetermined. The one thing a person can act on is knowing WHICH answer it
   was waiting for.

   Why it can never become pressure. Every path here ends in the same two
   sentences: a rough guess is enough, and the answer can stay blank. Missing
   never lowers anything, declining is never read as a no, and this screen is
   the last place that should start bargaining for an answer.
--------------------------------------------------------------------------- */
interface GapName { you: string; them: string }
/* i18n-keys: read through t() in chronicityGapClientLines. */
const GAP_ITEM_NAMES: Record<string, GapName> = {
  months_homeless_3yr: {
    you: "how many months you were without housing in the past three years",
    them: "how many months they were without housing in the past three years"
  },
  occasions_3yr: {
    you: "how many separate times you were without housing in the past three years",
    them: "how many separate times they were without housing in the past three years"
  },
  episode_start: {
    you: "about when you started staying outside or in a shelter",
    them: "about when they started staying outside or in a shelter"
  },
  months_since_permanent_housing: {
    you: "how long it has been since you had a place of your own",
    them: "how long it has been since they had a place of their own"
  },
  disabling_condition: {
    you: "whether you have a condition that lasts a long time",
    them: "whether they have a condition that lasts a long time"
  },
  living_situation: {
    you: "where you stayed last night",
    them: "where they stayed last night"
  }
};

function chronicityGapClientLines(payload: AssessmentResultPayload): string[] {
  const ids = resolvingItemsForChronicity(payload.chronicity);
  if (ids.length === 0) return [];
  const proxy = payload.mode === "proxy_administered";
  const names = ids.map((id) => {
    const n = GAP_ITEM_NAMES[id];
    if (n) return t(proxy ? n.them : n.you);
    const item = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)].find((i) => i.id === id);
    return item ? wordingFor(item) : id;
  });
  const leadOne = proxy
    ? t("One answer is missing, so we could not work out one part of their record:")
    : t("One answer is missing, so we could not work out one part of your record:");
  const leadMany = proxy
    ? t("A few answers are missing, so we could not work out one part of their record:")
    : t("A few answers are missing, so we could not work out one part of your record:");
  const calm = proxy
    ? t("A rough guess is fine. They can also leave it blank. Nothing here is held against them.")
    : t("A rough guess is fine. You can also leave it blank. Nothing here is held against you.");
  const lead = names.length === 1 ? leadOne : leadMany;
  return [lead + " " + names.join("; ") + ".", calm];
}

function showReview() {
  renderCurrent = () => { showReview(); };
  const queue = buildQueue();
  const c = el("div", "card");
  c.append(el("h1", "", t("Check your answers")));
  const mlr = modeLine();
  if (mlr) c.append(mlr);
  c.append(el("p", "help", t("Use Change to fix anything before you get your results.")));
  /* WHAT THIS SCREEN SHOWS, AND WHY IT IS NOT WHAT THEY READ.

     Every row below reads back wordingFor(), the STANDARD wording, even when
     the whole assessment was answered in Easy Read. That is the promise the
     feature makes and this is where it is kept and said out loud: the record
     is of an item, at a version, with a wording, and simpler words on a screen
     never changed any of the three. Saying nothing here would leave somebody
     wondering why the questions had changed back. */
  if (easyReadUsed) {
    c.append(el("p", "help", t("You used simpler words for some questions. The record keeps the standard wording.")));
  }
  /* The one-answer-away prompt. Rendered before the rows, because it names a
     row the person may want to go back to, and it is the only thing on this
     screen that is not a read-back of what they already said. */
  const gapLines = chronicityGapClientLines(runAssessment(buildInput(), instrument, localConfig));
  if (gapLines.length > 0) {
    const gp = el("div", "gapline");
    for (const line of gapLines) gp.append(el("p", "help", line));
    c.append(gp);
  }
  /* Grouped by the same phase names the question screens show (2026-08-07),
     and grouped PROPERLY since v0.73.0. Twenty-seven undifferentiated rows is
     a scan, not a check: someone looking for the one answer they want to fix
     had to read every question again. The groups are display only, using
     phaseFor() so a screen and its review row can never disagree about which
     part of the conversation a question belongs to.

     WHAT CHANGED. The old version started a new group every time the phase
     name changed as it walked the queue, so a phase the queue returns to came
     back as a SECOND heading with the same words. "Housing history" appearing
     twice on one screen does not read as one subject asked in two places, it
     reads as a page that lost its place. Rows are collected per phase now,
     phases keep their FIRST-APPEARANCE order and rows keep queue order inside
     each one, so a heading is written exactly once.

     The Change buttons are untouched in behaviour and that is deliberate:
     each one looks its own item up in a FRESHLY BUILT queue at the moment it
     is pressed, so display order here has no bearing on where a change lands.
     Grouping the rows could not move anybody to the wrong question even if
     the queue changed under this screen. */
  const byPhase = new Map<string, Item[]>();
  for (const item of queue) {
    const p = phaseFor(item.id);
    const bucket = byPhase.get(p);
    if (bucket) bucket.push(item); else byPhase.set(p, [item]);
  }
  for (const [itemPhase, items] of byPhase) {
    /* The phase heading carries the same mark the result page gives that part
       of the conversation. Wayfinding on a 27-row screen, never a response
       cue: it is on a HEADING and not beside an answer. */
    c.append(heading("h2", PHASE_MARKS[itemPhase] ?? "list", t(itemPhase), "sbar__h sumgroup"));
    const dl = el("dl");
    for (const item of items) {
      const row = el("div", "sumrow");
      const dt = el("dt", "", wordingFor(item));
      const dd = el("dd");
      /* The answer text is its own span, not a bare text node: <dd> is a flex
         row here so that the Change control can sit beside the answer, and
         glossary.js deliberately refuses to annotate a text node whose parent
         is a flex or grid box. */
      /* The same neutral pair the question screen drew, so the answer a
         person is checking looks like the answer they gave. Only on a real
         yes/no item, and only when they answered it: "Not known" and "Prefer
         not to answer" are absences and take no mark, because a mark on an
         absence would turn a blank into a state.

         The mark goes INSIDE the answer span rather than beside it. The <dd>
         is a flex row so the Change control can sit at its far edge, so a
         mark appended to the dd became a third flex item and floated to the
         left margin with the word stranded in the middle of the row. */
      const readback = answers.get(item.id);
      const aSpan = el("span", "sumrow__a");
      if (isBinary(item) && readback?.state === "answered" && typeof readback.value === "string") {
        const g = answerGlyph(readback.value);
        if (g) aSpan.append(g);
      }
      aSpan.append(document.createTextNode(answerText(readback, item)));
      dd.append(aSpan);
      /* FROM THE RECORD, CONFIRM OR CHANGE (IR-49). Rendered only for an
         answer this session did not ask for. Nothing writes a record source
         in this build, so no public session shows it; the control exists so
         that the first pre-fill cannot ship without it. */
      if (answerSources.get(item.id) === "record" && !recordConfirmed.has(item.id)) {
        const conf = el("button", "change", t("Confirm")) as HTMLButtonElement;
        conf.type = "button";
        conf.setAttribute("aria-label", ti`Confirm this answer from the record: ${wordingFor(item)}`);
        conf.addEventListener("click", () => { recordConfirmed.add(item.id); showReview(); focusHeading(); });
        dd.append(conf);
      }
      const change = el("button", "change", t("Change")) as HTMLButtonElement;
      change.type = "button";
      change.setAttribute("aria-label", ti`Change your answer to: ${wordingFor(item)}`);
      change.addEventListener("click", () => {
        const qi = buildQueue().findIndex((q) => q.id === item.id);
        if (qi >= 0) { index = qi; returnToReview = true; showQuestion(); focusHeading(); }
      });
      dd.append(change);
      if (answerSources.get(item.id) === "record" && !recordConfirmed.has(item.id)) {
        /* The one marker that says an answer arrived from somewhere other than
           this conversation. It is a mark AND the words, never the mark alone
           (docs/DESIGN_SYSTEM.md, the icon rule). */
        const rec = el("p", "help recnote");
        rec.innerHTML = UICON("st-record");
        rec.append(document.createTextNode(t("From the record. Confirm it or change it before the results.")));
        row.append(rec);
      }
      row.append(dt, dd);
      dl.append(row);
    }
    c.append(dl);
  }
  /* An unconfirmed record answer is not the person's answer yet, so the
     results wait for it. Empty in every session this build can produce. */
  const unconfirmed = unconfirmedRecordAnswers();
  if (unconfirmed.length > 0) {
    c.append(el("p", "fielderror",
      ti`${unconfirmed.length} answer(s) came from the record and still need confirming.`));
  }
  c.append(button(t("Get results"), "primary", () => {
    if (unconfirmedRecordAnswers().length > 0) { showReview(); focusHeading(); return; }
    showResults();
  }), flagLine());
  setScreen(t("Check your answers"), false, "check-answers", c);
  focusHeading();
  announceScreen(ti`Review screen. ${queue.length} answers, each with a Change button.`);
}

/* ---------------- results ---------------- */

const LABELS: Record<string, string> = {
  emergency_response_now: "Emergency response now",
  urgent_same_day: "Urgent, same day",
  no_immediate_emergency_identified: "No immediate emergency identified",
  /* THE DISABILITY ELEMENT IS NAMED, because the question behind it is
     deliberately not a diagnostic one. CPD-17-01 forbids requiring a
     diagnosis at assessment, so disabling_condition is one non-diagnostic
     yes/no, and a yes to it is a REPORT. "Meets, based on entered
     information" read as a finding that all three criteria of 24 CFR 578.3
     were established, when what was established is the duration test and a
     self-report on the disability element. The question stays exactly as it
     is; the OUTPUT stops overclaiming. The documentation checklist carries
     the four statutory elements the file has to establish. */
  meets_on_entered_information: "Meets the duration test; disabling condition reported, documentation needed",
  likely_meets_documentation_incomplete: "Likely meets; documentation incomplete",
  does_not_currently_appear_to_meet: "Does not currently appear to meet",
  unable_to_determine: "Unable to determine",
  lower: "Standard support planning", moderate: "Enhanced support planning",
  high: "High service coordination", very_high: "Intensive stabilization planning",
  indeterminate: "Indeterminate (missing information)",
  psh: "Permanent Supportive Housing (PSH)",
  rrh: "Rapid Re-Housing (RRH)",
  th: "Transitional Housing (TH)",
  emergency_shelter: "Emergency shelter",
  safe_haven: "Safe Haven",
  prevention_diversion: "Prevention / diversion conversation",
  street_outreach: "Street outreach engagement",
  discuss_first: "Discuss first",
  consider: "Consider",
  category_1_literal: "Category 1: literally homeless",
  possible_category_2_imminent: "Possibly Category 2 (imminent loss), verify",
  category_4_safety: "Possible Category 4 (safety-related): needs confidential verification",
  not_hud_homeless: "Not HUD-homeless right now",
  insufficient_information: "Insufficient information",
  sufficient: "Sufficient information",
  some_missing: "Some important information missing",
  insufficient: "Insufficient information for a stable determination"
};
/* Takes null because the four determination values are nullable since schema
   0.7.0: a proxy session concludes nothing (docs/PROXY_MODE_POLICY.md). Every
   caller here sits behind the preparation-only branch in showResults, so null
   is unreachable in practice; returning the empty string rather than throwing
   keeps a render from taking a page down if that ever stops being true. */
const label = (k: string | null) => (k === null ? "" : LABELS[k] ?? k);

/* ---------------------------------------------------------------------------
   THE CATEGORICAL FAMILY (v0.80.0). Owner: "can we colorize the categories of
   homelessness for better readability and information layering?" and "I don't
   want to look at an assessment or category or info on the site and think, oh,
   they are both cyan, so they are equal."

   THE RULING, and the line it draws. NOMINAL things may carry a hue: the four
   HUD homeless-definition categories are four legal routes, not four rungs, so
   telling them apart by colour adds a layer without adding an order. ORDINAL
   things may not: the four support-planning bands stay uniform cyan, because
   colouring a rank is exactly the thing GEAR promises never to do, and the
   determination chip beside this line is still the one constant it has always
   been. The contract is docs/DESIGN_SYSTEM.md section 4c and the evidence is
   docs/VISUAL_ENCODING_RESEARCH.md section 4.

   THE HUE IS NEVER THE ONLY CARRIER. Each line draws the shared HUD-category
   mark, the category NUMBER and HUD's own NAME for that paragraph, in that
   order, and the colour only confirms what all three already say (WCAG
   1.4.1). The greyscale pass in assurance/a11y-local.mjs renders the result
   with colour removed and fails if any of the three is missing.

   A CATEGORY GEAR COULD NOT NAME TAKES NO HUE. "Not HUD-homeless right now"
   and "unable to determine" are not a fifth kind, and a fifth colour would
   read as one.

   The names are HUD's, from the HUD Exchange CoC and ESG Virtual Binder,
   which is the version HUD currently maintains. 24 CFR 578.3 itself gives the
   four paragraphs no names at all, and HUD publishes no guidance on how they
   should be shown to a client, so this presentation is GEAR's decision and the
   research document says so rather than attributing it to HUD.
--------------------------------------------------------------------------- */
const HUD_CATEGORY_OF: Record<string, { n: string; name: string }> = {
  category_1_literal: { n: "1", name: "Literally Homeless" },
  possible_category_2_imminent: { n: "2", name: "Imminent Risk of Homelessness" },
  category_4_safety: { n: "4", name: "Fleeing or Attempting to Flee Domestic Violence" }
};
/* Category 3 (Homeless Under Other Federal Statutes) is absent from this
   table on purpose rather than by oversight: it turns on eligibility under
   another federal statute, which GEAR does not assess, so no GEAR
   determination value maps to it. Its hue (--cat3) is defined in heat.css and
   held empty, so the set stays four and a later release cannot invent a
   fifth. */
/* TWO SHAPES, ONE BUILDER, ONE HUE (v0.81.0). The hue reached only the drawer
   in v0.80.0, which is how the card the owner was complaining about still drew
   the category as one more cyan pill. The "chip" variant is the same component
   at pill size, so the category wears its own colour on the record card, on
   the drawer's summary row and on the landing page's sample, and there is
   still exactly ONE place in the codebase where a categorical hue is spent.

   The chip variant carries the same three carriers as the block one, in the
   same order: the shared HUD-category mark, the category NUMBER, and HUD's own
   name for that paragraph. Nothing is dropped to make it shorter, because the
   short one is the version most readers will meet. */
function categoryLine(value: string | null, variant: "block" | "chip" = "block"): HTMLElement {
  const c = value ? HUD_CATEGORY_OF[value] : undefined;
  const kind = c ? `catline--${c.n}` : "catline--none";
  if (variant === "chip") {
    /* PILL SIZE, SAME COMPONENT, SAME HUE. Its words are the determination's
       own label, which already opens with the category NUMBER, so the pill
       reads the same as it always did and the colour confirms the number
       rather than replacing it. A category GEAR could not name takes
       catline--none and no hue at all: "Not HUD-homeless right now" is not a
       fifth kind and a fifth colour would read as one. */
    const sp = el("span", `catline catline--chip ${kind}`);
    sp.append(uiconEl("out-category"), el("span", "catline__n", label(value)));
    return sp;
  }
  const p = el("p", `catline ${kind}`);
  p.append(uiconEl("out-category"));
  if (c) {
    p.append(el("span", "catline__n", `HUD Category ${c.n}`),
             el("span", "catline__t", `${c.name} (24 CFR 578.3, paragraph ${c.n})`));
  } else {
    p.append(el("span", "catline__n", "No HUD category named"),
             el("span", "catline__t",
               "The record does not place this household in one of the four paragraphs of 24 CFR 578.3."));
  }
  return p;
}

/** One shape per intervention type. No hue: see the comment at the options
    list, and docs/VISUAL_ENCODING_RESEARCH.md section 4. */
const INTERVENTION_MARKS: Record<string, string> = {
  psh: "iv-psh",
  rrh: "iv-rrh",
  th: "iv-th",
  emergency_shelter: "iv-shelter",
  safe_haven: "iv-safehaven",
  prevention_diversion: "iv-prevention",
  street_outreach: "iv-outreach"
};

const FLAG_LABELS: Record<FlagId, string> = {
  veteran: "Veteran in household",
  family_with_children: "Family with children",
  children_elsewhere: "Children elsewhere",
  minor: "Under 18: youth pathways",
  youth_18_24: "Youth (18-24)",
  older_adult: "Older adult (60+)",
  zero_income: "No income",
  unsheltered: "Unsheltered",
  first_time_homeless: "First time experiencing homelessness",
  high_utilizer: "High crisis-system use",
  imminent_housing_loss: "Imminent housing loss",
  id_documents_missing: "ID documents missing",
  active_eviction: "Active eviction case",
  diversion_candidate: "Has a safe option tonight",
  pet_household: "Has a pet"
};

/** Icon + tone per flag: color and shape carry meaning at a glance, and the
    three families are a contract rather than decoration.

      warnc (amber) = a state of the RECORD or the SITUATION a worker can act
        on: a document missing, a notice running, an eviction filed.
      info (cyan)   = a fact about the household that routes it to a pathway.
      neutral       = context that changes nothing on its own.

    An attribute of the PERSON never takes amber. Age, where someone slept,
    and how often someone has reached a crisis system are facts about a human
    being, and amber on the worker view means "look here, this record is
    incomplete or conflicting". Colouring a person amber says the person is
    the problem. older_adult, unsheltered and high_utilizer carried amber
    until this rule was written, because each one reads as a worry when you
    say it out loud; that is exactly the reasoning the rule exists to stop.
    Enforced by
    packages/test-scenarios/src/statusColors.test.ts. */
const FLAG_META: Record<FlagId, { ic: string; tone: "info" | "warnc" | "neutral" }> = {
  veteran: { ic: "star", tone: "info" },
  family_with_children: { ic: "person", tone: "info" },
  children_elsewhere: { ic: "person", tone: "neutral" },
  minor: { ic: "route2", tone: "info" },
  youth_18_24: { ic: "person", tone: "info" },
  older_adult: { ic: "person", tone: "info" },
  zero_income: { ic: "wallet", tone: "neutral" },
  unsheltered: { ic: "moon", tone: "info" },
  first_time_homeless: { ic: "info", tone: "neutral" },
  high_utilizer: { ic: "pulse", tone: "info" },
  imminent_housing_loss: { ic: "clock", tone: "warnc" },
  id_documents_missing: { ic: "idcard", tone: "warnc" },
  active_eviction: { ic: "scale", tone: "warnc" },
  diversion_candidate: { ic: "route2", tone: "info" },
  pet_household: { ic: "gift", tone: "info" }
};
function flagChip(f: FlagId): HTMLSpanElement {
  const meta = FLAG_META[f];
  const c = el("span", `flagchip flagchip--${meta.tone}`);
  const icv = SECT_ICONS[meta.ic];
  if (icv) c.innerHTML = icv;
  c.append(document.createTextNode(FLAG_LABELS[f]));
  return c;
}

/* i18n-keys: same rule as MODE_LINES. Read through t() on the participant
   card only; the case manager's card and footer keep the English label, which
   is what this phase promises on screen. */
const MODE_LABELS: Record<AdministrationMode, string> = {
  self_administered: "Self-completed",
  assessor_administered: "Completed together",
  proxy_administered: "Completed on their behalf"
};

function answered(id: string): AnswerState | undefined { return answers.get(id); }
/** The answer as the ENGINES see it: buildInput() prunes module answers whose
    gate no longer passes, so a stale answer (someone answered while doubled up,
    then changed to unsheltered) can never drive the display either. */
function gated(id: string): AnswerState | undefined { return buildInput().answers[id]?.answer; }
function gatedYes(id: string): boolean {
  const a = gated(id);
  return a?.state === "answered" && (a as { value?: unknown }).value === "yes";
}
/** The same gate-pruned read for a string answer. Any item that can be UNASKED
    (module items, and core items carrying askWhen) must be read through this
    and never through factStr, or the page prints an answer to a question the
    record says was never asked. */
function gatedStr(id: string): string | null {
  const a = gated(id);
  return a?.state === "answered" && typeof a.value === "string" ? a.value : null;
}
function factNum(id: string): number | null {
  const a = answered(id);
  return a?.state === "answered" && typeof a.value === "number" ? a.value : null;
}
function factStr(id: string): string | null {
  const a = answered(id);
  return a?.state === "answered" && typeof a.value === "string" ? a.value : null;
}
function optionLabel(itemId: string, value: string | null): string | null {
  if (value === null) return null;
  const item = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)].find((i) => i.id === itemId);
  const opt = item?.options?.find((o) => o.value === value);
  // labelFor, never o.label: the RESULT page renders answer labels too, and a
  // third-person record that quotes "My own housing" back at a worker is the
  // same defect the question screens had (voice.test.ts rule 4).
  return opt ? labelFor(opt) : value;
}

/* ---------- SBAR composition (hospital-triage structure) ----------
   The card reads like a chart note, third person throughout (record voice):
   Situation (one sentence) · Background (short prose) · Assessment (primary
   determination dominant, each with a plain-language meaning for readers who
   have never worked in homelessness) · Recommendation (ordered next steps).
   Minimum-necessary rule: sensitive items stay off this printable header. */

/** Flags shown on the card. children_elsewhere is deliberately excluded
    (custody-adjacent; minimum necessary for a printable header). */
const CARD_FLAGS: FlagId[] = [
  "veteran", "family_with_children", "minor", "youth_18_24", "older_adult",
  "high_utilizer", "imminent_housing_loss", "id_documents_missing",
  "active_eviction", "diversion_candidate"
];

function situationLine(payload: AssessmentResultPayload): string {
  const age = factStr("age_category");
  const who =
    age === "under_18" ? "A person under 18" :
    age === "18_24" ? "A young adult" :
    age === "60_61" || age === "62_plus" ? "An older adult" :
    age === "25_34" || age === "35_44" || age === "45_54" || age === "55_59" ? "An adult" : "A person";
  // The veteran flag means military service IN THE HOUSEHOLD (item v0.3.0);
  // the situation line must not assert the individual served.
  const vet = payload.flags.includes("veteran") ? " in a veteran household" : "";
  const ch = factNum("household_children");
  const withKids = ch !== null && ch > 0 ? ` with ${ch} child${ch === 1 ? "" : "ren"}` : "";
  const living = factStr("living_situation");
  const where =
    living === "unsheltered" ? "sleeping outside as of last night" :
    living === "emergency_shelter" ? "in an emergency shelter as of last night" :
    living === "safe_haven" ? "in a safe haven as of last night" :
    living === "motel_paid" ? "in a program-paid motel or hotel as of last night" :
    living === "transitional_housing" ? "in a transitional housing program" :
    living === "doubled_up" ? "staying with family or friends" :
    living === "institution" ? "currently in a facility" :
    living === "own_housing" ? "currently in their own housing" :
    "housing situation not stated";
  /* The payload's own arithmetic, not a second computation from the raw
     answer. It is null for anyone whose current situation ended the period
     (staying with family or friends, or in their own place), which is exactly
     when "in month 3 of this period without housing" was false: the shipped
     family sample printed that line while the same page said the family was
     staying with a friend. One number, computed once, in the engine. */
  const cont = payload.chronicity.arithmetic.continuousMonthsFromEpisodeStart;
  const duration = cont !== null && cont > 0 ? `, in month ${cont} without housing` : "";
  return `${who}${vet}${withKids}, ${where}${duration}.`;
}

/* ---------------------------------------------------------------------------
   THE PATHWAY SENTENCE, IN THE TWO SITUATIONS IT CAN BE READ IN.

   "They entered this period after losing their own housing" was printed for
   everyone whose trajectory said so, including a family whose own situation
   line, one sentence above, says they are staying with a friend and whose
   timeline answers say they have never been outside or in a shelter. There is
   no period for them to have entered. It is the same false framing the
   timeline questions shed in 0.23.0-pilot, surviving on the surface that reads
   the answers back, which is where a false sentence does the most damage: the
   person is not there to correct it and the worker has no reason to doubt it.

   So the sentence is a pair, chosen by the fact the instrument rewords its own
   questions on (isHousedSituation), and it lives here as DATA because the
   persona coherence suite reads this table out of the source and holds the
   housed column to the no-current-period rule. A new pathway option gets a row
   or it prints nothing, which is the pre-existing behaviour for the three
   options that have never had a sentence.

   {months} is filled from months_since_permanent_housing, which is asked of
   everyone and, for someone who lost their own place and moved in with
   somebody, is the number of months since they lost it. Without it (0, or not
   answered) the undated sentence says the same true thing without the date.
--------------------------------------------------------------------------- */
const TRAJECTORY_PROSE: Record<string, { street: string; housed: string; housedDated?: string }> = {
  institutional_discharge: {
    street: "They have had no place to live since they left a hospital, jail, treatment program, or foster care.",
    housed: "They came to where they are staying now after leaving a hospital, jail, treatment program, or foster care."
  },
  own_housing_eviction: {
    street: "They have had no place to live since they lost their own housing.",
    housed: "They lost their own housing before coming to where they are staying now.",
    housedDated: "They lost their own housing about {months} ago."
  },
  doubled_up: {
    street: "They were staying with family or friends before this.",
    housed: "They were staying with family or friends before coming to where they are staying now."
  },
  motel_hotel: {
    street: "They were in a motel or hotel before this.",
    housed: "They were in a motel or hotel before coming to where they are staying now."
  }
};

/* ---------------------------------------------------------------------------
   THE 3-YEAR TOTAL, RENDERED AS WHAT IT IS (0.36.0-pilot, IR-46).

   The total can be a point ("14 months") or the floor of an interval ("at
   least 13 months, and no top figure on the record"). A floor arrives two
   ways: a pre-fill from 3.917 Field 5 code 113, and the person's own "More
   than a year, I am not sure how many months". The presentational rule is not
   a preference, it is part of the change: a bounded record may never read as a
   claim that the person said thirteen, on any screen, on any printed copy, or
   in the downloaded record. So there is ONE reader, here, and every surface
   that names the number goes through it.

   It reads the PAYLOAD rather than the answer map, because factNum() returns
   null for a named answer (it is a string on the screen, not a number) and the
   engine has already resolved both sources to one shape.
--------------------------------------------------------------------------- */
function totalMonths(payload: AssessmentResultPayload): { n: number | null; floor: boolean } {
  const a = payload.chronicity.arithmetic;
  return { n: a.cumulativeMonths, floor: a.cumulativeMonthsBound === "at_least" };
}

/** "14" or "at least 13", or the caller's word for nothing. */
function totalMonthsFigure(payload: AssessmentResultPayload, absent: string): string {
  const { n, floor } = totalMonths(payload);
  return n === null ? absent : floor ? `at least ${n}` : String(n);
}

/** "about 14 months" or "at least 13 months". Never "about at least". */
function totalMonthsPhrase(payload: AssessmentResultPayload): string | null {
  const { n, floor } = totalMonths(payload);
  if (n === null) return null;
  return floor ? `at least ${n} months` : `about ${n} month${n === 1 ? "" : "s"}`;
}

function backgroundProse(payload: AssessmentResultPayload): string {
  const parts: string[] = [];
  const occ = factNum("occasions_3yr");
  const mo = totalMonths(payload).n;
  const moPhrase = totalMonthsPhrase(payload);
  const housedNow = isPausedEpisodeSituation(factStr("living_situation"));
  if (occ === 0) {
    /* Zero is an ordinary answer, and it needs a sentence of its own: the
       ordinal line would have called it their "0th period". For a person with
       a place tonight it is also the common answer, and it is worth stating
       plainly, because the reader of this card has to know the timeline
       questions were asked and answered rather than skipped. */
    parts.push("No time on the streets was reported in the past three years. Nor in an emergency shelter, or a place not meant for people to live in.");
  } else if (occ !== null) {
    const ord = occ === 1 ? "first" : occ === 2 ? "second" : occ === 3 ? "third" : `${occ}th`;
    parts.push(occ === 1
      ? (housedNow
        ? `They had one period without housing in the past three years${moPhrase !== null ? `, ${moPhrase} in total` : ""}, and are not in it now.`
        : "This is their first period without housing in the past three years" + (moPhrase !== null ? `, ${moPhrase} so far.` : "."))
      : (housedNow
        ? `They had ${occ} separate times without housing in the past three years. Those add up to ${moPhrase ?? "an unknown number of months"}. They are not in one now.`
        : `This is their ${ord} period without housing in the past three years, totaling ${moPhrase ?? "an unknown number of months"}.`));
    /* The date, for the people planning: how recent the last one was changes
       what a diversion conversation sounds like. Read through the gate,
       because this is the item that is sometimes not asked at all. */
    const started = housedNow ? gatedStr("episode_start") : null;
    /* A DATE, or nothing. episode_start can now carry a named answer ("I have
       never stayed in any of those places", 0.26.0-pilot), which is a string
       and not a month, and monthLabel returns a non-date unchanged: the line
       would have read "started around never". A named answer says there is no
       such period, so there is no date sentence to print. */
    if (started && /^\d{4}-\d{2}$/.test(started)) parts.push(`The most recent of those started around ${monthLabel(started)}.`);
  }
  const traj = factStr("housing_trajectory");
  const pathway = traj === null ? undefined : TRAJECTORY_PROSE[traj];
  if (pathway) {
    const since = factNum("months_since_permanent_housing");
    parts.push(
      !housedNow ? pathway.street
        : pathway.housedDated && since !== null && since > 0
          ? pathway.housedDated.replace("{months}", `${since} month${since === 1 ? "" : "s"}`)
          : pathway.housed
    );
  }
  /* The fact the number box could not hold. Before 0.26.0-pilot a person who
     had never had a permanent place was told to answer "I do not know", so
     this card said nothing about them and the record said the information was
     missing. It was not missing; it was refused a place to go. Printed as a
     report of what they said, next to the pathway sentence it qualifies. */
  if (factStr("months_since_permanent_housing") === "never") {
    parts.push("They report never having had a permanent place to stay.");
  }
  const inc = factStr("income_any"); const sup = factStr("natural_support");
  const res: string[] = [];
  if (inc === "no") res.push("no income"); else if (inc === "yes") res.push("some income");
  if (housingWorkedYes()) {
    const wf = workedFactorLabel();
    const when = workedWhenPhrase();
    const w = when ? ` (${when})` : "";
    parts.push(wf ? `Housing has worked for them before, for six months or more${w}; the biggest help was ${wf.toLowerCase()}.`
                  : `Housing has worked for them before, for six months or more${w}.`);
  }
  if (sup === "no") res.push("no safe place they could stay tonight");
  else if (sup === "yes") res.push("a safe place they could possibly stay tonight");
  if (res.length > 0) parts.push(`They report ${res.join(", ").replace(/, ([^,]*)$/, ", and $1")}.`);
  const crisis = factNum("crisis_contacts_12mo");
  if (crisis !== null && crisis > 0) parts.push(`About ${crisis} emergency room visit${crisis === 1 ? "" : "s"} in the past 12 months.`);
  /* gatedYes, not factStr: barrier_active_eviction is an adult_context module
     item. Someone who answered it and then changed their age to under 18 on
     the review screen closes that module, and every ENGINE output drops the
     answer (buildInput prunes it), so a raw read here printed "an eviction
     case is active in court" on a page whose flags and supports had already
     forgotten it. Found in the 2026-08-11 illogic audit. */
  if (gatedYes("barrier_active_eviction")) parts.push("An eviction case is active in court.");
  if (factStr("barrier_missing_id") === "no") parts.push("They do not have ID documents at hand.");
  return parts.join(" ");
}

function chronicMeaning(v: string | null): string {
  switch (v) {
    case "meets_on_entered_information":
      return "The duration test for HUD chronic homelessness is met on what was entered. A disabling condition was reported. GEAR never asks what the condition is, so that part is a self-report and not an established fact. The documentation list below names what the file has to show. This is a documentation screen. It is not an eligibility or a prioritization decision.";
    case "likely_meets_documentation_incomplete":
      return "Probably meets the HUD rule for chronic homelessness, but a key detail is missing. See the list of documents below.";
    case "does_not_currently_appear_to_meet":
      return "Does not appear to meet the HUD rule for chronic homelessness right now. This is a category for eligibility, not a measure of how much help they need.";
    default:
      return "Could not be determined from what was entered. See the details below for what is missing or contradictory.";
  }
}

/* ---------------------------------------------------------------------------
   Uncertainty vocabulary (DISPLAY LAYER ONLY).

   Adopted from the APS / NAMRS enumerated non-answer codes documented in
   the cross-field research notes (§2 uncertainty and refusal handling, §8.2
   on uncertainty, §9.1): NAMRS keeps "client refusal" and "client decision" as
   separate national reporting codes, and ACL guidance records resource
   unavailability separately from client refusal. GEAR splits the same way, and
   only here.

   HARD RULE: nothing below is engine semantics. isMissing() is unchanged, every
   one of these states is plain "missing" to every rule, no band, category,
   chronicity determination or disposition moves, and no category may ever
   penalize nondisclosure. The four worker-facing vocabularies are:
     declined   -> "chose not to answer"  (always carries its reassurance)
     unknown    -> "did not know"
     not_asked  -> "not asked" (a gate closed, or the queue never reached it)
     conflict   -> "answers conflict" (the contradictions path, which has its
                   own confidence branch; the wording is aligned with it here)

   Records-unavailable is deliberately OUT OF SCOPE: GEAR has no records mode,
   so no system-failure state exists to report. When one exists it becomes a
   fifth vocabulary and generates a task for the WORKER, never a mark on the
   person, per the ACL requirement to log resource unavailability in the file.
--------------------------------------------------------------------------- */
/* The three words themselves are the standard's, imported from the output
   schema (2026-08-28): payload.prioritizationFacts speaks the same vocabulary,
   and one vocabulary with two definitions is one vocabulary too many. */

/** Inline phrase, used inside a count breakdown. */
const MISSING_PHRASE: Record<MissingKind, string> = {
  declined: "chose not to answer",
  unknown: "did not know",
  not_asked: "not asked",
  not_determined_proxy: "not determined in this session"
};
/* i18n-keys: read through t() in renderPreparationResult, which is a page a
   person may read. The worker view uses the same table BARE, which is the
   same phase rule the rest of the file follows: the case manager's half stays
   English until the worker-surface translation phase. */
/** Sentence-leading label, used to head an open-question line. */
const MISSING_LABEL: Record<MissingKind, string> = {
  declined: "Chose not to answer",
  unknown: "Did not know",
  not_asked: "Not asked",
  /* The fourth kind of absent, and the only one that is about the SESSION
     rather than about an answer: a proxy session concludes nothing, so the
     fact has no value to show. It can only ever reach the prioritization
     facts object, never the missing-item breakdown, because that one is
     built from answer states. */
  not_determined_proxy: "Not determined in this session"
};
/* Order for the breakdown line. not_determined_proxy is deliberately absent:
   the breakdown counts MISSING ANSWERS, and a suppressed determination is not
   one. missingBreakdown() only ever reads answer states, so the kind cannot
   appear there; leaving it out of the order keeps that a fact rather than a
   coincidence. */
const KIND_ORDER: MissingKind[] = ["declined", "unknown", "not_asked"];

/** Reads the GATE-PRUNED view, so a module answer whose gate later closed is
    reported as "not asked" rather than as a lingering decline. */
function missingKindOf(itemId: string): MissingKind {
  const a = buildInput().answers[itemId]?.answer;
  if (a?.state === "declined") return "declined";
  if (a?.state === "unknown") return "unknown";
  return "not_asked";
}

interface MissingBreakdown {
  total: number;
  counts: Record<MissingKind, number>;
  /** The one category present, when exactly one is. Null when mixed or empty. */
  sole: MissingKind | null;
}

function missingBreakdown(ids: string[]): MissingBreakdown {
  const counts: Record<MissingKind, number> = { declined: 0, unknown: 0, not_asked: 0, not_determined_proxy: 0 };
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    counts[missingKindOf(id)] += 1;
  }
  const present = KIND_ORDER.filter((k) => counts[k] > 0);
  return { total: seen.size, counts, sole: present.length === 1 ? present[0]! : null };
}

/** "Missing: 2 (1 chose not to answer, 1 did not know)". Empty when nothing
    is missing, so callers can concatenate without checking. */
function missingBreakdownLine(ids: string[]): string {
  const b = missingBreakdown(ids);
  if (b.total === 0) return "";
  const parts = KIND_ORDER.filter((k) => b.counts[k] > 0).map((k) => `${b.counts[k]} ${MISSING_PHRASE[k]}`);
  return `Missing: ${b.total} (${parts.join(", ")})`;
}

/** The reassurance that must accompany "chose not to answer" wherever it is
    shown. Empty when nothing was declined. */
function declineReassurance(ids: string[], who: "them" | "you" = "them"): string {
  return missingBreakdown(ids).counts.declined > 0 ? ti` Declining never counts against ${who}.` : "";
}

/* ---------------------------------------------------------------------------
   THE EVIDENCE LINE (v0.99.0; it was the "confidence" line from the external
   clinical-decision-support review until then).

   One word used to carry three different facts. A line that read
   "Confidence: high" beside the words "self-report" put a grade on a
   determination that rested on the person's own account alone, and a chronicity screen at "high" still
   needs third-party papers before a file is complete. A reader could take the
   word for verification (outside review 2026-10, finding 8). So the line now
   states the three things separately, and never as a grade:

     Answers complete    yes, or no and which kind of gap
     Answers consistent  yes, or no and which answers conflict
     Documented          self-report only, or documents noted

   Still an evidence statement, never a probability: GEAR publishes no numbers
   of that kind, and a percentage would be false precision.

   HARD RULE, unchanged: the line never implies the person is doubted. Every
   gap names missing EVIDENCE (an unanswered item, a document not yet
   collected), never credibility. Category 4 self-certification is sufficient
   by rule (VAWA), and the line says so beside "self-report only".

   Derived entirely from machinery the payload and the session already carry:
   determination status, affectedByMissingItems, completeness, the
   contradictions, and each answer's provenance. No engine field exists for it
   and none should: this is a reading of the record, not a new output, and no
   determination reads it.
--------------------------------------------------------------------------- */
interface EvidenceStatement {
  /** Every answer this determination reads is on the record. */
  complete: boolean;
  /** Which kind of gap, read after "Answers complete: no, ". */
  gap?: string;
  /** The conflicting answers, named, or null when they fit together. */
  conflict: string | null;
  /** Whether any answer it reads came from a reviewed document. */
  documented: "self_report" | "documents_noted";
  /** One sentence a reader needs beside the three (VAWA, the Category 2 checks). */
  note?: string;
  /** True when the note is something still to do, so the line is flagged. */
  noteIsTask?: boolean;
}

/** Short names for the answers a conflict can name. The contradictions path
    is CH-R1 today, so the list is short; anything else falls back to its id. */
const CONFLICT_ITEM_NAME: Record<string, string> = {
  episode_start: "the start date",
  months_homeless_3yr: "the months without housing in three years",
  occasions_3yr: "the number of separate times"
};

function evidenceOf(
  which: "hud_category" | "chronicity" | "support_planning",
  payload: AssessmentResultPayload
): EvidenceStatement {
  const reasoning = which === "hud_category" ? payload.hudCategory.reasoning
    : which === "chronicity" ? payload.chronicity.reasoning
    : payload.housingSupportNeed.reasoning;
  const deciding = new Set(reasoning.flatMap((r) => r.itemIds));
  // A conflict between two answers is not missing information, and saying
  // "missing" for it would be false. Named, for the determination that reads
  // either answer.
  const contra = payload.chronicity.contradictions.filter((c) =>
    which === "chronicity" || c.itemIds.some((id) => deciding.has(id)));
  const conflict = contra.length === 0 ? null
    : `${[...new Set(contra.flatMap((c) => c.itemIds))].map((id) => CONFLICT_ITEM_NAME[id] ?? id.replace(/_/g, " ")).join(" and ")} do not fit together yet. Sorting that out in the session resolves it`;
  const inputAnswers = buildInput().answers;
  const documented: EvidenceStatement["documented"] =
    [...deciding].some((id) => inputAnswers[id]?.provenance === "document_reviewed")
      ? "documents_noted" : "self_report";
  const base = { conflict, documented };

  if (which === "chronicity") {
    const ch = payload.chronicity;
    if (ch.status === "unable_to_determine" && contra.length === 0) {
      switch (missingBreakdown(ch.affectedByMissingItems).sole) {
        case "declined": return { ...base, complete: false, gap: "too much was declined to determine either way; declining never counts against them" };
        case "unknown": return { ...base, complete: false, gap: "too much was not known to determine either way" };
        case "not_asked": return { ...base, complete: false, gap: "too much was not asked to determine either way" };
        default: return { ...base, complete: false, gap: "too much is missing to determine either way" };
      }
    }
    if (ch.status === "provisional") {
      return { ...base, complete: false, gap: "a key detail is unverified" };
    }
    // "Missing items AFFECTING IT" means the items the deciding rules actually
    // read, not every unanswered item on the page. An item that was never asked
    // because this determination did not need it must not make it look less
    // complete: chronicity ruled out on current living situation is not made
    // shakier by an unasked disability question.
    const missingHere = [...ch.affectedByMissingItems, ...payload.completeness.missingItems]
      .filter((id) => deciding.has(id));
    return missingHere.length > 0
      ? { ...base, complete: false, gap: "an answer it reads is missing" }
      : { ...base, complete: true };
  }

  if (which === "support_planning") {
    // Name the kind of gap when the missing items share exactly one category;
    // stay generic when they are mixed. No wording here changes the band.
    const feeding = payload.housingSupportNeed.affectedByMissingItems.length > 0
      ? payload.housingSupportNeed.affectedByMissingItems
      : payload.completeness.missingItems;
    switch (payload.completeness.level) {
      case "sufficient":
        return { ...base, complete: true };
      case "some_missing":
        switch (missingBreakdown(feeding).sole) {
          case "declined": return { ...base, complete: false, gap: "a key detail was declined; that choice never counts against them" };
          case "unknown": return { ...base, complete: false, gap: "a key detail was not known; nothing missing counts against them" };
          case "not_asked": return { ...base, complete: false, gap: "a key detail was not asked; nothing missing counts against them" };
          default: return { ...base, complete: false, gap: "some answers are missing; nothing missing counts against them" };
        }
      default:
        switch (missingBreakdown(payload.completeness.missingItems).sole) {
          case "declined": return { ...base, complete: false, gap: "too much was declined to plan support reliably; declining never counts against them" };
          case "unknown": return { ...base, complete: false, gap: "too much was not known to plan support reliably" };
          case "not_asked": return { ...base, complete: false, gap: "too much was not asked to plan support reliably" };
          default: return { ...base, complete: false, gap: "too much is missing to plan support reliably" };
        }
    }
  }

  const cat = payload.hudCategory.value;
  if (cat === "unable_to_determine") {
    switch (missingBreakdown(payload.completeness.missingItems).sole) {
      case "declined": return { ...base, complete: false, gap: "the answers that decide the category were declined; declining never counts against them" };
      case "unknown": return { ...base, complete: false, gap: "the answers that decide the category were not known" };
      case "not_asked": return { ...base, complete: false, gap: "the answers that decide the category were not asked" };
      default: return { ...base, complete: false, gap: "the answers that decide the category are missing" };
    }
  }
  const catNote: Partial<EvidenceStatement> =
    cat === "category_4_safety"
      ? { note: "Self-certification is enough for this category by rule (VAWA). No proof may be asked for." }
      : cat === "possible_category_2_imminent"
        ? { note: "Two things still need checking: no other place to live, and no money to get one.", noteIsTask: true }
        : {};
  if (payload.completeness.level === "sufficient") {
    return { ...base, ...catNote, complete: true };
  }
  switch (missingBreakdown(payload.completeness.missingItems).sole) {
    case "declined": return { ...base, ...catNote, complete: false, gap: "an item they declined could change the category. Declining never counts against them" };
    case "unknown": return { ...base, ...catNote, complete: false, gap: "an item they did not know could change which category applies" };
    case "not_asked": return { ...base, ...catNote, complete: false, gap: "an item that was not asked could change which category applies" };
    default: return { ...base, ...catNote, complete: false, gap: "unanswered items could change which category applies" };
  }
}

/** The one-line rendering, directly under the drawer's verdict. */
function evidenceLine(
  which: "hud_category" | "chronicity" | "support_planning",
  payload: AssessmentResultPayload
): HTMLElement {
  const e = evidenceOf(which, payload);
  /* Amber, never red, and only when the line is saying something a worker
     has to act on: a gap, a conflict, or a check still to make. A complete,
     consistent, self-reported record is the ordinary case and gets the
     ordinary quiet rule, because "self-report only" is a fact about the file,
     never a flag on the person. The words carry the state; the colour only
     finds it. */
  const flag = !e.complete || e.conflict !== null || e.noteIsTask === true ? " confline--flag" : "";
  const text =
    `Answers complete: ${e.complete ? "yes" : `no, ${e.gap}`}. ` +
    `Answers consistent: ${e.conflict === null ? "yes" : `no, ${e.conflict}`}. ` +
    `Documented: ${e.documented === "self_report" ? "self-report only" : "documents noted"}.` +
    (e.note ? ` ${e.note}` : "");
  return el("p", `help confline${flag}`, text);
}

/** Steps written to the person, in plain words. "Access point" is our field's
    jargon; a client hears "housing help office." Warm, concrete, honest. */
function clientSteps(payload: AssessmentResultPayload, proxy: boolean): string[] {
  const P = (a: string, b: string) => (proxy ? b : a);
  const steps: string[] = [];
  const living = factStr("living_situation");
  if (living === "unsheltered") {
    steps.push(P(
      t("For tonight: ask about emergency shelter. In most areas you can dial 211, or ask any homeless service provider. Beds change night to night, so ask early in the day."),
      t("For tonight: help them ask about emergency shelter. 211 in most areas, or any homeless service provider. Beds change night to night, so ask early in the day.")));
  }
  steps.push(P(
    t("Take this page with you to a housing help office. Your community may know it as a \u201ccoordinated entry access point\u201d. It means you will not have to start over or retell every detail. This page already carries your story. If you do not know where one is, 211 can usually tell you the nearest."),
    t("Print this page for them to bring to a housing help office (a \u201ccoordinated entry access point\u201d). 211 can usually name the nearest one.")));
  steps.push(P(
    t("You can change any answer or add anything you left out, any time. Nothing is erased and nothing is held against you."),
    t("They can change any answer or add anything later. Nothing is erased or held against them.")));
  return steps;
}

/** The case-manager order sheet: every output distilled to checkable actions.
    Medicine's answer to chart overload is the order sheet; this is ours.
    The drawers below hold the depth; this holds what to DO. */
/** The 30-second read: a shelter intake worker with 17 people waiting reads
    this block, not seven pages. Everything below it is depth. */
/* Documentation checklist split: documents to COLLECT vs HUD counting rules.
   isCountingRule moved into @heat/assessment-engine on 2026-08-28, because the
   outstanding-document COUNT is now a fact the payload carries
   (prioritizationFacts.chronicDocumentationComplete) and this page merely
   draws it. Two implementations of one filter would have produced two numbers
   for one checklist, which is how a worker stops trusting either of them. */

/** The one clause that says WHY an option is raised first. Derived from the
    same payload facts the discussion set read (chronicity value + support-need
    band), falling back to that option's own first reason trimmed to a single
    clause. An order must never say "first" without a because-clause, so an
    option with no derivable reason is phrased without the word. */
function discussFirstWhy(o: InterventionOption, payload: AssessmentResultPayload): string {
  const chronPhrase =
    payload.chronicity.value === "meets_on_entered_information" ? "chronic homelessness appears met" :
    payload.chronicity.value === "likely_meets_documentation_incomplete" ? "chronic homelessness likely appears met" :
    null;
  const highNeed = payload.housingSupportNeed.value === "high" || payload.housingSupportNeed.value === "very_high";
  // ID-R1 reads exactly these two facts; say them in plain words.
  if (o.projectType === "psh" && chronPhrase && highNeed) return `${chronPhrase} and support needs are high`;
  const clause = ((o.reasons[0]?.statement ?? "").split(/;|\.\s/)[0] ?? "").trim().replace(/\.$/, "");
  if (!clause) return "";
  const firstWord = clause.split(" ")[0] ?? "";
  // Do not decapitalize an acronym ("RRH remains discussable").
  return firstWord.length > 1 && firstWord === firstWord.toUpperCase()
    ? clause
    : clause.charAt(0).toLowerCase() + clause.slice(1);
}

/* ---------------------------------------------------------------------------
   WHAT COMES OUT OF THE DOWNLOAD WHEN THE SAFETY BOX IS NOT TICKED.

   Redaction here is REMOVAL, not blanking, and every removal is announced in
   the same object, because a record that quietly omits things is worse than
   one that says what it omitted: a reader of the file has to be able to tell a
   person with no Category 4 from a person whose Category 4 was left out.

   What counts as sensitive is not a list kept here. It is the `sensitive` flag
   the ENGINES set on the reasoning they write, plus hudCategory.sensitive,
   which the category engine derives from its own trace. A rule added to the
   engines with that flag is redacted by this function on the day it is
   written, and a list in the UI would have gone stale on that same day.
--------------------------------------------------------------------------- */
const REDACTION_NOTE =
  "Removed from this download because the \u201cinclude sensitive safety fields\u201d box was not ticked. " +
  "The full text is on the results screen. Re-download with the box ticked when there is a reason to carry it, " +
  "and remember that a downloaded file travels further than a screen does (VAWA confidentiality).";

function redactSensitive(p: AssessmentResultPayload): Record<string, unknown> {
  const kept = <T extends { sensitive?: boolean | undefined }>(xs: readonly T[]): T[] =>
    xs.filter((x) => x.sensitive !== true);
  const removedReasons =
    (p.immediateAction.reasoning.length - kept(p.immediateAction.reasoning).length) +
    (p.housingSupportNeed.reasoning.length - kept(p.housingSupportNeed.reasoning).length) +
    (p.reasoningTrace.length - kept(p.reasoningTrace).length);
  /* THE OFFERS OBEY THE SAME FLAG (IR-56). softSupports was the one array on
     the payload whose entries could name a health event and had no way to say
     so, so a line reading "After a suicide attempt, a named person and a
     concrete follow-up protect better than a number alone" left in a file
     whose own header said the sensitive safety fields were not in it. The flag
     is on the offer now and this is the same three-word filter every other
     array here gets. Counted separately from the reasoning, because a reader
     of the file has to be able to tell which kind of thing was left out. */
  const removedOffers = p.softSupports.length - kept(p.softSupports).length;
  return {
    ...p,
    hudCategory: p.hudCategory.sensitive
      ? { redacted: true, field: "hudCategory", note: REDACTION_NOTE }
      : p.hudCategory,
    immediateAction: { ...p.immediateAction, reasoning: kept(p.immediateAction.reasoning) },
    housingSupportNeed: { ...p.housingSupportNeed, reasoning: kept(p.housingSupportNeed.reasoning) },
    reasoningTrace: kept(p.reasoningTrace),
    softSupports: kept(p.softSupports),
    redaction: {
      applied: p.hudCategory.sensitive || removedReasons > 0 || removedOffers > 0,
      hudCategoryRemoved: p.hudCategory.sensitive,
      reasoningEntriesRemoved: removedReasons,
      softSupportsRemoved: removedOffers,
      note: REDACTION_NOTE
    }
  };
}

/** One order on the action plan. An order whose claim rests on a public
    document names it (owner flag, 2026-08-01: URLs where HUD documentation
    exists). The link is verified before shipping, never guessed. It moved here
    from nextSteps() in v0.78.0, with the rest of that list. */
interface Order {
  text: string;
  source?: { href: string; label: string };
  /* Carried from the soft support the order was built from (IR-56). An order
     reading "Offer: a naloxone kit and two-minute training" states the health
     event as plainly as the answer does, and this plan is the sheet a worker
     prints. Screen yes, paper no, exactly like the drawer below it. */
  sensitive?: boolean;
}

/* THE ONE LIST OF WHAT TO DO (v0.78.0, owner item B2).
   The record card carried an "R" band headed "Next steps" and this card
   carried "Today" and "Upcoming", and the two were built from the same four
   inputs in the same order: safety first, tonight's shelter, the interventions
   to raise first, and the documentation to start. A worker read the same four
   instructions twice, three inches apart, in slightly different words, and the
   second copy is the one that gets skimmed. The card is the record now and
   this is the plan; the HUD citation that only the old list carried came with
   it, on the shelter order it belongs to. */
function buildActionSheet(payload: AssessmentResultPayload): HTMLDivElement {
  const c = el("div", "card ordersheet wf wf--plan");
  c.append(heading("h2", "checks", "Today's housing action plan"));
  const today: Order[] = [];
  const upcoming: Order[] = [];
  if (payload.immediateAction.value !== "no_immediate_emergency_identified") {
    /* This line prints, and it fired for a medical emergency and a danger-now
       answer as well as a safety one, so it named a domestic violence program
       on the sheet of someone who had said nothing about violence AND on the
       sheet of someone who had. Neither is acceptable: the first is wrong and
       the second is a disclosure. The routing itself is unchanged and is read
       on screen, in the safety box, which is where it now stays. */
    today.push({ text: "Safety first: 911 for danger, 988 for crisis support. The routing recorded for this person is in the safety box on screen." });
  } else if (payload.immediateAction.status === "provisional") {
    today.push({ text: "Revisit the unanswered safety questions privately, when it feels safe to ask." });
  }
  const living = factStr("living_situation");
  if (living === "unsheltered") {
    /* The citation the retired "Next steps" list carried on this same order.
       It is the one line on this card that a worker may have to defend to a
       supervisor, so it names the notice rather than asserting the policy. */
    today.push({
      text: "Tonight: ask an access point about low-barrier shelter. In most areas 211 can point to one, or your local bed list. Where a bed exists, HUD policy says getting it never waits for prioritization.",
      source: { href: "https://www.hud.gov/sites/documents/17-01cpdn.pdf", label: "HUD Notice CPD-17-01 (PDF)" }
    });
  }
  if (living === "institution") {
    today.push({ text: "Reach the facility's discharge planner before the discharge date." });
  }
  for (const o of payload.interventionDiscussion.options) {
    if (o.disposition === "discuss_first" && o.projectType !== "emergency_shelter") {
      const why = discussFirstWhy(o, payload);
      const resolve = o.unresolvedEligibility[0] ? ` Resolve: ${o.unresolvedEligibility[0]}.` : "";
      today.push({ text: why
        ? `Raise ${label(o.projectType)} first: ${why}.${resolve}`
        : `Raise ${label(o.projectType)} in the housing conversation.${resolve}` });
    }
  }
  const docs = payload.chronicity.documentationChecklist.filter((d) => !isCountingRule(d));
  /* D-200 (1), from flag 581: the engine lists the disability line only when
     the question was put. Asked and answered no, declined or not known, it
     is still on the list, but it must not LEAD the order for someone who did
     not report a long-lasting condition. */
  const firstDoc = gatedYes("disabling_condition")
    ? docs[0]
    : (docs.find((d) => !/^Disability documentation/.test(d)) ?? docs[0]);
  if (docs.length > 0) today.push({ text: `Start documentation now: ${docs.length} document${docs.length === 1 ? "" : "s"} (list below). First: ${firstDoc}` });
  // Upcoming: the protective factor leads (what worked before changes
  // tomorrow's conversation more than any offer), then offers, then the clock.
  if (housingWorkedYes()) {
    const wf = workedFactorLabel();
    // Recency in the order itself: a plan built on housing that worked in
    // childhood is a different conversation from one built on last year, and
    // the worker should not have to open a drawer to find out which it is.
    const when = workedWhenPhrase();
    const w = when ? ` (${when})` : "";
    upcoming.push({ text: wf ? `Build the plan around what worked before: ${wf.toLowerCase()}${w}.` : `Ask what made their last stable housing work${w}, and build the plan around it.` });
  }
  // The assistance-animal letter is time-ordered, not just an offer: after a
  // unit is found is too late, so it gets its own short order and takes one of
  // the two generic offer slots rather than pushing the reassessment clock out.
  const petLetter = payload.softSupports.some((ss) => ss.ruleId === "SS-R19");
  if (petLetter) {
    upcoming.push({ text: "Offer: help getting an assistance animal letter for their pet. Do it early in the housing search." });
  }
  for (const ss of payload.softSupports.filter((ss) => ss.ruleId !== "SS-R19").slice(0, petLetter ? 1 : 2)) {
    upcoming.push({ text: `Offer: ${ss.suggestion}`, ...(ss.sensitive === true ? { sensitive: true } : {}) });
  }
  upcoming.push({ text: `Reassess by ${payload.reassessment.staleAfter}, or sooner if anything listed under \u201cSuggested reassessment\u201d below changes.` });
  let orderIdx = 0;
  let sensitiveOrderShown = false;
  const renderOrders = (title: string, list: Order[], cap: number, cls = "") => {
    if (list.length === 0) return;
    c.append(el("p", `ordergroup${cls ? ` ${cls}` : ""}`, title));
    const ul = el("ul", "orders");
    list.slice(0, cap).forEach((o) => {
      const i = orderIdx++;
      const li = el("li", o.sensitive === true ? "noprint" : "");
      if (o.sensitive === true) sensitiveOrderShown = true;
      const lab = el("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = `order-${i}`;
      lab.setAttribute("for", cb.id);
      const txt = el("span", "ordertext", o.text);
      lab.append(cb, txt);
      li.append(lab);
      /* The citation sits OUTSIDE the label. A link inside a label is a
         control inside a control: clicking it toggles the checkbox as well as
         following the link, and axe reports it. */
      if (o.source) {
        li.append(" ");
        const a = el("a", "ordersrc", o.source.label) as HTMLAnchorElement;
        a.href = o.source.href;
        a.target = "_blank";
        a.rel = "noopener";
        // Appended, so the visible text stays the start of the accessible name
        // (WCAG 2.5.3 Label in Name) while a listener still learns it leaves.
        a.append(hiddenText(" (opens in a new tab)"));
        li.append(a);
      }
      ul.append(li);
    });
    c.append(ul);
  };
  renderOrders("Today", today, 4, "ordergroup--today");
  renderOrders("Upcoming", upcoming, 4);
  if (sensitiveOrderShown) {
    c.append(el("p", "help noprint", "One or more orders above name a health event that was reported. They are on this screen and are left off every printed copy. Read them here, and carry them the way the survivor-safe rule asks: by decision, not by default."));
  }
  c.append(el("p", "help", "Checkboxes are for your working copy, on screen or on paper. Nothing is saved. The housing options behind these orders, and their reasons, are in the Disposition section below. So is what GEAR can and cannot know about what is open."));
  return c;
}

/** Ask Me 3 participant card (AHRQ pattern): your situation / what happens
    next / why it matters, plus a green-yellow-red action card (asthma-plan
    pattern). Shapes + labels, never color alone. */
/** Label for the what-helped-most choice, from the instrument itself. */
function workedFactorLabel(): string | null {
  // gated(), like workedWhenPhrase and supportTypeLabels: the invariant that a
  // closed module cannot print belongs to the reader, not to its callers
  // remembering to check the parent question first.
  const a = gated("housing_worked_factor");
  if (a?.state !== "answered") return null;
  const v = (a as { value?: unknown }).value;
  for (const m of instrument.modules) {
    for (const it of m.items) {
      if (it.id === "housing_worked_factor") {
        // labelFor: this string is read back on the results page and on the
        // printed card, so it follows the mode like every question screen does.
        const opt = it.options?.find((o) => o.value === v);
        return opt ? labelFor(opt) : null;
      }
    }
  }
  return null;
}
function housingWorkedYes(): boolean {
  const a = answers.get("housing_worked_before");
  return a?.state === "answered" && (a as { value?: unknown }).value === "yes";
}

/* ---------------------------------------------------------------------------
   Two unscored follow-ups, adopted from the public register on 2026-08-11
   (items 1 and 2). Both exist for the same reason: a worker planning with
   someone needs detail the rules must never touch.

   housing_worked_when answers the recency worry two practitioners raised about
   "ever" ("what if it was when I was a kid, or in jail?") by SHOWING when it
   was, instead of narrowing who the question reaches. The gate is unchanged.

   support_types_needed answers "what kind of help?" for the case manager, and
   is deliberately not a disability profile: nothing scores it, no band moves,
   and it prints as a list to talk about, never as a finding.

   Both read the GATE-PRUNED answers, so a back-edit that closes the parent
   question ("actually, no") takes the follow-up off the page with it.
--------------------------------------------------------------------------- */

/** Record-voice phrase for the recency answer. Values, not labels: the card is
    written in the third person and an answer label ("When I was a child or
    teenager") cannot be dropped into a record sentence. */
function workedWhenPhrase(): string | null {
  const a = gated("housing_worked_when");
  if (a?.state !== "answered") return null;
  switch ((a as { value?: unknown }).value) {
    case "past_3_years": return "within the past three years";
    case "longer_ago": return "longer ago than three years";
    case "child_or_teen": return "in childhood or adolescence";
    default: return null;
  }
}

/** The recency answer as the person picked it, for the page written to them. */
function workedWhenLabel(): string | null {
  const a = gated("housing_worked_when");
  if (a?.state !== "answered") return null;
  const v = (a as { value?: unknown }).value;
  for (const m of instrument.modules) {
    for (const it of m.items) {
      if (it.id === "housing_worked_when") {
        const opt = it.options?.find((o) => o.value === v);
        return opt ? labelFor(opt) : null;
      }
    }
  }
  return null;
}

/** The support kinds the person named, as labels, in instrument order. */
function supportTypeLabels(): string[] {
  const a = gated("support_types_needed");
  if (a?.state !== "answered") return [];
  const picked = (a as { value?: unknown }).value;
  if (!Array.isArray(picked)) return [];
  const item = instrument.modules.flatMap((m) => m.items).find((i) => i.id === "support_types_needed");
  const out: string[] = [];
  for (const o of item?.options ?? []) {
    if ((picked as string[]).includes(o.value)) out.push(labelFor(o));
  }
  return out;
}

function buildParticipantCard(payload: AssessmentResultPayload): HTMLDivElement {
  const you = payload.mode !== "proxy_administered";
  const P = (yours: string, theirs: string) => (you ? yours : theirs);
  const c = el("div", "card youcard");
  /* h1, not h2: in the client view this card LEADS the page, and until
     2026-08-07 that page had no h1 at all. focusHeading() looks for one after
     every screen change, so a self-administered result (the whole public beta
     path) left focus on <body> with nothing announced, and Back-to-top had
     nothing to focus either. The four sections below moved h3 -> h2 with it so
     the outline stays h1 > h2 with no level skipped. */
  c.append(heading("h1", "person", P(t("For you"), t("For them (hand this over)"))));
  /* The identity tie, without identity (flag 202). One plain sentence saying
     what this piece of paper is, then the optional write-in if one was typed. */
  c.append(el("p", "", P(
    ti`This page is about the answers you just gave, on ${buildInput().asOf}. Nothing else went into it, and none of your answers were saved or sent anywhere.`,
    ti`This page is about the answers just given about them, on ${buildInput().asOf}. Nothing else went into it, and none of the answers were saved or sent anywhere.`)));
  if (recordLabel) {
    const who = el("p");
    who.append(el("b", "", t("This page is about: ")), document.createTextNode(recordLabel));
    c.append(who);
  }

  const living = factStr("living_situation");
  /* own_housing was missing until 0.24.0-pilot, so a person who answered that
     they are in their own housing and are about to lose it fell through to the
     fallback and was told, on their own copy, that they "have been in a
     housing crisis". Every situation the instrument calls housed is named
     here now; the fallback is for the ones it does not establish at all
     (somewhere else, did not know, chose not to answer). */
  const where =
    living === "unsheltered" ? P(t("staying outside"), t("staying outside")) :
    living === "emergency_shelter" ? P(t("in an emergency shelter"), t("in an emergency shelter")) :
    living === "safe_haven" ? P(t("in a safe haven"), t("in a safe haven")) :
    living === "motel_paid" ? P(t("in a motel a program paid for"), t("in a motel a program paid for")) :
    living === "transitional_housing" ? P(t("in a transitional housing program"), t("in a transitional housing program")) :
    living === "doubled_up" ? P(t("staying with family or friends"), t("staying with family or friends")) :
    living === "institution" ? P(t("in a facility"), t("in a facility")) :
    living === "own_housing" ? P(t("in your own housing"), t("in their own housing")) : null;
  // Same rule as situationLine: the engine's number, which is null for a
  // person who has a place tonight, so this page never tells them they are
  // three months into a period they are not in.
  const cont = payload.chronicity.arithmetic.continuousMonthsFromEpisodeStart;
  const h3i = (title: string, ic: string) => heading("h2", ic, title);
  c.append(h3i(P(t("Your situation"), t("Their situation")), "home"));
  c.append(el("p", "", `${P(t("You told us you have been"), t("They have been"))} ${where ?? P(t("in a housing crisis"), t("in a housing crisis"))}${cont !== null && cont > 0 ? ti`, and without a place to live for about ${cont} month${cont === 1 ? "" : "s"}` : ""}.`));

  if (housingWorkedYes()) {
    c.append(h3i(P(t("What has worked for you before"), t("What has worked for them before")), "star"));
    const wf = workedFactorLabel();
    c.append(el("p", "", P(
      wf ? ti`You have had housing that worked for six months or more, and you said the biggest help was: ${wf.toLowerCase()}. That is a real strength; the next plan can start there.`
         : t("You have had housing that worked for six months or more. That is a real strength; the next plan can start there."),
      wf ? ti`They have had housing that worked for six months or more; the biggest help was: ${wf.toLowerCase()}. The next plan can start there.`
         : t("They have had housing that worked for six months or more. The next plan can start there."))));
    const ww = workedWhenLabel();
    if (ww) c.append(el("p", "help", ti`When that stable time was: ${ww}.`));
  }
  c.append(h3i(t("What happens next"), "steps"));
  const ol = el("ol");
  for (const s of clientSteps(payload, !you)) ol.append(el("li", "", s));
  c.append(ol);

  c.append(h3i(t("Why it matters"), "info"));
  const ch = payload.chronicity.value;
  c.append(el("p", "", ch === "meets_on_entered_information" || ch === "likely_meets_documentation_incomplete"
    ? P(t("Your answers help decide which housing options your community can talk about with you. They also show what papers may still be needed. The housing help office will go through those papers with you. Gathering them makes your answers official."),
        t("Their answers help decide which housing options the community can talk about with them. They also show what papers may still be needed."))
    : payload.hudCategory.value === "category_1_literal"
      ? P(t("Under the federal rules, you count as homeless right now. Many shelter and housing programs need that to be true first."),
          t("Under the federal rules, they count as homeless right now. Many shelter and housing programs need that to be true first."))
      : P(t("These answers help find the right help faster. You do not have to tell your story again."),
          t("These answers help find the right help faster. They do not have to tell their story again."))));

  if (noteForWorker) {
    c.append(h3i(P(t("In your own words"), t("In their words")), "chat"));
    c.append(el("p", "ownwords", "\u201c" + noteForWorker + "\u201d"));
  }
  const zones = el("div", "zones");
  const zone = (kind: string, ic: string, title: string, text: string) => {
    const z = el("div", `zone zone--${kind}`);
    const g = el("span", "zone__glyph");
    g.setAttribute("aria-hidden", "true");
    const gic = SECT_ICONS[ic];
    if (gic) g.innerHTML = gic;
    z.append(g, el("b", "", `${title}: `), document.createTextNode(text));
    zones.append(z);
  };
  zone("green", "checkcircle", t("Next step ready"), P(t("Keep this page and bring it to the housing help office."), t("Keep this page with them for the housing help office.")));
  const yellowTrig =
    gatedYes("imminent_housing_loss")
      ? P(t("If you have to leave where you are staying"), t("If they have to leave where they are staying"))
      : payload.flags.includes("active_eviction")
        ? P(t("If you get a court date for the eviction"), t("If they get a court date for the eviction"))
        : P(t("If your situation changes"), t("If their situation changes"));
  zone("yellow", "warntri", t("Warning"), ti`${yellowTrig}: contact or visit a housing help office within 2 days.`);
  zone("red", "siren", t("Urgent tonight"), t("Shelter help: 211 in most areas. Danger: 911. Crisis: 988, any hour."));
  c.append(zones);
  /* What this piece of paper IS, on the piece of paper (2026-08-07).
     The worker view carries the date, the mode and the instrument version in
     the card header and the beta notice under it. The client view carried
     neither, so the page a person prints and hands across a desk said "For
     you" at the top and nothing about what it was, when it was made, or that
     the tool is a beta. Both lines print; nothing here changes any
     determination, and no identifying information is added. */
  c.append(el("p", "fine", ti`GEAR assessment · ${buildInput().asOf} · instrument ${payload.instrumentVersion} · ${t(MODE_LABELS[payload.mode])}. Suggested reassessment by ${payload.reassessment.staleAfter}. Treat it as private: it describes personal circumstances. Nothing typed on this page is saved or sent anywhere.`));
  c.append(el("p", "warn", isSample
    ? t("Sample answers. Nothing here is about a real person.")
    : t("GEAR is a beta. This is not a decision about housing, and it does not hold a place in any line. A person decides what happens next.")));
  /* THE HUD NON-ENDORSEMENT, ON THE PAGE A PERSON CARRIES.
     It is in the site footer on all eight pages, and a footer is not where
     somebody handing this across a desk reads it. Same sentence, three short
     ones, in both views and in both languages: "beta" and "not approved by
     HUD" are different claims and a reader is entitled to both. */
  c.append(offeredAsIs(el("p", "warn", t("GEAR is not approved or endorsed by HUD. It is a beta tool for testing. It must not be used to make real decisions."))));
  return c;
}

/* OFFERED AS IS, ONE SENTENCE, ON THE PAGE A PERSON CARRIES (v0.101.0).
   The notice itself has ONE home,
   /about#as-is (it was /governance#as-is until v0.105.0), and it is
   reference-tier English. What reaches the result
   is a pointer of one sentence, appended to the paragraph that already carries
   the HUD non-endorsement, so the person's page gains no new block. It is
   written to Easy Read length (ten words) and tier 1 because the Easy Read
   layer never touches a result page (see the block at EASY READ above): one
   short wording serves both. The address is written out, not only linked,
   because a link does not survive the printer; it is the host this page was
   served from, so a community deployment points at its own copy. */
function offeredAsIs(p: HTMLElement): HTMLElement {
  const where = `${location.host || "housingtriage.org"}/about`;
  const s = ti`GEAR is offered as it is; read the limits at ${where}.`;
  const at = s.indexOf(where);
  p.append(document.createTextNode(" "));
  if (at < 0) { p.append(document.createTextNode(s)); return p; }
  const a = el("a", "", where);
  a.href = "/about#as-is";
  p.append(document.createTextNode(s.slice(0, at)), a, document.createTextNode(s.slice(at + where.length)));
  return p;
}

function buildClientCard(payload: AssessmentResultPayload): HTMLDivElement {
  const c = el("div", "card cardhead wf wf--facts");
  const top = el("div", "cardhead__top");
  top.append(heading("h1", "clipboard", "GEAR Assessment Card"));
  const meta = el("div", "cardhead__meta");
  meta.append(
    el("span", "", buildInput().asOf),
    el("span", "modechip", MODE_LABELS[payload.mode]),
    el("span", "", `v${payload.instrumentVersion}`)
  );
  // Optional, memory-only, typed by the worker (flag 202): the one thing that
  // lets a printed card be filed against the right household.
  if (recordLabel) meta.append(el("span", "modechip", `About: ${recordLabel}`));
  top.append(meta);
  c.append(top);

  /* THE BOUNDARY, ONCE, WHERE THE PAGE STARTS (v0.73.0).
     The worker half of this page said GEAR decides nothing in six places: on
     the support-planning row, under the list of supports the person named, on
     three lines of the prioritization card, and twice on the offers. Six
     statements of one rule do not make the rule six times as true; they make a
     reader skim, and the sixth is the one that gets skipped. It is stated once
     now, here, under the header of the card the page opens on, where it is
     read before any determination is. Two more survive further down because
     they change meaning where they stand rather than restating this one: the
     disposition is "never placements or denials" and the offers are "never
     requirements", and each is about the thing directly above it.
     The participant view has carried its own version of this line, in its own
     words and in both languages, since v0.44.0. */
  c.append(el("p", "warn", "GEAR decides nothing here. It gives no score and holds no place in any line. Your CoC's adopted written standards decide who is prioritized, and in what order."));

  // The four SBAR band headings carry the same marks the rest of the site
  // uses (2026-08-07). They are the only landmarks on a long record a worker
  // reads under pressure, and until now they were four identical strips of
  // small grey capitals. Text label unchanged, mark aria-hidden.
  const sbarH = (text: string, ic: string) => heading("h2", ic, text, "sbar__h");

  // S: Situation: one sentence anyone can read.
  const sit = el("section", "sbar");
  sit.append(sbarH("Situation", "person"), el("p", "sbar__lede", situationLine(payload)));
  c.append(sit);
  if (noteForWorker) {
    const own = el("section", "sbar");
    own.append(sbarH("In their own words", "chat"), el("p", "ownwords", "\u201c" + noteForWorker + "\u201d"));
    c.append(own);
  }

  // Status band: the dominant element, like a triage acuity band. The 911-type
  // screen alone must never paint a green all-clear on someone in an active
  // housing crisis; the band composes the safety screen WITH tonight's housing
  // reality. Presentation only: every determination below is unchanged.
  const living = factStr("living_situation");
  // Gated: imminent_housing_loss lives in the housing_risk module and is never
  // asked of people who are unsheltered, in shelter, or in a facility.
  const imminentYes = gatedYes("imminent_housing_loss");
  // Exception-only banner (Gaither's rule): if there is a 911-type emergency,
  // shout it. If there is not, say NOTHING about it; the person's housing
  // status is the story. Green never appears next to a housing crisis.
  let bandCls: string | null = null;
  let bandLabel = "Status";
  let bandHead = "";
  let bandSub: string | null = null;
  if (payload.immediateAction.value !== "no_immediate_emergency_identified") {
    bandCls = "iaband--alert";
    bandLabel = "Get help now";
    bandHead = label(payload.immediateAction.value);
    /* The card is the printed artifact. It says where to go without saying
       why: "housing help office" is true for every value this band can hold,
       and the domestic violence route, where it applies, is on the screen in
       the safety box and on no printed page. */
    bandSub = payload.mode === "proxy_administered"
      ? "Help them dial 911 for danger. 988 any hour for crisis. Connect them with a housing help office today."
      : "Dial 911 for danger. Dial or text 988 any hour for crisis. Then connect with a housing help office today.";
  } else if (living === "unsheltered") {
    bandCls = "iaband--crisis";
    bandHead = "Slept outside last night";
  } else if (living === "emergency_shelter") {
    bandCls = "iaband--crisis";
    bandHead = "In emergency shelter last night";
  } else if (living === "safe_haven") {
    bandCls = "iaband--crisis";
    bandHead = "In a safe haven last night";
  } else if (living === "motel_paid") {
    bandCls = "iaband--crisis";
    bandHead = "In a program-paid motel last night";
  } else if (living === "transitional_housing") {
    /* Literally homeless (24 CFR 578.3 names transitional housing), and with a
       roof tonight and a time limit ahead: the same family as a facility stay,
       where the plan has to be made before the stay ends. */
    bandCls = "iaband--caution";
    bandHead = "In transitional housing: plan before the program ends";
  } else if (living === "institution") {
    bandCls = "iaband--caution";
    bandHead = "In a facility now: plan before discharge";
  } else if (imminentYes) {
    bandCls = "iaband--caution";
    bandHead = "Housing loss within 14 days reported";
  } else if (living === "doubled_up") {
    bandCls = "iaband--caution";
    bandHead = "Unstably housed: staying with others";
  }
  if (bandCls) {
    const ia = el("section", `iaband ${bandCls}`);
    ia.append(el("span", "iaband__label", bandLabel), el("strong", "", bandHead));
    if (bandSub) ia.append(el("p", "iaband__sub", bandSub));
    if (payload.immediateAction.status === "provisional") {
      ia.append(el("p", "iaband__sub", "Safety questions were not answered; declining is never treated as a no."));
    }
    c.append(ia);
  }
  const suic = answers.get("health_suicide_attempt_year");
  if (suic?.state === "answered" && (suic as { value?: unknown }).value === "yes") {
    /* WRITTEN TO THE READER OF THIS CARD, WHICH IS ALWAYS A WORKER (v0.84.0,
       seven-lens review). This card is pushed under `v === "worker"` and
       nowhere else, and the branch here read the MODE rather than the view,
       so in the two ordinary modes a case manager was handed a sentence
       addressed to the person ("You told us about a suicide attempt ... 988
       connects you") and none of the instruction that sentence replaced.
       The participant's own copy of this follow-through is unchanged and
       still selects on mode, on the page written to them. */
    c.append(el("p", "warn noprint",
      "A suicide attempt in the past year was reported. That is history, not always today, but ask. If they are struggling with it now, reach 988 or crisis services before anything else on this page. Immediate danger: 911."));
  }
  // Routing, not a determination: nothing below reads the under-18 answer, and
  // the honest thing to say is that the assessment belongs somewhere else.
  if (payload.flags.includes("minor")) {
    c.append(el("p", "warn", "Under 18. Youth pathways into coordinated entry apply for minors. That means a YHDP youth access point, the school district's McKinney-Vento liaison, or a youth-serving provider. This preview is built for adults. Treat everything below as background for that referral, not as a determination about them."));
  }

  // B: Background: short prose history + alert chips.
  const bg = el("section", "sbar");
  bg.append(sbarH("Background", "book"));
  const prose = backgroundProse(payload);
  if (prose) bg.append(el("p", "", prose));
  const cardFlags = payload.flags.filter((f) => CARD_FLAGS.includes(f));
  if (cardFlags.length > 0) {
    const row = el("div", "flagchips");
    for (const f of cardFlags) row.append(flagChip(f));
    bg.append(row);
  }
  c.append(bg);

  // A: Assessment: each determination with a plain-language meaning.
  // Card-per-determination on wide screens (see "wide-screen results layout"
  // in heat.css): the same rows, laid side by side instead of stacked, because
  // four determinations read as four things rather than four paragraphs.
  const as = el("section", "sbar sbar--assess");
  as.append(sbarH("Assessment", "clipboard"));
  /* One row, and the VALUE is a node rather than a string, because the four
     rows on this band are four different kinds of output and v0.81.0 stopped
     pretending otherwise: the HUD category wears its categorical hue here, the
     two uniform determinations wear the cyan pill, and information quality
     wears the amber record-state pill (the pill rule, above
     DETERMINATION_CHIP). */
  const avrow = (name: string, value: HTMLElement, meaning: string, ic?: string) => {
    const r = el("div", "arow");
    const head = el("div", "arow__head");
    const nm = el("span", "arow__name");
    const icv = ic ? SECT_ICONS[ic] : undefined;
    if (icv) nm.innerHTML = icv;
    // Plain inline span: glossary term-wrapping must never split a text node
    // into direct flex children (flex swallows the whitespace between them).
    nm.append(el("span", "artext", name));
    head.append(nm, value);
    r.append(head, el("p", "help", meaning));
    as.append(r);
  };
  const arow = (name: string, text: string, kind: string, meaning: string, ic?: string, mk?: string) =>
    avrow(name, chip(text, kind, mk), meaning, ic);
  if (!payload.hudCategory.sensitive) {
    /* NOMINAL, SO IT MAY CARRY A HUE, AND IT CARRIES IT HERE (v0.81.0). Four
       legal routes under 24 CFR 578.3, not four rungs. Until now the hue was
       drawn only inside the drawer, three screens down, so the record card
       said "Category 1: literally homeless" in exactly the cyan it said
       everything else in. */
    avrow("HUD homeless definition", categoryLine(payload.hudCategory.value, "chip"),
      payload.hudCategory.reasoning[0]?.statement ?? "", "book");
  }
  /* THE TWO UNIFORM DETERMINATIONS, TOLD APART BY SHAPE AND NOT BY COLOUR.
     Both are cyan and both always will be: one is a documentation screen and
     one is a rank, and neither may be coloured by its value. So the mark
     inside the pill is what stops them reading as one thing, which is the
     whole answer to "they are both cyan, so they are equal" for a pair that
     genuinely may not differ in hue. */
  arow("Chronic homelessness (HUD category)", label(payload.chronicity.value),
    DETERMINATION_CHIP,
    chronicMeaning(payload.chronicity.value), "calendar", OUTPUT_MARK.chronic);
  arow("Support planning level", label(payload.housingSupportNeed.value), DETERMINATION_CHIP,
    "How much support planning to expect AFTER housing, based on these answers.", "layers",
    OUTPUT_MARK.support);
  if (payload.completeness.level !== "sufficient") {
    // The missing count is broken down by the enumerated non-answer vocabulary,
    // so a worker can tell "she chose not to say" from "she did not know" from
    // "we never asked". Display only: none of the three affects any result.
    const missIds = payload.completeness.missingItems;
    const breakdown = missingBreakdownLine(missIds);
    // Amber, and the only chip on this card that is: the completeness LEVEL is
    // a fact about the record, so flagging it is the lab-note move. It is not
    // a determination about the person, which is why it is allowed the colour
    // the three rows above it are forbidden.
    arow("Information quality", label(payload.completeness.level), DATA_QUALITY_CHIP,
      `${breakdown ? `${breakdown}. ` : ""}Missing answers reduce confidence in: ${payload.completeness.affectedOutputs.join(", ").replace(/_/g, " ")}. Nothing missing is counted against them.${declineReassurance(missIds)}`, "info");
  }
  c.append(as);

  /* R: Recommendation is the card that follows this one, not a band inside
     it (v0.78.0, owner item B2). This section held four ordered steps built
     from the same four inputs, in the same order, as the action plan's
     "Today" list, so a worker read the same instructions twice within one
     screen. The plan is printed directly under this card in both views, so
     the SBAR reading order on paper is unchanged: situation, background,
     assessment, then what to do. */

  c.append(el("p", "help confnote",
    `Reflects ${buildInput().asOf}; suggested reassessment by ${payload.reassessment.staleAfter}. Treat this as confidential: it describes personal circumstances. The name or reference line is optional and stays in this browser tab. It prints with the page, and is never saved, sent, or included in the downloaded record.`));
  return c;
}

/* ---------- the facts CE prioritization policies commonly read ----------
   GEAR does not prioritise, and this card does not change that. What it does
   is stop a worker hunting for the same seven facts across a printed card, a
   drawer, and a checklist every time their community's written standards ask
   for them. Every line here is already somewhere else on this page; nothing
   is computed for it, nothing is combined, nothing is weighted, and the rows
   are in a fixed order that is NOT a ranking.

   THE TITLE IS LOAD-BEARING (retitled 2026-08-28 after an external review).
   The old heading opened with "For your" and named the reader's own
   prioritization policy, which is one short step from "these are the factors
   your policy should use" (the exact retired phrase is listed in
   tools/coherence-check.mjs, which is where retired wording lives). Seven facts
   chosen and gathered by a tool, under a heading that names the reader's own
   policy, can be read as the tool's recommended prioritization factors, and a
   tool that is not entitled to order anybody is not entitled to imply an
   order either. The heading now describes what communities commonly do, and
   the line under it says plainly that a community may use some, all, or none
   of them, and that the choosing is theirs.

   Uniform styling is the whole point and is enforced by
   statusColors.test.ts: every value takes DETERMINATION_CHIP. The moment one
   row's chip depended on its value, a card whose entire reason for existing
   is "these are the facts, you decide" would be handing the reader a decision
   in colour before they read a word. Amber is forbidden here for the same
   reason it is forbidden on the three determinations: this card is about the
   person's circumstances, not about the state of the paperwork.

   ONE SOURCE (2026-08-28). Every value below is read from
   payload.prioritizationFacts, the typed Assessment/Policy boundary the
   engine now emits, instead of being rebuilt here out of scattered payload
   fields and this client's own answer map. That object is shaped as the input
   a future community policy engine would read, so the card and that engine
   read one derivation rather than two, and two derivations of one thing
   drift. packages/test-scenarios/src/prioritizationFacts.test.ts holds the
   proof that the rewire changed no rendered row.

   Absent values are never blank. They say which KIND of absent, in the same
   three-way vocabulary the rest of the page uses, because "Chose not to
   answer" and "Not asked" are different facts and a blank cell is neither. */
/** WHAT KIND OF THING THIS ROW IS, which is what decides how it is drawn
    (the pill rule, above DETERMINATION_CHIP).

      determination  GEAR reached it. Uniform pill, its own output mark, and
                     the SAME class for every value it can take, forever.
      docstate       a state of the FILE. The status families, because a
                     document really can be missing and that is what they are
                     for. Never a statement about the person.
      data           the person said it. A plain value, quieter than a pill,
                     because GEAR decided nothing here and must not look as
                     though it did. */
type FactKind = "determination" | "docstate" | "data";
interface PriorityFact { name: string; value: string; kind: FactKind;
  /** docstate only: is the list clear? Decides tick-and-green versus
      mark-and-amber, and nothing else on this card is allowed to vary. */
  complete?: boolean;
  /** data only: the person answered yes or no, so the row takes the neutral
      answer pair. Never set on a determination or on a document state. */
  answer?: "yes" | "no";
  /** An element id for this row's value, where a gate has to point at it. */
  id?: string }

function prioritizationRows(payload: AssessmentResultPayload): PriorityFact[] {
  const f = payload.prioritizationFacts;
  const rows: PriorityFact[] = [];
  /* A row's value is the fact's own display string, or WHICH KIND of absent
     it is. Nothing is recomputed here: the null-or-not decision was made in
     the engine, and this only chooses the words for it. */
  const show = <T,>(x: PrioritizationFact<T>, render: (v: T) => string): string =>
    x.value === null ? MISSING_LABEL[x.missing ?? "not_asked"] : render(x.value);
  rows.push({ name: "Chronic homelessness (HUD)", kind: "determination",
    value: show(f.chronicHomelessness, label) });
  // The SAME count the Documentation needed card shows, through the SAME
  // filter, because it is now literally the same number: the engine applies
  // isCountingRule once and both cards read its result. Two numbers for one
  // checklist on one page is how a worker stops trusting either of them.
  const docs = f.chronicDocumentationComplete.outstandingCount;
  rows.push({
    name: "Chronic homelessness documentation",
    /* Named so assurance/print-safety.mjs can assert on the CHIP rather than
       on a sentence somebody could reword. It is the outstanding-document
       count, and it is one of the two things that stay off paper by default. */
    id: "facts-doc-count",
    /* THE ONE ROW ON THIS CARD THAT MAY VARY WITH ITS VALUE, and it may
       because it is not about the person at all: it says whether a folder is
       complete. Colour contract rule (c). Every other row here describes
       somebody's circumstances and stays even. */
    kind: "docstate",
    complete: f.chronicDocumentationComplete.value === true,
    value: f.chronicDocumentationComplete.value === true
      ? "Nothing left on the list"
      : `${docs} document${docs === 1 ? "" : "s"} still to collect`
  });
  /* THE FOUR ROWS BELOW ARE NOT DETERMINATIONS AND NO LONGER LOOK LIKE ONE.
     14 is a number somebody gave. 2 is a number somebody gave. "Outside, in a
     vehicle, or a place not meant for people to live in" is where they said
     they slept. A No is a No. Drawing any of them in the pill GEAR uses for
     its own findings said, in the only language a reader reads before the
     words, that the tool had decided them. */
  rows.push({
    name: "Months without housing in the past 3 years",
    kind: "data",
    /* A floor is printed as a floor here too. This card is the one shaped for
       a community's own prioritization policy to read, so it is the last place
       a bound may quietly become a figure. */
    value: show(f.monthsHomelessPast3Years, () => totalMonthsFigure(payload, "unknown"))
  });
  rows.push({
    name: "Separate times without housing in the past 3 years",
    kind: "data",
    value: show(f.episodesPast3Years, String)
  });
  rows.push({
    name: "Where they stayed last night",
    kind: "data",
    // The payload carries the raw option value; the label is this page's own
    // decision, and labelFor keeps it in the record's third-person voice.
    value: show(f.currentLivingSituation, (v) => optionLabel("living_situation", v) ?? v)
  });
  // Veteran status and disabling condition appear ONLY where they were
  // answered. A "Not asked" line against either one reads as a gap in the
  // household rather than a gap in the interview, and neither is asked of
  // everyone.
  if (f.veteranHousehold.value !== null) {
    const yn = f.veteranHousehold.value === "yes" ? "yes" : "no";
    rows.push({ name: "Veteran in the household", kind: "data", answer: yn, value: yn === "yes" ? "Yes" : "No" });
  }
  if (f.disablingCondition.value !== null) {
    const yn = f.disablingCondition.value === "yes" ? "yes" : "no";
    rows.push({ name: "Disabling condition reported", kind: "data", answer: yn, value: yn === "yes" ? "Yes" : "No" });
  }
  return rows;
}

/** The id the print opt-in reaches for. One card, one name, so the checkbox
    below does not have to know how this card is built. */
const FACTS_CARD_ID = "facts-card";

function buildPrioritizationCard(payload: AssessmentResultPayload): HTMLDivElement {
  /* NOT PRINTED BY DEFAULT. See "ONE OPT-IN, TWO ARTIFACTS" at the head of
     this file: the whole card, including the outstanding-document count, is
     held off paper until a worker asks for it in as many words. It is on the
     screen either way, which is where a worker reads it. */
  const c = el("div", `card wf wf--facts${includeStaffFieldsInOutput ? "" : " noprint"}`);
  c.id = FACTS_CARD_ID;
  c.append(heading("h2", "scale", "Facts commonly used by CE prioritization policies"));
  /* ONE LINE, DOWN FROM THREE (v0.73.0). Two help paragraphs and a closing
     fine line said the same thing to the same reader, and it is the same thing
     the standing line under the card header at the top of this page says: the
     adopted standards decide, not GEAR. What is left here is this card's own
     INSTRUCTION, which is not a restatement of that rule but the answer to the
     question the card raises: may I use this, and is any of it new. Nothing
     about the boundary was dropped from the page; it moved to the one place
     every reader of this page passes first. */
  c.append(el("p", "help", "A community may use some of these, all of them, or none. Nothing here is weighted. Every line is already elsewhere on this page. It is gathered here so it can be read straight into your CoC's adopted written standards."));
  for (const f of prioritizationRows(payload)) {
    const r = el("div", "arow");
    const head = el("div", "arow__head");
    const nm = el("span", "arow__name");
    nm.append(el("span", "artext", f.name));
    const val = factValue(f);
    if (f.id) val.id = f.id;
    head.append(nm, val);
    r.append(head);
    c.append(r);
  }
  return c;
}

/* THREE KINDS OF ROW, THREE TREATMENTS, AND THE UNEVENNESS IS THE POINT.
   The rule this card has always been held to is that no row may be coloured by
   ITS OWN VALUE, because a card whose promise is "here are the facts, your
   policy decides" would otherwise hand a reader an order in colour before they
   read a word. That rule is intact and is still checked in both directions by
   statusColors.test.ts: the determination row takes ONE class for every value
   it can hold, and the data rows take no colour at all. What changed in
   v0.81.0 is that the three KINDS stopped being drawn as one, which is a
   difference between rows and never a difference between people.

   The two pills carry one mark each: the determination its own output mark,
   the document state the status glyph its family already owns. */
function factValue(f: PriorityFact): HTMLSpanElement {
  if (f.kind === "determination") return chip(f.value, DETERMINATION_CHIP, OUTPUT_MARK.chronic);
  if (f.kind === "docstate") return chip(f.value, f.complete ? DOC_COMPLETE_CHIP : DOC_OUTSTANDING_CHIP);
  return dataValue(f.value, f.answer);
}

const SECT = (paths: string) =>
  `<svg class="hicon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const SECT_ICONS: Record<string, string> = {
  siren: SECT('<path d="M7 18v-6a5 5 0 0 1 10 0v6"/><rect x="4" y="18" width="16" height="3" rx="1"/><path d="M12 2v2M4.9 4.9l1.4 1.4M19.1 4.9l-1.4 1.4"/>'),
  book: SECT('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>'),
  calendar: SECT('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>'),
  layers: SECT('<path d="m12 2 9 5-9 5-9-5 9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>'),
  chat: SECT('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
  gift: SECT('<rect x="3" y="8" width="18" height="4"/><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13"/><path d="M12 8c-1.5-3-6-3-6-.5S10 8 12 8zm0 0c1.5-3 6-3 6-.5S14 8 12 8z"/>'),
  clock: SECT('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
  list: SECT('<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
  scale: SECT('<path d="M12 3v18M8 21h8"/><path d="m5 7 14 0"/><path d="M5 7 3 12a3 3 0 0 0 6 0L7 7M19 7l-2 5a3 3 0 0 0 6 0l-2-5"/>'),
  home: SECT('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.8V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.8"/>'),
  steps: SECT('<path d="M4 12h12M12 6l6 6-6 6"/>'),
  info: SECT('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>'),
  person: SECT('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.5 3.1-5.6 7-5.6s7 2.1 7 5.6"/>'),
  clipboard: SECT('<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h6"/>'),
  star: SECT('<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>'),
  wallet: SECT('<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h.01"/>'),
  moon: SECT('<path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5z"/>'),
  pulse: SECT('<path d="M3 12h4l2.5-6 4 12L16 12h5"/>'),
  idcard: SECT('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16.5c.6-1.7 1.7-2.5 3-2.5s2.4.8 3 2.5M14.5 10h4M14.5 13.5h4"/>'),
  route2: SECT('<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19h7a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7h7"/>'),
  checks: SECT('<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>'),
  /* Sample-persona marks. An hourglass rather than a second clock face: the
     existing "clock" already means the imminent-loss flag, and two near
     identical dials would say nothing at 18px. */
  clockcal: SECT('<path d="M6 3h12M6 21h12"/><path d="M8 3v4l4 5 4-5V3"/><path d="M8 21v-4l4-5 4 5v4"/>'),
  sprout: SECT('<path d="M12 21v-8"/><path d="M12 13C7.6 13 4 9.4 4 5c4.4 0 8 3.6 8 8z"/><path d="M12 13c0-3.3 2.7-6 6-6 0 3.3-2.7 6-6 6z"/>'),
  family: SECT('<circle cx="9" cy="6.8" r="3"/><path d="M3.5 20c0-3.2 2.4-5.2 5.5-5.2s5.5 2 5.5 5.2"/><circle cx="18" cy="11" r="2.2"/><path d="M15 20c0-2 1.3-3.3 3-3.3s3 1.3 3 3.3"/>'),
  /* Participant-card zone marks: the shapes stay distinct without color, the
     way the ● ▲ ■ glyphs they replaced did. */
  checkcircle: SECT('<circle cx="12" cy="12" r="9"/><path d="m8 12.4 2.6 2.6L16.2 9.4"/>'),
  warntri: SECT('<path d="M12 4.2 21.2 20H2.8z"/><path d="M12 10v4M12 17h.01"/>')
};
/* THE CARD HEADING: one builder, every card (v0.75.0).
   Every card on a result page is headed the same way: one section mark, then
   the card's title, and nothing else. That was true of the OUTPUT before this
   release and false of the SOURCE: the same five lines were written out eight
   times (the action sheet, the facts card, the disagreement card, the supports
   card, the documentation card, the name-or-message card, section() and
   dsection()), and two of the eight had already forgotten the mark. A card
   grammar that lives in eight copies is a card grammar that drifts, which is
   how "Want more detail?" and the card header itself ended up as the only two
   headings on the page with no mark at all. One function now, used by all of
   them, and tools/coherence-check.mjs check 8 holds the same rule on the
   static pages. See docs/DESIGN_SYSTEM.md. */
function heading(level: "h1" | "h2", ic: string, title: string | Node, cls = ""): HTMLElement {
  const h = el(level, cls);
  const icv = SECT_ICONS[ic];
  if (icv) h.innerHTML = icv;
  h.append(typeof title === "string" ? document.createTextNode(title) : title);
  return h;
}

type BodyWithRoot = HTMLDivElement & { __root?: HTMLElement };

/* ---------------------------------------------------------------------------
   ONE DISCLOSURE, EVERYWHERE (v0.80.0). Owner: "the area with like 3 option,
   9 offers, etc., it's hard to tell that those expand/collapse and what's
   supposed to be happening in those sections."

   He is describing a real, measured failure mode. NN/g's 2020 first-click
   study (n=136) found that a header with NO icon is significantly more likely
   to be read as a link to another page than as something that opens in place,
   and GEAR's drawers were headed by a bare count chip, which does not even
   say that anything happens when you press it. GOV.UK hit the same thing and
   fixed it the same way: an arrow icon PLUS visible Show and Hide words.

   So every disclosure on this site now carries the same four things:
     - a chevron that points right when closed and turns down when open;
     - a label naming the ACTION and the OBJECT, never a bare count
       ("Show the 3 options to discuss" / "Hide the 3 options to discuss");
     - a target of at least 44 by 44 CSS pixels, which is the WCAG 2.5.5
       Enhanced line rather than the 2.5.8 Minimum one;
     - a visible focus ring, from the site-wide :focus-visible rule.

   The word is part of the control's accessible NAME rather than aria-hidden,
   which is GOV.UK's choice and slightly redundant with the native
   aria-expanded a <summary> already exposes. Redundant is the right side to
   err on here: the whole defect was a control nobody could tell was a control.

   WHY IT IS STILL A NATIVE <details>. The ARIA Authoring Practices Guide
   wants role="button", and a <summary> is exposed as a button with an
   expanded state by every current browser. Rebuilding these as scripted
   buttons would cost the one property GEAR cannot lose: the print stylesheet
   opens every drawer with no script running, which is what keeps the "prints
   the full reasoning" promise on paper. See
   docs/VISUAL_ENCODING_RESEARCH.md section 3.
--------------------------------------------------------------------------- */
function discloseToggle(d: HTMLDetailsElement, object: string): HTMLElement {
  const tog = el("span", "dtoggle");
  const word = el("span", "dtoggle__t", `${d.open ? "Hide" : "Show"} ${object}`);
  const chev = el("span", "dtoggle__c");
  chev.setAttribute("aria-hidden", "true");
  tog.append(word, chev);
  d.addEventListener("toggle", () => { word.textContent = `${d.open ? "Hide" : "Show"} ${object}`; });
  return tog;
}

/** A plain fold: a summary with a title and the one disclosure pattern. Used
    for the small explanatory folds inside the drawers, so there is not a
    second, quieter kind of disclosure on the same page. */
function fold(title: string, object: string): HTMLDetailsElement {
  const d = document.createElement("details");
  d.className = "dfold";
  const sm = document.createElement("summary");
  sm.append(el("span", "dfold__t", title), discloseToggle(d, object));
  d.append(sm);
  return d;
}

/** Collapsible record section: summary row shows icon + title + verdict chip,
    body opens on demand. The record becomes scannable instead of a wall. */
function dsection(title: string, ic: string, chipEl?: HTMLElement | null, open = false, hint?: string, id?: string, toggleObject?: string): BodyWithRoot {
  const d = document.createElement("details");
  d.className = "card dcard";
  if (open) d.open = true;
  if (id) d.id = id;
  const sm = document.createElement("summary");
  sm.append(heading("h2", ic, el("span", "artext", title)));
  if (chipEl) sm.append(chipEl);
  if (hint) sm.append(el("span", "dhint", hint));
  sm.append(discloseToggle(d, toggleObject ?? "this section"));
  d.append(sm);
  const body = el("div", "dcard__body") as BodyWithRoot;
  d.append(body);
  body.__root = d;
  return body;
}
function rootOf(x: HTMLElement): HTMLElement {
  return (x as BodyWithRoot).__root ?? x;
}

function section(title: string, ic: string): HTMLDivElement {
  const s = el("div", "card");
  s.append(heading("h2", ic, title));
  return s;
}

/* ---------------------------------------------------------------------------
   STATUS COLOUR CONTRACT (owner design, 2026-08-28).

   Colour on this page describes the state of the RECORD, the way a lab report
   flags a specimen. It never ranks the person. The four families and what each
   one says are documented once, in heat.css under "STATUS COLOUR".

   DETERMINATION_CHIP is a CONSTANT and must stay one. Every value of the HUD
   homeless category, of chronic-homelessness status, and of the support-
   planning band takes the same chip. The moment that becomes an expression on
   the value ("meets" cyan, "does not meet" grey) the page is drawing a ranking
   in colour, and a reader learns the ranking before they read a word of it.
   Both halves of that were true here until today: the HUD category and the
   chronicity chip each singled out one value and greyed the rest.

   DATA_QUALITY_CHIP is the amber counterpart and is bound to the completeness
   of the RECORD, never to a determination about a person. Amber says "worker,
   look closer at this paperwork". On a person's category it would say "look
   closer at this person", which is the thing this whole contract prevents.

   packages/test-scenarios/src/statusColors.test.ts enforces every sentence
   above mechanically, in both directions.
--------------------------------------------------------------------------- */
const DETERMINATION_CHIP = "info";
const DATA_QUALITY_CHIP = "flagged";

/* ---------------------------------------------------------------------------
   THE PILL RULE (v0.81.0). Owner, on a screenshot of the facts card:

     "I don't want to look at an assessment or category or info on the site and
     think, oh, they are both cyan, so they are equal."

   v0.80.0 answered that with a categorical hue and the hue landed in one
   drawer, so the card the owner was actually looking at still drew eight rows
   as eight identical cyan pills with eight identical cyan dots: a chronic
   determination, a document count, the number 14, the number 2, where somebody
   slept, a No, a Yes. Seven different KINDS of thing, one treatment. More
   colour would not have fixed that. Hierarchy does.

   A PILL IS GEAR'S OWN OUTPUT. A determination the tool reached, or a state of
   the record the tool is tracking. Those are the only two things that earn the
   border, the weight and the mark.

   A VALUE THE PERSON GAVE IS NOT AN OUTPUT. A count, a yes, a no, where they
   stayed last night: GEAR did not decide any of it, it was told. It renders as
   dataValue(), plain in the row and deliberately quieter than a pill, so a
   reader can see at a glance which lines the tool is answerable for and which
   lines are simply what somebody said. That distinction is the whole point:
   dressing an answer as a determination is how a tool that decides nothing
   ends up looking like a tool that decided seven things.

   ONE PILL CARRIES ONE MARK, NEVER TWO. Which mark depends on what the pill's
   COLOUR is doing, which is the only rule that stays consistent across all six
   outputs:

     - Colour says WHICH KIND (the HUD category hue) or says nothing at all
       (the uniform cyan determination): the pill carries its OUTPUT mark, and
       its state is in its words. DETERMINATION_CHIP + a mark.
     - Colour says WHAT STATE (the status families: ok, alert, flagged): the
       pill carries the STATE glyph those families already own, because that
       glyph is the one thing on the row not already said elsewhere.

   The mark goes in the pill even where the row's NAME already carries the same
   one. Two of the six outputs are uniform cyan and always will be, so on the
   assessment band the shape INSIDE the pill is the only thing that tells them
   apart at a glance; a mark on the name says which row you are in, a mark in
   the pill says what kind of thing the value is.

   The whole rule, with what earns a pill and what does not, is
   docs/DESIGN_SYSTEM.md section 4f.
--------------------------------------------------------------------------- */

/** The six output marks, by output, so a determination's shape is named once
    here and read from here. The path data itself is tools/sprite.mjs and
    coherence check 13d compares the four surfaces that draw it. */
const OUTPUT_MARK = {
  immediate: "out-immediate",
  category: "out-category",
  chronic: "out-chronic",
  docs: "out-docs",
  support: "out-support",
  options: "out-options"
} as const;

/** The two states of the FILE, not of the person. A document really can be
    missing, which is exactly what rule (c) of the colour contract reserves the
    status families for: green with a tick when the list is clear, amber with
    the "look at this record" mark while anything is outstanding. Never on a
    determination, and never on a person's own answer. */
const DOC_COMPLETE_CHIP = "ok";
const DOC_OUTSTANDING_CHIP = "flagged";

/** The two states a documentation line can honestly be in. The engine's
    checklist is a string[] with no per-item state, so "needed" is what the
    record knows; "in hand" is the worker's own tick on their own working copy
    and is never stored. Both words are rendered; CSS shows one. */
const DOC_STATE_WORD = { needed: "Needed", in_hand: "In hand" };

function chip(text: string, kind: string, mark?: string): HTMLSpanElement {
  const s = el("span", mark ? `chip chip--mk ${kind}` : `chip ${kind}`);
  if (mark) s.append(uiconEl(mark));
  s.append(document.createTextNode(text));
  return s;
}

/* A VALUE THE PERSON GAVE. Plain text in the row, no border, no dot, one
   weight quieter than the pill beside it. Where the answer was a yes or a no
   it takes the neutral pair from the colour contract's rule (d): a check for
   yes, a bar for no, in the same neutral ink, never an X and never a status
   colour, because "Nothing you say can screen you out" is a promise made to
   the person the row is about and a red X beside their own answer would break
   it in the loudest way available.

   The mark is aria-hidden and the word is always beside it, so a screen reader
   reads "No" and never "bar, no". */
function dataValue(text: string, answer?: "yes" | "no"): HTMLSpanElement {
  const s = el("span", "dval");
  if (answer) {
    const g = answerGlyph(answer);
    if (g) s.append(g);
  }
  s.append(document.createTextNode(text));
  return s;
}

/* ---------- structured assessor judgment ----------
   A closed reason list, because a free-text-only note is not countable and
   therefore not governable (cross-field research notes: SDM's four policy reasons,
   ASAM's three enumerated override factors, APS's named ethical process). The
   escalation marker names a body rather than allowing a numeric override, which
   is the APS forensic-centre pattern and the only honest design at pilot scale.
   It never alters a determination, so GEAR never has to defend an override's
   accuracy the way every field that let overrides move the result had to. */
const JUDGMENT_REASONS: { value: string; label: string }[] = [
  { value: "safety_not_covered", label: "Safety concern not covered by the questions" },
  { value: "health_not_captured", label: "Health concern not captured" },
  { value: "situation_changed", label: "Situation has changed since these answers" },
  { value: "observation_conflicts", label: "What I observed conflicts with an answer" },
  { value: "other", label: "Other concern" }
];

function judgmentReasonLabel(value: string): string {
  return JUDGMENT_REASONS.find((r) => r.value === value)?.label ?? "";
}

/** The one paragraph that prints. Deliberately self-labelled, because the
    controls above it are noprint and the record must never carry an assessor
    note that could be mistaken for a determination. */
function judgmentPrintedText(): string {
  return `Assessor judgment (changes no determination): ${judgmentReasonLabel(assessorJudgmentReason)}. ` +
    `${assessorJudgmentText}${assessorJudgmentFlagged ? " Flagged for case conference." : ""}`;
}

/* ---------------------------------------------------------------------------
   ONE CARD FOR DISAGREEMENT (v0.73.0). Three cards said this in three places:
   "Assessor judgment" (the structured box), "Would you have decided
   differently?" (the flag button) and "Disagree with a result?" (the appeals
   pointer, which then explained the other two in prose and got the gating
   wrong twice). A reader who disagrees with a result was asked to work out
   which of three boxes was theirs, and the answer was "both, for different
   purposes", which is exactly what a heading should say rather than leave to
   be inferred.

   So: one card, one question, two labelled actions, and the label says what
   each one does with what you write.

     Record it on this page  the structured judgment. Stays here, prints when
                             recorded, changes no determination, and carries
                             the case-conference flag.
     Send it to GEAR         the flag modal, category disagreement, straight
                             into the review queue.

   Nothing was dropped in the merge: the reason list, the required free text,
   the 300-character limit, the case-conference tick, the printed paragraph,
   the appeals contact where one is configured, and the client wording are all
   here. What went is the third heading and the prose that pointed between the
   two boxes.

   GATING, once, instead of in three places that disagreed. The card itself
   always renders, because the right to question a result does not depend on
   the mode. The RECORDING half renders only where an assessor exists to
   record it (never on a sample, never in self-administered mode), which is the
   gate the old prose kept getting wrong. --------------------------------- */
function buildDisagreementCard(v: "client" | "worker", hasAssessor: boolean): HTMLDivElement {
  const recorded = assessorJudgmentRecorded && assessorJudgmentText !== "" && assessorJudgmentReason !== "";
  const canRecord = hasAssessor && v === "worker";
  // Nothing recorded yet: the whole card is noprint, so an untouched record
  // never prints an empty box. Once recorded, the RESULT prints and the
  // controls above it still do not.
  /* THE PERSON'S PRINTED PAGE SAYS HOW TO QUESTION IT (v0.99.0). The client
     card used to be noprint as a whole, so the sheet a person is told to keep
     and carry had no line saying the result can be questioned, and no review
     contact, even where a community has configured one (outside review
     2026-10, finding 6; CPD-17-01 II.B.3 puts the appeal process in the CoC's
     written policies, and the person holding the paper is who needs to know
     it exists). So in the client view the card prints, its controls do not,
     and one print-only line carries the contact, or a generic line where
     none is configured. Nothing sensitive is in it: it names no answer, no
     result and no safety detail. */
  const c = el("div", `card${(recorded && canRecord) || v === "client" ? "" : " noprint"}`);
  const controls = el("div", "noprint");
  if (v === "client") {
    c.append(el("p", "printonly", localConfig.appealsContact
      ? ti`If you think this page is wrong, you can ask for a review. Contact: ${localConfig.appealsContact}.`
      : t("If you think this page is wrong, you can ask for a review. Ask the housing help office how.")));
  }
  controls.append(heading("h2", "scale", t("Disagree with a result?")));
  /* With no feedback service connected there is no queue to send a
     disagreement to, so neither sentence offers one (v0.102.0). */
  const canSend = service("feedback") !== "";
  controls.append(el("p", "help", v === "client"
    ? (canSend
      ? t("You can question anything here. Change any answer above and this page works itself out again. Or tell us the result is wrong. It goes to the people who keep GEAR working. It never counts against you, and it never changes your options.")
      : t("You can question anything here. Change any answer above and this page works itself out again. It never counts against you, and it never changes your options."))
    : canRecord
      ? (canSend
        ? "Change any answer above and the result recomputes. Beyond that there are two things to do with a disagreement, and they do different jobs."
        : "Change any answer above and the result recomputes. Beyond that, you can record the disagreement on this record.")
      : canSend
        ? "Change any answer above and the result recomputes. Or send the disagreement to the review queue."
        : "Change any answer above and the result recomputes."));

  if (localConfig.appealsContact) {
    controls.append(el("p", "help",
      `You can also ask for a review. Contact: ${localConfig.appealsContact}. Your CoC's written coordinated entry policy governs the review process.`));
  }

  if (!canRecord) {
    const only = el("div", "dact");
    only.append(button(v === "client"
      ? t("Tell us this result is wrong")
      : "Report a disagreement with this result", "secondary", () => undefined));
    const b = only.querySelector("button");
    /* THE BUTTON SAYS WHAT IT IS ABOUT, SO THE FORM OPENS ON IT (v0.88.0).
       Pressing "Tell us this result is wrong" used to open the generic panel
       with nothing chosen and the cursor sitting on "This question is
       confusing", which is not what the reader pressed. The trigger names its
       category and heat-flag.js selects it. */
    if (b) {
      b.setAttribute("data-gd-flag", "open");
      b.setAttribute("data-gd-flag-kind", "unexpected-output");
      b.className = "secondary noprint";
    }
    if (canSend) controls.append(only);
    if (v === "worker" && !localConfig.appealsContact) {
      controls.append(el("p", "fine",
        "When a community takes up GEAR, its own review contact and appeal steps appear here."));
    }
    c.append(controls);
    return c;
  }

  /* ---- action one: record it here -------------------------------------- */
  const rec = el("div", "dact");
  rec.append(el("h3", "", "Record it on this page"));
  rec.append(el("p", "help", "For what your own judgment sees and the rules did not catch. It prints with the record. It changes no determination, and it is exactly what case conference is for."));

  const fs = el("fieldset");
  fs.style.border = "0"; fs.style.padding = "0";
  const lg = el("legend");
  lg.append(el("h4", "", "What is the concern?"));
  fs.append(lg);
  const radios = el("div", "radios");
  for (const r of JUDGMENT_REASONS) {
    radios.append(radioRow("judgment-reason", r.value, r.label, assessorJudgmentReason === r.value));
  }
  fs.append(radios);
  rec.append(fs);

  const ta = document.createElement("textarea");
  ta.maxLength = 300;
  ta.rows = 3;
  ta.className = "notebox";
  ta.value = assessorJudgmentText;
  ta.setAttribute("aria-label", "What your judgment sees that the rules did not capture. Required.");
  rec.append(el("p", "help", "In your own words. Required, and limited to 300 characters."), ta);

  const flagLab = el("label", "jflag");
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = assessorJudgmentFlagged;
  flagLab.append(cb, el("span", "", "Flag for case conference review"));
  rec.append(flagLab);

  const err = el("p", "fielderror");
  err.hidden = true;
  err.id = "judgment-error";
  /* Focused when it appears, which announces it, but only for as long as the
     focus call succeeds. role="alert" announces it either way, and naming it
     as the textarea's description means a reader who comes back to the box
     later still hears why it was refused. Same shape as the intro screen's
     error (2026-09-02) and the question screens' summary. */
  err.setAttribute("role", "alert");
  err.setAttribute("tabindex", "-1");
  rec.append(err);
  ta.setAttribute("aria-describedby", "judgment-error");

  rec.append(button("Add to the printed record", "secondary", () => {
    const chosen = (rec.querySelector('input[name="judgment-reason"]:checked') as HTMLInputElement | null)?.value ?? "";
    const text = ta.value.trim();
    assessorJudgmentReason = chosen;
    assessorJudgmentText = text;
    assessorJudgmentFlagged = cb.checked;
    if (!chosen || text === "") {
      err.textContent = chosen === ""
        ? "Choose the reason that fits best, then describe it in your own words"
        : "Describe the concern in your own words before adding it to the record";
      err.hidden = false;
      (err as HTMLElement).focus();
      return;
    }
    assessorJudgmentRecorded = true;
    showResults();
  }));
  rec.append(el("p", "help", "A reason that keeps coming back is evidence of a rule GEAR is missing."));
  controls.append(rec);

  /* ---- action two: send it to GEAR ------------------------------------- */
  const send = el("div", "dact");
  send.append(el("h3", "", "Send it to GEAR"));
  send.append(el("p", "help", "For a result you believe the rules got wrong. Say what you would have done, why, and which question caused it. It goes straight to the review queue. Disagreement is how these rules improve."));
  const sendBtn = el("button", "secondary", "Report a different decision") as HTMLButtonElement;
  sendBtn.type = "button";
  sendBtn.setAttribute("data-gd-flag", "open");
  sendBtn.setAttribute("data-gd-flag-kind", "disagreement");
  send.append(sendBtn);
  if (canSend) controls.append(send);

  c.append(controls);
  if (recorded) c.append(el("p", "ownwords", judgmentPrintedText()));
  return c;
}

/* ---------------------------------------------------------------------------
   THE PREPARATION-ONLY RESULT (proxy sessions).

   A proxy session produces no determinations at all: the engines ran, and the
   four conclusions were suppressed in the payload before this file ever saw it
   (packages/assessment-engine/src/proxyPreparation.ts, with the citations).
   This is the page for that, and it is a DIFFERENT DOCUMENT rather than the
   usual results page with parts removed, because a page with holes in it is a
   page a reader fills in.

   What is on it, and nothing else:
     1. the notice, first, saying that nothing was decided and what has to
        happen before anything can be;
     2. the documentation checklist, which is the useful product of a
        preparation session;
     3. the open questions, so the next conversation knows where to start;
     4. the one-answer-away prompt, when there is one.

   What is deliberately NOT on it: the facts card (it exists to be read by a
   prioritization policy, and there is nothing here a policy may read), every
   determination chip, the case-manager view toggle, the action plan, and the
   JSON download. The download is left off because it is the one artifact that
   travels, and a preparation session should not produce a file that can arrive
   somewhere looking like a record of an assessment.
--------------------------------------------------------------------------- */
function renderPreparationResult(payload: AssessmentResultPayload): void {
  const nodes: HTMLElement[] = [];

  const notice = el("div", "card alertcard");
  notice.append(el("h2", "", t("Nothing here has been decided")));
  notice.append(el("p", "stopbig", t("You answered for someone who is not here, so nothing was worked out. This page is only to get ready.")));
  notice.append(el("p", "", t("Nothing can be decided from this page. The person has to go over these answers too. They can do it alone, or with someone in the room to help.")));
  notice.append(offeredAsIs(el("p", "warn", t("GEAR is not approved or endorsed by HUD. It is a beta tool for testing. It must not be used to make real decisions."))));
  nodes.push(notice);

  const docs = payload.chronicity.documentationChecklist.filter((d) => !isCountingRule(d));
  if (docs.length > 0) {
    const dc = el("div", "card");
    dc.append(el("h2", "", t("Paperwork to get ready")));
    dc.append(el("p", "help", t("These are the papers a housing office will ask for. Getting them ready now saves the person time later.")));
    const ul = el("ul");
    for (const d of docs) ul.append(el("li", "", d));
    dc.append(ul);
    nodes.push(dc);
  }

  const allItems = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
  const openLines: string[] = [];
  for (const id of payload.completeness.missingItems) {
    const it = allItems.find((i) => i.id === id);
    openLines.push(`${t(MISSING_LABEL[missingKindOf(id)])}: ${it ? wordingFor(it) : id}`);
  }
  if (openLines.length > 0) {
    const oq = el("div", "card");
    oq.append(el("h2", "", t("Still open")));
    oq.append(el("p", "help", t("Questions with no answer yet. None of them counts against anyone.")));
    const ul = el("ul");
    for (const line of openLines) ul.append(el("li", "", line));
    oq.append(ul);
    nodes.push(oq);
  }

  const gapLines = chronicityGapClientLines(payload);
  if (gapLines.length > 0) {
    const gp = el("div", "card");
    gp.append(el("h2", "", t("One thing to ask about")));
    for (const line of gapLines) gp.append(el("p", "", line));
    nodes.push(gp);
  }

  const actions = el("div", "card cgroup noprint");
  const printBtn = button(t("Print or save as PDF"), "primary", () => window.print());
  printBtn.prepend(icon("print"));
  actions.append(
    printBtn,
    button(t("Change an answer (nothing is erased)"), "secondary", () => { showReview(); }),
    startOverButton("secondary"),
    flagLine()
  );
  nodes.push(actions);
  const prepAsk = startOverConfirmCard({ fromBack: false, hasPage: true });
  if (prepAsk) nodes.push(prepAsk);

  setScreen(t("Getting ready"), false, "results", ...nodes);
  focusConfirmOrHeading();
  announceScreen(confirmAnnouncement()
    ?? t("Nothing was decided. This page lists what to get ready and what is still open."));
}

function showResults() {
  renderCurrent = () => { showResults(); };
  const payload: AssessmentResultPayload = withConfigurationNotes(runAssessment(buildInput(), instrument, localConfig));
  const nodes: HTMLElement[] = [];
  // Bare completion count: fires once per real assessment (never the sample).
  // Payload is literally {"kind":"completed"}, no answers, no identifiers.
  // No counter connected (services.js): nothing is sent at all.
  if (!isSample && !completedCounted && service("counter")) {
    completedCounted = true;
    /* FINISHED WITH NO SIGNAL (v0.96.0). Somebody who answers the last
       question in a dead spot used to finish uncounted: the one POST failed
       and nothing tried again. Now a failure that happened while the browser
       was offline waits for the connection to come back and tries once more.
       Only a request that never got an answer is retried; a refusal is an
       answer, and retrying it would count one assessment twice. */
    const sendCount = (retry: boolean): void => {
      try {
        fetch(service("counter"), {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: "completed" }), keepalive: true
        }).then((r) => {
          /* A 403 here is a deployment whose host the collector does not know,
             and it means every finished assessment on that pilot counts
             nowhere. That ran for a month on the pilot behind an empty
             catch. The reader is still never shown anything. */
          if (!r.ok) noteQuiet("completion count refused: HTTP " + r.status);
        }).catch((e) => {
          noteQuiet("completion count failed: " + (e && e.message ? e.message : e));
          if (retry && navigator.onLine === false) {
            window.addEventListener("online", () => sendCount(false), { once: true });
          }
        });
      } catch (e: any) { noteQuiet("completion count threw: " + (e?.message ?? e)); }
    };
    sendCount(true);
  }
  /* PREPARATION ONLY. Read from the PAYLOAD's status rather than from the
     mode variable on purpose: the suppression is the standard's decision, and
     a page that asked the mode could disagree with the record it is drawing. */
  if (isPreparationOnly(payload)) { renderPreparationResult(payload); return; }
  const v: "client" | "worker" =
    view ?? (mode === "self_administered" || mode === null ? "client" : "worker");
  /* Whether an assessor exists on this page AT ALL. One constant, read by the
     judgment card, the disagreement card, and the appeals prose, because those
     three had drifted apart: the prose told every worker-view reader to "use
     the Assessor judgment box" while the card itself is gated off on all four
     samples and in self-administered mode. A pointer to a control the reader
     cannot see is worse than no pointer at all. Same gate, named once. */
  const hasAssessor = !isSample && mode !== "self_administered";

  if (isSample && samplePersona) {
    const persona = samplePersona;
    // The only way between the four: four buttons, icon and label, the current
    // one pressed. It sits first on the page so it is on screen without
    // scrolling, and it carries each persona's one-line summary as a title.
    // Same segmented-control pattern as the view toggle, so it reads as a
    // switch between documents rather than as navigation.
    const sw = el("div", "card viewseg sampleswitch noprint");
    const swrow = el("div", "viewseg__row");
    /* Four aria-pressed buttons in a row are four unrelated toggles to anyone
       who cannot see that they sit in one control. A named group says what
       the choice is about, once, before the options. */
    swrow.setAttribute("role", "group");
    swrow.setAttribute("aria-label", "Choose a sample person");
    for (const p of SAMPLE_PERSONAS) {
      const current = p.id === persona.id;
      const b = el("button", `viewbtn${current ? " active" : ""}`) as HTMLButtonElement;
      b.type = "button";
      const pic = SECT_ICONS[p.ic];
      if (pic) b.innerHTML = pic;
      b.append(document.createTextNode(p.short));
      /* Converted from title= on 2026-08-28 (one tooltip system). The button
         keeps its own action, so this shows on hover and on keyboard focus and
         a tap switches persona instead; the persona's banner then says the
         same thing on the page. aria-label below carries it for a reader who
         hears the page rather than sees it. */
      b.setAttribute("data-tip", p.summary);
      b.setAttribute("aria-pressed", current ? "true" : "false");
      b.setAttribute("aria-label", `Sample: ${p.name}. ${p.summary}`);
      b.addEventListener("click", () => { if (!current) showSample(p); });
      swrow.append(b);
    }
    sw.append(swrow, el("p", "help", t("Four made-up people, one instrument. Switch between them to see how differently the same questions land.")));
    nodes.push(sw);

    const s = el("div", "card samplebanner");
    const backHome = el("a", "backlink");
    backHome.append(...arrowText(t("← Back to the main page")));
    backHome.setAttribute("href", "/");
    // Not prose: a single link that belongs to the button above it, so it
    // travels with the button inside one centred group (.cgroup) instead of
    // being centred on its own beside left-aligned copy.
    const backP = el("p", "help");
    backP.append(backHome);
    const bh = el("h1");
    const bhic = SECT_ICONS[persona.ic];
    if (bhic) bh.innerHTML = bhic;
    bh.append(document.createTextNode(`Sample: ${persona.name.toLowerCase()}`));
    const startReal = button(startAssessmentLabel(), "primary", () => { showIntro(); });
    startReal.prepend(icon("steps"));
    // One of exactly two centred groups in the product: the call to action and
    // the link under it move as a unit (see "ONE ALIGNMENT PER CONTAINER").
    const bannerCta = el("div", "cgroup");
    bannerCta.append(startReal, backP);
    s.append(
      bh,
      el("p", "", t(persona.banner)),
      el("p", "help", t("Nothing here is about you, and no questions were asked.")),
      bannerCta
    );
    nodes.push(s);
  }
  // View toggle: two different documents from the same facts.
  const vt = el("div", "card viewseg noprint");
  const segrow = el("div", "viewseg__row");
  segrow.setAttribute("role", "group");
  segrow.setAttribute("aria-label", t("Choose a view of this result"));
  const mkview = (val: "client" | "worker", label: string, ic: string) => {
    const b = el("button", `viewbtn${v === val ? " active" : ""}`) as HTMLButtonElement;
    b.id = `viewbtn-${val}`;
    b.type = "button";
    b.setAttribute("aria-pressed", v === val ? "true" : "false");
    b.innerHTML = SECT_ICONS[ic]! + label;
    b.addEventListener("click", () => {
      if (view === val) return;
      /* ---------------------------------------------------------------------
         THE CASE MANAGER'S PAGE IS NOT ONE TAP AWAY FROM A PERSON'S OWN PAGE.

         In a self-administered session the person is holding the device and
         there is no worker anywhere. The worker view is a different document
         written in a different register: chips, HUD category names, an action
         plan addressed to somebody else, and prose about the reader in the
         third person. A person who taps it out of curiosity meets a page about
         themselves that was not written to them, and the first thing on it is
         a determination in a vocabulary nobody explained.

         So in that mode it asks first, in one sentence, and the answer is not
         remembered past this session (staffViewConfirmed is cleared by Start
         over). Assessor and proxy sessions are unaffected: a worker is already
         there, which is what those modes mean. The sample is unaffected too,
         because it is nobody. --------------------------------------------- */
      if (val === "worker" && mode === "self_administered" && !isSample && !staffViewConfirmed) {
        staffViewPromptOpen = true;
        confirmReturnId = `viewbtn-${val}`;
        showResults();
        return;
      }
      view = val;
      showResults();
    });
    return b;
  };
  segrow.append(mkview("client", t("For the person"), "person"), mkview("worker", t("For the case manager"), "clipboard"));
  vt.append(segrow, el("p", "help", v === "client"
    ? t("Written to the person being assessed: their situation, their next steps, ready to print and hand over. Case managers: switch views for the full record.")
    : "This page is the housing action plan built from the assessment. The card is the record, the plan is what to do, and everything under \u201cWant more detail?\u201d explains the why. Switch views for the page written to the person."));
  nodes.push(vt);

  /* THE SAME CARD THE START OVER QUESTION USES (v0.88.1). This was written out
     by hand here and was the only confirmation in the app; it is now one of
     two, built by confirmCard(), which is what keeps them from drifting apart.
     What it gained by moving: focus lands on it, Escape answers it with the
     safe half, and cancelling puts the keyboard back on the view button that
     raised it. The safe half also moved to the top of the card, where this
     pattern now always puts it. Nothing it says changed. */
  if (staffViewPromptOpen) {
    nodes.push(confirmCard({
      title: t("That view is for staff"),
      lines: [
        el("p", "", t("The other page says the same things in the words housing staff use. It is not written to you, and it can be hard to read.")),
        el("p", "", t("Nothing changes either way. Your page stays exactly as it is."))
      ],
      cancelLabel: t("Go back to my page"),
      onCancel: () => { staffViewPromptOpen = false; dismissConfirm(); },
      confirmLabel: t("I am staff. Show me that page."),
      onConfirm: () => {
        staffViewConfirmed = true;
        staffViewPromptOpen = false;
        confirmReturnId = null;
        view = "worker";
        showResults();
      }
    }));
  }

  if (v === "client") {
    nodes.push(buildParticipantCard(payload));
    /* THE SAME TWO NUMBERS, SAID ONCE (v0.84.0, seven-lens review).
       A card stood here repeating "dial 911 ... dial or text 988" under
       exactly the condition that also draws the "Get help now" card two
       nodes below, whose first line is that sentence plus the clause about
       a housing help office. On an urgent result the participant page said
       those two numbers five times: the banner across the top of every
       page, this card, the red zone band, the suicide follow-through where
       it applies, and the safety card itself. The one that carried nothing
       the next card did not carry is gone. Nothing was withheld: the
       banner, the zone band and the safety card all still route to help,
       and the safety card still prints. */
    const csuic = answers.get("health_suicide_attempt_year");
    if (csuic?.state === "answered" && (csuic as { value?: unknown }).value === "yes") {
      const sc = el("div", "card noprint");
      sc.append(el("p", "warn", payload.mode === "proxy_administered"
        ? t("A suicide attempt in the past year was reported. That is history, not always today, but ask. If they are struggling with it now, reach 988 or crisis services before anything else on this page. Immediate danger: 911.")
        : t("You told us about a suicide attempt in the past year. If it is still weighing on you today, 988 connects you with someone any hour. Immediate danger: 911.")));
      nodes.push(sc);
    }
  }
  const head = buildClientCard(payload);
  head.append(el("p", "warn", isSample
    ? "Sample answers. Every number, chip, and reasoning step below was worked out by the real engines from the example answers."
    : "GEAR is a beta, offered as is. Your written standards set priority. A person reviews every real decision."));
  // The same HUD non-endorsement sentence the participant card carries. One
  // string, both views: a claim that is only on one of two documents built
  // from one assessment is a claim that drifts.
  head.append(offeredAsIs(el("p", "warn", t("GEAR is not approved or endorsed by HUD. It is a beta tool for testing. It must not be used to make real decisions."))));
  // Documentation checklist split, used by the working-mode docs card and the
  // chronicity drawer's fine print. Documents to collect vs HUD counting rules
  // (documentation order, self-certification limits, institutional-stay
  // credit). Unrecognized items default to the COLLECT list, never hidden.
  const docsCollect = payload.chronicity.documentationChecklist.filter((d) => !isCountingRule(d));
  const docsRules = payload.chronicity.documentationChecklist.filter(isCountingRule);

  if (v === "worker") {
    // Working mode (external review, adopted): the card IS the product, it
    // leads, expanded. Then the two actionable blocks. Everything explanatory
    // waits, collapsed, under "Want more detail?".
    nodes.push(head);
    nodes.push(buildActionSheet(payload));
    /* What they said would help (register item 2, adopted 2026-08-11; renamed
       in v0.73.0, because the old heading named the tool's next activity where
       it could have named the person's own answer). The kinds of
       help the person named, printed for the case manager and nothing else:
       no rule reads them, no band moved, and the note under the list says so
       on the page rather than only in the register. It sits with the plan
       because that is the conversation it belongs to, and it appears only in
       the worker view: the client's page already carries their own words. */
    const supportKinds = supportTypeLabels();
    if (supportKinds.length > 0) {
      const sk = el("div", "card ordersheet wf wf--plan");
      sk.append(heading("h2", "gift", "What they said would help"));
      sk.append(el("p", "help", "The kinds of help they said would make housing easier to keep. Their list, in their order of the options, as a starting point for the plan."));
      const skul = el("ul");
      for (const k of supportKinds) skul.append(el("li", "", k));
      sk.append(skul);
      sk.append(el("p", "fine", "No determination on this page reads it. It is not a disability assessment and must never be used as one."));
      nodes.push(sk);
    }
    if (docsCollect.length > 0) {
      const dc = el("div", "card ordersheet doccard wf wf--doc");
      dc.append(heading("h2", "clipboard", "Documentation needed"));
      /* Each line carries its own status, the way a lab panel flags a result:
         a glyph and a WORD, never colour on its own. There are exactly two
         states here and no more, because the engine's checklist is a list of
         strings with no per-item state on it. "Needed" is what the record
         actually knows about every line. "In hand" is the worker's own tick on
         their own copy, which is the only evidence of collection this page has
         and is never saved. Nothing invents a "not started" or an "unknown":
         there is no field that could tell the truth about either. */
      const dul = el("ul", "orders doclist");
      for (const d of docsCollect) {
        const li = el("li");
        const lab2 = el("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        lab2.append(
          cb,
          el("span", "docflag docflag--needed", DOC_STATE_WORD.needed),
          el("span", "docflag docflag--inhand", DOC_STATE_WORD.in_hand),
          el("span", "ordertext", d)
        );
        li.append(lab2);
        dul.append(li);
      }
      dc.append(dul);
      dc.append(el("p", "fine", "Every line starts as Needed. This is what a HUD file has to hold, and nothing tells this page what is already on hand. Tick a line to mark it In hand on your working copy. The boxes are here to be ticked with a pen on the printed sheet too. Counting rules and self-certification limits are in the chronic homelessness section below."));
      /* WHAT THE DISABILITY LINE ACTUALLY REQUIRES. GEAR asks one
         non-diagnostic yes/no, because CPD-17-01 forbids requiring a diagnosis
         at assessment, and the question is not changing. What was missing was
         anywhere on this page that said what a yes to it does and does not
         establish, so a worker could read "meets" and file nothing further.
         The definition is McKinney-Vento section 401(10), 42 U.S.C. 11360(10)
         since the 2020 renumbering (Pub. L. 116-260; 24 CFR 578.3 and
         578.103(a)(4) still cite it as 401(9)). It has THREE alternative
         pathways, and until v0.99.0 this card applied the four tests of the
         first one to all three (outside review 2026-10, findings 10 and 11):
           (A)(i)   an impairment meeting all four tests, OR
           (A)(ii)  a developmental disability (42 U.S.C. 15002), OR
           (A)(iii) HIV/AIDS or a condition arising from it.
         Worker guidance: none of it is ever asked of the participant. */
      const disFold = fold("What the disability documentation has to show (three ways to meet it)",
        "the three ways");
      /* D-200 (1), from flag 581: this sentence said a condition WAS reported
         on every page. The engine now lists the line only when the question
         was put, and the sentence says what the answer actually was. */
      const disAns = gated("disabling_condition");
      disFold.append(el("p", "help", gatedYes("disabling_condition")
        ? "GEAR records that a long-lasting condition was reported. It never asks what the condition is. So a yes there is a self-report, not a finding. The file is what establishes the disability, and it can do that in any one of three ways."
        : disAns?.state === "answered"
          ? "The answer to the long-lasting condition question was no. This line matters only if a program that requires a disability, such as PSH, is pursued. Then the file has to show the disability, in any one of three ways."
          : "The long-lasting condition question was asked and not answered. GEAR never asks what a condition is. This line matters only if a program that requires a disability, such as PSH, is pursued. Then the file has to show the disability, in any one of three ways."));
      const disUl = el("ul");
      /* Plain-language renderings of 42 U.S.C. 11360(10)(A). The VERBATIM
         statutory text is in docs/CHRONICITY_RULES.md, which is tier 3 and
         uncapped; a worker reading a checklist under time pressure is tier 2,
         and quoting the statute here scored grade 19.5. Nothing is dropped:
         every test, every pathway and every named impairment survives. */
      const fourTests = el("li", "", "An impairment that meets all four of these tests:");
      const testsUl = el("ul");
      for (const d of [
        "It is expected to last a long time, or to have no known end.",
        "It substantially limits their ability to live on their own.",
        "Better housing could improve their ability to live on their own.",
        "It is an impairment: physical, mental, or emotional. That takes in one caused by alcohol or drug use, by post-traumatic stress, or by a brain injury. It does not have to be one a doctor has named."
      ]) testsUl.append(el("li", "", d));
      fourTests.append(testsUl);
      disUl.append(fourTests);
      disUl.append(el("li", "", "Or a developmental disability. The four tests above do not apply to it."));
      disUl.append(el("li", "", "Or HIV or AIDS, or a condition that comes from it. The four tests above do not apply to it either."));
      disFold.append(disUl);
      disFold.append(el("p", "fine", "The law: McKinney-Vento section 401(10), 42 U.S.C. 11360(10). The rules at 24 CFR 578.3 and 578.103 still use its old number, 401(9). The papers that count, and who may write them, are listed in 24 CFR 578.103(a)(4)(i)(B). None of this is ever asked of the person."));
      /* Only beside a disability line: never asked, the engine lists none
         (D-200), and a fold explaining it would raise what nobody asked. */
      if (docsCollect.some((d) => /^Disability documentation/.test(d))) dc.append(disFold);
      nodes.push(dc);
    }
    // Decision blockers, never documents: what has to be answered before the
    // housing conversation can go anywhere. Assembled mechanically from the
    // discussion set's own open eligibility questions, the safety screen when
    // it is incomplete, and the unanswered items the discussion set read.
    // Nothing here is hand-written per item; the strings are rendered as-is.
    const openQ: string[] = [];
    const allItemsForGap = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
    if (payload.immediateAction.status === "provisional") openQ.push("Safety screen incomplete");
    for (const o of payload.interventionDiscussion.options) {
      /* D-200, from flag 581: a "consider" option blocks nothing, so its open eligibility
         questions stay in its own row under Disposition and are not listed
         here as decision blockers (PSH "consider" put "Disability-related
         eligibility documentation" on the page of people never asked about a
         disability). */
      if (o.disposition === "consider") continue;
      for (const u of o.unresolvedEligibility) if (!openQ.includes(u)) openQ.push(u);
    }
    // Each open item is headed by WHICH kind of non-answer it is, never a flat
    // "not answered": the three read very differently to a worker and only one
    // of them is a task for the person.
    let openQDeclined = false;
    if (payload.completeness.affectedOutputs.includes("intervention_discussion")) {
      const allItems = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
      for (const id of payload.completeness.missingItems) {
        const it = allItems.find((i) => i.id === id);
        const kind = missingKindOf(id);
        if (kind === "declined") openQDeclined = true;
        const line = `${MISSING_LABEL[kind]}: ${it ? wordingFor(it) : id}`;
        if (!openQ.includes(line)) openQ.push(line);
      }
    }
    /* THE ONE ANSWER AWAY, worker voice (0.28.0-pilot, simulation study,
       VALIDATION_PLAN section 13). Same derivation as the client's line on
       check-your-answers: the chronicity engine names the inputs its terminal
       rule wanted and the inputs it did not get, and the items in both lists
       are the ones that could still settle the determination. Nothing is
       recomputed here and no determination moves. The card now opens for this
       alone, because "which answer would end this" is a decision blocker even
       when the discussion set has none of its own. */
    const gapIds = resolvingItemsForChronicity(payload.chronicity);
    const gapWordings = gapIds.map((id) => {
      const it = allItemsForGap.find((i) => i.id === id);
      return it ? wordingFor(it) : id;
    });
    if (openQ.length > 0 || gapWordings.length > 0) {
      const oq = section("Open questions before the housing discussion", "scale");
      oq.classList.add("openq", "wf", "wf--data");
      oq.append(el("p", "help", "Decision blockers, not documents. Close these before the housing talk, or bring them to it."));
      const oul = el("ul");
      for (const q of openQ) oul.append(el("li", "", q));
      oq.append(oul);
      if (openQDeclined) {
        oq.append(el("p", "help", "“Chose not to answer” is listed so the next worker knows what is still open. Declining never counts against them, and it is never treated as a “no.”"));
      }
      if (gapWordings.length > 0) {
        const gap = el("div", "gapblock");
        gap.append(el("p", "help", gapWordings.length === 1
          ? "Chronic status could not be worked out. One missing answer is the only thing standing in the way:"
          : "Chronic status could not be determined, and these missing answers are what stand in the way:"));
        const gul = el("ul");
        for (const w of gapWordings) gul.append(el("li", "", w));
        gap.append(gul);
        gap.append(el("p", "fine", "An estimate is enough here, because the rules read a number rather than a certainty. Asking again is never a penalty. The answer may still be left blank or declined. A missing answer never lowers a band, and a decline is never read as a no."));
        oq.append(gap);
      }
      nodes.push(oq);
    }
    // Last in the actionable stack, after the open questions and before the
    // explanatory drawers: the reading order is act, then ask, then hand the
    // facts to the policy. Worker view only, in every mode and on every
    // sample; the client's page never carries it (guard-tested).
    nodes.push(buildPrioritizationCard(payload));
    const more = el("div", "morehead noprint");
    more.append(heading("h2", "info", "Want more detail?"));
    more.append(el("p", "help", "Everything below is collapsed on purpose. Open a section for the why, the rules, or the audit trail; printing includes all of it."));
    nodes.push(more);
  }

  // Exception-only (Gaither's rule): this section exists ONLY when there is a
  // 911-type emergency, or when the safety questions went unanswered. A person
  // in a housing crisis never gets told "no emergency identified"; their
  // emergency is the housing, handled by every other section.
  const iaEmergency = payload.immediateAction.value !== "no_immediate_emergency_identified";
  if (iaEmergency) {
    const ia = section(t("Get help now"), "siren");
    ia.classList.add("alertcard", "wf", "wf--safety");
    /* The chip's words come from the LABELS table, which is worker vocabulary
       and stays English everywhere else. This section prints on the page a
       person is told to keep, so the two values that can reach it are named as
       literals rather than read through the table: a dynamic t() here would
       drag all 28 worker labels into the client string set to translate two. */
    /* WORKFLOW URGENCY, WHICH IS THE ONE FAMILY THE CONTRACT ALWAYS LET CARRY
       STATUS COLOUR (rule c, and the FLAG_META amber allowlist is the
       precedent). This is a case manager's cue about what happens in the next
       hour, not a finding about the person, and the calm value and this one
       must never look alike: this pill is filled and carries the alert glyph,
       the calm one is a plain muted outline. Both name their state in words,
       so removing the colour costs a reader nothing. */
    ia.append(chip(payload.immediateAction.value === "emergency_response_now"
      ? t("Emergency response now") : t("Urgent, same day"), "alert"));
    /* SURVIVOR-SAFE PRINT (2026-09-02, government-lens audit; corrected
       2026-09-04, external review verification).

       In the client view the page this renders on is a page we tell the
       person to keep and carry to a housing help office. Until 2026-09-02
       that printed page said, in as many words, that they had been advised to
       contact a domestic violence program and that they had asked for a
       specialist advocate. VAWA 2013 and 2022 confidentiality is about not
       exposing a survivor, and a piece of paper in a bag is exactly the
       exposure the rule is about: GEAR stores nothing, so the printout is the
       only artifact that can be found by the person someone is fleeing.

       The 2026-09-02 fix split by VIEW and it was half a fix. The worker view
       was left printing every one of these lines on the reasoning that a case
       record is not a carried document, which is a claim about a filing
       cabinet and not about a sheet of paper: a worker's printout is left on
       a desk, handed across a table, and put in a file a person can request.
       Verification also found that the Category 4 verdict CHIP was never
       suppressed at all, in either view, because the noprint class was put on
       the drawer's body while the chip lives on its summary.

       The rule now has no view in it. NOTHING DV-SPECIFIC PRINTS, ANYWHERE.
       Both views say everything on the screen, where the person and the
       worker read it; neither prints it. Nothing is withheld from anybody,
       and the printed copy still routes to help. assurance/print-safety.mjs
       renders both views in print media and fails the release on a single DV
       or Category 4 string surviving into either one. */
    ia.append(el("p", "warn", payload.mode === "proxy_administered"
      ? t("If they are in danger right now, help them dial 911. Crisis support any hour: dial or text 988. Connect them with a housing help office today.")
      : t("If you are in danger right now, dial 911. For crisis support any hour, dial or text 988. Then connect with a housing help office today.")));
    ia.append(el("p", "warn noprint", payload.mode === "proxy_administered"
      ? t("A domestic violence program can help them with safety planning. It can help with housing too.")
      : t("A domestic violence program can help with safety planning as well as housing.")));
    // Gate-pruned read: if the violence answer was edited back to "no", the
    // stale routing preference must not survive onto the results (same fix
    // as imminent_housing_loss; raw answers map keeps back-edited ghosts).
    const dvPref = gated("dv_provider_pref");
    if (dvPref?.state === "answered") {
      const dv = (dvPref as { value?: unknown }).value;
      /* This section renders in BOTH views, and until the flag 202 audit its
         one paragraph was written only to the worker: a self-administered
         client read "They asked to work with a specialized advocate" about
         herself. Same facts, two readers, two sentences. */
      const proxyV = payload.mode === "proxy_administered";
      const CP = (yours: string, theirs: string) => (proxyV ? theirs : yours);
      ia.append(el("p", "help noprint", v === "client"
        ? (dv === "yes"
            ? CP(t("You asked to work with an advocate who knows this work. Where your community has one, that is who you will be connected with. Where it does not, the main housing team handles it with the same care about privacy. Choosing this closes no doors: every housing option stays open to you."),
                 t("They asked to work with an advocate who knows this work. Where the community has one, that is who they will be connected with. Where it does not, the main housing team handles it with the same care about privacy. Choosing this closes no doors: every housing option stays open to them."))
            : dv === "no"
              ? CP(t("You would rather work with the main housing team. You can ask for a specialized advocate at any point instead; nothing about this choice closes a door."),
                   t("They would rather work with the main housing team. They can ask for a specialized advocate at any point instead; nothing about this choice closes a door."))
              : CP(t("You chose both: a specialized advocate and the main housing team can work together. You can change your mind at any point, and nothing about this choice closes a door."),
                   t("They chose both: a specialized advocate and the main housing team can work together. They can change their mind at any point, and nothing about this choice closes a door.")))
        : (dv === "yes"
            ? "They asked to work with an advocate who knows this work. Connect through the victim services route where your community has one. Where none exists, the main team carries the same care about privacy. This choice closes no doors: every housing option in the process stays open to them."
            : dv === "no"
              ? "They prefer the main housing team. They can switch to a specialized advocate any time; this choice closes no doors."
              : "They chose both: the specialist advocate and the main housing team can work together. Offer the choice again at handoff; they can change their mind at any time. This choice closes no doors.")));
    }
    ia.append(el("p", "help", v === "client"
      ? t("Help in an emergency is never made to wait behind a housing list. What is open tonight depends on where you are.")
      : "HUD policy is clear. Crisis services are never held behind a coordinated entry waitlist. What is open tonight depends on your community."));
    if (v === "client") {
      ia.append(el("p", "fine noprint", t("Keep this page and take it with you. The safety details in this box stay on the screen. They are left off the printed page, in case someone else picks it up. You still have all of it here, and the page you print still shows you where to get help.")));
    } else {
      ia.append(el("p", "fine noprint", "Safety details stay on the screen. They are left off every printed copy, including this one. A printed case record is a sheet of paper. Anyone who picks it up can read it, and that is the exposure VAWA confidentiality is about. Read them here. Do not copy them onto anything that leaves this screen without the survivor's own decision."));
    }
    nodes.push(ia);
  } else if (payload.immediateAction.status === "provisional" && v === "worker") {
    const ia = section("Safety screen incomplete", "siren");
    ia.classList.add("wf", "wf--data");
    ia.append(el("p", "help", "The safety questions were not answered. Declining is never treated as a \u201cno\u201d; revisit them when it feels safe to ask."));
    nodes.push(ia);
  }

  const hc = dsection("Which homeless definition applies", "book",
    /* The same hued component the record card now wears, so the summary row a
       worker scans and the card above it say the category the same way. */
    categoryLine(payload.hudCategory.value, "chip"),
    false, "Which HUD homeless category applies, and the reasoning.", undefined,
    "the homeless definition reasoning");
  rootOf(hc).classList.add("wf", "wf--facts");
  hc.append(categoryLine(payload.hudCategory.value));
  hc.append(evidenceLine("hud_category", payload));
  /* The category now carries a status of its own, and the two words that are
     not "determined" are the ones a worker has to see: "provisional" means
     conditions named in the reasoning are unverified, and "unable to
     determine" means an input this category depends on is not on the record.
     Neither is a finding about the person. */
  if (payload.hudCategory.status !== "determined") {
    hc.append(el("p", "dqflag", payload.hudCategory.status === "provisional"
      ? "Category status: provisional. The reasoning below names what still has to be verified."
      : "Category status: unable to determine. An answer this category needs was declined, not known, or not asked. That is never written down as an absence. It never cuts access. It never cuts a referral, a look at eligibility, or a place in the order."));
  }
  for (const r of payload.hudCategory.reasoning) hc.append(el("p", "help", r.statement));
  for (const n of payload.hudCategory.notes) hc.append(el("p", "warn", n));
  if (payload.hudCategory.sensitive) {
    hc.append(el("p", "help noprint", "Safety-related category: shown here only, never on any printed copy, in either view."));
    /* rootOf, not the body. The verdict CHIP lives on the drawer's <summary>,
       so hiding the body left "Which homeless definition applies: Category 4
       (safety-related)" printing on the worker's sheet with the chip beside
       it. The whole <details> element is what has to disappear from print. */
    rootOf(hc).classList.add("noprint");
  }
  if (v === "worker") nodes.push(rootOf(hc));

  /* The heading says what this drawer IS. "HUD chronic homelessness status"
     read as a verdict on a person's eligibility, which GEAR is not entitled
     to reach and has never claimed to; the precise determination label stays
     underneath, in the chip and in the arithmetic, where a worker needs it. */
  const ch = dsection("Chronic homelessness documentation screen (not an eligibility or prioritization decision)", "calendar",
    chip(label(payload.chronicity.value), DETERMINATION_CHIP, OUTPUT_MARK.chronic),
    false, "The PSH-eligibility clock, shown arithmetic, and how HUD counts documentation.", undefined,
    "the chronic homelessness arithmetic");
  rootOf(ch).classList.add("wf", "wf--facts");
  ch.append(evidenceLine("chronicity", payload));
  const a = payload.chronicity.arithmetic;
  /* "unknown" is the wrong word for a person who has a place tonight: the
     continuous-month figure is not missing from their record, it does not
     apply to them, and 24 CFR 578.3 asks for it only about a period someone is
     currently in. Saying "unknown" invited a worker to go and collect it. */
  const contLine = a.continuousMonthsFromEpisodeStart !== null
    ? String(a.continuousMonthsFromEpisodeStart)
    : isPausedEpisodeSituation(factStr("living_situation"))
      ? "does not apply, they have a place tonight"
      : "unknown";
  ch.append(el("p", "help",
    `Entered information: disabling condition ${a.disablingCondition}; ` +
    `continuous months this episode: ${contLine}; ` +
    `occasions in 3 years: ${a.occasions ?? "unknown"}; cumulative months in 3 years: ${totalMonthsFigure(payload, "unknown")}.`));
  /* .dqflag, not .fielderror. Red belongs to a control someone has to go back
     and fix; two answers that do not fit together yet are a note on the record
     for the worker reading it, and this line renders in the worker view only.
     Same words, different family. */
  for (const contra of payload.chronicity.contradictions) {
    ch.append(el("p", "dqflag", `Answers conflict: ${contra.description}`));
  }
  /* The documents to collect live in the "Documentation needed" card above;
     this drawer carries only the counting rules so nothing is said twice. */
  if (docsRules.length > 0) {
    const rules = fold("How HUD counts this documentation (the fine print)", "how HUD counts it");
    const rul = el("ul");
    for (const d of docsRules) rul.append(el("li", "", d));
    rules.append(rul);
    ch.append(rules);
  }
  ch.append(el("p", "help", "The basis right now is what the participant said. Papers from a third party, or from HMIS, raise confidence. The Documentation needed list above says which ones. A first result never replaces the papers a file has to hold."));
  /* The sentence the payload also carries as not_for_eligibility_or_prioritization.
     It is written where the determination is read, not only in a policy
     document, because the person who could misuse the result is the person
     looking at this drawer. */
  ch.append(el("p", "warn", "A GEAR result is never a reason to give someone less. It must not reduce access, a referral, an eligibility review, or prioritization. That holds when the result is missing, when it was declined, and when it is a no."));
  ch.append(el("p", "fine", `Rules version: ${payload.chronicity.rulesVersion}`));
  if (v === "worker") nodes.push(rootOf(ch));

  const sn = dsection("Support planning level", "layers",
    chip(label(payload.housingSupportNeed.value), DETERMINATION_CHIP, OUTPUT_MARK.support),
    false, "How much help they will likely need after housing, and why.", undefined,
    "the support planning detail");
  rootOf(sn).classList.add("wf", "wf--facts");
  sn.append(evidenceLine("support_planning", payload));
  const bandPlain: Record<string, string> = {
    lower: "Standard support planning is the honest starting point on these answers.",
    moderate: "This person will likely benefit from enhanced support planning after housing.",
    high: "This person will likely need substantial ongoing support to succeed after housing.",
    very_high: "This person will likely need a lot of support after housing. It has to be steady, and it has to be joined up. That is what it takes to stay housed and do well.",
    indeterminate: "Too much is missing to plan support reliably; complete the missing items first."
  };
  sn.append(el("p", "", bandPlain[payload.housingSupportNeed.value ?? ""] ?? ""));
  /* -------------------------------------------------------------------------
     THE FLOOR UNDERNEATH "INDETERMINATE" (0.36.0-pilot, IR-48).

     "Indeterminate" was read as "nothing is known", and on a third of the
     records that produce it the rules had already established a floor: in the
     2026-09-07 HMIS study, about 85,000 of about 240,000 indeterminate sessions,
     about 65,000 at moderate and about 19,000 at high. The band does not move and no rule reads this;
     what changes is that a worker is told what the answered facts reached.

     THREE THINGS THIS RENDERING HAS TO GET RIGHT, and all three are structural
     rather than editorial. The incompleteness is in the SAME SENTENCE as the
     floor. The missing items are listed underneath it, always, because a floor
     without them is a band with the incompleteness edited out. And it carries
     NO COLOUR OF ITS OWN: the drawer's cyan mark is the only accent on it, so
     it can never be read as a coloured band, which is the traffic-light
     reading the whole colour contract exists to prevent.
  ------------------------------------------------------------------------- */
  const snFloor = payload.housingSupportNeed.indeterminateFloor;
  if (snFloor) {
    const n = snFloor.missingItems.length;
    sn.append(el("p", "help",
      `At least ${label(snFloor.band).toLowerCase()}, based on what was answered. ` +
      `${n} item${n === 1 ? " is" : "s are"} missing, so this is not a final band.`));
    const floorAll = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
    const ful = el("ul");
    for (const id of snFloor.missingItems) {
      const it = floorAll.find((i) => i.id === id);
      ful.append(el("li", "", `${MISSING_LABEL[missingKindOf(id)]}: ${it ? wordingFor(it) : id}`));
    }
    sn.append(ful);
  }
  const why = fold("Explain why", "the reasons for this level");
  let snSensitiveShown = false;
  for (const r of payload.housingSupportNeed.reasoning) {
    why.append(el("p", r.sensitive ? "help noprint" : "help", r.statement));
    if (r.sensitive) snSensitiveShown = true;
  }
  if (snSensitiveShown) {
    why.append(el("p", "help noprint", "Health-history reasons are shown here only, never on the printable card. The level itself prints without them."));
  }
  sn.append(why);
  // "Information quality", with the SAME value words the card row shows. Two
  // names and two vocabularies for one field (the card said "Information
  // quality: Some missing", this drawer said "Determination quality: Limited
  // by missing information") reads as two different facts about the record.
  const snMissing = payload.housingSupportNeed.affectedByMissingItems;
  const snWho = payload.mode === "proxy_administered" ? "them" : "you";
  sn.append(el("p", "help", `Information quality: ${label(payload.completeness.level)}.` +
    (snMissing.length > 0
      ? ` ${missingBreakdownLine(snMissing)}. Missing items reduce confidence; nothing missing is counted against ${snWho}.${declineReassurance(snMissing, snWho)}` : "")));
  if (v === "worker") nodes.push(rootOf(sn));

  /* THE COUNT MOVED INTO THE ACTION LABEL (v0.80.0). It used to be a bare
     "3 options" chip, which is exactly the trigger the owner could not tell
     was a trigger. The number is still there, and now it is inside a sentence
     that says what pressing this does. */
  const dsN = payload.interventionDiscussion.options.length;
  const ds = dsection("Disposition: options to discuss with an access point", "chat",
    null, false,
    "What to raise with the person, with reasons and open eligibility questions.", undefined,
    `the ${dsN} option${dsN === 1 ? "" : "s"} to discuss`);
  rootOf(ds).classList.add("wf", "wf--plan");
  for (const o of payload.interventionDiscussion.options) {
    const row = el("div", "opt");
    /* The community's own name for the type, when its configuration gives one.
       HUD's name follows in brackets, because the rules, the trace and every
       other community's record are written in HUD's vocabulary and a worker
       comparing two deployments needs the join. */
    const oName = o.localName ? `${o.localName} (${label(o.projectType)})` : label(o.projectType);
    /* ONE SHAPE PER INTERVENTION TYPE, and no hue (v0.80.0). Intervention
       types are nominal, so telling them apart at a glance is fair, but seven
       is past the published maximum for a categorical colour palette and
       there are not seven colour-blind-safe hues left once GEAR's four status
       families are spoken for. Shape is the other categorical channel, and it
       is the one Okabe and Ito name second after colour. The full name is
       always beside the mark. See docs/VISUAL_ENCODING_RESEARCH.md section 4. */
    const oh = el("h3", "ivrow");
    const ivMark = INTERVENTION_MARKS[o.projectType];
    if (ivMark) oh.append(uiconEl(ivMark));
    oh.append(document.createTextNode(oName));
    row.append(oh, chip(label(o.disposition), o.disposition === "discuss_first" ? "info" : "neutral"));
    if (o.localNote) row.append(el("p", "help", o.localNote));
    for (const r of o.reasons) row.append(el("p", "help", r.statement));
    // Next action: the same checkable pattern as the action plan. The open
    // eligibility questions ARE the next actions, so they are not also printed
    // as a separate "still to resolve" sentence in the same row.
    const nextActs = [...o.unresolvedEligibility];
    if (o.disposition === "discuss_first") nextActs.push(`Add to the ${label(o.projectType)} discussion list`);
    if (nextActs.length > 0) {
      row.append(el("p", "ordergroup", "Next action"));
      const nul = el("ul", "orders");
      for (const t of nextActs.slice(0, 3)) {
        const li = el("li");
        const lab3 = el("label");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        lab3.append(cb, el("span", "ordertext", t));
        li.append(lab3);
        nul.append(li);
      }
      row.append(nul);
    }
    ds.append(row);
  }
  // The ONE full availability/policy disclaimer on the page. The action plan
  // and the card's next steps point here instead of repeating it.
  ds.append(el("p", "help", "These are starting points for a talk, never placements or denials. GEAR cannot see local openings. What is open is a local matter and changes daily. Your CoC's written policy governs prioritization."));
  /* -------------------------------------------------------------------------
     ONE QUIET LINE FOR WHAT THIS COMMUNITY DOES NOT RUN (v0.76.0, owner ruling
     2026-09-07: "why recommend shelter if the community doesn't have it?").

     A type the community does not offer is not on the list above, which is the
     point: naming it is a conversation a worker cannot have. Leaving it at
     that would make the list look complete when it is not, so the count is
     said out loud and the settings that produced it are one link away. The
     reasoning trace carries the full sentence, per type, with the reason.
  ------------------------------------------------------------------------- */
  const hidden = payload.interventionDiscussion.suppressed;
  if (hidden.length > 0) {
    const hp = el("p", "help");
    hp.append(document.createTextNode(
      `This community's configuration hides ${hidden.length} intervention type${hidden.length === 1 ? "" : "s"}. `));
    const hl = el("a", "", "See this community's settings") as HTMLAnchorElement;
    hl.href = "/about#community-settings";
    hp.append(hl);
    hp.append(document.createTextNode(". The audit trail below names each one and why."));
    ds.append(hp);
  }
  if (v === "worker") nodes.push(rootOf(ds));

  if (payload.softSupports.length > 0) {
    const ssN = payload.softSupports.length;
    const ss = dsection("Offers worth making", "gift",
      null, false,
      "What is worth offering alongside housing, and why each one.", undefined,
      `the ${ssN} offer${ssN === 1 ? "" : "s"} worth making`);
    rootOf(ss).classList.add("wf", "wf--plan");
    ss.append(el("p", "warn", "Never requirements. Housing does not wait for any of these, and none is a condition of anything. They are leads for what this specific person might welcome."));
    /* An offer that names a health event is a disclosure in its own words, so
       it is drawn exactly like a sensitive reasoning line: on the screen for
       the worker, off every printed copy (IR-56). The engine sets the flag;
       nothing here decides what counts. */
    let ssSensitiveShown = false;
    for (const s of payload.softSupports) {
      const row = el("div", s.sensitive === true ? "opt noprint" : "opt");
      row.append(el("h3", "", s.suggestion), el("p", "help", s.why));
      if (s.sensitive === true) ssSensitiveShown = true;
      ss.append(row);
    }
    if (ssSensitiveShown) {
      ss.append(el("p", "help noprint", "One or more offers above name a health event that was reported. They are shown here and left off every printed copy. They leave the downloaded record too, unless the box below is ticked. The list on paper is shorter than this one for that reason."));
    }
    if (v === "worker") nodes.push(rootOf(ss));
  }

  const ra = dsection("Suggested reassessment", "clock",
    chip(`by ${payload.reassessment.staleAfter}`, "neutral"), false,
    "When to redo this, and what should trigger it sooner.", undefined,
    "the reassessment detail");
  rootOf(ra).classList.add("wf", "wf--plan");
  ra.append(el("p", "", `This assessment reflects ${buildInput().asOf}. Suggested reassessment by ${payload.reassessment.staleAfter} (a ${payload.reassessment.intervalDays}-day suggestion for this level of need). Your CoC's reassessment policy governs; HUD requires no schedule.`));
  if (payload.reassessment.triggers.length > 0) {
    ra.append(el("h3", "", "Reassess sooner if"));
    const rl = el("ul");
    for (const t of payload.reassessment.triggers) rl.append(el("li", "", t.statement));
    ra.append(rl);
  }
  if (v === "worker") nodes.push(rootOf(ra));

  const tr = dsection(`Audit trail (${payload.reasoningTrace.length} rules fired)`, "list",
    undefined, false,
    "For appeals, QA, and governance: every rule that fired, tied to its published text.", undefined,
    `the ${payload.reasoningTrace.length} rules that fired`);
  rootOf(tr).classList.add("wf", "wf--facts");
  tr.append(el("p", "help", "Every step tied to a published rule."));
  const tl = el("ol");
  const famRank = (id: string) =>
    id.startsWith("IA") ? 0 : id.startsWith("SN") ? 1 : id.startsWith("HC") ? 2 :
    id.startsWith("CH") ? 3 : id.startsWith("ID") ? 4 : id.startsWith("SS") ? 5 :
    id.startsWith("RA") ? 6 : 7;
  const sorted = [...payload.reasoningTrace].sort((a, b) => famRank(a.ruleId) - famRank(b.ruleId));
  /* A trace entry carries its own sensitivity, from the RuleRef the engine
     wrote it on. The safety rules (IA-R2 and the HC-R3 family) name what
     someone disclosed, and a printed audit trail is a printed disclosure:
     they stay on the screen, in both views, exactly like the section above. */
  let traceSensitiveShown = false;
  for (const t of sorted) {
    tl.append(el("li", t.sensitive === true ? "noprint" : "", `[${t.ruleId}] ${t.statement}`));
    if (t.sensitive === true) traceSensitiveShown = true;
  }
  tr.append(tl);
  if (traceSensitiveShown) {
    tr.append(el("p", "help noprint", "One or more steps above are safety-related. They are shown here and are left off every printed copy. The numbered list on paper is shorter than the one on screen for that reason."));
  }
  tr.append(el("p", "help", "Ordered by impact for reading; the downloadable record keeps the exact computation order."));
  tr.append(el("p", "help", `Instrument ${payload.instrumentVersion} · chronicity rules ${payload.chronicityRulesVersion} · ${MODE_LABELS[payload.mode]} · ${buildInput().asOf}`));
  if (v === "worker") nodes.push(rootOf(tr));

  /* ONE CARD FOR DISAGREEMENT, in both views and in every mode. It replaced
     three (the judgment box, the "would you have decided differently" flag
     card, and this appeals pointer, which explained the other two in prose and
     got their gating wrong twice). See buildDisagreementCard. */
  nodes.push(buildDisagreementCard(v, hasAssessor));

  /* ONE CARD, TWO FIELDS, ONE PRIVACY PARAGRAPH (v0.73.0, flag 202).
     The optional name and the optional message were two cards, each with its
     own heading, its own button and its own paragraph saying the same thing
     about what happens to what you type. Two cards for two text boxes with
     one contract between them is furniture, not structure. They are one card
     now: both fields, one button that records both, and the privacy sentence
     said once. Nothing about the contract changed. Both are still typed here,
     held in memory, printed, never stored, never transmitted, and never in the
     downloaded record. Both are still offered in both views, because both
     audiences lost something without them: the person could not see the page
     was theirs, and the worker could not tie it to a household. */
  if (!isSample) {
    const onPage = el("div", "card noprint");
    onPage.append(heading("h2", "person", v === "client"
      ? t("Add your name or a message")
      : "Add a name or a message"));

    const nameLab = el("label", "flabel");
    nameLab.setAttribute("for", "rec-name");
    nameLab.textContent = v === "client" ? t("Your name") : "Name or local reference";
    const idInput = document.createElement("input");
    idInput.id = "rec-name";
    idInput.type = "text";
    idInput.maxLength = 60;
    idInput.className = "notebox";
    idInput.value = recordLabel;
    idInput.placeholder = v === "client"
      ? t("A first name, or anything you would recognize")
      : "First name, initials, or your local reference";
    onPage.append(nameLab, idInput);

    const noteLab = el("label", "flabel");
    noteLab.setAttribute("for", "rec-note");
    noteLab.textContent = v === "client"
      ? t("Anything you want the housing help office to know?")
      : "Anything the person wants the next worker to know?";
    const ta = document.createElement("textarea");
    ta.id = "rec-note";
    ta.maxLength = 500;
    ta.rows = 3;
    ta.className = "notebox";
    ta.value = noteForWorker;
    onPage.append(noteLab, ta);

    /* ONE button for both fields. Two buttons that each said "Add to the
       printed page" made a reader work out which box the one they had just
       filled in belonged to. */
    onPage.append(button(recordLabel || noteForWorker
      ? t("Update the printed page")
      : t("Add to the printed page"), "secondary", () => {
      recordLabel = idInput.value.trim();
      noteForWorker = ta.value.trim();
      showResults();
    }));

    onPage.append(el("p", "help", v === "client"
      ? t("Both are optional. They go on this page and on the printed copy. That way you, and anyone helping you, can see the page is yours. Nothing you type is scored. It stays in this browser tab. It is never saved, never sent, and never in the downloaded record. It is gone when you close the page.")
      : "Both are optional. Use whatever ties this page to the right household: a first name, initials, or your own local reference. They appear on the card and on the printed copy. Nothing typed here is scored. It stays in this browser tab. It is never saved, never sent, never in the downloaded record, and gone when the page is closed."));
    nodes.push(onPage);
  }

  // The other centred group: this card is nothing but controls, so the whole
  // card centres as a unit. Every other card on the page flows left.
  const actions = el("div", "card cgroup noprint");
  const printBtn = button(t("Print or save as PDF"), "primary", () => window.print());
  printBtn.prepend(icon("print"));
  /* -------------------------------------------------------------------------
     THE DOWNLOAD IS AN ARTIFACT THAT LEAVES, so the safety fields are OPT IN.

     The JSON is the one thing on this page that travels: into a file, an
     email, an HMIS import, a shared drive. Until 2026-09-04 it carried the
     Category 4 determination, the safety reasoning and the survivor's
     advocate preference to all of those places with no decision made about
     it, which is the same VAWA exposure the printed page had, on a surface
     that copies more easily. It is not withheld from the worker: the checkbox
     is right here, it is labelled in plain words, and a worker who has a
     reason to include the safety fields ticks it and gets them.

     Default OFF, and off means REMOVED rather than blanked: a key whose
     absence is visible is a key somebody asks about. What replaces it says
     what was left out and how to get it. ------------------------------- */
  const sensitiveOptIn = document.createElement("input");
  sensitiveOptIn.type = "checkbox";
  sensitiveOptIn.id = "dl-sensitive";
  sensitiveOptIn.checked = includeStaffFieldsInOutput;
  const sensitiveLab = el("label", "dlopt");
  sensitiveLab.setAttribute("for", "dl-sensitive");
  sensitiveLab.append(sensitiveOptIn, el("span", "", t("Include sensitive and staff-only fields when this page is printed and in the download. Off by default.")));
  /* The one control, applied to the printed page as well as to the file. The
     class is toggled in place rather than re-rendering: a redraw here would
     take the box out from under the pointer that had just ticked it. */
  sensitiveOptIn.addEventListener("change", () => {
    includeStaffFieldsInOutput = sensitiveOptIn.checked;
    root.querySelector(`#${FACTS_CARD_ID}`)?.classList.toggle("noprint", !includeStaffFieldsInOutput);
  });
  const dlBtn = button(t("Download record (JSON)"), "secondary", () => {
      const includeSensitive = sensitiveOptIn.checked;
      const record = {
        artifact: "GEAR unsigned assessment record",
        notice: "GEAR is not approved or endorsed by HUD. It is a free housing assessment in public beta. Each community decides how to use it. Unsigned self-generated record. Raw answers are not included. A valid record proves nothing about accuracy; documentation rules still apply. A GEAR result is never a reason to give someone less. It must not reduce access, a referral, an eligibility review, or prioritization. That holds when the result is missing, when it was declined, and when it is a no. GEAR is offered as is. It comes with no warranty of any kind and no promise of support. The full notice: " + `${location.origin || "https://housingtriage.org"}/governance#as-is`,
        sensitiveSafetyFieldsIncluded: includeSensitive,
        /* PRESENTATION, RECORDED ONCE. Beside the sensitive-fields tick
           because it is the same kind of fact: a decision somebody made about
           how this session was DISPLAYED. It is deliberately outside `payload`
           and deliberately not per answer: the payload is the deterministic
           result of the answers and the versions, it is byte-identical for
           identical inputs, and a presentation flag inside it would make that
           claim false the day somebody pressed a button. */
        easyReadUsed,
        payload: includeSensitive ? payload : redactSensitive(payload)
      };
      const blob = new Blob([JSON.stringify(record, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `heat-record-${buildInput().asOf}.json`;
      // Saving the record is not leaving the page, so the browser does not ask.
      leaveQuietUntil = Date.now() + 2000;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  dlBtn.prepend(icon("download"));
  /* A sample belongs to nobody, so its button starts an assessment rather than
     erasing one, and it is not asked to confirm anything. */
  const startBtn = isSample
    ? button(startAssessmentLabel(), "secondary", () => { showIntro(); })
    : startOverButton("secondary");
  if (isSample) startBtn.prepend(icon("steps"));
  /* Its own card, left-aligned like every other card that carries prose. The
     actions card below is .cgroup, which centres as a unit and is documented
     in heat.css as carrying no prose; a paragraph inside it would re-create
     the two-rails defect tools/alignment-audit.mjs exists to catch. */
  const dlOptCard = el("div", "card noprint");
  dlOptCard.append(sensitiveLab);
  dlOptCard.append(el("p", "help", t("Sensitive means anything the engines marked as showing safety or health history. That is the HUD Category 4 determination and the safety routing steps. It also covers the health events behind the support level, and the offers that name one. It does not cover emergency room visits, the disability answer, or a need for daily help. Those print and download with the box off. It is all on this screen either way. A downloaded file travels further than a screen does.")));
  /* Says what the same tick does to PAPER. Written as its own sentence rather
     than folded into the one above, because the paragraph above is about what
     "sensitive" means and this is about which artifact the box governs. */
  dlOptCard.append(el("p", "help", t("The same tick governs the printed page. With it off, the facts card and the count of documents still to collect stay on screen and off paper. A printed sheet is handed across a desk and left on it.")));
  nodes.push(dlOptCard);
  actions.append(
    printBtn,
    dlBtn,
    ...(isSample ? [] : [button(t("Change an answer (nothing is erased)"), "secondary", () => { showReview(); })]),
    startBtn,
    flagLine()
  );
  nodes.push(actions);
  const resultAsk = startOverConfirmCard({ fromBack: false, hasPage: true });
  if (resultAsk) nodes.push(resultAsk);

  /* The sample banner keeps the h1; everything under it moves down a level. */
  if (isSample) {
    for (const n of nodes) {
      if (n.classList.contains("samplebanner")) continue;
      demoteHeadings(n);
    }
  }
  setScreen(
    isSample && samplePersona ? `Sample: ${samplePersona.name.toLowerCase()}` : t("Assessment summary"),
    false, isSample ? "sample" : "results", ...nodes);
  focusConfirmOrHeading();
  announceScreen(confirmAnnouncement() ?? (isSample
    ? "Sample result. Nothing here is about you."
    : v === "client" ? t("Your results are ready.") : "The case manager view of the result is ready."));
}

/* ---------------- quick exit (safety affordance) ----------------
   Standard practice on sites used by people leaving unsafe situations: one
   press leaves for a neutral site and replaces this page in history. Answers
   live only in memory, so leaving erases them. Escape twice also works. */
const NEUTRAL_PAGE = "https://www.google.com/search?q=weather";
const leaveForNeutralPage = (): void => { location.replace(NEUTRAL_PAGE); };
/* WHAT ONE PRESS DOES, IN ORDER (v0.105.4).
   1. Nothing asks. The leave question is switched off before anything else.
   2. The answers and the screen are erased here and now, so nothing of the
      session is left even if a browser keeps this page in its memory.
   3. The tab steps back out of this assessment's own history entries, and
      only then swaps the page for the neutral one. Swapping the entry it was
      on would leave the earlier steps behind it, one Back press away. The
      step back takes a few milliseconds; if a browser never reports it, the
      timer leaves anyway. */
const quickExit = () => {
  leavingNow = true;
  syncLeaveGuard();
  answers.clear();
  root.replaceChildren();
  const behind = navPos;
  navPos = 0;
  if (behind > 0) {
    try {
      history.go(-behind);
      window.setTimeout(leaveForNeutralPage, 300);
      return;
    } catch { /* leave from here */ }
  }
  leaveForNeutralPage();
};
const qx = document.createElement("button");
qx.type = "button";
qx.className = "quickexit noprint";
const qxLabel = document.createTextNode("");
qx.append(icon("exit"), qxLabel);
/* The one control on the page that has to work in the reader's language even
   when nothing else has been drawn yet. It is built once, at module load, so
   its words are written by a function the language switch calls again rather
   than by a t() frozen into the construction (i18n.ts, on why a const table
   cannot hold t()). Converted from title= on 2026-08-28 (one tooltip system):
   a press on this button must always leave the site, so the panel shows on
   hover and on keyboard focus only, and the aria-label carries the sentence. */
function labelQuickExit(): void {
  /* The shortcut is in the accessible name, not only in the panel: the panel
     is a description a reader hears when the button is focused, and someone
     who needs this control is not browsing the page furniture. */
  /* The accessible name OPENS with the visible words (WCAG 2.5.3 Label in
     Name): a person using voice control says what they can see, and until
     2026-09-03 this button's visible "Leave quickly" appeared nowhere in the
     name a speech engine was matching against. */
  qx.setAttribute("aria-label", t("Leave quickly") + ". " +
    t("Leaves this site and erases all answers.") + " " +
    t("Pressing Escape twice does the same."));
  qxLabel.textContent = t("Leave quickly");
  qx.setAttribute("data-tip", t("Leaves for a neutral page and erases all answers. Pressing Escape twice also works."));
}
labelQuickExit();
relabelQuickExit = labelQuickExit;
qx.addEventListener("click", quickExit);
document.body.append(qx);
let lastEsc = 0;
/* CAPTURE, ON window, WHICH IS EARLIER THAN EVERY OTHER HANDLER ON THE PAGE.

   Two Escapes inside a second leave the site and erase everything, which is
   the standard affordance for a tool people use while leaving an unsafe
   situation. It is also a keystroke a screen-reader user presses constantly:
   Escape is how NVDA and JAWS leave forms mode, and it is how this site's own
   definitions and feedback dialog are dismissed. Dismissing a definition and
   then dismissing a dialog is two Escapes inside a second, and it used to
   count. So an Escape that had something to close does not count: the counter
   resets instead of advancing. The affordance is unchanged on a page with
   nothing open, which is the situation it was written for.

   window + capture is what makes the check possible at all. glossary.js
   listens in capture on document and removes the panel before a bubble
   handler could ever see that it had been there; capture reaches window
   first. */
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const dismissable = document.getElementById("heattip")
    || document.querySelector(".gd-flag-wrap:not([hidden])")
    || (exampleOn ? docEl : null);
  if (dismissable) { lastEsc = 0; return; }
  /* A confirmation is the third thing an Escape can have to close, and it is
     the only one this file closes itself: the tip and the feedback dialog own
     their own handlers. Same rule as the other two, for the same reason, an
     Escape that had something to close does not count toward the quick exit. */
  if (escapeConfirm()) { lastEsc = 0; return; }
  const now = Date.now();
  if (now - lastEsc < 1000) quickExit();
  lastEsc = now;
}, true);

/* Printed records must be complete: open every drawer AND every nested fold before printing. */
window.addEventListener("beforeprint", () => {
  document.querySelectorAll("details").forEach((d) => { (d as HTMLDetailsElement).open = true; });
});

/* ---------------- boot ----------------
   Any "#sample" hash opens a persona directly: "#sample=<id>" the one it
   names, bare "#sample" or an unknown id the long-term example, never a dead
   link and never a menu. showSample rewrites the hash to the persona it
   settled on. The listener keeps a hand-edited or shared hash working;
   replaceState (the only way this app rewrites the hash) never fires
   hashchange, so there is no loop. */
function routeSampleHash(): boolean {
  if (!location.hash.startsWith("#sample")) return false;
  showSample(personaFromHash());
  return true;
}
window.addEventListener("hashchange", () => { routeSampleHash(); });

/* The browser's Back and Forward buttons, and a swipe on a phone (see LEAVING
   BY ACCIDENT, above setScreen). An entry this tool did not make, such as the
   one the "Skip to main content" link adds, is left alone. */
window.addEventListener("popstate", (e) => {
  if (leavingNow) { leaveForNeutralPage(); return; }
  const mark = navMarkOf(e.state);
  if (mark === null) return;
  navPos = mark.pos;
  if (isSample) return;
  const step = mark.boot === NAV_BOOT ? navSteps.get(mark.id) : undefined;
  if (step) navRestore(step); else navBeforeStart();
});
/* A phone number or a text message link is not leaving the page. */
document.addEventListener("click", (e) => {
  const target = e.target instanceof Element ? e.target.closest("a[href]") : null;
  if (target && /^(tel|sms|mailto):/i.test(target.getAttribute("href") ?? "")) {
    leaveQuietUntil = Date.now() + 2000;
  }
}, true);
/* A browser can bring a page back from its memory exactly as it was left.
   After Leave quickly there is nothing to bring back: the answers and the
   screen were erased before the page went, and this starts it clean. */
window.addEventListener("pageshow", (e) => {
  if (e.persisted && leavingNow) {
    leavingNow = false;
    showIntro();
  }
});

/* The header language control (apps/web/prefs.js) writes the preference and
   fires this event. The assessment redraws the screen the person is on, with
   their answers untouched: someone who reaches question 14 and only then finds
   the control must not lose thirteen answers for using it. */
window.addEventListener("heat:langchange", (e) => {
  const detail = (e as CustomEvent<{ lang?: unknown }>).detail;
  applyLang(routeLang(isLang(detail?.lang) ? detail.lang : readStoredLang()), true);
});

/* ---------------------------------------------------------------------------
   THE SWITCH SAYS WHY, IN BOTH LANGUAGES.

   Not hidden and not removed: a control that vanishes on one page of eight
   teaches a reader that the site is broken, and a reader who came here in
   Spanish is the one person who must not be left guessing. The Spanish button
   is disabled and carries a note that names the reason and the condition, and
   the note is written twice, once in each language, because a note explaining
   why Spanish is unavailable is worthless in English only.

   Both sentences are literals here rather than keys. A bilingual note has no
   "current language" to look up: both halves are always on the page, and each
   half carries its own lang attribute so a screen reader pronounces each one
   the way it is written. Nothing here is drawn on a deployment that offers
   Spanish, so the public beta's DOM is byte-for-byte what it was.
--------------------------------------------------------------------------- */
function noteSpanishHeldForAssessment(): void {
  if (assessmentSpanishOffered) return;
  const seg = document.getElementById("langSeg");
  if (!seg) return;
  const es = seg.querySelector<HTMLInputElement>('input[value="es"]');
  const en = seg.querySelector<HTMLInputElement>('input[value="en"]');
  if (es) {
    es.disabled = true;
    es.checked = false;
    es.setAttribute("aria-describedby", "lang-held");
  }
  if (en) en.checked = true;
  const note = el("p", "help langheld");
  note.id = "lang-held";
  const enLine = el("span", "", "Spanish is not offered for the assessment here yet. It opens once an independent review is done. The rest of this site stays in both languages.");
  enLine.setAttribute("lang", "en");
  const esLine = el("span", "", "El español todavía no se ofrece para la evaluación aquí. Se abrirá cuando termine una revisión independiente. El resto de este sitio sigue en los dos idiomas.");
  esLine.setAttribute("lang", "es");
  note.append(enLine, document.createTextNode(" "), esLine);
  seg.parentElement?.append(note);
}
noteSpanishHeldForAssessment();
easyReadOn = readStoredEasyRead();
applyLang(routeLang(readStoredLang()), false);

if (!routeSampleHash()) showIntro();
