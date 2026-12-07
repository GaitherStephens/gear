/* ---------------------------------------------------------------------------
   THE HONEST-ANSWER SWEEP (owner ruling, 2026-08-28; trigger flag #225).

   WHAT WENT WRONG. months_since_permanent_housing counted months, and its help
   text told anyone who had never had a permanent place to "choose 'I do not
   know'". The engines treat I-do-not-know as MISSING. So the instrument took a
   fact the person stated plainly, one of the least ambiguous facts a person
   can state about their own housing history, and wrote it into the record as
   an absence of information. The person knew. The record said nobody did.

   That is a class of defect, not one question, so every core and module item
   was swept for it: help text that instructs a workaround answer, a truthful
   state with no option to hold it, a numeric range whose bounds exclude an
   honest answer, and an option label that misdescribes what the rules do. Four
   items changed. The findings that were left were recorded as IR-24 to IR-29.

   WHAT THIS FILE PROVES, in three parts.

   1. NOTHING ELSE MOVED. sweep.ts enumerates one session per answer a person
      could already give, 263 of them; the digests were taken from the build
      before any of this existed and are committed as sweep-baseline.json. Every
      one still matches. Two case ids are new, and both are new because a
      ceiling was raised, so they are answers nobody could enter before.

   2. THE HONESTY FLOOR HOLDS. An honest answer may never be treated worse than
      "I do not know" would have been, because a person who tells the truth
      must never pay for it. Expressed as four properties, checked over a
      matrix of surrounding sessions rather than one example.

   3. THE NEW ANSWERS MEAN WHAT THE INSTRUMENT SAYS THEY MEAN. Every rule that
      reads either item is exercised against the new value, and each expected
      difference is named. The prose reasoning lives in
      docs/CHRONICITY_RULES.md and in each item's Evidence Register entry; this
      is the executable half of it.

   Regenerate the baseline (only when a change is MEANT to move an old payload,
   and say so in the commit):
     HEAT_WRITE_SWEEP_BASELINE=1 npx vitest run packages/test-scenarios/src/honestAnswers.test.ts
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canonicalize, checkConsistency, evalCondition, pruneUnaskedAnswers, runAssessment,
  type AnswerState, type AssessmentInput
} from "@heat/assessment-engine";
import { ABOVE_EVERY_NUMBER, CORE, isAboveEveryNumber, type Item } from "@heat/instrument-schema";
import type { AssessmentResultPayload, LocalConfig } from "@heat/output-schema";
import localConfigJson from "../../../configs/demo-coc/local-config.json";
import baselineJson from "./sweep-baseline.json";
import { ADDED_KEYS_0_76, ADDED_KEYS_0_85, ADDED_OR_RESTAMPED_KEYS_0_32, CASES, SWEEP_ASOF, SWEEP_BASE, digestSubject, instrument, legacyShape, sweepInput } from "./sweep.js";
import { CHRONICITY_RULES_VERSION, HUD_CATEGORY_RULES_VERSION } from "@heat/chronicity-engine";
import { SCHEMA_VERSION } from "@heat/output-schema";
import { determined } from "./scenarios.js";

const localConfig = localConfigJson as LocalConfig;
const ALL_ITEMS: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
const baseline = baselineJson as { cases: Record<string, string> };

/** The canonical payload, with the version STAMPS normalised out and the keys
    0.32.0-pilot added removed again (see legacyShape and digestSubject in
    sweep.ts: neither a version bump nor an added field is a result), hashed.
    Everything a determination consists of is still hashed as written. */
const digest = (p: AssessmentResultPayload) =>
  createHash("sha256").update(digestSubject(canonicalize(legacyShape(p)))).digest("hex").slice(0, 16);

/** The digest of the payload EXACTLY as it ships, nothing normalised except
    the instrument version. Used only by the shape proof below, which has to be
    able to see the keys the baseline digest deliberately cannot. */
const rawDigest = (p: AssessmentResultPayload) =>
  createHash("sha256").update(digestSubject(canonicalize(p))).digest("hex").slice(0, 16);

/* THE SWEEP CASES THAT DID NOT EXIST BEFORE.

   Every entry here is an answer NOBODY COULD GIVE when the baseline was taken,
   so none of them can have changed an old session: a case that is new is a case
   the baseline never held. Two kinds so far, and each says which kind it is.
   A raised ceiling (0.26.0-pilot) and a new option (0.30.0-pilot) are both
   additive to the answer space and neither is additive to the RESULT space,
   which is what the "no baseline case moved" test above is for. */
const MATRIX_REASON =
  "0.30.0-pilot (IR-25). The living-situation by occasions matrix is enumerated from the instrument's own option list, so each new option brings its three matrix rows with it. The rows exist to cover the start-date gate, which reads both items; transitional housing joins the two housed answers on the gate's exclusion list because its qualifying period has ended.";

const ADDED_BY_THIS_CHANGE: Record<string, string> = {
  "months_since_permanent_housing=1200":
    "The ceiling rose from 600 to 1200 months. 600 is fifty years, and a person over sixty whose last permanent place was longer ago than that had to enter a number they knew was too small.",
  "occasions_3yr=136":
    "The ceiling rose from 36 to 136 separate times. A separate time needs one night out and a seven-night housed break, so at most 136 of them fit in three years; 36 was the count of MONTHS in the window and was never the count of times.",
  "living_situation=safe_haven":
    "0.30.0-pilot (IR-25). A safe haven is named in the chronic definition at 24 CFR 578.3 (1)(i) and had no choice on the screen, so the 575 sessions per 10,000 who answered somewhere else included people whose situation the regulation names explicitly. It distills to a qualifying situation, exactly like an emergency shelter.",
  "living_situation=motel_paid":
    "0.30.0-pilot (IR-25). A motel or hotel paid for by a charitable organisation or a government program is inside the shelter paragraph at 24 CFR 578.3 (1)(ii), and had no choice on the screen. It distills to a qualifying situation. A self-paid room is NOT this answer and still belongs under somewhere else, which is why the option label and the help both name who paid.",
  "living_situation=transitional_housing":
    "0.30.0-pilot (IR-25). Transitional housing is named in 24 CFR 578.3 (1)(ii), so this session is HUD Category 1, and it is absent from the chronic definition at (1)(i), so the chronicity engine rules it out on the situation (CH-R8b) whatever the duration answers say. One answer, two paragraphs, two opposite readings, both correct.",
  "matrix:safe_haven/occ0": MATRIX_REASON, "matrix:safe_haven/occ1": MATRIX_REASON, "matrix:safe_haven/occ4": MATRIX_REASON,
  "matrix:motel_paid/occ0": MATRIX_REASON, "matrix:motel_paid/occ1": MATRIX_REASON, "matrix:motel_paid/occ4": MATRIX_REASON,
  "matrix:transitional_housing/occ0": MATRIX_REASON,
  "matrix:transitional_housing/occ1": MATRIX_REASON,
  "matrix:transitional_housing/occ4": MATRIX_REASON,
  /* --- 0.32.0-pilot (external review verification) --- */
  "inst_stay_length=under_1_month":
    "0.32.0-pilot. inst_stay_length used to be a two-way bin (under 90 days / 90 or more), which answers whether 24 CFR 578.3 treats the stay as a BREAK and carries no length, so the half of the clause that INCLUDES a short stay in the 12-month total could never be applied. The item now collects a length in bands; this is the shortest one and credits 0 whole months, which is the band's honest lower bound.",
  "inst_stay_length=one_to_two_months":
    "0.32.0-pilot. The second length band on the same item. Credits 1 whole month toward the 3-year total under 24 CFR 578.3 (1)(ii), the band's lower bound, because an approximation that opens a pathway may only ever round down.",
  "inst_stay_length=two_to_90_days":
    "0.32.0-pilot. The longest band still under the regulation's 90-day line. Credits 2 whole months, the band's lower bound. This is the answer the verification's Run A person gives (a 60-day hospital stay entered from unsheltered).",
  "safety_other_housing_resources=yes":
    "0.32.0-pilot. Element (iii) of 24 CFR 578.3 “homeless” (4), which is conjunctive and was never collected: GEAR read element (i) and asserted (ii) and (iii) in the sentence it printed. A yes means the person reports resources or support networks that could obtain other permanent housing, so element (iii) is not met and Category 4 does not apply on these answers. Safety routing is untouched: it keys on the fleeing answer alone.",
  "safety_other_housing_resources=no":
    "0.32.0-pilot. The same new element, answered no: the person lacks the resources or support networks to obtain other permanent housing, which is the state 24 CFR 578.3 “homeless” (4)(iii) describes. With (i) and (ii) it completes Category 4.",
  "safety_other_housing_resources:unknown":
    "0.32.0-pilot. Not knowing whether there are resources leaves element (iii) open. It is never read as a no in either direction: the category comes back unable to determine, naming the element, and nothing about routing or supports changes.",
  "safety_other_housing_resources:declined":
    "0.32.0-pilot. Declining leaves element (iii) open and is never scored as an absence (CPD-17-01). Same outcome as not knowing, kept as its own case because declining and not knowing are two different facts about a record.",
  "safety_other_housing_resources:not_asked":
    "0.32.0-pilot. The item is gated behind the fleeing answer, so for most sessions it is never asked at all, and a question nobody asked is not a gap in the person's record. Kept as its own case for the same reason the other two are."
};

