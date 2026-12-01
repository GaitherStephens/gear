import { CORE, SHELTER_EQUIVALENT_SITUATIONS, isPausedEpisodeSituation } from "@heat/instrument-schema";
import { monthsBetween } from "@heat/chronicity-engine";
import { type AnswerState, answeredNumber, answeredValue, answeredBoundedNumber } from "./answers.js";

/**
 * Point-of-entry consistency checks (spec v4 decision #12: reconcile easy
 * arithmetic IN SESSION; contradictions must never survive to the results
 * screen when a computer could have caught them at the moment of entry).
 *
 * Called when the user continues past a question. Returns conflicts between
 * the candidate answer and existing answers, with plain-language messages
 * tailored to which question is currently being answered, and the id of the
 * other question so the UI can offer "change your earlier answer" directly.
 *
 * Tolerances are deliberate: approximate dates are allowed (±1 month), so
 * only impossible combinations are flagged, never fuzzy memory. Every rule
 * here is arithmetic or definition, never plausibility: an unusual answer is
 * not a wrong answer, and nothing in this file may ever ask someone to defend
 * a life that is merely uncommon.
 * Rules XC-R1..XC-R8. Three of them (XC-R1, XC-R2, XC-R3) read the episode
 * date as the length of a period still running, so they are silent for anyone
 * whose living situation says that period has ended; see `cont` below.
 *
 * -----------------------------------------------------------------------
 * VOICE. These messages are read on the question screen, next to the item
 * they are about, so they obey the same one-screen-one-voice rule every other
 * string does (practitioner flags 188-199, 2026-08-10). The split is finer
 * than the item strings' split, because a conflict message has TWO subjects:
 * the person who just typed (always "you", in every mode) and the person the
 * assessment is about (second person, except in proxy mode). "You said this is
 * your only time without housing" is correct in self and assessor mode and
 * wrong in proxy mode, where the answerer is not the person the answer is
 * about. Only the clauses about the SUBJECT switch; "you said", "you entered"
 * never do.
 * -----------------------------------------------------------------------
 */

export interface CrossCheckConflict {
  ruleId: string;
  otherItemId: string;
  message: string;
}

/** Which person the message's SUBJECT clauses talk about. "third" is proxy
    mode, where the person being assessed is not the person answering. */
export type ConflictVoice = "second" | "third";

/* The situations where tonight itself is qualifying time, so XC-R4 and XC-R5
   can say "where you are staying now counts as one of the times". A safe haven
   and a motel a program paid for join the set in 0.30.0-pilot because 24 CFR
   578.3 counts them exactly as it counts an emergency shelter. Transitional
   housing does NOT join it: it is a HUD homeless situation and it is not
   qualifying time for the chronic clock, so telling a person in one to enter
   at least one month would be the instrument asking for a wrong answer. */
const HOMELESS_NOW = new Set(["unsheltered", ...SHELTER_EQUIVALENT_SITUATIONS]);

/* ---------------------------------------------------------------------------
   HOW LONG A PERSON CAN HAVE BEEN ALIVE, from the age band they gave.

   The bound is the top of the band plus a whole extra year, so a 24-year-old
   is allowed 300 months (25 years) before anything is said: the point is to
   catch a year typed into a months box (2020 in "months since a permanent
   place") and a mistyped year on the episode date (1995 for 2025), never to
   argue with anyone about their own history.

   Bands above 44 used to be absent, and the reason given was that the
   instrument capped months_since_permanent_housing at 600, so no answer a
   45-year-old could physically enter reached their bound. That reasoning was
   sound and its premise is gone: the 2026-08-28 honest-answer sweep found the
   600 cap was itself excluding truthful answers (a person over 60 whose last
   permanent place was more than fifty years ago had to enter a number they
   knew was too small) and raised it to 1200. Three more bands are now
   reachable and get their bound. 62_plus still has none, and never can: the
   band has no top, so there is no age to compute one from. That is a real
   limit, stated, not an oversight.
--------------------------------------------------------------------------- */
const LIFETIME: Record<string, { maxMonths: number; band: string }> = {
  under_18: { maxMonths: 216, band: "under 18" },
  "18_24": { maxMonths: 300, band: "18 to 24" },
  "25_34": { maxMonths: 420, band: "25 to 34" },
  "35_44": { maxMonths: 540, band: "35 to 44" },
  "45_54": { maxMonths: 660, band: "45 to 54" },
  "55_59": { maxMonths: 720, band: "55 to 59" },
  "60_61": { maxMonths: 744, band: "60 to 61" }
};

