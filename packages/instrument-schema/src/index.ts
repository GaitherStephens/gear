import { z } from "zod";

/**
 * HEAT Standard: instrument specification schema.
 * Normative source: heat-proposal-v4.md §5, §10; CONSTRUCT_MAP.md.
 * Instruments are DATA. Engines are pure functions over this data plus answers.
 */

export const CONSTRUCTS = [
  "immediate_action",
  "chronicity",
  "housing_support_need",
  "intervention_discussion",
  "gating"
] as const;
export const ConstructSchema = z.enum(CONSTRUCTS);
export type Construct = z.infer<typeof ConstructSchema>;

export const SensitivitySchema = z.enum(["low", "moderate", "high"]);

/* ---------------------------------------------------------------------------
   PHASES: WHICH PART OF THE CONVERSATION A QUESTION BELONGS TO.

   People answer better when they know which part of the conversation they are
   in (HUD Core Elements III.C names the phases; GOV.UK section headings do the
   same job). The name is printed above the question stem and it groups the
   check-your-answers screen.

   It lives HERE, in the instrument, as of instrument 0.35.0-pilot. Until then
   the whole map was two hand-maintained tables inside apps/web/src/app.ts, one
   keyed by item id and one by module id, which put a reviewable fact about the
   questions in the one place no reviewer reads: an item moved from the health
   block to the practical block in core.json kept its old phase label until
   somebody remembered to edit the UI as well. Nothing about the phase is a
   presentation decision the app is entitled to take on its own.

   ADDITIVE METADATA, and deliberately: no item's version moves for gaining a
   phase, because no question, answer list, rule or determination changes. It
   is a closed set for the reason every other vocabulary here is closed: a
   typo would otherwise ship as a new phase, and the label is a translated
   string whose English spelling is the translation key.
--------------------------------------------------------------------------- */
export const PHASES = [
  "Safety",
  "Tonight's options",
  "Who this is about",
  "Housing history",
  "Strengths and resources",
  "Health and safety needs",
  "Practical needs",
  /* The fallback. An item that reaches the screen with no phase of its own and
     no module to inherit one from is labelled with this rather than left bare,
     which is why it is a member of the set rather than a special case. */
  "Assessment"
] as const;
export const PhaseSchema = z.enum(PHASES);
export type Phase = z.infer<typeof PhaseSchema>;

/* ---------------------------------------------------------------------------
   WHO IS NOT LITERALLY HOMELESS TONIGHT.

   The living_situation answers that cannot be HUD Category 1 (24 CFR 578.3
   "homeless" (1)(i)): the person has a place tonight, either their own or
   somebody else's. Every other answer stays out of this list on purpose:

     unsheltered, emergency_shelter   Category 1 by definition.
     institution                      Category 1 is PRESERVED through a stay
                                      under 90 days entered from the street or
                                      a shelter (578.3(2)), so the current
                                      period can still be running.
     other, declined, unknown, unasked  Not established either way, and a
                                      question is never taken away from
                                      somebody on a guess.

   Named here, in the schema, because three different layers have to agree
   about it: the instrument (which items reword), the assessment engine (which
   answers reach the chronicity arithmetic), and the reference UI (which
   question a person is shown). extractChronicity.distillSituation returns
   "non_qualifying" for exactly this set, and a test proves the two agree.
--------------------------------------------------------------------------- */
export const HOUSED_SITUATIONS = ["doubled_up", "own_housing"] as const;
export type HousedSituation = (typeof HOUSED_SITUATIONS)[number];

/** True when a living_situation ANSWER VALUE is one of the housed answers. */
export function isHousedSituation(value: unknown): boolean {
  return typeof value === "string" && (HOUSED_SITUATIONS as readonly string[]).includes(value);
}

/* ---------------------------------------------------------------------------
   WHOSE QUALIFYING PERIOD IS NOT RUNNING TONIGHT (0.30.0-pilot, IR-25).

   Transitional housing is HUD Category 1: 24 CFR 578.3 "homeless" (1)(ii)
   names transitional housing in the same breath as a congregate shelter, so a
   person living in one is literally homeless and can never join
   HOUSED_SITUATIONS above, which is the list of answers that CANNOT be
   Category 1.

   The CHRONIC definition is a different paragraph and reads a shorter list.
   578.3 "chronically homeless" (1)(i) is a place not meant for human
   habitation, a safe haven, or an emergency shelter. Transitional housing is
   absent from it on purpose: time there does not count toward the twelve
   months, and moving in ends the period rather than continuing it.

   So for the three timeline questions, and for every surface that reads their
   arithmetic, a person in transitional housing is in exactly the position of a
   person with a place tonight: the period they are being asked about ENDED
   when they moved in, and a present-tense question about it is false for them.
   That is one fact with two names, so it gets its own list rather than a
   second meaning quietly bolted onto the first.

   Read by: the reference UI (which wording each timeline item shows),
   extractChronicity (whether the episode date is arithmetic or history), and
   crossChecks (which rules may treat the date as a duration).
--------------------------------------------------------------------------- */
export const PAUSED_EPISODE_SITUATIONS = [...HOUSED_SITUATIONS, "transitional_housing"] as const;
export type PausedEpisodeSituation = (typeof PAUSED_EPISODE_SITUATIONS)[number];

/** True when a living_situation ANSWER VALUE means no qualifying period
    (street, emergency shelter, safe haven) is running tonight. */
export function isPausedEpisodeSituation(value: unknown): boolean {
  return typeof value === "string" && (PAUSED_EPISODE_SITUATIONS as readonly string[]).includes(value);
}

/* ---------------------------------------------------------------------------
   THE ANSWERS THAT ARE AN EMERGENCY SHELTER BY ANOTHER NAME.

   24 CFR 578.3 "homeless" (1)(ii) covers "a publicly or privately operated
   shelter designated to provide temporary living arrangements (including
   congregate shelters, transitional housing, and hotels and motels paid for by
   charitable organizations or by Federal, State, or local government programs
   for low-income individuals)", and a safe haven is named directly in the
   chronic definition at (1)(i). A safe haven and a motel paid for by an
   organization are therefore emergency-shelter-equivalent for BOTH engines:
   Category 1 now, and qualifying time for the chronic clock. Transitional
   housing is Category 1 and is NOT on this list, which is the whole reason the
   list exists.
--------------------------------------------------------------------------- */
export const SHELTER_EQUIVALENT_SITUATIONS = ["emergency_shelter", "safe_haven", "motel_paid"] as const;