/* THE ANSWER THAT NO LONGER EXISTS.

   A retired option is the one shape of change the sweep could not express: the
   baseline holds a case for an answer that is not on the screen any more, and
   the "no baseline case disappeared" proof below would fail with no way to say
   why. It is not the same thing as a case quietly vanishing, which is what
   that proof exists to catch, so it gets its own named list with the same
   burden of explanation as a move. */
const RETIRED_BY_THIS_CHANGE: Record<string, string> = {
  "inst_stay_length=under_90":
    "0.32.0-pilot. The two-way bin was replaced by four length bands on the same item, so \"under_90\" is no longer an answer anybody can give; the three bands that replaced it are in the added list above and cover the same span of stays with a length in them. Nothing about the 90-day line moved: every band except ninety_plus distills to under_90 for every rule that reads the line, and @heat/instrument-schema checks the bands and the months table against each other in both directions on every parse."
};

/* THE SESSIONS THAT MOVED SINCE THE BASELINE, EACH NAMED WITH BOTH DIGESTS.

   The baseline file is deliberately never regenerated. A rewritten fixture
   proves nothing about what it used to say, and "say so out loud" is worth more
   as a digest written down than as a sentence in a commit message. Every move
   is pinned from both ends, so a case moving that nobody named still fails, and
   a named case that did not actually move fails too.

   --- 0.30.0-pilot (v0.64.0) ---

   The adult-context gate now opens when the age answer is MISSING, so the
   three sweep cases that leave age_category unanswered pick up two module
   questions and their payloads change. The baseline file is deliberately NOT
   regenerated for them: a rewritten fixture proves nothing about what it used
   to say, and "say so out loud" is worth more as a digest written down than as
   a sentence in a commit message. The old digest and the new one are both here,
   so the move is pinned from both ends and a fourth case moving still fails.

   Why each one is more correct: the module holds the military-service question,
   and an adult veteran whose age answer was missing was never asked it, losing
   the veteran flag, the SSVF / HUD-VASH / HCHV offer, and the veteran
   discussion option. Nothing a determination reads moved; adultContextGate.test.ts
   proves that case by case, and it is the whole of what changed here. */
