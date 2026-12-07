/**
 * HEAT Standard: output schemas.
 * Four constructs, never collapsed (CONSTRUCT_MAP.md §1).
 * No numeric priority value exists anywhere (spec v4 §7.5).
 */

/* ---------------------------------------------------------------------------
   THE FOURTH STATUS: NO DETERMINATION WAS MADE, BECAUSE OF WHO ANSWERED.

   "determined", "provisional" and "unable_to_determine" are all statements
   about the RECORD: what was entered, and how far it got. "not_determined_proxy"
   is a statement about the SESSION, and it is a different kind of fact, which
   is why it is a status rather than a value.

   A proxy session is one where a helper answers and the person is not there.
   HEAT does not determine anything from one. The reasons are written out with
   their citations in docs/PROXY_MODE_POLICY.md; the short form is that
   24 CFR 576.500(e)(5) wants the individual's own oral statement, HMIS FY2026
   element 4.19 records an assessment as being about the head of household with
   an assessment type that has no proxy row, and CPD-17-01 II.B.11 and
   II.B.12(b) give a right to refuse and a right to control disclosure that
   nobody can exercise on somebody else's behalf. So a proxy session is
   PREPARATION: it collects, it lists what documentation the file will need,
   and it names what is still open. It concludes nothing.

   The value that would have been computed is not carried anywhere. It is not
   hidden behind a flag a consumer could turn off, and it is not written into
   a comment field: the engines run, and the four determination values are
   replaced with null before the payload is assembled. A null cannot be read
   as a finding by accident.
--------------------------------------------------------------------------- */
export type DeterminationStatus =
  | "determined"
  | "provisional"
  | "unable_to_determine"
  | "not_determined_proxy";

/** True for the one status that means "no determination exists here". Every
    surface that renders a determination reads this rather than testing the
    string, so there is one place to change if a second such status ever
    exists. */
export function isSuppressedStatus(s: DeterminationStatus): boolean {
  return s === "not_determined_proxy";
}

/** Every conclusion resolves to a rule and its source items. */
export interface RuleRef {
  ruleId: string;
  itemIds: string[];
  statement: string;
  /** True when the statement reveals sensitive history (e.g. suicide attempt,
      overdose). UI must keep such statements off the printable card. */
  sensitive?: boolean | undefined;
}

export interface ImmediateActionResult {
  construct: "immediate_action";
  status: DeterminationStatus;
  value: "emergency_response_now" | "urgent_same_day" | "no_immediate_emergency_identified";
  affectedByMissingItems: string[];
  reasoning: RuleRef[];
}

/* ---------------------------------------------------------------------------
   WHETHER A SHORT FACILITY STAY WAS COUNTED, SAID OUT LOUD.

   24 CFR 578.3 "chronically homeless" (1)(ii) says that stays in institutional
   care facilities "for fewer than 90 days" are INCLUDED in the 12-month total
   when the person was living on the street, in a safe haven or in an emergency
   shelter immediately before entering. That is arithmetic a record has to show
   its work on, because one set of answers produces two different totals
   depending on whether the clause was applied, and a reader who cannot tell
   which one they are looking at cannot check either.

     included        A qualifying stay was found and its months were added.
     excluded        A stay was found and the regulation excludes it (90 days
                     or more, or the person entered from a housed situation).
     unavailable     The person is in a facility and the record does not carry
                     enough about the stay to apply the clause either way. The
                     determination never quietly proceeds on the lower figure
                     when the difference could change it; it returns unable to
                     determine and names what is missing.
     not_applicable  There is no current facility stay to consider.
--------------------------------------------------------------------------- */
export type InstitutionalTimeStatus = "included" | "excluded" | "unavailable" | "not_applicable";