/* ---------------------------------------------------------------------------
   HOW LONG THE FACILITY STAY HAS BEEN, IN MONTHS THE ARITHMETIC CAN USE.

   24 CFR 578.3 "chronically homeless" (1)(ii): stays in institutional care
   facilities "for fewer than 90 days" ARE INCLUDED in the 12-month total when
   the person was on the street, in a safe haven or in an emergency shelter
   immediately before entry. Until 0.32.0-pilot the instrument asked a two-way
   question (under 90 days / 90 or more) that could answer the BREAK half of
   that clause and could not answer the INCLUSION half at all: nothing in the
   record said how much time to include, so nothing ever was, and a person
   eleven months out with a two-month hospital stay came back as not meeting a
   definition they met.

   So the item now asks a length, in bands a person can actually answer about
   a stay they are in the middle of ("an estimate is fine"), and each band
   carries the number of WHOLE months the engine may credit. The number is the
   band's LOWER bound, never its midpoint and never its top: an estimate that
   rounds in the person's favour would be the tool inventing duration, and the
   only honest direction for an approximation that opens a pathway is down.

     under_1_month      0   Under 90 days, so it does not break the episode,
                            and there is no whole month to add.
     one_to_two_months  1
     two_to_90_days     2
     ninety_plus     null   90 days or more is a break with no credit
                            (80 FR 75791 p.75802). null, not 0, because "no
                            credit because the regulation excludes it" and
                            "no credit because it rounds to zero" are two
                            different facts about a record.

   Named here, next to the other cross-layer situation lists, because four
   layers have to agree: the instrument data, the chronicity engine, the
   assessment engine's distiller, and the support-need engine. The
   InstrumentSpecSchema refine below fails the parse if inst_stay_length's
   options and this map ever stop naming the same values.
--------------------------------------------------------------------------- */
export const INSTITUTIONAL_STAY_MONTHS: ReadonlyMap<string, number | null> = new Map([
  ["under_1_month", 0],
  ["one_to_two_months", 1],
  ["two_to_90_days", 2],
  ["ninety_plus", null]
]);

/** The item whose options INSTITUTIONAL_STAY_MONTHS describes. */
export const INSTITUTIONAL_STAY_ITEM = "inst_stay_length";

/** True when this inst_stay_length answer is a stay of fewer than 90 days. */
export function isUnderNinetyDayStay(value: unknown): boolean {
  return typeof value === "string" && INSTITUTIONAL_STAY_MONTHS.get(value) !== null &&
    INSTITUTIONAL_STAY_MONTHS.has(value);
}

/** Whole months of this stay the 12-month total may include, or null when the
    answer is 90-days-or-more (a break) or is not one of the bands. */
export function institutionalStayMonths(value: unknown): number | null {
  if (typeof value !== "string") return null;
  return INSTITUTIONAL_STAY_MONTHS.get(value) ?? null;
}

/** The largest credit any band can award. Read by the chronicity engine to ask
    whether an UNKNOWN band could still change a determination. Derived, so it
    cannot drift from the table above. */
export const MAX_INSTITUTIONAL_CREDIT_MONTHS = Math.max(
  ...[...INSTITUTIONAL_STAY_MONTHS.values()].map((m) => m ?? 0)
);

export const ResponseTypeSchema = z.enum([
  "single_select",
  "multi_select",
  "integer_count",
  "year_month_approx", // approximate date, YYYY-MM
  "boolean"
]);

export const ResponseOptionSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  /** Third-person variant of the label, rendered in proxy mode. Required
      whenever the label speaks in the first or second person ("My own
      housing"), because an answer list in the wrong voice contradicts the
      question stem directly above it. Enforced by voice.test.ts. */
  labelProxy: z.string().optional()
});

/* ---------------------------------------------------------------------------
   THE TRUTHFUL ANSWER THAT IS NOT A NUMBER.

   Added 2026-08-28 by owner ruling, from practitioner flag #225 on
   months_since_permanent_housing. That item counted months and its help text
   told anyone who had never had a permanent place to "choose 'I do not know'".
   The engine treats I-do-not-know as MISSING, so a fact the person stated
   plainly was recorded as an absence of information. The person knew; the
   record said nobody knew. That is not a rounding error, it is the instrument
   writing down the opposite of what it was told.

   A namedAnswer is the fix: a real answer, offered on the screen next to the
   number box, that carries a value of its own. It is answered, so isMissing()
   is false for it and no completeness count or "affected by missing items"
   list may name the item. What it is NOT is a number, so answeredNumber()
   returns null and no arithmetic can invent one.

   `order` is the one thing arithmetic still needs to know, and it is declared
   per answer rather than guessed:

     above_every_number   The honest answer outranks any number the box could
                          hold. A gte threshold is MET by it and an lte
                          threshold is not. "I have never had a permanent
                          place" is more months since a permanent place than
                          600 is, so a rule asking "12 or more?" gets yes.
     no_number            There is no quantity here in either direction, so
                          every order comparison is simply false. "I have never
                          stayed in any of those places" is not a long episode
                          or a short one; there is no episode.
     at_least             There IS a quantity and the person can name only its
                          FLOOR. "More than a year, I am not sure how many
                          months" is an interval, and the answer carries the
                          bottom of it (0.36.0-pilot, IR-46). A gte threshold
                          at or below the floor is met; an lte threshold is
                          never met, because the top of the interval is not on
                          the record. The floor is declared as `lowerBound`,
                          it is the only number any arithmetic may read from
                          this answer, and it may be read ONLY as a floor: a
                          record that says "at least 13 months" must never be
                          printed, traced or downloaded as a claim that the
                          person said thirteen.

   THE HONESTY FLOOR, which every reader of a namedAnswer has to hold: an
   honest answer may never be treated worse than "I do not know" would have
   been. Both orders satisfy it by construction (no_number matches what a
   missing answer did to the arithmetic and improves what it did to the
   missingness report; above_every_number can only open gates a missing answer
   left shut), and honestAnswers.test.ts proves it case by case rather than
   trusting the construction.

   `semantics` is prose, required, and read by a human: what every rule that
   reads this item does with this value. The rule-by-rule reasoning lives in
   docs/CHRONICITY_RULES.md; this field is the summary that travels with the
   data and reaches the Evidence Register and the published questions page.
--------------------------------------------------------------------------- */
export const NAMED_ANSWER_ORDERS = ["above_every_number", "no_number", "at_least"] as const;
export type NamedAnswerOrder = (typeof NAMED_ANSWER_ORDERS)[number];

export const NamedAnswerSchema = z.object({
  value: z.string().min(1),
  label: z.string().min(1),
  /** Required, unlike an option's. Every phrasing of "I have never..." speaks
      in the first person, so a proxy assessment without a twin would render
      the defect voice.test.ts exists to prevent, on the newest control. */
  labelProxy: z.string().min(1),
  order: z.enum(NAMED_ANSWER_ORDERS),
  /** The floor, for an `at_least` answer and for nothing else. Required there,
      forbidden everywhere else: an order that carries no number cannot have
      one, and a bound nobody declared is a bound no rule could obey. */
  lowerBound: z.number().int().nonnegative().optional(),
  semantics: z.string().min(1)
}).superRefine((na, ctx) => {
  if (na.order === "at_least" && na.lowerBound === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `named answer "${na.value}" is at_least and names no lowerBound. An interval with no floor is not an interval.`
    });
  }
  if (na.order !== "at_least" && na.lowerBound !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `named answer "${na.value}" carries a lowerBound on order ${na.order}, which reads no number. A bound no rule obeys is worse than none.`
    });
  }
});
export type NamedAnswer = z.infer<typeof NamedAnswerSchema>;