const MOVED_BY_THIS_CHANGE: Record<string, { from: string; to: string; why: string }> = {
  "age_category=under_18": {
    from: "4b032de98b03bc3f", to: "ff791a4d97098209",
    why: "IR-38. ID-R8 now offers the youth transitional-housing conversation to an under-18 respondent as well as an 18-to-24 one. HUD's own youth definition (YHDP, RHY, Category 3) is under 25 and names unaccompanied minors, and the option ended at 18, which put a cliff at the boundary the youth system exists to bridge. Nothing a determination touches moved: screeningOut.test.ts proves the minor payload is still byte-identical to the adult's once flags, offers, this one added conversation and the veteran asked-or-not fact are removed. The added entry is a suppression note here, because demo-coc does not offer TH. Moved a second time in v0.76.0, for the reason age_category=18_24 and military_service=yes moved for the first time: the suppression sentence itself was rewritten (see those two entries)."
  },
  "age_category=18_24": {
    from: "8545fab552bdabf5", to: "bceff7815b909a94",
    why: "Ruling 4 of 2026-09-07 (\"why recommend shelter if the community doesn't have it?\"). The local configuration block was renamed from `inventory` to `interventions` and its per-type entry from `available` to `offered`, with a community's own name and note beside it, and the SUPPRESSION SENTENCE was rewritten with it: \"Not present in Demo CoC inventory\" became \"Transitional housing: not offered in Demo CoC per configuration\", followed by the community's own note. That sentence is the record's explanation of why a fitting option was not raised, a worker reads it and a community counts it, so it is a content change and it is named here rather than allowed through the shape list. This session reaches it because ID-R8 offers the youth transitional-housing conversation and demo-coc does not run transitional housing. No determination moved: the value, the status, the arithmetic, the reasoning and the facts object are byte for byte what they were."
  },
  "military_service=yes": {
    from: "8ec75e3708b88381", to: "97c1d5d7a81fe24d",
    why: "Ruling 4 of 2026-09-07 (\"why recommend shelter if the community doesn't have it?\"). The local configuration block was renamed from `inventory` to `interventions` and its per-type entry from `available` to `offered`, with a community's own name and note beside it, and the SUPPRESSION SENTENCE was rewritten with it: \"Not present in Demo CoC inventory\" became \"Transitional housing: not offered in Demo CoC per configuration\", followed by the community's own note. That sentence is the record's explanation of why a fitting option was not raised, a worker reads it and a community counts it, so it is a content change and it is named here rather than allowed through the shape list. This session reaches it because ID-R8 offers the youth transitional-housing conversation and demo-coc does not run transitional housing. No determination moved: the value, the status, the arithmetic, the reasoning and the facts object are byte for byte what they were. This session reaches it through the veteran half of ID-R8 rather than the youth half."
  },
  "episode_start=2016-07": {
    from: "6e8154d8b02b1194", to: "fe5f63e0888d4b85",
    why: "IR-36, the saturated-window half of the tolerance band. The base session says 14 cumulative months in three years and a period beginning ten years ago. The old gate computed a 36-month floor from the ceiling of the window, found 14 below it, and voided the whole determination. 36 is not a claim about a length, it is the edge of the window, and 14 is itself over the 12-month criterion, so the two answers agree about everything the rule reads. The conflict is still recorded and printed; the determination now proceeds on the lower figure and reaches meets_on_entered_information. No case with a disagreement outside the band moved, which is what the rest of this file's digests show.",
  },
  "age_category:declined": {
    from: "bf0bd0a82a3a8167", to: "7c39edda340ad178",
    why: "Declining to give an age no longer closes the adult module, so the veteran question is asked and the veteran pathway survives."
  },
  "age_category:unknown": {
    from: "bf0bd0a82a3a8167", to: "7c39edda340ad178",
    why: "Not knowing an age no longer closes the adult module. Same reason, different kind of absence."
  },
  "age_category:not_asked": {
    from: "bf0bd0a82a3a8167", to: "7c39edda340ad178",
    why: "An age nobody asked about no longer closes the adult module. A gap in the interview is not a fact about the person."
  },

  /* --- 0.32.0-pilot (external review verification), five sessions ---

     Four of them are the same person in a facility, and the fifth is the
     person who said someone is hurting them. Nobody else in the sweep moved,
     which is the claim: two legal fixes that are narrow by construction did
     not leak into any session they were not about. */
  "living_situation=institution": {
    from: "29e7893d0de0dd61", to: "a00101cc7bf5961a",
    why: "24 CFR 578.3 “chronically homeless” (1)(ii) includes an institutional stay of fewer than 90 days in the 12-month total when the person was on the street, in a safe haven or in an emergency shelter immediately before entry. GEAR implemented the break half of that clause and never the inclusion half, because the item asked a yes/no about the 90-day line and carried no length. Two things move this session: the base answer is now a length band (two months, up to 90 days) instead of the retired bin, and the facility branch is evaluated BEFORE CH-R7 so the credited total is what the short-duration ruling reads. CH-R9a, the rule that says a qualifying short stay counts toward the twelve months, could not fire at all before: CH-R7 returned first, every time, which is the defect. More correct because the arithmetic the regulation prescribes is now performed and is stated in the trace."
  },
  "matrix:institution/occ0": {
    from: "0b5cbf598b737e0d", to: "d6ab14d94af3eca3",
    why: "Same change, on the living-situation by occasions matrix row with zero occasions. The matrix rows exist because the episode-start gate reads both items; they move here for the institutional-time reason above and for nothing else."
  },
  "matrix:institution/occ1": {
    from: "7c863005e4ffd8bb", to: "ba914f5d09e048ce",
    why: "Same change, one occasion. The credited total now includes the qualifying facility months and the trace says whether they were included, excluded, or unavailable."
  },
  "matrix:institution/occ4": {
    from: "3e09fad264500a37", to: "06a7c3cfd90b7d8a",
    why: "Same change, four occasions, which is the row where the credit can actually decide the episodic pathway: 4 occasions and a total that reaches 12 months once the qualifying stay is counted is exactly the case 578.3 (1)(ii) was written for."
  },
  "safety_fleeing_violence=yes": {
    from: "446c1f610dd5b537", to: "507d24b394dda9b9",
    why: "Two moves, both required. (1) 24 CFR 578.3 “homeless” (4) is conjunctive and GEAR read one of its three elements while its printed sentence asserted all three. Element (ii) is now read from natural_support and element (iii) from a new question on this path, and with element (iii) unanswered in this session the category is unable_to_determine instead of category_4_safety. That is more correct in the strict sense: the record does not contain what the paragraph requires, and recording the category anyway was the tool asserting facts nobody had collected. Nothing a survivor receives narrows, because safety routing (IA-R2), the DV provider choice and every support key on the fleeing answer alone and are untouched. (2) IA-R2 is now marked sensitive, so its statement stays off every printed copy in both views, which is the VAWA half of this release."
  },

  /* --- v0.106.0 (decision D-200, feedback flag 581), thirteen sessions ---

     Every one moved by a reason sentence, one checklist line, or the RRH
     disposition for someone who still has a place to stay. No chronicity
     value, status, arithmetic or reasoning moved in any of them. */
  "disabling_condition:not_asked": {
    from: "422faab10835eb01", to: "16a1155fe091ddf6",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (1) The disability documentation line is on the chronicity checklist only when the long-lasting condition question was put (answered, declined or not known). In this session it was never asked, so the line is no longer listed. The determination (unable to determine, with the disability question named as the one that would settle it), its status, the arithmetic, the reasoning and the PSH option are byte for byte what they were; only the checklist lost one line, and the outstanding-document count in prioritizationFacts went from 2 to 1 with it."
  },
  "housing_trajectory=institutional_discharge": {
    from: "17e16be9f01c4cf7", to: "c4685ac7dba865c8",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (4) The medical respite offer (SS-R17) still fires on any facility exit; fired on the facility answer alone, its reason now says plainly that the facility answer brought it up and that it fits only if they are still healing. The rule, its trigger and its sensitive flag are unchanged; only the reason sentence moved."
  },
  "income_any:declined": {
    from: "d1c8faaff1df072c", to: "8557ec641a1d9976",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (2) The ID-R4 reason said 'income supports would need development' for anyone without a yes, which read a declined income answer as no income. It now says income was not answered and to ask about it. Disposition and determinations unchanged; only the reason sentence moved."
  },
  "income_any:not_asked": {
    from: "d1c8faaff1df072c", to: "8557ec641a1d9976",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (2) Same reason sentence as income_any:declined: an income question never asked is worded as not answered, never as no income. Only the sentence moved."
  },
  "income_any:unknown": {
    from: "d1c8faaff1df072c", to: "8557ec641a1d9976",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (2) Same reason sentence as income_any:declined: an 'I do not know' about income is worded as not answered, never as no income. Only the sentence moved."
  },
  "living_situation=doubled_up": {
    from: "a6361aa05ff3d818", to: "76e6aabb72570bd8",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "living_situation=own_housing": {
    from: "a34fca11de56cc09", to: "fedf6612c5ae8af0",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:doubled_up/occ0": {
    from: "3111ee8d2e101dfc", to: "a71e9da796e8deb5",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=doubled_up, on the matrix row with zero occasions. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:doubled_up/occ1": {
    from: "a014d7b204956664", to: "4537c08a4baa125b",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=doubled_up, one occasion. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:doubled_up/occ4": {
    from: "22d2cac6aa546f66", to: "663c76dbb69e5442",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=doubled_up, four occasions. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:own_housing/occ0": {
    from: "a719b6580f34b568", to: "df82033acfc821c8",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=own_housing, zero occasions. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:own_housing/occ1": {
    from: "d68e70f4258be27f", to: "0ca14ef96f1998a3",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=own_housing, one occasion. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  },
  "matrix:own_housing/occ4": {
    from: "ed82acc0fbc764ab", to: "c46179cb9a5e9700",
    why: "Decision D-200 (Gaither, 2026-12-07, from feedback flag 581: results must never imply an answer that was not given). Same move as living_situation=own_housing, four occasions. (3) Rapid re-housing no longer leads for someone who is staying with family or friends or in their own place and is not fleeing violence: the ID-R4 option is 'consider' with a reason that says it becomes the conversation only if this place is lost, because RRH serves people who are literally homeless (Category 1) or fleeing violence (Category 4). The option, its rule id, its open item and every determination are unchanged; only the disposition and the reason sentence of ID-R4 moved."
  }
};

/* ---------------------------------------------------------------------------
   0.42.0-pilot (v0.99.0, outside review 2026-10): TWO RULE STATEMENTS WERE
   REWORDED, AND THE MOVE THEY CAUSE IS PROVED TEXT-ONLY RATHER THAN LISTED.

   SN-R5 fires in the base session (unsheltered, 14 months), so rewording its
   statement moves the digest of every sweep case that keeps that answer:
   most of the sweep. Pinning a few hundred new digests by hand would prove
   only that they were copied. The proof here is stronger and shorter: put
   the OLD sentence back into the canonical payload and the digest has to be
   the baseline's, byte for byte (or a named move's `to`). Nothing but the
   sentence can therefore have moved. Every case the rewording reaches is
   still NAMED, in STATEMENT_ONLY_MOVED_0_42 below, and the list is held
   equal to the set that actually moved in both directions.

   Why each one is more correct:
     SN-R5  the source (Roncarati et al. 2018, PMC6142967) measured 445
            Boston adults sleeping outside, 2000-2009, against the
            Massachusetts adult population (SMR 9.8). It did not test a
            12-month line and did not compare with "housed peers"; the
            sentence now says what was found and in whom (finding 12).
     SN-R11 the item counts heavy smoke as well as heat (public register item
            3, adopted); the rule said heat illness only (finding 3).
--------------------------------------------------------------------------- */
const STATEMENTS_REWORDED_0_42: { ruleId: string; from: string; to: string }[] = [
  { ruleId: "SN-R5",
    from: "Living unsheltered with 12 or more months homeless in three years carries roughly ten times the mortality of housed peers.",
    to: "Living unsheltered with 12 or more months homeless in three years marks a high risk of death. " +
      "A Boston study followed 445 adults who slept outside, from 2000 to 2009. " +
      "Their death rate, adjusted for age, was about 10 times that of Massachusetts adults." },
  { ruleId: "SN-R11",
    from: "A past heat illness needing medical care, like a past cold injury, marks the danger of exposure without housing.",
    to: "A past heat illness or heavy smoke that needed medical care, like a past cold injury, marks the danger of exposure without housing." }
];
/* The 241 sweep cases the two rewordings reach: every case in which SN-R5 fires
   (the base session is unsheltered with 14 months, so almost all of them), and
   health_heat_injury=yes for SN-R11. Each is pinned by the test below to move
   by those sentences and by nothing else. */
const STATEMENT_ONLY_MOVED_0_42: string[] = [
  "age_category:declined", "age_category:not_asked", "age_category:unknown", "age_category=18_24",
  "age_category=25_34", "age_category=35_44", "age_category=45_54", "age_category=55_59",
  "age_category=60_61", "age_category=62_plus", "age_category=under_18",
  "barrier_active_eviction:declined", "barrier_active_eviction:not_asked",
  "barrier_active_eviction:unknown", "barrier_active_eviction=no", "barrier_active_eviction=yes",
  "barrier_missing_id:declined", "barrier_missing_id:not_asked", "barrier_missing_id:unknown",
  "barrier_missing_id=no", "barrier_missing_id=yes", "base", "children_elsewhere:declined",
  "children_elsewhere:not_asked", "children_elsewhere:unknown", "children_elsewhere=no",
  "children_elsewhere=yes", "crisis_contacts_12mo:declined", "crisis_contacts_12mo:not_asked",
  "crisis_contacts_12mo:unknown", "crisis_contacts_12mo=0", "crisis_contacts_12mo=1",
  "crisis_contacts_12mo=12", "crisis_contacts_12mo=200", "crisis_contacts_12mo=3",
  "crisis_contacts_12mo=36", "crisis_contacts_12mo=4", "crisis_contacts_12mo=6",
  "disabling_condition:declined", "disabling_condition:not_asked", "disabling_condition:unknown",
  "disabling_condition=no", "disabling_condition=yes", "dv_provider_pref:declined",
  "dv_provider_pref:not_asked", "dv_provider_pref:unknown", "dv_provider_pref=either",
  "dv_provider_pref=no", "dv_provider_pref=yes", "episode_start:declined",
  "episode_start:not_asked", "episode_start:unknown", "episode_start=2016-07",
  "episode_start=2024-07", "episode_start=2025-07", "episode_start=2025-08",
  "episode_start=2026-07", "functional_support_need:declined", "functional_support_need:not_asked",
  "functional_support_need:unknown", "functional_support_need=no", "functional_support_need=yes",
  "health_cold_injury:declined", "health_cold_injury:not_asked", "health_cold_injury:unknown",
  "health_cold_injury=no", "health_cold_injury=yes", "health_heat_injury:declined",
  "health_heat_injury:not_asked", "health_heat_injury:unknown", "health_heat_injury=no",
  "health_heat_injury=yes", "health_overdose_year:declined", "health_overdose_year:not_asked",
  "health_overdose_year:unknown", "health_overdose_year=no", "health_overdose_year=yes",
  "health_suicide_attempt_year:declined", "health_suicide_attempt_year:not_asked",
  "health_suicide_attempt_year:unknown", "health_suicide_attempt_year=no",
  "health_suicide_attempt_year=yes", "household_adults:declined", "household_adults:not_asked",
  "household_adults:unknown", "household_adults=0", "household_adults=1", "household_adults=12",
  "household_adults=20", "household_adults=3", "household_adults=4", "household_adults=6",
  "household_children:declined", "household_children:not_asked", "household_children:unknown",
  "household_children=0", "household_children=1", "household_children=12", "household_children=15",
  "household_children=3", "household_children=4", "household_children=6",
  "housing_trajectory:declined", "housing_trajectory:not_asked", "housing_trajectory:unknown",
  "housing_trajectory=doubled_up", "housing_trajectory=institutional_discharge",
  "housing_trajectory=motel_hotel", "housing_trajectory=other",
  "housing_trajectory=own_housing_eviction", "housing_trajectory=shelter_or_transitional",
  "housing_trajectory=unsheltered", "housing_worked_before:declined",
  "housing_worked_before:not_asked", "housing_worked_before:unknown", "housing_worked_before=no",
  "housing_worked_before=yes", "housing_worked_factor:declined", "housing_worked_factor:not_asked",
  "housing_worked_factor:unknown", "housing_worked_factor=community",
  "housing_worked_factor=health_care", "housing_worked_factor=other",
  "housing_worked_factor=routine", "housing_worked_factor=safe_stable",
  "housing_worked_factor=services", "housing_worked_factor=steady_money",
  "housing_worked_factor=support_person", "housing_worked_when:declined",
  "housing_worked_when:not_asked", "housing_worked_when:unknown",
  "housing_worked_when=child_or_teen", "housing_worked_when=longer_ago",
  "housing_worked_when=past_3_years", "imminent_housing_loss:declined",
  "imminent_housing_loss:not_asked", "imminent_housing_loss:unknown", "imminent_housing_loss=no",
  "imminent_housing_loss=yes", "income_any:declined", "income_any:not_asked", "income_any:unknown",
  "income_any=no", "income_any=yes", "inst_discharge_soon:declined",
  "inst_discharge_soon:not_asked", "inst_discharge_soon:unknown", "inst_discharge_soon=no",
  "inst_discharge_soon=yes", "inst_prior_situation:declined", "inst_prior_situation:not_asked",
  "inst_prior_situation:unknown", "inst_prior_situation=no", "inst_prior_situation=yes",
  "inst_stay_length:declined", "inst_stay_length:not_asked", "inst_stay_length:unknown",
  "inst_stay_length=ninety_plus", "inst_stay_length=one_to_two_months",
  "inst_stay_length=two_to_90_days", "inst_stay_length=under_1_month",
  "living_situation=unsheltered", "matrix:unsheltered/occ0", "matrix:unsheltered/occ1",
  "matrix:unsheltered/occ4", "military_service:declined", "military_service:not_asked",
  "military_service:unknown", "military_service=no", "military_service=yes",
  "months_homeless_3yr=12", "months_homeless_3yr=36", "months_since_permanent_housing:declined",
  "months_since_permanent_housing:not_asked", "months_since_permanent_housing:unknown",
  "months_since_permanent_housing=0", "months_since_permanent_housing=1",
  "months_since_permanent_housing=12", "months_since_permanent_housing=1200",
  "months_since_permanent_housing=3", "months_since_permanent_housing=36",
  "months_since_permanent_housing=4", "months_since_permanent_housing=6",
  "months_since_permanent_housing=600", "natural_support:declined", "natural_support:not_asked",
  "natural_support:unknown", "natural_support=no", "natural_support=yes", "occasions_3yr:declined",
  "occasions_3yr:not_asked", "occasions_3yr:unknown", "occasions_3yr=0", "occasions_3yr=1",
  "occasions_3yr=12", "occasions_3yr=136", "occasions_3yr=3", "occasions_3yr=36",
  "occasions_3yr=4", "occasions_3yr=6", "pet_paperwork:declined", "pet_paperwork:not_asked",
  "pet_paperwork:unknown", "pet_paperwork=no", "pet_paperwork=yes", "pets_any:declined",
  "pets_any:not_asked", "pets_any:unknown", "pets_any=no", "pets_any=yes",
  "safety_danger_now:declined", "safety_danger_now:not_asked", "safety_danger_now:unknown",
  "safety_danger_now=no", "safety_danger_now=yes", "safety_fleeing_violence:declined",
  "safety_fleeing_violence:not_asked", "safety_fleeing_violence:unknown",
  "safety_fleeing_violence=no", "safety_fleeing_violence=yes", "safety_leave_help:declined",
  "safety_leave_help:not_asked", "safety_leave_help:unknown", "safety_leave_help=no",
  "safety_leave_help=not_sure", "safety_leave_help=yes", "safety_medical_now:declined",
  "safety_medical_now:not_asked", "safety_medical_now:unknown", "safety_medical_now=no",
  "safety_medical_now=yes", "safety_other_housing_resources:declined",
  "safety_other_housing_resources:not_asked", "safety_other_housing_resources:unknown",
  "safety_other_housing_resources=no", "safety_other_housing_resources=yes",
  "support_types_needed:declined", "support_types_needed:not_asked",
  "support_types_needed:unknown", "support_types_needed=life_skills",
  "support_types_needed=life_skills+money_benefits+work+rides+health+home_upkeep+other"
];
/* ---------------------------------------------------------------------------
   0.43.0-pilot (v0.99.2): ONE OFFER GAINED TWO PLAIN SENTENCES, PROVED THE
   SAME WAY.

   SS-R14 fires on health_overdose_year = yes, and that item counts a drinking
   emergency as well as a drug one. The offer named naloxone and never said
   what it does not do, so on the owner's ruling it now says "Naloxone works
   for opioid overdoses. It does not work for alcohol." The rule, its
   condition and its sensitive flag are unchanged. One sweep case fires it,
   and putting the old sentence back has to give the baseline digest.
--------------------------------------------------------------------------- */
const STATEMENTS_REWORDED_0_43: { ruleId: string; from: string; to: string }[] = [
  { ruleId: "SS-R14",
    from: "A naloxone kit and two-minute training, for them or anyone around them.",
    to: "A naloxone kit and two-minute training, for them or anyone around them. " +
      "Naloxone works for opioid overdoses. It does not work for alcohol." }
];
const STATEMENT_ONLY_MOVED_0_43: string[] = ["health_overdose_year=yes"];
const restoreStatements = (rs: { from: string; to: string }[]) => (canonical: string): string =>
  rs.reduce(
    (acc, r) => acc.split(JSON.stringify(r.to).slice(1, -1)).join(JSON.stringify(r.from).slice(1, -1)), canonical);
const withOldStatements = restoreStatements([...STATEMENTS_REWORDED_0_43, ...STATEMENTS_REWORDED_0_42]);
const restoredDigest = (p: AssessmentResultPayload) =>
  createHash("sha256").update(digestSubject(withOldStatements(canonicalize(legacyShape(p))))).digest("hex").slice(0, 16);
const restoredDigest043Only = (p: AssessmentResultPayload) =>
  createHash("sha256").update(digestSubject(restoreStatements(STATEMENTS_REWORDED_0_43)(canonicalize(legacyShape(p))))).digest("hex").slice(0, 16);

describe("the sweep: no session anyone could already have had changed", () => {
  /* `restored` is the digest with the 0.42.0-pilot statements put back, and
     it is what every baseline comparison below reads. `current` is the
     digest as shipped; the two differ exactly on the cases the rewording
     reached, which are named and held by the last test in this block. */
  const { current, restored, restored043 } = (() => {
    const out: Record<string, string> = {};
    const back: Record<string, string> = {};
    const back043: Record<string, string> = {};
    for (const c of CASES()) {
      const p = runAssessment(sweepInput(c.answers), instrument, localConfig);
      out[c.id] = digest(p);
      back[c.id] = restoredDigest(p);
      back043[c.id] = restoredDigest043Only(p);
    }
    if (process.env.HEAT_WRITE_SWEEP_BASELINE === "1") {
      writeFileSync(
        new URL("./sweep-baseline.json", import.meta.url),
        JSON.stringify({ ...baseline, cases: out }, null, 1) + "\n"
      );
    }
    return { current: out, restored: back, restored043: back043 };
  })();

  it("0.43.0-pilot: the SS-R14 offer moved exactly the named case, and nothing but its sentence moved", () => {
    /* Measured against the shipped digest with ONLY this release's sentence
       put back, so the 0.42.0-pilot statements cannot mask it. */
    const legacyCurrent = (id: string) => createHash("sha256")
      .update(digestSubject(canonicalize(legacyShape(runAssessment(sweepInput(CASES().find((c) => c.id === id)!.answers), instrument, localConfig)))))
      .digest("hex").slice(0, 16);
    const reached = Object.keys(restored043).filter((id) => restored043[id] !== legacyCurrent(id)).sort();
    expect(reached).toEqual([...STATEMENT_ONLY_MOVED_0_43].sort());
    const od = runAssessment(sweepInput(CASES().find((c) => c.id === "health_overdose_year=yes")!.answers), instrument, localConfig);
    const offer = od.softSupports.find((s) => s.ruleId === "SS-R14");
    expect(offer?.suggestion).toBe(STATEMENTS_REWORDED_0_43[0]!.to);
    expect(offer?.sensitive, "the offer still names a health event and still stays off paper").toBe(true);
    expect(od.softSupports.filter((s) => s.ruleId === "SS-R14")).toHaveLength(1);
  });

  it("0.42.0-pilot: the reworded statements moved exactly the named cases, and nothing but the sentence moved in any of them", () => {
    const reached = Object.keys(current).filter((id) => current[id] !== restored[id]).sort();
    expect(reached).toEqual([...STATEMENT_ONLY_MOVED_0_42].sort());
    // The rewording is visible: the new sentence is what ships, and the old
    // one is gone from every payload.
    const base = runAssessment(sweepInput(CASES().find((c) => c.id === "base")!.answers), instrument, localConfig);
    const canon = canonicalize(base);
    expect(canon).toContain(JSON.stringify(STATEMENTS_REWORDED_0_42[0]!.to).slice(1, -1));
    expect(canon).not.toContain("roughly ten times the mortality of housed peers");
    const heat = runAssessment(sweepInput(CASES().find((c) => c.id === "health_heat_injury=yes")!.answers), instrument, localConfig);
    expect(canonicalize(heat)).toContain(JSON.stringify(STATEMENTS_REWORDED_0_42[1]!.to).slice(1, -1));
  });

  it("every baseline case still produces a byte-identical payload, except the ones named above", () => {
    const moved = Object.keys(baseline.cases)
      .filter((id) => restored[id] !== baseline.cases[id])
      .filter((id) => !(id in MOVED_BY_THIS_CHANGE) && !(id in RETIRED_BY_THIS_CHANGE))
      .map((id) => `${id}: ${baseline.cases[id]} -> ${restored[id] ?? "(case gone)"}`);
    expect(moved, "\n" + moved.join("\n") + "\n").toEqual([]);
  });

  it("each named move went from exactly the old digest to exactly the new one", () => {
    for (const [id, m] of Object.entries(MOVED_BY_THIS_CHANGE)) {
      expect(baseline.cases[id], `${id} old`).toBe(m.from);
      expect(restored[id], `${id} new`).toBe(m.to);
      expect(m.why.length).toBeGreaterThan(40);
    }
  });

  it("no case was named as moved that did not move", () => {
    /* A retired answer is not a move and is proved by its own test below; it
       is excluded here rather than allowed to satisfy either list. */
    const actuallyMoved = Object.keys(baseline.cases)
      .filter((id) => id in restored && restored[id] !== baseline.cases[id]);
    expect(actuallyMoved.sort()).toEqual(Object.keys(MOVED_BY_THIS_CHANGE).sort());
  });

  it("no baseline case disappeared, except the answer that was retired and named", () => {
    const gone = Object.keys(baseline.cases).filter((id) => !(id in current)).sort();
    expect(gone).toEqual(Object.keys(RETIRED_BY_THIS_CHANGE).sort());
    for (const reason of Object.values(RETIRED_BY_THIS_CHANGE)) expect(reason.length).toBeGreaterThan(40);
  });

  /* ---------------------------------------------------------------------
     THE SHAPE PROOF: the baseline digest is allowed to ignore exactly the
     keys 0.32.0-pilot added, and nothing else.

     Without this, legacyShape() is an unchecked hole in the proof: anything
     deleted there stops being covered, and a later change could quietly hide
     a real move behind it. So the two canonical forms are diffed by KEY PATH
     and the difference has to be the declared list, in both directions.
  --------------------------------------------------------------------- */
  const keyPaths = (value: unknown, prefix = ""): string[] => {
    if (Array.isArray(value)) return value.flatMap((v) => keyPaths(v, `${prefix}[]`));
    if (value === null || typeof value !== "object") return [];
    return Object.entries(value as Record<string, unknown>)
      .flatMap(([k, v]) => [prefix === "" ? k : `${prefix}.${k}`, ...keyPaths(v, prefix === "" ? k : `${prefix}.${k}`)]);
  };

  it("the legacy shape drops exactly the keys the two declared releases added, and nothing else", () => {
    /* Sessions chosen so every declared key is actually present in one of
       them: the facility session is the only one with institutional-time
       values, the base session carries the rest of the 0.32.0 keys and the
       two community-configuration fields, and the last one is hand-built
       because NO sweep case produces the IR-48 floor. Every sweep session
       answers nearly everything, and the floor exists only where four or more
       contributing items are missing, which is exactly why the floor cannot
       move a baseline digest and is still declared here. */
    /* health_overdose_year=yes is here for IR-56: it is the only one of these
       sessions that fires a FLAGGED offer (SS-R14, SS-R15 and SS-R17 all fire
       on it), so without it softSupports[].sensitive would be declared and
       never actually present, and the proof would be asserting about a key no
       payload in the sample carries. */
    const ids = new Set(["base", "living_situation=institution", "safety_fleeing_violence=yes",
      "health_overdose_year=yes"]);
    const payloads = CASES().filter((x) => ids.has(x.id))
      .map((c) => ({ id: c.id, p: runAssessment(sweepInput(c.answers), instrument, localConfig) }));
    const sparse = sweepInput(Object.fromEntries(Object.entries(SWEEP_BASE)
      .filter(([id]) => !["living_situation", "functional_support_need",
        "crisis_contacts_12mo", "health_cold_injury"].includes(id))
      .map(([id, v]) => [id, { state: "answered", value: v } as AnswerState])));
    const sparsePayload = runAssessment(sparse, instrument, localConfig);
    expect(sparsePayload.housingSupportNeed.value, "the hand-built session has to reach SN-R10").toBe("indeterminate");
    expect(sparsePayload.housingSupportNeed.indeterminateFloor?.band, "...with a floor under it").toBe("moderate");
    payloads.push({ id: "hand-built sparse session", p: sparsePayload });

    const dropped = new Set<string>();
    for (const { id, p } of payloads) {
      const full = new Set(keyPaths(JSON.parse(canonicalize(p))));
      const legacy = new Set(keyPaths(JSON.parse(canonicalize(legacyShape(p)))));
      for (const k of full) if (!legacy.has(k)) dropped.add(k);
      // Nothing may be ADDED by the reshaping: it only ever removes.
      expect([...legacy].filter((k) => !full.has(k)), id).toEqual([]);
    }
    expect([...dropped].sort()).toEqual(
      [...ADDED_OR_RESTAMPED_KEYS_0_32, ...ADDED_KEYS_0_76, ...ADDED_KEYS_0_85].filter((k) => ![
        "schemaVersion", "chronicityRulesVersion", "chronicity.rulesVersion",
        "hudCategory.rulesVersion", "localConfigVersion"
      ].includes(k)).slice().sort()
    );
  });

  it("the version stamps the legacy shape pins DID move, and to the values this release names", () => {
    /* legacyShape() sets the three stamps back to the strings the committed
       baseline holds, so a stamp that failed to bump could otherwise hide.
       It is asserted here instead, by name and by value. */
    /* 0.8.0 (v0.76.0). Three additive result fields (the cumulative-months
       bound, the support-need floor, and a community's own name and note for
       an intervention type) and one renamed configuration block, `inventory`
       to `interventions`. A consumer reading a result is unaffected except
       that it gains keys; a consumer reading a LOCAL CONFIG has to be told,
       which is what a minor bump is for. */
    /* 0.9.0 (v0.85.0). One additive field, softSupports[].sensitive (IR-56).
       A consumer that stores or forwards a record now has a field telling it
       which offers do not belong on paper; a consumer that ignores it reads
       exactly what it read before. No session's determinations moved and the
       sweep proves it: the flag is normalised out by legacyShape and the shape
       proof above names it. */
    expect(SCHEMA_VERSION).toBe("0.9.0");
    expect(CHRONICITY_RULES_VERSION).toBe("24CFR578.3-2016.01.15/r0.5.0");
    expect(HUD_CATEGORY_RULES_VERSION).toBe("24CFR576.2-homeless/r0.2.0");
    /* 0.4.0 (v0.76.0): `inventory` became `interventions`, with `offered` in
       place of `available` and two display fields beside it. The stamp moved
       because the file did. The three sessions whose payload text moved with
       it are named in MOVED_BY_THIS_CHANGE above, one by one, with both
       digests; nothing else in the sweep moved. */
    expect(localConfig.localConfigVersion).toBe("demo-0.4.0");
    const p = runAssessment(sweepInput(CASES().find((c) => c.id === "base")!.answers), instrument, localConfig);
    expect(rawDigest(p)).not.toBe(digest(p));
  });

  it("every case that is new is a new ANSWER, named and justified", () => {
    const added = Object.keys(current).filter((id) => !(id in baseline.cases)).sort();
    expect(added).toEqual(Object.keys(ADDED_BY_THIS_CHANGE).sort());
    for (const reason of Object.values(ADDED_BY_THIS_CHANGE)) expect(reason.length).toBeGreaterThan(40);
  });

  it("the sweep really is total: every item is covered by at least one case", () => {
    const ids = CASES().map((c) => c.id);
    const uncovered = ALL_ITEMS.map((i) => i.id).filter((id) => !ids.some((c) => c.startsWith(`${id}=`) || c.startsWith(`${id}:`)));
    expect(uncovered).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------
   THE SESSIONS THE FLOOR IS CHECKED OVER.

   One example proves nothing about a floor: the whole point of the rule is
   that it holds wherever the person happens to be. So the comparison runs over
   a matrix of surrounding sessions, and in each one the ONLY difference is the
   answer to the item under test.
--------------------------------------------------------------------------- */
const A = (value: string | number): AnswerState => ({ state: "answered", value });

interface Context { name: string; over: Record<string, AnswerState> }

const CONTEXTS: Context[] = [];
/* Every option the item offers, read from the instrument rather than listed,
   so the floor is checked in the new situations too from the day they exist
   (0.30.0-pilot, IR-25). */
for (const situation of (instrument.core.find((i) => i.id === "living_situation")?.options ?? []).map((o) => o.value)) {
  for (const [occ, months] of [[0, 0], [2, 14], [4, 24]] as const) {
    for (const disabling of ["yes", "no"]) {
      CONTEXTS.push({
        name: `${situation}/occ${occ}/disabling-${disabling}`,
        over: {
          living_situation: A(situation),
          occasions_3yr: A(occ),
          months_homeless_3yr: A(months),
          disabling_condition: A(disabling)
        }
      });
    }
  }
}

function sessionOf(over: Record<string, AnswerState>): AssessmentInput {
  const answers: Record<string, AnswerState> = {};
  for (const [id, value] of Object.entries(SWEEP_BASE)) answers[id] = { state: "answered", value };
  Object.assign(answers, over);
  return sweepInput(answers);
}

const COMPLETENESS_ORDER = ["insufficient", "some_missing", "sufficient"];
/** Ordered by how much the reader is told and how far it can carry the person:
    a determination beats no determination, and meeting beats not meeting. */
const CHRONICITY_ORDER = [
  "unable_to_determine",
  "does_not_currently_appear_to_meet",
  "likely_meets_documentation_incomplete",
  "meets_on_entered_information"
];
const BAND_ORDER = ["indeterminate", "lower", "moderate", "high", "very_high"];

/** Which questions the record says were actually asked. An honest answer must
    never close a gate that "I do not know" left open. */
function askedItems(input: AssessmentInput): string[] {
  const pruned = pruneUnaskedAnswers(input, instrument);
  const openModules = instrument.modules.filter((m) => evalCondition(m.entryCondition, input)).flatMap((m) => m.items.map((i) => i.id));
  const openCore = instrument.core.filter((i) => i.askWhen === undefined || evalCondition(i.askWhen, input)).map((i) => i.id);
  return [...new Set([...openCore, ...openModules, ...Object.keys(pruned.answers)])].sort();
}

const NAMED = ALL_ITEMS.filter((i) => i.namedAnswers !== undefined);

describe("the honesty floor: an honest answer is never treated worse than “I do not know”", () => {
  it("three items carry a named answer, and all three are the ones the sweep found", () => {
    /* The third arrived with IR-46 (v0.76.0). months_homeless_3yr accepted a
       number and nothing else, so a person who has been outside for years and
       does not carry a month count had two ways through the screen: invent a
       figure, or say "I do not know" and be recorded as having said nothing.
       "More than a year, I am not sure how many months" is the answer they
       actually have, and it is a floor of 13 rather than a total of 13. */
    expect(NAMED.map((i) => i.id))
      .toEqual(["months_since_permanent_housing", "episode_start", "months_homeless_3yr"]);
  });

  for (const item of NAMED) {
    for (const na of item.namedAnswers!) {
      describe(`${item.id} = “${na.label}”`, () => {
        for (const ctx of CONTEXTS) {
          it(ctx.name, () => {
            const honestIn = sessionOf({ ...ctx.over, [item.id]: A(na.value) });
            const idkIn = sessionOf({ ...ctx.over, [item.id]: { state: "unknown" } });
            const honest = runAssessment(honestIn, instrument, localConfig);
            const idk = runAssessment(idkIn, instrument, localConfig);

            // 1. Nothing is called missing that a non-answer did not already
            //    make missing. This is the defect itself, stated as a rule.
            for (const id of honest.completeness.missingItems) {
              expect(idk.completeness.missingItems, `${id} newly missing`).toContain(id);
            }
            for (const id of honest.chronicity.affectedByMissingItems) {
              expect(idk.chronicity.affectedByMissingItems, `${id} newly missing to chronicity`).toContain(id);
            }
            for (const id of honest.housingSupportNeed.affectedByMissingItems) {
              expect(idk.housingSupportNeed.affectedByMissingItems, `${id} newly missing to support need`).toContain(id);
            }

            // 2. The record is never judged less complete for the truth.
            expect(COMPLETENESS_ORDER.indexOf(honest.completeness.level))
              .toBeGreaterThanOrEqual(COMPLETENESS_ORDER.indexOf(idk.completeness.level));

            // 3. No determination is worse for the person.
            expect(CHRONICITY_ORDER.indexOf(determined(honest.chronicity.value)))
              .toBeGreaterThanOrEqual(CHRONICITY_ORDER.indexOf(determined(idk.chronicity.value)));
            expect(BAND_ORDER.indexOf(determined(honest.housingSupportNeed.value)))
              .toBeGreaterThanOrEqual(BAND_ORDER.indexOf(determined(idk.housingSupportNeed.value)));

            // 4. No question is taken away. A gate that opened for a person
            //    who said nothing must still open for one who said the truth.
            for (const id of askedItems(idkIn)) {
              expect(askedItems(honestIn), `${id} no longer asked`).toContain(id);
            }
          });
        }
      });
    }
  }
});

/* ---------------------------------------------------------------------------
   PER-RULE SEMANTICS. Every rule that reads either item, against the new value.
--------------------------------------------------------------------------- */
describe("months_since_permanent_housing = “I have never had a permanent place”", () => {
  const NEVER = "never";
  const base = { living_situation: A("doubled_up"), occasions_3yr: A(0), months_homeless_3yr: A(0), disabling_condition: A("no") };
  const gate = instrument.modules.find((m) => m.id === "chronicity_documentation")!.entryCondition;

  it("the instrument and the engines agree on which answer outranks every number", () => {
    // Both directions are enforced by the schema on every parse; asserted here
    // so the failure names the map rather than a zod issue.
    expect(ABOVE_EVERY_NUMBER.get(CORE.monthsSincePermanentHousing)).toBe(NEVER);
    expect(isAboveEveryNumber(CORE.monthsSincePermanentHousing, NEVER)).toBe(true);
    expect(isAboveEveryNumber(CORE.episodeStart, NEVER)).toBe(false);
  });

  it("a gte threshold is met by it, and an lte threshold is not", () => {
    const input = sessionOf({ ...base, [CORE.monthsSincePermanentHousing]: A(NEVER) });
    for (const n of [0, 1, 12, 600, 1200]) {
      expect(evalCondition({ kind: "item", itemId: CORE.monthsSincePermanentHousing, op: "gte", value: n }, input), `gte ${n}`).toBe(true);
      expect(evalCondition({ kind: "item", itemId: CORE.monthsSincePermanentHousing, op: "lte", value: n }, input), `lte ${n}`).toBe(false);
    }
  });

  it("it opens the chronicity documentation questions, exactly as the highest number does", () => {
    const never = sessionOf({ ...base, [CORE.monthsSincePermanentHousing]: A(NEVER) });
    const max = sessionOf({ ...base, [CORE.monthsSincePermanentHousing]: A(1200) });
    const idk = sessionOf({ ...base, [CORE.monthsSincePermanentHousing]: { state: "unknown" } });
    expect(evalCondition(gate, never)).toBe(true);
    expect(evalCondition(gate, max)).toBe(true);
    expect(evalCondition(gate, idk)).toBe(false);
    // ...and the answer to the gated question therefore survives pruning and
    // reaches the record, instead of being dropped as never asked.
    expect("disabling_condition" in pruneUnaskedAnswers(never, instrument).answers).toBe(true);
    expect("disabling_condition" in pruneUnaskedAnswers(idk, instrument).answers).toBe(false);
    expect(runAssessment(never, instrument, localConfig).prioritizationFacts.disablingCondition)
      .toEqual({ value: "no", missing: null });
    expect(runAssessment(idk, instrument, localConfig).prioritizationFacts.disablingCondition)
      .toEqual({ value: null, missing: "not_asked" });
  });

  it("no arithmetic invents a number from it: the cross-checks fall silent, they do not fire", () => {
    /* XC-R3 compares it to the length of the current period and XC-R7 to the
       length of the person's life. Neither comparison exists without a number,
       and accusing the plainest answer on the screen of contradicting
       something would be the worst possible reward for giving it. */
    const existing: Record<string, AnswerState> = {
      [CORE.episodeStart]: A("2024-02"),
      [CORE.ageCategory]: A("18_24"),
      [CORE.livingSituation]: A("unsheltered")
    };
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(NEVER), existing, SWEEP_ASOF)).toEqual([]);
    /* The same session with a NUMBER fires both rules, so the silence above is
       the named answer and not a broken test. Two numbers, because the two
       rules are triggered from opposite ends: a number too small to cover the
       current period (R3) and one too large to fit inside a life (R7). */
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(4), existing, SWEEP_ASOF).map((c) => c.ruleId))
      .toContain("XC-R3");
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(400), existing, SWEEP_ASOF).map((c) => c.ruleId))
      .toContain("XC-R7");
  });

  it("the worker card says what the person said, where it used to say nothing", () => {
    const appSource = readAppSource();
    expect(appSource).toContain('factStr("months_since_permanent_housing") === "never"');
    expect(appSource).toContain("They report never having had a permanent place to stay.");
  });

  it("the help text no longer sends anyone to a non-answer", () => {
    const item = ALL_ITEMS.find((i) => i.id === CORE.monthsSincePermanentHousing)!;
    for (const text of [item.helpText, item.helpTextProxy, item.helpTextSelf]) {
      if (!text) continue;
      expect(text).not.toMatch(/never had .*I do not know/i);
    }
  });
});