/** "1 month", "14 months". Display only; every message below is read by the
    person who just entered the answer, and "1 months" is the kind of small
    wrongness that makes a correction message look careless at the moment it
    most needs to be trusted. */
function mo(n: number): string {
  return `${n} month${n === 1 ? "" : "s"}`;
}

/** "1 time", "3 times". Same reason as mo(). */
function times(n: number): string {
  return `${n} time${n === 1 ? "" : "s"}`;
}

function monthName(yyyymm: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(yyyymm);
  if (!m) return yyyymm;
  const names = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  return `${names[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

export function checkConsistency(
  itemId: string,
  candidate: AnswerState,
  existing: Record<string, AnswerState>,
  asOf: string,
  voice: ConflictVoice = "second"
): CrossCheckConflict[] {
  const merged: Record<string, AnswerState> = { ...existing, [itemId]: candidate };
  const num = (id: string) => {
    const a = merged[id];
    return a ? answeredNumber(a) : null;
  };
  const str = (id: string) => {
    const a = merged[id];
    const v = a ? answeredValue(a) : null;
    return typeof v === "string" ? v : null;
  };
  /** Pick the clause for the mode. Both variants are written out at every call
      site rather than pronoun-substituted, so a reviewer reads the actual
      sentence each mode ships and voice.test.ts can assert on it. */
  const V = (second: string, third: string) => (voice === "third" ? third : second);

  const conflicts: CrossCheckConflict[] = [];
  const episodeStart = str(CORE.episodeStart);
  const living = str(CORE.livingSituation);
  /* Elapsed months since the date, which is what the date can always be
     checked against: nobody's answer can predate their own birth (XC-R8). */
  const sinceStart = monthsBetween(episodeStart, asOf);
  /* ...and the LENGTH OF THE PERIOD THEY ARE IN, which elapsed time only
     measures while the period is still running. For someone with a place
     tonight the item asks about the most recent time on the streets or in a
     shelter, in the past tense; that period ended, so "it started 30 months
     ago" says nothing about how many months it lasted. Every rule below that
     compares the date to a DURATION reads this one, and gets null for them:
     a rule whose arithmetic depends on an assumption has to stop when the
     assumption does, or it starts telling honest people they contradicted
     themselves. */
  const cont = isPausedEpisodeSituation(living) ? null : sinceStart;
  /* THE CUMULATIVE TOTAL, AND WHETHER IT IS A POINT (0.36.0-pilot, IR-46).
     "More than a year, I am not sure how many months" is a floor of 13, not a
     total of 13, so the two rules below that accuse the total of being too
     SMALL (XC-R1) or too LARGE (XC-R2) have nothing to compare: an interval
     that reaches 36 is not smaller than any episode inside the window, and a
     floor establishes no maximum at all. Both fall silent, which is exactly
     what they did when the person said "I do not know", so the honesty floor
     holds here by the same line of code. XC-R5 and XC-R6 read only whether
     the total is zero, which a floor of 13 answers truthfully, and they are
     untouched. */
  const months3yrBounded = answeredBoundedNumber(
    CORE.monthsHomeless3yr,
    merged[CORE.monthsHomeless3yr] ?? { state: "not_asked" }
  );
  const months3yr = months3yrBounded.value;
  const months3yrIsFloor = months3yrBounded.bound === "at_least";
  const occasions = num(CORE.occasions3yr);
  /* null for "I have never had a permanent place", and that is the whole of
     what XC-R3 and XC-R7 have to do about it (0.26.0-pilot). Both rules are
     arithmetic between two numbers, and this answer is not a number: there is
     no length of time to be longer than an episode (R3) or longer than a life
     (R7), so both fall silent rather than accusing the most unambiguous
     answer on the screen of contradicting something. Silence is also exactly
     what "I do not know" got, so the honesty floor holds here by the same
     line of code. */
  const sincePermanent = num(CORE.monthsSincePermanentHousing);
  const life = LIFETIME[str(CORE.ageCategory) ?? ""];

  const editing = (id: string) => itemId === id;
  const involved = (a: string, b: string) => editing(a) || editing(b);

  // XC-R1: current episode length cannot exceed cumulative months in window.
  if (cont !== null && months3yr !== null && !months3yrIsFloor && involved(CORE.episodeStart, CORE.monthsHomeless3yr)) {
    const expected = Math.min(cont, 36);
    if (months3yr < expected - 1) {
      conflicts.push({
        ruleId: "XC-R1",
        otherItemId: editing(CORE.monthsHomeless3yr) ? CORE.episodeStart : CORE.monthsHomeless3yr,
        message: editing(CORE.monthsHomeless3yr)
          ? `This does not fit an earlier answer. You said this period started around ${monthName(episodeStart!)}, which is about ${mo(cont)}, so the 3-year total cannot be less than ${expected}. Enter ${expected} or more, or change the start date.`
          : `This does not fit an earlier answer. A start around ${monthName(episodeStart!)} means about ${mo(cont)}, but you entered ${mo(months3yr)} in total for the past 3 years. Change one so they fit.`
      });
    }
  }

  // XC-R2: one occasion means the total is (about) this episode.
  if (
    occasions === 1 && cont !== null && months3yr !== null && !months3yrIsFloor &&
    involved(CORE.occasions3yr, CORE.monthsHomeless3yr) &&
    months3yr > Math.min(cont, 36) + 2
  ) {
    conflicts.push({
      ruleId: "XC-R2",
      otherItemId: editing(CORE.occasions3yr) ? CORE.monthsHomeless3yr : CORE.occasions3yr,
      message: V(
        `You said this is your only time without housing in the past 3 years (about ${mo(Math.min(cont, 36))} so far), but the total entered is ${mo(months3yr)}. If there were other times, change the number of times; otherwise lower the total.`,
        `You said this is their only time without housing in the past 3 years (about ${mo(Math.min(cont, 36))} so far), but the total entered is ${mo(months3yr)}. If there were other times, change the number of times; otherwise lower the total.`
      )
    });
  }

  // XC-R3: this episode cannot be longer than time since last permanent housing.
  if (
    cont !== null && sincePermanent !== null &&
    involved(CORE.episodeStart, CORE.monthsSincePermanentHousing) &&
    cont > sincePermanent + 1
  ) {
    conflicts.push({
      ruleId: "XC-R3",
      otherItemId: editing(CORE.episodeStart) ? CORE.monthsSincePermanentHousing : CORE.episodeStart,
      message: V(
        `This does not fit an earlier answer. You said it has been ${mo(sincePermanent)} since you had a permanent place, but this period alone would be about ${mo(cont)}. Change one so they fit.`,
        `This does not fit an earlier answer. You said it has been ${mo(sincePermanent)} since they had a permanent place, but this period alone would be about ${mo(cont)}. Change one so they fit.`
      )
    });
  }

  // XC-R4: currently homeless means at least one occasion, counting now.
  if (
    living !== null && HOMELESS_NOW.has(living) && occasions === 0 &&
    involved(CORE.livingSituation, CORE.occasions3yr)
  ) {
    conflicts.push({
      ruleId: "XC-R4",
      otherItemId: editing(CORE.occasions3yr) ? CORE.livingSituation : CORE.occasions3yr,
      message: V(
        "Where you are staying now counts as one of the times. Enter at least 1.",
        "Where they are staying now counts as one of the times. Enter at least 1."
      )
    });
  }

  // XC-R5: currently homeless means at least one month (a partial month counts).
  if (
    living !== null && HOMELESS_NOW.has(living) && months3yr === 0 &&
    involved(CORE.livingSituation, CORE.monthsHomeless3yr)
  ) {
    conflicts.push({
      ruleId: "XC-R5",
      otherItemId: editing(CORE.monthsHomeless3yr) ? CORE.livingSituation : CORE.monthsHomeless3yr,
      message: "Time without housing right now counts, and a partial month counts as one month. Enter at least 1."
    });
  }

  /* XC-R6: the two timeline counts have to agree that there WAS a period.

     Zero times and some months, or some times and zero months, is not a fuzzy
     memory: it is one of the two boxes left at its default. XC-R4 and XC-R5
     catch the same shape for people who are homeless right now, from the
     living-situation side, with a message that explains the "counting now"
     rule; this one is what covers everybody else, including the large group
     who are doubled up today and had a street or shelter period earlier in the
     window. Suppressed when R4 or R5 already fired, because two error rows
     about the same box is a worse screen than one. */
  if (
    occasions !== null && months3yr !== null &&
    involved(CORE.occasions3yr, CORE.monthsHomeless3yr) &&
    (occasions === 0) !== (months3yr === 0) &&
    !conflicts.some((c) => c.ruleId === "XC-R4" || c.ruleId === "XC-R5")
  ) {
    const editingOccasions = editing(CORE.occasions3yr);
    conflicts.push({
      ruleId: "XC-R6",
      otherItemId: editingOccasions ? CORE.monthsHomeless3yr : CORE.occasions3yr,
      message: occasions === 0
        ? (editingOccasions
          ? `This does not fit an earlier answer. You entered ${mo(months3yr)} in total for the past 3 years, so the number of separate times cannot be 0. Enter 1 or more, or change the total.`
          : `This does not fit an earlier answer. You said there were no separate times in the past 3 years, so the total cannot be ${mo(months3yr)}. Enter 0, or change the number of times.`)
        : (editingOccasions
          ? `This does not fit an earlier answer. You entered 0 months in total for the past 3 years, so the number of separate times cannot be ${occasions}. Enter 0, or change the total.`
          : `This does not fit an earlier answer. You entered ${times(occasions)} in the past 3 years, and a partial month counts as one month, so the total cannot be 0. Enter 1 or more, or change the number of times.`)
    });
  }

  /* XC-R7: nobody has been without a permanent place for longer than they have
     been alive. The overwhelmingly likely cause is a year typed into a months
     box, so the message says which unit the box wants. */
  if (
    life !== undefined && sincePermanent !== null && sincePermanent > life.maxMonths &&
    involved(CORE.ageCategory, CORE.monthsSincePermanentHousing)
  ) {
    conflicts.push({
      ruleId: "XC-R7",
      otherItemId: editing(CORE.monthsSincePermanentHousing) ? CORE.ageCategory : CORE.monthsSincePermanentHousing,
      message: editing(CORE.monthsSincePermanentHousing)
        ? V(
          `This does not fit an earlier answer. You gave an age of ${life.band}, so it cannot have been ${mo(sincePermanent)} since you had a permanent place: that is longer than you have been alive. This question counts months, so 24 means two years.`,
          `This does not fit an earlier answer. You gave an age of ${life.band}, so it cannot have been ${mo(sincePermanent)} since they had a permanent place: that is longer than they have been alive. This question counts months, so 24 means two years.`
        )
        : `This does not fit an earlier answer. ${mo(sincePermanent)} since a permanent place is longer than someone ${life.band} has been alive. Change one so they fit.`
    });
  }

  /* XC-R8: the same bound on the episode date. A start month before the person
     was born is a mistyped year, and catching it here keeps a four-digit slip
     out of the chronicity arithmetic entirely. */
  if (
    life !== undefined && sinceStart !== null && sinceStart > life.maxMonths &&
    involved(CORE.ageCategory, CORE.episodeStart)
  ) {
    conflicts.push({
      ruleId: "XC-R8",
      otherItemId: editing(CORE.episodeStart) ? CORE.ageCategory : CORE.episodeStart,
      message: editing(CORE.episodeStart)
        ? V(
          `This does not fit an earlier answer. A start around ${monthName(episodeStart!)} is about ${mo(sinceStart)} ago, and you gave an age of ${life.band}, so that is before you were born. Check the year.`,
          `This does not fit an earlier answer. A start around ${monthName(episodeStart!)} is about ${mo(sinceStart)} ago, and you gave an age of ${life.band}, so that is before they were born. Check the year.`
        )
        : `This does not fit an earlier answer. A start around ${monthName(episodeStart!)} is about ${mo(sinceStart)} ago, which is longer than someone ${life.band} has been alive. Change one so they fit.`
    });
  }

  return conflicts;
}