export interface ChronicityArithmetic {
  disablingCondition: "yes" | "no" | "missing";
  continuousMonthsFromEpisodeStart: number | null;
  occasions: number | null;
  /** The 3-year total AS ENTERED, before any institutional credit. Read it
      with cumulativeMonthsBound: on "at_least" this number is the FLOOR of an
      interval and every surface that renders it says so. */
  cumulativeMonths: number | null;
  /* -------------------------------------------------------------------------
     WHETHER THE 3-YEAR TOTAL IS A POINT OR A FLOOR (0.36.0-pilot, IR-46).

     A record can hold "more than 12 months" and nothing finer: 3.917 Field 5
     code 113 is an interval of 13 to 36, and a person who has been outside for
     years can honestly say "more than a year" and no number at all. Both reach
     the engines as the bottom of the interval, because the bottom is the only
     figure either of them actually establishes.

     A consumer that reads cumulativeMonths and not this field reads the floor,
     which is the safe reading for every rule. A consumer that DISPLAYS the
     number has to read this field, and the presentation requirement is not a
     preference: a bounded record may never be rendered as a claim that the
     person said thirteen, on any screen, in any print view, or in the
     downloaded record. docs/CHRONICITY_RULES.md, CH-R1d.
  ------------------------------------------------------------------------- */
  cumulativeMonthsBound: "exact" | "at_least";
  /** Whether 578.3(1)(ii) institutional time was added, and why not if not. */
  institutionalTime: InstitutionalTimeStatus;
  /** Months of qualifying institutional time added, or null when none were. */
  institutionalMonthsCounted: number | null;
  /** The 3-year total the pathway rules actually read: the entered figure plus
      any qualifying institutional months, capped at the 36-month window. Equal
      to cumulativeMonths whenever institutionalTime is not "included". */
  cumulativeMonthsForPathway: number | null;
  pathway: "continuous_12_months" | "episodic_4_in_3yr_12mo" | "none" | "indeterminate";
}

export interface Contradiction {
  itemIds: string[];
  description: string;
  resolution: "reconcile_in_session" | "documentation_follow_up";
}

export type ChronicityValue =
  | "meets_on_entered_information"
  | "likely_meets_documentation_incomplete"
  | "does_not_currently_appear_to_meet"
  | "unable_to_determine";

export interface ChronicityResult {
  construct: "chronicity";
  status: DeterminationStatus;
  /** null when, and only when, status is "not_determined_proxy". The
      documentation checklist, the arithmetic and the reasoning survive
      suppression on purpose: a preparation session exists to produce exactly
      those, and none of them is a conclusion about the person. */
  value: ChronicityValue | null;
  rulesVersion: string;
  arithmetic: ChronicityArithmetic;
  contradictions: Contradiction[];
  documentationChecklist: string[];
  affectedByMissingItems: string[];
  reasoning: RuleRef[];
  /* -------------------------------------------------------------------------
     THE FLAG THAT SAYS WHAT THIS FIELD IS NOT FOR, IN THE PAYLOAD.

     HEAT screens for the DOCUMENTATION a chronic-homelessness file has to
     hold. It is not an eligibility decision and it is not a prioritization
     decision, and a machine reader has no way to learn that from a value
     called "does_not_currently_appear_to_meet". Stated in prose on every
     surface since the beginning, and stated in the data only from here: a
     downstream system that ingests this payload gets the boundary with the
     value rather than in a document nobody imported.

     Always true. It is a constant on purpose: a field that could be false
     would be a field somebody could turn off. -------------------------- */
  not_for_eligibility_or_prioritization: true;
}

export type SupportNeedValue = "lower" | "moderate" | "high" | "very_high" | "indeterminate";

/* ---------------------------------------------------------------------------
   THE FLOOR UNDERNEATH "INDETERMINATE" (0.36.0-pilot, IR-48).

   SN-R10 returns `indeterminate` when four or more contributing items are
   missing, and the word is honest: the band is not stable enough to be a
   determination. What the word hides is that the rules which DID fire had
   often already established something. In the 2026-09-07 HMIS retrospective,
   about 240,000 of about 300,000 sessions came back indeterminate and about 85,000
   of them had a floor sitting underneath it, about 65,000 at moderate and about
   19,000 at high. A worker
   reading "indeterminate" was told nothing about a record that supported a
   real statement.

   So the result may carry the floor, and the four rules that keep it from
   becoming a band by the back door are all structural rather than editorial:

     1. `value` is still "indeterminate" and `status` is still
        unable_to_determine. Nothing about the determination moves.
     2. NO RULE READS THIS KEY. Not the discussion set, not reassessment, not
        the flags, not the facts object. It is written last and read by display
        only, and guards.test.ts holds that.
     3. The floor NEVER travels without `missingItems`. A floor on its own is a
        band with the incompleteness edited out, so the two are one object and
        every surface prints them in one sentence.
     4. It exists only when a rule actually fired. An empty record has no floor
        and gets no key, because "at least lower" is not a statement about
        anybody.
--------------------------------------------------------------------------- */
export interface SupportNeedFloor {
  /** The band the answered facts alone already reached. Never
      "indeterminate": that is the value this sits beside, not a floor. */
  band: Exclude<SupportNeedValue, "indeterminate">;
  /** The contributing items that are absent. Present, non-empty, and printed
      in the same breath as the band, always. */
  missingItems: string[];
}