/** Deterministic branch/rule conditions. Serializable, no code. */
export type ConditionNode =
  | { kind: "item"; itemId: string; op: "eq" | "neq" | "gte" | "lte" | "in" | "answered" | "missing"; value?: string | number | boolean | string[] | undefined }
  | { kind: "all"; of: ConditionNode[] }
  | { kind: "any"; of: ConditionNode[] }
  | { kind: "not"; of: ConditionNode };

export const ConditionSchema: z.ZodType<ConditionNode> = z.lazy(() =>
  z.union([
    z.object({
      kind: z.literal("item"),
      itemId: z.string().min(1),
      op: z.enum(["eq", "neq", "gte", "lte", "in", "answered", "missing"]),
      value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional()
    }),
    z.object({ kind: z.literal("all"), of: z.array(ConditionSchema).min(1) }),
    z.object({ kind: z.literal("any"), of: z.array(ConditionSchema).min(1) }),
    z.object({ kind: z.literal("not"), of: ConditionSchema })
  ])
);

/* ---------------------------------------------------------------------------
   EASY READ: THE SAME QUESTION, IN THE SIMPLEST WORDS THAT STILL MEAN IT.

   Owner-approved 2026-09-06. On every question screen a button ("Say it
   simpler") swaps the wording and the help for an Easy Read version: grade 3
   to 4, one idea per line, concrete words, the same meaning, the same options.
   A second press puts the standard wording back.

   WHAT IT IS NOT, because this is the whole reason it can exist at all.

   It is NOT a second instrument and NOT a second item. The SCORED wording is
   the item's own `wording`, it does not change, the item `version` does not
   move, and no rule, gate, threshold or option value can see this object. An
   Easy Read variant is a PRESENTATION of an item, in exactly the way a proxy
   stem or a housed stem is: same id, same version, same answers, different
   sentences on the screen. The record therefore keeps the item id, the item
   version and the standard wording no matter which words the person read, the
   check-your-answers screen says so in one line, and the downloaded record
   carries a single per-session boolean (easyReadUsed) rather than anything
   per answer. There is no per-answer field for this and there must never be:
   the moment a determination could differ by which sentences somebody was
   shown, this stops being an accessibility layer and becomes a second test.

   WHY IT LIVES ON THE ITEM rather than in the app. Same argument as every
   other variant here: an alternative wording of a question is INSTRUMENT
   CONTENT. It is reviewable, it is published on the questions page, it is
   gated by the readability suite, and a translator can carry it. Copy that
   only exists inside a bundle is copy nobody outside can audit.

   WHY THE VARIANTS ARE OPTIONAL AND THE VOICES ARE NOT. wording and
   wordingProxy are required, because every stem is voiced and a proxy screen
   falling back to a second-person Easy Read stem is the 2026-08-10 defect on
   a new control. helpTextProxy is optional and falls back exactly like the
   standard help does, so an Easy Read help text with no pronouns in it stays
   one string instead of two identical ones; voice.test.ts renders what each
   mode ACTUALLY selects, so a fallback that reads wrong fails the build.
   minorVariant and housedVariant are carried only where the base item has
   them and the difference matters.

   MEANING PARITY IS A GATE, NOT A PROMISE (`mustMention`). Simplifying text
   loses boundaries: "under 90 days", "7 or more nights", "not counted as time
   without housing". Losing one of those does not read as a mistake, it reads
   as an easier question, and the person who needed the easier question is the
   one who gets the wrong answer. So every item declares the boundary concepts
   its wording carries, in the instrument, where a reviewer can read them next
   to the words. The gate checks BOTH directions: a concept has to be in the
   item's own standard strings (so the list cannot be invented) and in every
   Easy Read voice and variant the item renders (so it cannot be dropped).
   `any` holds the accepted spellings of one concept, because "three years"
   and "3 years" are one boundary written two ways and Easy Read prefers the
   digits.

   `anyEs` IS THE SAME LIST IN SPANISH (v0.72.1). A concept is a boundary, not
   a string, so it survives translation: "menos de 90 dias" is the same
   boundary as "under 90 days" and has to be present in the Spanish question
   and in every Spanish Easy Read voice for the same reason. It is a PARALLEL
   list rather than a translation of the English spellings, because the two
   languages split the boundary differently: English "family or friends" is one
   phrase, Spanish writes "familiares o amigos", and matching the English
   substring against Spanish would silently pass on nothing. It is optional in
   the schema so a fixture and a half-built item still parse, and required of
   the shipped instrument by the tier-0 Spanish gate in readability.test.ts,
   which is the same shape as every other "the corpus is not at the floor"
   rule here.
--------------------------------------------------------------------------- */
export const KeywordParitySchema = z.object({
  /** What the boundary IS, in the reviewer's words. */
  concept: z.string().min(1),
  /** Accepted spellings. Matched case-insensitively as substrings. */
  any: z.array(z.string().min(1)).min(1),
  /** The same boundary's accepted spellings in Spanish. See above. */
  anyEs: z.array(z.string().min(1)).min(1).optional()
});
export type KeywordParity = z.infer<typeof KeywordParitySchema>;

const EasyReadVariantSchema = z
  .object({
    wording: z.string().min(1).optional(),
    wordingProxy: z.string().min(1).optional(),
    helpText: z.string().min(1).optional(),
    helpTextProxy: z.string().min(1).optional()
  })
  .refine((v) => Object.keys(v).length > 0, { message: "an empty Easy Read variant says nothing" })
  .refine((v) => v.wording === undefined || v.wordingProxy !== undefined, {
    message: "an Easy Read variant stem needs a third-person twin, or proxy mode falls back to the second-person one"
  });

export const EasyReadSchema = z.object({
  wording: z.string().min(1),
  wordingProxy: z.string().min(1),
  helpText: z.string().min(1),
  helpTextProxy: z.string().min(1).optional(),
  /** Only where the plain label is genuinely hard. An Easy Read label equal to
      the label it replaces is refused below: a variant that repeats what it
      overrides claims the case was thought about when nothing changed. */
  options: z.array(ResponseOptionSchema).optional(),
  minorVariant: EasyReadVariantSchema.optional(),
  housedVariant: EasyReadVariantSchema.optional(),
  /** The boundary concepts this item's wording carries. See above. */
  mustMention: z.array(KeywordParitySchema).min(1)
});
export type EasyRead = z.infer<typeof EasyReadSchema>;