describe("episode_start = “I have never stayed in any of those places”", () => {
  const NEVER = "never";
  const base = { living_situation: A("institution"), occasions_3yr: A(0), months_homeless_3yr: A(0) };

  it("it is an answer, so the record stops calling the question unanswered", () => {
    const never = runAssessment(sessionOf({ ...base, [CORE.episodeStart]: A(NEVER) }), instrument, localConfig);
    const idk = runAssessment(sessionOf({ ...base, [CORE.episodeStart]: { state: "unknown" } }), instrument, localConfig);
    expect(idk.completeness.missingItems).toContain(CORE.episodeStart);
    expect(never.completeness.missingItems).not.toContain(CORE.episodeStart);
    expect(idk.chronicity.affectedByMissingItems).toContain(CORE.episodeStart);
    expect(never.chronicity.affectedByMissingItems).not.toContain(CORE.episodeStart);
    expect(never.completeness.level).toBe("sufficient");
    // ...and the reassessment stops telling a worker to wait for information
    // that is never coming, because there is nothing to wait for.
    expect(idk.reassessment.triggers.map((t) => t.ruleId)).toContain("RA-R5");
    expect(never.reassessment.triggers.map((t) => t.ruleId)).not.toContain("RA-R5");
  });

  it("it is not a date, so no arithmetic and no determination moves", () => {
    const never = runAssessment(sessionOf({ ...base, [CORE.episodeStart]: A(NEVER) }), instrument, localConfig);
    const idk = runAssessment(sessionOf({ ...base, [CORE.episodeStart]: { state: "unknown" } }), instrument, localConfig);
    expect(never.chronicity.arithmetic.continuousMonthsFromEpisodeStart).toBeNull();
    expect(never.chronicity.arithmetic.pathway).not.toBe("continuous_12_months");
    expect(never.chronicity.value).toBe(idk.chronicity.value);
    expect(never.housingSupportNeed.value).toBe(idk.housingSupportNeed.value);
    // No negative month count, no month name, no "never" printed as a date.
    expect(canonicalize(never)).not.toMatch(/-\d+ months/);
  });

  it("the results prose asks for a date before it prints one", () => {
    expect(readAppSource()).toMatch(/if \(started && \/\^\\d\{4\}-\\d\{2\}\$\/\.test\(started\)\)/);
  });

  it("the cross-checks that read the date fall silent rather than firing", () => {
    const existing: Record<string, AnswerState> = {
      [CORE.ageCategory]: A("18_24"),
      [CORE.monthsHomeless3yr]: A(0),
      [CORE.occasions3yr]: A(1),
      [CORE.livingSituation]: A("institution")
    };
    expect(checkConsistency(CORE.episodeStart, A(NEVER), existing, SWEEP_ASOF)).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------
   THE RAISED CEILINGS. Both are widenings: every number that was legal is
   still legal and still means the same thing, and the answers that were
   refused are now accepted.
--------------------------------------------------------------------------- */
describe("numeric ranges no longer exclude an honest answer", () => {
  const itemOf = (id: string) => ALL_ITEMS.find((i) => i.id === id)!;

  it("months since a permanent place reaches past fifty years", () => {
    expect(itemOf(CORE.monthsSincePermanentHousing).max).toBe(1200);
  });

  it("separate times in three years reaches the number of times that fit in three years", () => {
    /* One night out plus the seven housed nights that make the next time
       separate is eight nights per occasion, and 1095 nights divided by 8 is
       136. The old 36 was the count of MONTHS in the window, borrowed. */
    expect(itemOf(CORE.occasions3yr).max).toBe(136);
    expect(Math.floor((365 * 3) / 8)).toBe(136);
  });

  it("the lifetime cross-check covers every band a raised ceiling can now reach", () => {
    /* XC-R7 used to be silent for anyone 45 or older, on the stated ground
       that the 600 cap put every such bound out of reach. The cap moved, so
       the bounds have to exist or the rule quietly stops covering the people
       whose answers got longer. 62_plus has no top and so can have no bound. */
    for (const [band, ok, bad] of [["45_54", 660, 661], ["55_59", 720, 721], ["60_61", 744, 745]] as const) {
      const at = { [CORE.ageCategory]: A(band) };
      expect(checkConsistency(CORE.monthsSincePermanentHousing, A(ok), at, SWEEP_ASOF), band).toEqual([]);
      expect(checkConsistency(CORE.monthsSincePermanentHousing, A(bad), at, SWEEP_ASOF).map((c) => c.ruleId), band)
        .toEqual(["XC-R7"]);
    }
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(1200), { [CORE.ageCategory]: A("62_plus") }, SWEEP_ASOF))
      .toEqual([]);
  });

  it("every bound is still reachable inside the range the field accepts", () => {
    // A bound above the maximum is a rule nobody can trigger.
    for (const max of [216, 300, 420, 540, 660, 720, 744]) {
      expect(max).toBeLessThan(itemOf(CORE.monthsSincePermanentHousing).max!);
    }
  });
});

function readAppSource(): string {
  return readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
}

/* THE RENAME MOVED NO PAYLOAD (v0.100.0, 2026-11-30). The tool was renamed
   from HEAT to GEAR. The name lives on pages, in UI strings and in the
   downloaded record's notice, never in what the engines compute, so the
   baseline above is untouched and every case still matches it. This holds the
   reason as well as the result: no sweep payload carries either name, so
   putting the old name back cannot change a single digest either. */
describe("the rename from HEAT to GEAR moved no payload", () => {
  it("no sweep payload carries the tool's name, old or new", () => {
    const named: string[] = [];
    for (const c of CASES()) {
      const s = canonicalize(runAssessment(sweepInput(c.answers), instrument, localConfig));
      if (/\b(?:HEAT|GEAR)\b/.test(s)) named.push(c.id);
    }
    expect(named).toEqual([]);
  });
});