export interface SupportNeedResult {
  construct: "housing_support_need";
  status: DeterminationStatus;
  /** null when, and only when, status is "not_determined_proxy". */
  value: SupportNeedValue | null;
  affectedByMissingItems: string[];
  reasoning: RuleRef[];
  /** Non-determinative. Present only when value is "indeterminate" and an
      elevating rule had already fired. See the block comment above. */
  indeterminateFloor?: SupportNeedFloor | undefined;
}

export type ProjectType =
  | "psh"
  | "rrh"
  | "th"
  | "emergency_shelter"
  | "safe_haven"
  | "prevention_diversion"
  | "street_outreach";

export interface InterventionOption {
  projectType: ProjectType;
  disposition: "discuss_first" | "consider" | "insufficient_information";
  reasons: RuleRef[];
  unresolvedEligibility: string[];
  cautions: string[];
  /** The community's own name for this type, from its configuration. Display
      only: every rule above reads projectType and nothing else. */
  localName?: string | undefined;
  /** The community's one-line note for this type. Display only. */
  localNote?: string | undefined;
}

export interface SuppressedOption {
  projectType: ProjectType;
  /** Says WHY, always. A type a community does not run is left off the list
      of things to discuss and recorded here instead, so the record still shows
      what the fitting option would have been and a community can count how
      often it was one it does not offer. A silent omission destroys that
      count; this is the whole reason suppression is a list rather than a
      filter. The community's own name for the type, when it has one, is in
      the reason text. */
  reason: string; // documented suppression (spec v4 §12)
}

export interface DiscussionSetResult {
  construct: "intervention_discussion";
  /** "not_determined_proxy" empties BOTH lists. A discussion set is a set of
      housing options to raise with a person, and raising them with somebody
      else is the thing a proxy session must not do. */
  status: DeterminationStatus;
  options: InterventionOption[];
  suppressed: SuppressedOption[];
}

/** HUD homeless-definition category determination (24 CFR 576.2). */
export type HudCategoryValue =
  | "category_1_literal"
  | "possible_category_2_imminent"
  | "category_4_safety"
  | "not_hud_homeless"
  | "unable_to_determine";

export interface HudCategoryResult {
  /* -------------------------------------------------------------------------
     A CATEGORY HAS A STATUS, LIKE EVERY OTHER DETERMINATION HERE.

     Until this field existed the HUD-category engine had exactly one output
     word for two different situations: "not_hud_homeless" meant both "the
     inputs are in and none of the four paragraphs applies" and "an input this
     category depends on was declined, unknown, or never asked". The second is
     not a determination at all, and printing it as one turns a person's
     silence into a finding against them. Declining is never scored as absence
     (CPD-17-01 participant autonomy); a missing input yields
     unable_to_determine, or provisional where everything else is established,
     and the statement names the input that is missing. ------------------- */
  status: DeterminationStatus;
  /** null when, and only when, status is "not_determined_proxy". The
      reasoning and the notes are emptied with it, which is stricter than the
      other three constructs and deliberately so: this is the field that can
      carry Category 4, and 34 U.S.C. 12291(b)(2) with 24 CFR 578.103(b) means
      a survivor's safety status is never established through a third party.
      See docs/PROXY_MODE_POLICY.md. */
  value: HudCategoryValue | null;
  /** true when displaying the value would reveal DV status: details view only, never the printable card. */
  sensitive: boolean;
  rulesVersion: string;
  notes: string[];
  reasoning: RuleRef[];
}

/** Reassessment guidance: clinical return-precautions pattern, deterministic.
    Interval follows the band (higher need, shorter clock); triggers are
    specific and keyed to actual answers. Guidance only, feeds nothing. */
export interface ReassessmentResult {
  construct: "reassessment";
  intervalDays: number;
  staleAfter: string; // YYYY-MM-DD
  triggers: RuleRef[];
}

/** A soft support: a lean toward what this specific person might welcome.
    NEVER an eligibility factor, NEVER a condition of housing (Housing First). */