export const ItemSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  version: z.string().min(1),
  construct: ConstructSchema,
  /** Which part of the conversation this question belongs to. Required on every
      CORE item (checked below: the core has no module to inherit from). On a
      module item it is an OVERRIDE, and only one item carries one today:
      barrier_active_eviction sits in the adult_context module and is a
      practical need, not a question about who the person is. */
  phase: PhaseSchema.optional(),
  purpose: z.string().min(1),
  wording: z.string().min(1),
  /** Third-person variant used when someone answers on behalf of a person
      who is not present (proxy mode). Same meaning, different pronouns. */
  wordingProxy: z.string().optional(),
  /* -------------------------------------------------------------------------
     ONE ITEM, ONE VOICE.

     Every string an item puts on the screen has to match the administration
     mode its stem is written in, or one question screen ends up asking about
     "them" and explaining it to "you". Practitioner flags 188, 189, 190, 192,
     195 and 199 (2026-08-10) were all that single defect: the stem had a
     third-person variant and nothing else did, so help text, range hints and
     answer labels stayed in second person underneath a third-person question.

     Two axes, not three:
       VOICE     second person (self-administered and assessor-administered,
                 where the item is read aloud to the person it is about)
                 against third person (proxy).
       PRESENCE  whether an assessor exists at all. In self-administered mode
                 nobody is there to be told anything, so help text that says
                 "tell the assessor" instructs a person who is alone.

     Fallbacks are deliberate: an item with nothing mode-specific to say keeps
     one string for every mode. voice.test.ts fails the build when the string a
     mode actually renders carries the wrong voice, so a fallback can never
     silently reintroduce the defect.
  ------------------------------------------------------------------------- */
  helpText: z.string().optional(),
  /** Third-person help text, rendered in proxy mode in place of helpText. */
  helpTextProxy: z.string().optional(),
  /** Help text for self-administered mode, where no assessor is present. */
  helpTextSelf: z.string().optional(),
  responseType: ResponseTypeSchema,
  options: z.array(ResponseOptionSchema).optional(),
  /** Inclusive bounds for integer_count items; enforced at entry, never after. */
  min: z.number().int().nonnegative().optional(),
  max: z.number().int().positive().optional(),
  /** Plain-language reason shown when a bound is hit. */
  rangeHint: z.string().optional(),
  /** Third-person range hint, rendered in proxy mode in place of rangeHint. */
  rangeHintProxy: z.string().optional(),
  /** Truthful answers to a counted or dated item that are not a number or a
      date. See the block comment on NamedAnswerSchema above. Only
      integer_count and year_month_approx items may carry them: a select
      already has options, and an option is where a named answer belongs. */
  namedAnswers: z.array(NamedAnswerSchema).min(1).optional(),
  /* -------------------------------------------------------------------------
     WHEN THE PERSON IS A MINOR, some questions are not merely worded for an
     adult: they are FALSE for a minor.

     "How many adults, including you, are in your household right now?" with a
     minimum of 1 tells a 16-year-old sleeping in a car alone that they are an
     adult and that the answer 0 is out of range. Neither is true, and the
     instrument's own help text says so in the next sentence ("Adults means
     anyone 18 or older"). An unaccompanied minor answering honestly could not
     get past the screen; the only way through was to enter a number they knew
     was wrong, which is the one thing point-of-entry validation exists to
     prevent. Found in the 2026-08-11 illogic audit.

     This is not a fourth voice. Voice is about who is being spoken TO; this is
     about a fact of the item changing when age_category is under_18, and it is
     applied on top of whichever voice the mode selected. Every field is
     optional so an item can vary only what is actually wrong for a minor, and
     `min` is here because the range is part of the claim: a question whose
     wording stops asserting that the respondent is an adult and whose minimum
     still says "at least 1" has not been fixed.

     Fields resolve exactly like their parent (proxy falls back to the second
     person variant, which falls back to the item's own string), and
     voice.test.ts renders the minor path in all three modes with the rest.
  ------------------------------------------------------------------------- */
  minorVariant: z
    .object({
      wording: z.string().min(1).optional(),
      wordingProxy: z.string().min(1).optional(),
      helpText: z.string().min(1).optional(),
      helpTextProxy: z.string().min(1).optional(),
      rangeHint: z.string().min(1).optional(),
      rangeHintProxy: z.string().min(1).optional(),
      min: z.number().int().nonnegative().optional()
    })
    .refine((v) => Object.keys(v).length > 0, { message: "minorVariant must change something" })
    .refine((v) => v.wording === undefined || v.wordingProxy !== undefined, {
      message: "a minor stem needs a third-person twin, or proxy mode falls back to the adult stem"
    })
    .optional(),
  /* -------------------------------------------------------------------------
     WHEN THE PERSON HAS A PLACE TONIGHT, some questions presuppose something
     that is not true of them.

     "About when did this current period of staying on the streets, in a
     shelter, or a place not meant for people to live in start?" was asked of
     everyone, including the person who answered, two questions earlier, that
     last night was spent staying with family or friends. The question does not
     merely read oddly for them: it asserts a current street or shelter period
     they just said they are not in, and its own help text on the neighbouring
     items excludes the place they actually are ("time staying with family or
     friends does not count here"). The shipped family sample showed the shape
     of it, doubled up and doubled up before, answering a three-month current
     episode. Found in the 2026-08-11 v0.49 audit.

     Like minorVariant, this is not a fourth voice: it is a fact of the item
     changing when living_situation says the person is not literally homeless
     tonight (HOUSED_SITUATIONS above), applied on top of whichever voice the
     mode selected. Past tense replaces present tense, "including now" becomes
     "if any", and 0 is named as an ordinary answer, because for this group it
     usually is and an unlabelled 0 reads like a failed question.

     Fields resolve exactly like their parent, and minorVariant wins where an
     item ever carries both (age falsity is the stronger claim). No item
     carries both today and a test says so, so the precedence is declared
     rather than exercised. `min` is deliberately absent: unlike the minor
     case, no range this variant touches is part of the claim. Every rendered
     string goes through voice.test.ts in all three modes on the housed path.
  ------------------------------------------------------------------------- */
  housedVariant: z
    .object({
      wording: z.string().min(1).optional(),
      wordingProxy: z.string().min(1).optional(),
      helpText: z.string().min(1).optional(),
      helpTextProxy: z.string().min(1).optional(),
      rangeHint: z.string().min(1).optional(),
      rangeHintProxy: z.string().min(1).optional()
    })
    .refine((v) => Object.keys(v).length > 0, { message: "housedVariant must change something" })
    .refine((v) => v.wording === undefined || v.wordingProxy !== undefined, {
      message: "a housed stem needs a third-person twin, or proxy mode falls back to the street-tense stem"
    })
    .optional(),
  /** The Easy Read presentation of this item. See the block comment above
      EasyReadSchema: same id, same version, same options, simpler sentences,
      and nothing here is ever read by a rule. */
  easyRead: EasyReadSchema.optional(),
  /* -------------------------------------------------------------------------
     ASKING A CORE ITEM CONDITIONALLY.

     Modules have carried gates from the beginning; the core never has, because
     the core is the universal set. episode_start is the first item that has to
     be conditional inside it, and moving it into a module would have been the
     wrong fix: it is a determination input for everyone the continuous pathway
     can apply to, which is most people, and a module is by definition the
     part that most people skip.

     So the gate lives on the item, in the same serializable condition language
     the modules use, and every surface reads it: the queue the UI builds, the
     completeness count, and pruneUnaskedAnswers. A skipped item is NOT ASKED.
     It is never a no, never a zero, and never a mark against the person: the
     completeness denominator drops with the numerator, which is the whole
     difference between "we did not need to ask" and "they did not answer".

     One pass of pruning stays enough because the schema refuses a chain: an
     askWhen may only name core items that carry no askWhen of their own, and
     no module gate may name an askWhen item (both enforced below).
  ------------------------------------------------------------------------- */
  askWhen: ConditionSchema.optional(),
  /** Participant autonomy per CPD-17-01: both are required to be true for every item. */
  allowUnknown: z.literal(true),
  allowDecline: z.literal(true),
  sensitivity: SensitivitySchema,
  telemetryEligible: z.boolean(),
  citation: z.string().optional(),
  translationKey: z.string().min(1),
  readingLevelStatus: z.enum(["pending", "passed"]),
  cognitiveTestingStatus: z.enum(["pending", "passed"]),
  reviewStatus: z.enum(["placeholder", "draft", "expert_reviewed"])
});
export type Item = z.infer<typeof ItemSchema>;