export interface SoftSupport {
  id: string;
  ruleId: string;
  suggestion: string;
  why: string;
  /* -------------------------------------------------------------------------
     TRUE WHEN THE OFFER IS ONLY ON THE RECORD BECAUSE SOMEBODY DISCLOSED A
     HEALTH EVENT (0.37.0-pilot, IR-56).

     RuleRef and ReasoningTraceEntry have carried this flag since 0.32.0-pilot
     and SoftSupport did not, so an offer named a drug or alcohol emergency, a
     suicide attempt or a medical respite bed in its own sentence and travelled
     into a printed plan and a downloaded file whose header said the sensitive
     safety fields had been left out. An offer is not a determination, but its
     TEXT is a disclosure, and a printed case record is a sheet of paper that
     is handed across a desk and left on it. Same flag, same meaning, same
     handling: every surface that renders soft supports keeps a flagged one off
     the printed page in BOTH views, and redactSensitive() removes it from the
     download unless a worker ticks the box. It stays on the screen either way.

     It is HANDLING, never a determination. No engine reads it, no band, gate,
     threshold or checklist moves with it, and the answer sweep normalises it
     out for exactly that reason. ------------------------------------------ */
  sensitive?: boolean | undefined;
}

export interface CompletenessResult {
  level: "sufficient" | "some_missing" | "insufficient";
  missingItems: string[];
  affectedOutputs: string[];
}

export interface ReasoningTraceEntry {
  order: number;
  construct: string;
  ruleId: string;
  itemIds: string[];
  statement: string;
  /** Carried through from the RuleRef: true when the statement reveals
      safety or health history. Every surface that renders the trace has to
      keep such a line off the printed page, in BOTH views (see the
      survivor-safe print rule in apps/web/src/app.ts). */
  sensitive?: boolean | undefined;
}

export type AdministrationMode =
  | "self_administered"      // the person answers for themselves
  | "assessor_administered"  // a helper and the person answer together
  | "proxy_administered";    // a helper answers; the person is not present

/** Case-worker flags (spec v4 §7). Derived only from answered facts; safety
    is never a flag (it surfaces via Immediate Action only). */
export type FlagId =
  | "veteran"
  | "family_with_children"
  | "children_elsewhere"
  | "minor"
  | "youth_18_24"
  | "older_adult"
  | "zero_income"
  | "unsheltered"
  | "first_time_homeless"
  | "high_utilizer"
  | "imminent_housing_loss"
  | "id_documents_missing"
  | "active_eviction"
  | "diversion_candidate"
  | "pet_household";

/* ---------------------------------------------------------------------------
   THE ASSESSMENT / POLICY BOUNDARY, AS A TYPE (added 2026-08-28).

   HEAT assesses. A community's adopted written standards decide who is
   prioritized, and in what order. That boundary has always been true in prose
   and enforced by absence (no score, no rank, no queue position exists). It
   was never a type, so the one surface that gathers the facts a policy reads,
   the worker's facts card, rebuilt them by reaching into scattered corners of
   the payload and into the reference UI's own answer map. Two consumers of the
   same facts would have derived them twice, and two derivations of one thing
   drift.

   This is that one derivation, named. The assessment engine populates it from
   values it has already computed. It never knows what any of these facts MEAN
   for priority, because meaning is the community's, not the tool's.

   Consumed today by DISPLAY ONLY. It is deliberately shaped as the input a
   future community policy engine would read, so that engine, if it is ever
   built under an adopted deployment's own governance, reads exactly what the
   worker's card reads and cannot silently disagree with it. Nothing here
   promises that engine, and any such engine would have to keep the same boundary and the same immutable versioning before it may exist.

   No field here is ordered, weighted, combined, or scored. The order the
   fields appear in is not a ranking, and the presence of a field is not a
   recommendation that a policy use it. A community may use some, all, or none
   of them.
--------------------------------------------------------------------------- */

/** Which KIND of absent a value is. "Chose not to answer", "Did not know" and
    "Not asked" are three different facts and a blank is none of them: the same
    three-way vocabulary the rest of the product uses (CONSTRUCT_MAP.md section
    4, minus not_applicable, which is a resolved state rather than a gap). */
export type MissingKind = "declined" | "unknown" | "not_asked" | "not_determined_proxy";

/** One fact, carrying the reason it is absent whenever it is absent. */
export interface PrioritizationFact<T> {
  value: T | null;
  /** Set when, and only when, value is null. */
  missing: MissingKind | null;
}