/* ---------------------------------------------------------------------------
   ONE VARIANT RESOLVER (v0.74.0).

   An item can carry the same sentence in up to twelve forms: second person and
   third person, standard and simpler words, and, on top of either, the under-18
   replacement or the past-tense replacement for somebody who has a place
   tonight. Until this release the reference UI worked out which one to draw in
   SEVEN functions (wordingFor, helpFor, rangeHintFor, shownWordingFor,
   shownHelpFor, easyOptionFor, shownLabelFor), each carrying its own hand
   written fallback chain, and voice.test.ts carried an eighth and ninth copy
   of the same chains so it could check them. Nine copies of one rule is nine
   chances for a question to be asked in a voice nobody chose, and two of the
   copies had ALREADY drifted apart: the stem's proxy chain tried every
   third-person string before any second-person one, while help text and range
   hints tried both forms of each source in turn before moving on.

   That divergence turns out to be unobservable, and the schema is the reason:
   a variant that supplies a stem must supply its third-person twin (the three
   refinements above), so no variant can ever contribute a second-person stem
   without a third-person one, which is the only case where the two chains
   could disagree. The two shapes were therefore one shape, written twice, and
   this is that shape written once. A fixture captured from the old accessors,
   over every item in every context, is asserted byte for byte against this
   function in packages/test-scenarios/src/variantResolver.test.ts.

   THE TABLE, and it is the whole thing:

     SOURCES, most specific first
       1. the under-18 replacement, when the person is under 18
       2. the past-tense replacement, when the person has a place tonight
       3. the item itself
       (with simpler words on, the same three inside item.easyRead instead; a
        layer with nothing for this item means the standard three, so the
        toggle can never blank a screen)

     WITHIN a source, by voice
       proxy mode         the third-person string, else the second-person one
       self-administered  helpTextSelf, else helpText (nobody is present to be
                          told anything, so an item whose help says "tell the
                          assessor" needs its own string there)
       otherwise          the plain string

   The first source that has anything to say wins. Language is NOT in the
   table: the instrument is localized as a whole by localizeInstrument before
   any of this runs, so a Spanish screen can never select a different variant
   from the English one.
--------------------------------------------------------------------------- */
/** The fields whose value depends on voice and situation. */
export const VARIANT_FIELDS = ["wording", "helpText", "rangeHint"] as const;
export type VariantField = (typeof VARIANT_FIELDS)[number];

export interface VariantContext {
  /** Third person: the person being assessed is not in the room. */
  proxy: boolean;
  /** Nobody is present to be told anything (self-administered). */
  selfService: boolean;
  /** The under-18 replacements are in force. */
  minor: boolean;
  /** The past-tense replacements are in force. */
  housed: boolean;
  /** The simpler-words layer is in force. */
  simple: boolean;
}

/** One source of strings: a variant, an Easy Read layer, or the item itself. */
type VariantSource = Partial<Record<string, unknown>>;

/** The sources this context reads, most specific first. Exported because the
    option labels resolve over the same stack and must not grow a second one. */
export function variantSources(item: Item, ctx: VariantContext): readonly VariantSource[] {
  const layer = ctx.simple ? item.easyRead : undefined;
  const out: VariantSource[] = [];
  if (layer) {
    if (ctx.minor && layer.minorVariant) out.push(layer.minorVariant as VariantSource);
    if (ctx.housed && layer.housedVariant) out.push(layer.housedVariant as VariantSource);
    out.push(layer as VariantSource);
    return out;
  }
  if (ctx.minor && item.minorVariant) out.push(item.minorVariant as VariantSource);
  if (ctx.housed && item.housedVariant) out.push(item.housedVariant as VariantSource);
  out.push(item as unknown as VariantSource);
  return out;
}

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v !== "" ? v : undefined;

/** One source's answer for one field, in this voice, or undefined. */
function fromSource(src: VariantSource, field: VariantField, ctx: VariantContext): string | undefined {
  if (ctx.proxy) {
    const third = str(src[`${field}Proxy`]);
    if (third !== undefined) return third;
  } else if (ctx.selfService && field === "helpText") {
    const alone = str(src.helpTextSelf);
    if (alone !== undefined) return alone;
  }
  return str(src[field]);
}

/** The string this item actually renders for this field in this context. */
export function resolveVariant(item: Item, field: VariantField, ctx: VariantContext): string | undefined {
  for (const src of variantSources(item, ctx)) {
    const value = fromSource(src, field, ctx);
    if (value !== undefined) return value;
  }
  return undefined;
}

/** An answer label, over the same source stack: the simpler-words twin of the
    option when there is one, then the option, and the third-person label
    within whichever won. */
export function resolveOptionLabel(
  item: Item,
  option: { value: string; label: string; labelProxy?: string | undefined },
  ctx: VariantContext
): string {
  const layer = ctx.simple ? item.easyRead : undefined;
  const simpler = layer ? (layer.options ?? []).find((o) => o.value === option.value) : undefined;
  const chosen = simpler ?? option;
  return ctx.proxy && chosen.labelProxy ? chosen.labelProxy : chosen.label;
}

export const ModuleSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  title: z.string().min(1),
  /** The phase this module's questions belong to. Its items inherit it, so
      adding an item to a module can never leave a question unlabelled. */
  phase: PhaseSchema,
  /** Deterministic gate: module items are asked only when this condition holds. */
  entryCondition: ConditionSchema,
  /* -------------------------------------------------------------------------
     WHERE the module's questions are asked, when it matters.

     Modules default to the end of the queue, which is right for most of them:
     a follow-up nobody expects is better asked after the universal set than
     dropped into the middle of it. Two are different, and both come from the
     2026-08-11 review round (public register items 2 and 14): a question that
     only makes sense NEXT TO another question has to be asked next to it, or
     the pair reads as two unrelated screens. insertAfter names the CORE item
     the module's items follow; the gate still decides whether they are asked
     at all. Placement is display order only: no engine reads the queue, and
     the order-invariance proof in guards.test.ts holds the line.
  ------------------------------------------------------------------------- */
  insertAfter: z.string().optional(),
  /* -------------------------------------------------------------------------
     WHOSE QUESTIONS THESE ARE.

     A survivor-directed module asks the person what they want to happen about
     a disclosure of violence: whether they want help leaving, what they have
     to fall back on, and whether they would rather work with an advocate. All
     three are the person's own to answer, and all three are the questions
     VAWA (34 U.S.C. 12291(b)(2), 24 CFR 578.103(b)) and CPD-17-01 II.B.10
     build survivor-directed confidential access around. Asking a third party
     for them routes a survivor's safety information through somebody the
     survivor did not choose, which is the disclosure those rules exist to
     prevent, so the reference client drops every module carrying this flag
     from a proxy session and shows a neutral handoff instead.

     A FLAG RATHER THAN A LIST OF MODULE IDS (0.37.0-pilot, IR-55). The rule
     used to be a module id typed into the client. IR-55 split the safety
     follow-ups across two modules, so that the one asking what the person
     wants to happen next sits beside the disclosure it belongs to, and a
     hardcoded id would have been silently correct for one of the two and
     silently wrong for the other. That is the whole failure mode: the
     property belongs to the module, so the module carries it, and a safety
     module written tomorrow inherits the protection on the day it is written.
  ------------------------------------------------------------------------- */
  survivorDirected: z.boolean().optional(),
  items: z.array(ItemSchema)
});
export type Module = z.infer<typeof ModuleSchema>;