/** The chronic-homelessness documentation fact. The boolean answers "is there
    anything left to collect"; the count is the SAME number the documentation
    checklist shows, through the same counting-rule filter, because two numbers
    for one checklist is how a worker stops trusting either of them. */
export interface DocumentationFact extends PrioritizationFact<boolean> {
  outstandingCount: number;
}

/** Facts that CE prioritization policies commonly read. Display-only today. */
export interface PrioritizationFacts {
  chronicHomelessness: PrioritizationFact<ChronicityValue>;
  chronicDocumentationComplete: DocumentationFact;
  monthsHomelessPast3Years: PrioritizationFact<number>;
  episodesPast3Years: PrioritizationFact<number>;
  /** The raw instrument option value (e.g. "unsheltered"), never a label: a
      label is a display decision and belongs to the surface, not the payload. */
  currentLivingSituation: PrioritizationFact<string>;
  veteranHousehold: PrioritizationFact<"yes" | "no">;
  disablingCondition: PrioritizationFact<"yes" | "no">;
}

/* ---------------------------------------------------------------------------
   WHAT A PRE-FILL OWES THE PERSON IT IS ABOUT (0.36.0-pilot, IR-49).

   Two lists, and both are work rather than findings. Nothing here is a
   determination, no rule reads either one, and on every session that is not a
   pre-fill both are empty.

     awaitingConfirmation      Answers that arrived from a record and have not
                               been shown to the worker yet. A record is what
                               somebody wrote down on an earlier day; the
                               person is in the room now. Confirm or change.
     mustAskRatherThanInherit  Items a record left ABSENT that this session has
                               to ask rather than inherit. Today that is the
                               two elements of 24 CFR 578.3 "homeless" (4) that
                               an HMIS record does not hold at project start, on a session
                               carrying a report of fleeing. A form that never
                               asked a question is a fact about the form.

   See packages/assessment-engine/src/recordPrefill.ts for the measurement
   behind it and for the mapping this deliberately does not do.
--------------------------------------------------------------------------- */
export interface RecordPrefillReport {
  awaitingConfirmation: string[];
  mustAskRatherThanInherit: string[];
}

/** The deterministic payload. Byte-identical for identical inputs and versions. */
export interface AssessmentResultPayload {
  schemaVersion: string;
  instrumentVersion: string;
  chronicityRulesVersion: string;
  localConfigVersion: string;
  mode: AdministrationMode;
  flags: FlagId[];
  immediateAction: ImmediateActionResult;
  chronicity: ChronicityResult;
  hudCategory: HudCategoryResult;
  housingSupportNeed: SupportNeedResult;
  interventionDiscussion: DiscussionSetResult;
  softSupports: SoftSupport[];
  reassessment: ReassessmentResult;
  completeness: CompletenessResult;
  reasoningTrace: ReasoningTraceEntry[];
  /** The typed Assessment/Policy boundary. Derived from the values above,
      never from anything new. Read by display today; shaped for a future
      community policy engine. */
  prioritizationFacts: PrioritizationFacts;
  /** Pre-fill work, never findings. Both lists empty on an ordinary session. */
  recordPrefill: RecordPrefillReport;
  humanReviewRequired: true;
}

/** Envelope metadata is intentionally non-deterministic; payload is canonicalized separately. */
export interface SignedAssessmentEnvelope {
  schemaVersion: string;
  instrumentVersion: string;
  chronicityRulesVersion: string;
  localConfigVersion: string;
  issuerId: string;
  issuedAt: string;
  assessmentInstanceId: string;
  payload: AssessmentResultPayload;
  payloadHash: string;
  signatureAlgorithm: string;
  keyId: string;
  signingKeyValidAt: string;
  signature: string;
}

/* ---------------------------------------------------------------------------
   WHAT THIS COMMUNITY ACTUALLY OFFERS (0.36.0-pilot, owner ruling 2026-09-07:
   "why recommend shelter if the community doesn't have it?").

   This replaces `inventory`, which said the same thing in half the words:
   `available` plus an optional note. Three things were missing and all three
   are the difference between a setting and an honest setting.

     `offered`    Named for what it is. HEAT holds no bed count and never will; "available" reads as a
                  claim about tonight, which is precisely what this tool must
                  not appear to know. Whether a community HAS a kind of project
                  at all is a fact about the community, it changes about once a
                  year, and it is the only availability question a static tool
                  can answer honestly.
     `localName`  What the community calls it. "Rapid re-housing" is HUD's
                  name; a worker in the room says the name on the door.
     `localNote`  One plain sentence a worker needs beside the option, such as
                  how the queue is entered. Never a rule and never read by one.

   ABSENT MEANS OFFERED. A community that has not configured a type has not
   said it does not exist, and a tool that reads silence as absence would hide
   options from the communities that have written down the least. Public HEAT
   ships no per-type configuration at all and therefore names everything.

   A type marked `offered: false` is left out of the interventions to discuss
   AND recorded in the reasoning trace as not offered here, per configuration.
   The record stays honest about what it did: a community that never sees how
   often the right intervention was missing cannot plan for it, which is the
   planning data a suppression note produces and a silent omission destroys.
--------------------------------------------------------------------------- */
export interface InterventionConfig {
  /** Whether this community has this kind of project at all. */
  offered: boolean;
  /** The community's own name for it, shown instead of the HUD label. */
  localName?: string | undefined;
  /** One plain sentence for the worker, e.g. "Waitlist through the CE lead".
      Displayed. Never read by a rule. */
  localNote?: string | undefined;
}

/* ---------------------------------------------------------------------------
   PROXY MODE IS A DEPLOYMENT DECISION, WITH TWO SETTINGS AND NO DEFAULT.

     "preparation"  The mode is offered. It collects, it lists the
                    documentation the file will need, it names what is still
                    open, and it determines nothing. This is the public beta.

     "off"          The mode is not offered at all: the intro shows two ways to
                    answer instead of three, with one line saying why. Chosen
                    by the first deployment that will meet real households,
                    because a preparation session is still a session somebody
                    can misread as a result, and the way to be sure it is not
                    misread on a first pilot is for it not to exist.

   Required, not optional. A default would mean a community that never thought
   about it got whichever setting the tool preferred, and this is exactly the
   kind of question a community is entitled to have answered out loud in its
   own configuration file. See docs/PROXY_MODE_POLICY.md.
--------------------------------------------------------------------------- */
export type ProxyModePolicy = "preparation" | "off";

/* ---------------------------------------------------------------------------
   THE COMMUNITY'S OWN WRITTEN STANDARDS, NAMED IN ITS CONFIGURATION.

   HEAT establishes facts and refuses to order anyone; the order comes from the
   CoC's adopted written standards (24 CFR 578.7(a)(9), CPD-17-01 II.B.3).
   Every result page says so. Until now nothing in the tool ever asked whether
   those standards EXIST for the community it was being built for, which made
   the sentence on the page a piece of etiquette rather than a condition.

   A reference, not the document. HEAT does not host, parse or interpret a
   community's written standards, and it must not look as though it does. What
   it records is enough to find them and enough to know they are real: what
   they are called, and either when the CoC adopted them or where they are
   published. Both is better; one is the floor, because a community that has
   adopted standards it has not posted still has standards, and a community
   that has posted a draft it has not adopted does not.
--------------------------------------------------------------------------- */
export interface WrittenStandardsReference {
  /** What the document is called, as the CoC calls it. */
  title: string;
  /** ISO date the CoC adopted them, when that is what is known. */
  adoptedDate?: string | undefined;
  /** Where they are published, when that is what is known. */
  url?: string | undefined;
}

/** The languages a PARTICIPANT may be assessed in on this deployment. Not the
    languages the site is published in: the informational pages keep every
    language they have, everywhere, because reading about a tool carries none
    of the risk of being assessed by one through a translation nobody
    independently reviewed. Absent means every language the build ships. */
export type ParticipantLanguage = "en" | "es";