export const RuleSchema = z.object({
  id: z.string().regex(/^[A-Z]{2,4}-R[0-9]+$/),
  rationale: z.string().min(1),
  condition: ConditionSchema,
  effect: z.string().min(1),
  policyDependency: z.string().optional(),
  effectiveVersion: z.string().min(1),
  testRefs: z.array(z.string())
});
export type Rule = z.infer<typeof RuleSchema>;

export const SupportNeedBandSchema = z.object({
  min: z.number().int().nonnegative(),
  value: z.enum(["lower", "moderate", "high", "very_high"])
});

/* ---------------------------------------------------------------------------
   THE ONE PIECE OF NAMED-ANSWER SEMANTICS AN ENGINE READS BY ITSELF.

   evalCondition() answers gte/lte questions with only the condition and the
   answers in hand: it has no instrument to look the item up in, and giving it
   one would thread the spec through every caller of every gate. So the single
   fact it needs, which items carry a named answer that outranks every number,
   is declared HERE, next to CORE, in the same style and for the same reason:
   three layers have to agree about it (the instrument data, the condition
   evaluator, and the reference UI), and a constant all three import cannot
   drift the way three copies would.

   It is not a second source of truth. InstrumentSpecSchema's superRefine
   fails the parse in BOTH directions: an instrument declaring
   order: "above_every_number" that is not in this map, and an entry in this
   map the instrument does not declare. The two are checked against each other
   every time an instrument is loaded, including in CI.
--------------------------------------------------------------------------- */
export const ABOVE_EVERY_NUMBER: ReadonlyMap<string, string> = new Map([
  /* "I have never had a permanent place." More months since a permanent place
     than any number the box accepts, so every gte threshold is met and no lte
     threshold is. Trigger flag #225. */
  ["months_since_permanent_housing", "never"]
]);

/** True when this answer to this item is the named answer that outranks every
    number. Takes the raw value so both the engines and the UI can call it. */
export function isAboveEveryNumber(itemId: string, value: unknown): boolean {
  return typeof value === "string" && ABOVE_EVERY_NUMBER.get(itemId) === value;
}

/* ---------------------------------------------------------------------------
   THE ANSWER THAT IS A FLOOR (0.36.0-pilot, IR-46).

   Declared here for exactly the reason ABOVE_EVERY_NUMBER is: evalCondition()
   has the condition and the answers in hand and no instrument to look the item
   up in, and three layers (the instrument data, the condition evaluator, the
   reference UI) have to agree about which answers are a floor and where the
   floor is. InstrumentSpecSchema checks this map against the instrument in
   BOTH directions on every parse, so it is a shared constant rather than a
   second source of truth.

   The one entry today is the cumulative-months item. "More than a year, I am
   not sure how many months" is what a person actually knows about a life spent
   outside, and the alternative HEAT offered was to invent a number or to say
   "I do not know" and be recorded as having said nothing. 13 is the floor of
   what they said, and 13 is all that any rule may read.
--------------------------------------------------------------------------- */
export const AT_LEAST_ANSWERS: ReadonlyMap<string, ReadonlyMap<string, number>> = new Map([
  ["months_homeless_3yr", new Map([["more_than_12", 13]])]
]);

/** The declared floor for this answer to this item, or null when the answer is
    not a bounded one. Takes the raw value, like isAboveEveryNumber. */
export function lowerBoundOf(itemId: string, value: unknown): number | null {
  if (typeof value !== "string") return null;
  return AT_LEAST_ANSWERS.get(itemId)?.get(value) ?? null;
}


/* ---------------------------------------------------------------------------
   THE EASY READ MEANING-PARITY CHECK, as a function anyone can call.

   Exported so the same arithmetic runs in three places that must agree: the
   schema refine below (so no instrument can LOAD with a lost boundary), the
   readability suite (which reports them one by one), and any future authoring
   tool. It returns strings rather than throwing, because the caller decides
   whether a lost boundary is a parse error or a test failure.
--------------------------------------------------------------------------- */

/** Every field an Easy Read layer can put on the screen, per voice and per
    situation, resolved exactly the way the reference UI resolves them. */
export function easyReadRenderedVoices(item: Item): { voice: string; text: string }[] {
  const er = item.easyRead;
  if (!er) return [];
  const out: { voice: string; text: string }[] = [
    { voice: "standard", text: `${er.wording} ${er.helpText}` },
    { voice: "proxy", text: `${er.wordingProxy} ${er.helpTextProxy ?? er.helpText}` }
  ];
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const ev = er[v];
    if (!ev) continue;
    out.push({
      voice: `${v}/standard`,
      text: `${ev.wording ?? er.wording} ${ev.helpText ?? er.helpText}`
    });
    out.push({
      voice: `${v}/proxy`,
      text: `${ev.wordingProxy ?? ev.wording ?? er.wordingProxy} ${ev.helpTextProxy ?? ev.helpText ?? er.helpTextProxy ?? er.helpText}`
    });
  }
  return out;
}

/** Every STANDARD string of an item, joined. The corpus a mustMention entry
    has to be findable in, which is what stops the map being invented. */
export function standardStringsOf(item: Item): string {
  const rec = item as unknown as Record<string, unknown>;
  const fields = ["wording", "wordingProxy", "helpText", "helpTextProxy", "helpTextSelf", "rangeHint", "rangeHintProxy"];
  const out: string[] = [];
  for (const f of fields) if (typeof rec[f] === "string") out.push(rec[f] as string);
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const variant = rec[v] as Record<string, unknown> | undefined;
    if (!variant) continue;
    for (const f of fields) if (typeof variant[f] === "string") out.push(variant[f] as string);
  }
  for (const o of item.options ?? []) { out.push(o.label); if (o.labelProxy) out.push(o.labelProxy); }
  for (const na of item.namedAnswers ?? []) { out.push(na.label); out.push(na.labelProxy); }
  return out.join(" \n ");
}

const mentions = (text: string, any: readonly string[]): boolean =>
  any.some((a) => text.toLowerCase().includes(a.toLowerCase()));

/** Empty means the Easy Read layer carries every boundary its standard
    wording does, in every voice and variant it renders.

    The `lang` argument is which SPELLING LIST to match with, never a different
    rule: "es" reads entry.anyEs and is meant to be handed a LOCALIZED item
    (localizeItem output), so the standard strings and the Easy Read strings it
    reads are both Spanish and both directions are checked exactly as they are
    in English. Calling it with "es" on an entry that carries no anyEs is
    itself a problem, because a boundary nobody wrote in Spanish is a boundary
    the Spanish layer cannot be held to. */
export function checkEasyReadParity(item: Item, lang: "en" | "es" = "en"): string[] {
  const er = item.easyRead;
  if (!er) return [];
  const problems: string[] = [];
  const standard = standardStringsOf(item);
  const voices = easyReadRenderedVoices(item);
  for (const entry of er.mustMention) {
    const spellings = lang === "es" ? entry.anyEs : entry.any;
    if (!spellings || spellings.length === 0) {
      problems.push(
        `${item.id}: mustMention "${entry.concept}" carries no anyEs, so nothing holds the Spanish Easy Read to it. ` +
          `Write the Spanish spellings of the boundary, or the Spanish layer is gated on a shorter list than the English one.`
      );
      continue;
    }
    if (!mentions(standard, spellings)) {
      problems.push(
        `${item.id}: mustMention "${entry.concept}" (${spellings.join(" / ")}) is in no standard string of this item. ` +
          `A parity map may only name boundaries the question really carries, or it proves nothing.`
      );
    }
    for (const { voice, text } of voices) {
      if (!mentions(text, spellings)) {
        problems.push(
          `${item.id} easyRead ${voice}: the boundary "${entry.concept}" (${spellings.join(" / ")}) is gone. ` +
            `Simpler words may not be a smaller question.`
        );
      }
    }
  }
  return problems;
}

export const InstrumentSpecSchema = z
  .object({
    standard: z.literal("HEAT"),
    instrumentVersion: z.string().min(1),
    status: z.enum(["placeholder", "pilot", "production"]),
    questionCap: z.number().int().positive().max(37), // worst-case ASKED PATH 37; typical shorter (modules conditional). The raw item total (38) is higher: institutional_stay and housing_risk both key on living_situation, so they can never both be entered. History: 25→28 safety modules, →30 mortality items, →31 protective-history module, →31 (leave-help item added, imminent-loss item moved into housing_risk), →33 (pets_any in core + the one-item pets module), →33 unchanged (military_service moved out of core into the adult_context module, which every age band except under 18 enters: 23 core + 10 module items on the worst path, and an under-18 path is two questions shorter), →34 (health_heat_injury joins the core mortality-event items as the heat counterpart of the cold-injury question, owner flag 2026-08-01: 24 core + 10 module items on the worst path), →36 (two unscored follow-ups adopted from the public register on 2026-08-11: housing_worked_when in protective_history and support_types_needed in the new support_kinds module, each gated on a yes to its parent question: 24 core + 12 module items on the worst path), →37 (2026-09-04: safety_other_housing_resources, the third statutory element of 24 CFR 578.3 "homeless" (4), added to safety_routing. +1 on the DV path only, and only for someone already answering that module. inst_stay_length changed from a two-way bin to four length bands in the same release and cost nothing: it is the same question with answers a rule can count)
    core: z.array(ItemSchema).min(1),
    modules: z.array(ModuleSchema),
    rules: z.array(RuleSchema),
    /** PLACEHOLDER banding data for the Housing Support Need engine; replaced during validation. */
    supportNeedBands: z.array(SupportNeedBandSchema).min(1),
    /** Policy-editable rule thresholds (support-need construct v2). Defaults and
        the rationale for each value live in docs/SUPPORT_NEED_RULES.md; a CoC
        adjusts data here, never engine code. */
    supportNeedThresholds: z
      .object({
        crisisContactsHigh: z.number().int().positive(),
        monthsLongExposure: z.number().int().positive(),
        monthsModerate: z.number().int().positive()
      })
      .optional()
  })
  .superRefine((spec, ctx) => {
    const ids = new Set<string>();
    const allItems = [...spec.core, ...spec.modules.flatMap((m) => m.items)];
    for (const item of allItems) {
      if (ids.has(item.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `duplicate item id: ${item.id}` });
      }
      ids.add(item.id);
    }
    /* A core item has no module to inherit a phase from, so it has to name
       one. The alternative is a question that silently falls back to the
       generic label, which is exactly the drift moving the map into the
       instrument was meant to end. */
    for (const item of spec.core) {
      if (item.phase === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${item.id}: a core item must name its phase. Module items may inherit theirs; a core item has nothing to inherit from.`
        });
      }
    }
    /* A named answer belongs on an item that has no option list to put it
       in. On a select it would be a second, parallel answer list with its own
       rendering path, which is exactly the kind of duplicate surface that
       drifts out of voice. */
    for (const item of allItems) {
      if (item.namedAnswers === undefined) continue;
      if (item.responseType !== "integer_count" && item.responseType !== "year_month_approx") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${item.id}: namedAnswers on a ${item.responseType} item; use options`
        });
      }
      const seen = new Set<string>();
      for (const na of item.namedAnswers) {
        if (seen.has(na.value)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${item.id}: duplicate named answer ${na.value}` });
        }
        seen.add(na.value);
        if (na.order === "above_every_number" && ABOVE_EVERY_NUMBER.get(item.id) !== na.value) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}: named answer "${na.value}" claims above_every_number, but the engines' ABOVE_EVERY_NUMBER map does not carry it. Order semantics that only the data knows are order semantics no rule obeys.`
          });
        }
      }
    }
    /* Same both-directions check for the bounded answers. A floor the
       instrument does not offer is a rule nobody can trigger; an at_least
       answer the engines do not price is a bound no rule obeys. */
    for (const item of allItems) {
      for (const na of item.namedAnswers ?? []) {
        if (na.order !== "at_least") continue;
        if (AT_LEAST_ANSWERS.get(item.id)?.get(na.value) !== na.lowerBound) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}: named answer "${na.value}" declares lowerBound ${na.lowerBound}, which the engines' AT_LEAST_ANSWERS map does not carry. A bound only the data knows is a bound no rule obeys.`
          });
        }
      }
    }
    for (const [itemId, values] of AT_LEAST_ANSWERS) {
      const item = allItems.find((i) => i.id === itemId);
      for (const [value, bound] of values) {
        if (!item?.namedAnswers?.some((na) => na.value === value && na.order === "at_least" && na.lowerBound === bound)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `AT_LEAST_ANSWERS names ${itemId}."${value}" at ${bound}, which the instrument does not declare. A rule reading an answer nobody can give is a rule that can only rot.`
          });
        }
      }
    }
    for (const [itemId, value] of ABOVE_EVERY_NUMBER) {
      const item = allItems.find((i) => i.id === itemId);
      if (!item?.namedAnswers?.some((na) => na.value === value && na.order === "above_every_number")) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `ABOVE_EVERY_NUMBER names ${itemId}."${value}", which the instrument does not declare. A rule reading an answer nobody can give is a rule that can only rot.`
        });
      }
    }
    /* The institutional stay-length bands and the engines' months table are
       one fact in two places, so they are checked against each other in BOTH
       directions every time an instrument is loaded, including in CI. A band
       the engines cannot price is a question whose answer no rule reads; an
       entry the instrument does not offer is a rule nobody can trigger. */
    const stayItem = allItems.find((i) => i.id === INSTITUTIONAL_STAY_ITEM);
    if (stayItem !== undefined) {
      const offered = new Set((stayItem.options ?? []).map((o) => o.value));
      for (const v of offered) {
        if (!INSTITUTIONAL_STAY_MONTHS.has(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${INSTITUTIONAL_STAY_ITEM} offers "${v}", which INSTITUTIONAL_STAY_MONTHS does not price. A stay length no rule can count is a question with no answer.`
          });
        }
      }
      for (const v of INSTITUTIONAL_STAY_MONTHS.keys()) {
        if (!offered.has(v)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `INSTITUTIONAL_STAY_MONTHS prices "${v}", which ${INSTITUTIONAL_STAY_ITEM} does not offer. A rule reading an answer nobody can give is a rule that can only rot.`
          });
        }
      }
    }
    /* EASY READ. Three structural rules and the meaning-parity gate, run at
       LOAD time rather than only in the suite, for the same reason the
       institutional-stay table is: an instrument that lost a boundary is not
       a failing test, it is a question that asks less of somebody than the
       record says it did. */
    for (const item of allItems) {
      const er = item.easyRead;
      if (er === undefined) continue;
      const offered = new Map((item.options ?? []).map((o) => [o.value, o]));
      for (const eo of er.options ?? []) {
        const base = offered.get(eo.value);
        if (!base) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}: easyRead offers option "${eo.value}", which the item does not. Easy Read is a wording, never a different answer list.`
          });
          continue;
        }
        if (eo.label === base.label) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}: easyRead option "${eo.value}" repeats the label it overrides. A variant that changes nothing claims a decision nobody took.`
          });
        }
      }
      const seen = new Set<string>();
      for (const eo of er.options ?? []) {
        if (seen.has(eo.value)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${item.id}: easyRead names option ${eo.value} twice` });
        }
        seen.add(eo.value);
      }
      for (const problem of checkEasyReadParity(item)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    }
    const coreIds = new Set(spec.core.map((i) => i.id));
    for (const m of spec.modules) {
      if (m.insertAfter !== undefined && !coreIds.has(m.insertAfter)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `module ${m.id}: insertAfter "${m.insertAfter}" is not a core item id`
        });
      }
    }
    /* askWhen is a CORE mechanism, and it may not chain. A module item already
       has a gate (its module's), and an askWhen that reads another askWhen
       item would need a second pruning pass to settle. Both are refused here,
       in data, so the one-pass proof in conditions.ts holds by construction. */
    const named = (c: ConditionNode): string[] =>
      c.kind === "item" ? [c.itemId] : c.kind === "not" ? named(c.of) : c.of.flatMap(named);
    const gatedCoreIds = new Set(spec.core.filter((i) => i.askWhen !== undefined).map((i) => i.id));
    for (const m of spec.modules) {
      for (const item of m.items) {
        if (item.askWhen !== undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `module item ${item.id} carries askWhen; a module item is gated by its module`
          });
        }
      }
      for (const id of named(m.entryCondition)) {
        if (gatedCoreIds.has(id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `module ${m.id} is gated on ${id}, which is itself conditionally asked`
          });
        }
      }
    }
    for (const item of spec.core) {
      if (item.askWhen === undefined) continue;
      for (const id of named(item.askWhen)) {
        if (!coreIds.has(id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}.askWhen reads ${id}, which is not a core item`
          });
        } else if (gatedCoreIds.has(id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${item.id}.askWhen reads ${id}, which is itself conditionally asked (no gate chains)`
          });
        }
      }
    }
    const ruleIds = new Set<string>();
    for (const r of spec.rules) {
      if (ruleIds.has(r.id)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `duplicate rule id: ${r.id}` });
      }
      ruleIds.add(r.id);
    }
  });