export interface LocalConfig {
  localConfigVersion: string;
  cocName: string;
  proxyMode: ProxyModePolicy;
  /** Per intervention type: whether this community offers it, what it calls
      it, and one note for the worker. A type that is absent is OFFERED. See
      the block comment on InterventionConfig, and docs/DEPLOYMENTS.md for the
      file format. Replaced `inventory` in 0.36.0-pilot. */
  interventions: Partial<Record<ProjectType, InterventionConfig>>;
  /** Where a participant can ask for review of a result (CoC grievance/appeal
      process per its written CE policy). Rendered on results when configured.
      Required, with the written standards, before tools/build-deployment.mjs
      will build a deployment that is not marked scenarioTesting. */
  appealsContact?: string | undefined;
  /** The CoC's adopted written standards, by reference. See above. Required,
      with appealsContact, before a non-scenario deployment will build. */
  writtenStandards?: WrittenStandardsReference | undefined;
  /** Which languages the ASSESSMENT is offered in here. Informational pages
      are unaffected. Absent means all of them. */
  participantLanguages?: readonly ParticipantLanguage[] | undefined;
  /** This build is for walking MADE-UP households through the tool, and the
      pages say so in the words a person reads rather than only in a banner.
      Every call to action that would otherwise invite somebody to begin a real
      assessment reads as a test instead.

      It is a copy of deployment.json's own `scenarioTesting`, and it is here
      because the reference UI is compiled against local-config.json alone and
      has no other way to know. tools/build-deployment.mjs refuses to build a
      deployment whose two files disagree, so there is one truth with a gate on
      it rather than two settings. Absent means false, which is what the public
      beta is: a preview anyone may open, and not any community's scenario
      test. */
  scenarioTesting?: boolean | undefined;
  /** Answer choices this community does not show, keyed by item id, e.g.
      `{ "living_situation": ["safe_haven"] }` where there is no safe haven.
      Absent means every answer is shown, which is what the public beta is.
      See the block comment on HiddenOptions. */
  hiddenOptions?: HiddenOptions | undefined;
  /** Terms this community does not use, e.g. `["safe haven"]` beside the
      hidden safe haven answer. Every sentence of help text that names one is
      left out on that deployment (apps/web/src/hidden-terms.mjs); the forms
      of each term, in every language, are in apps/web/src/hideable-terms.json.
      Display only, like hiddenOptions. Absent means every sentence is shown. */
  hiddenTerms?: readonly string[] | undefined;
}

/* ---------------------------------------------------------------------------
   AN ANSWER CHOICE FOR A KIND OF PLACE THE COMMUNITY DOES NOT HAVE (v0.98.0,
   register item 17, scoped to one pilot community).

   A reviewer on a pilot wrote that the community has no safe
   haven, and the question about last night still listed one. The owner ruled
   it out of their assessment. This is the setting that does it, and it is
   DISPLAY, never measurement:

     - the answer is not drawn on any screen of that deployment, nor on its
       questions page. The instrument, the option values, every engine and the
       HUD mapping are the same file on every deployment;
     - only an answer that has a stated twin may be hidden: one every engine
       treats identically, named in apps/web/src/hideable-options.json, so a
       person who did stay in one somewhere else can still be written down
       truthfully, and the screen says which answer to pick instead;
     - the build refuses an unknown item, an unknown or twinless answer, and a
       list that would leave fewer than two answers;
     - the reasoning trace on that deployment records that the choice was
       hidden per configuration, so an answer never offered never looks like an
       answer refused.

   Not in SCHEMA_VERSION for the reason given below for writtenStandards: no
   field of a RESULT changes shape.
--------------------------------------------------------------------------- */
export type HiddenOptions = Readonly<Record<string, readonly string[]>>;

/* 0.6.0: ChronicityArithmetic gained the three institutional-time fields and
   ChronicityResult gained not_for_eligibility_or_prioritization;
   HudCategoryResult gained status; ReasoningTraceEntry gained sensitive.
   Additive, but a consumer that pinned 0.5.0 should know the shape moved.

   0.7.0 is NOT additive, and it is the first release here that is not. Three
   determination values became nullable, DeterminationStatus gained a fourth
   member, MissingKind gained a fourth member, and DiscussionSetResult gained a
   status. A consumer that reads chronicity.value as a string will meet a null
   on a proxy session, and that is the point: the alternative was a value that
   looks like a finding and is not one. Nothing changes for a self-administered
   or assessor-administered session, where no field here can be null and no
   status here can be the fourth one.

   Still 0.7.0 after the deployment-readiness work: LocalConfig gained
   writtenStandards and participantLanguages, both optional and both read
   only by the deployment builder and the reference UI. Nothing in a
   RESULT changed shape, and SCHEMA_VERSION is a promise about the record a
   consumer parses. A configuration file that a consumer never sees does not
   get to move that number.

   0.9.0 (IR-56): SoftSupport gained `sensitive`, on the same terms 0.6.0 gave
   it to ReasoningTraceEntry. Additive, present only on the offers that name a
   health event, and read by nothing that computes anything. It moves the
   number because a consumer that stores or forwards a record now has a field
   telling it which offers do not belong on paper, and a consumer that never
   looks at it is unaffected. */
export const SCHEMA_VERSION = "0.9.0";