export type InstrumentSpec = z.infer<typeof InstrumentSpecSchema>;

/**
 * Well-known core item IDs (spec v4 §5). Engines reference these constants,
 * never string literals scattered through code.
 */
export const CORE = {
  safetyDangerNow: "safety_danger_now",
  safetyMedicalNow: "safety_medical_now",
  safetyFleeingViolence: "safety_fleeing_violence",
  livingSituation: "living_situation",
  housingTrajectory: "housing_trajectory",
  monthsSincePermanentHousing: "months_since_permanent_housing",
  episodeStart: "episode_start",
  occasions3yr: "occasions_3yr",
  monthsHomeless3yr: "months_homeless_3yr",
  householdAdults: "household_adults",
  householdChildren: "household_children",
  childrenElsewhere: "children_elsewhere",
  ageCategory: "age_category",
  /** Module item (adult_context) since 0.15.0-pilot: never asked under 18. */
  militaryService: "military_service",
  incomeAny: "income_any",
  housingWorkedBefore: "housing_worked_before",
  naturalSupport: "natural_support",
  functionalSupportNeed: "functional_support_need",
  disablingCondition: "disabling_condition",
  crisisContacts12mo: "crisis_contacts_12mo",
  healthColdInjury: "health_cold_injury",
  healthHeatInjury: "health_heat_injury",
  healthOverdoseYear: "health_overdose_year",
  healthSuicideAttemptYear: "health_suicide_attempt_year",
  barrierActiveEviction: "barrier_active_eviction",
  barrierMissingId: "barrier_missing_id",
  imminentHousingLoss: "imminent_housing_loss",
  petsAny: "pets_any",
  petPaperwork: "pet_paperwork",
  /** Module items (protective_history, support_kinds), added 2026-08-11. Both
      are unscored by design: they exist so a plan can be written, and no rule
      may ever read them. */
  housingWorkedWhen: "housing_worked_when",
  supportTypesNeeded: "support_types_needed"
} as const;

/**
 * Terms that must never appear in item IDs or scoring-relevant wording.
 * Protected characteristics are permanently excluded from scoring (spec v4 §5).
 * Lexical guard only; construct-level review is the real control.
 */
export const PROHIBITED_SCORING_TERMS = [
  "race",
  "ethnicity",
  "gender",
  "national_origin",
  "religion",
  "diagnosis",
  "sexual_orientation"
] as const;

/* ---------------------------------------------------------------------------
   TRANSLATIONS (IR-15). A parallel data file per language, never a second
   instrument: see the block comment at the head of translation.ts for why the
   Spanish cannot live inside core.json and what the item-version parity gate
   is protecting. Re-exported here so every reader (the reference UI, the
   parity gate, the voice and readability gates) imports one module.
--------------------------------------------------------------------------- */
export * from "./translation.js";
