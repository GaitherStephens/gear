import { describe, expect, it } from "vitest";
import { CORE } from "@heat/instrument-schema";
import { checkConsistency } from "./crossChecks.js";
import type { AnswerState } from "./answers.js";

const ASOF = "2026-07-15";
const A = (value: string | number): AnswerState => ({ state: "answered", value });

describe("checkConsistency (point-of-entry contradiction prevention)", () => {
  it("XC-R1: catches Gaither's exact scenario (episode implies 29 months, total entered 4)", () => {
    // Episode started Feb 2024 -> ~29 months by July 2026.
    const conflicts = checkConsistency(
      CORE.monthsHomeless3yr, A(4),
      { [CORE.episodeStart]: A("2024-02") }, ASOF
    );
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]!.ruleId).toBe("XC-R1");
    expect(conflicts[0]!.otherItemId).toBe(CORE.episodeStart);
    expect(conflicts[0]!.message).toContain("February 2024");
    expect(conflicts[0]!.message).toContain("29");
  });

  it("XC-R1: fires symmetrically when the episode start is the answer being changed", () => {
    const conflicts = checkConsistency(
      CORE.episodeStart, A("2024-02"),
      { [CORE.monthsHomeless3yr]: A(4) }, ASOF
    );
    expect(conflicts.map((c) => c.ruleId)).toContain("XC-R1");
    expect(conflicts[0]!.otherItemId).toBe(CORE.monthsHomeless3yr);
  });

  it("XC-R1: caps the expectation at 36 months for long episodes", () => {
    const ok = checkConsistency(
      CORE.monthsHomeless3yr, A(36),
      { [CORE.episodeStart]: A("2020-01") }, ASOF
    );
    expect(ok).toHaveLength(0);
  });

  it("XC-R1: tolerates approximate dates (±1 month), never flags fuzzy memory", () => {
    const conflicts = checkConsistency(
      CORE.monthsHomeless3yr, A(12),
      { [CORE.episodeStart]: A("2025-06") }, ASOF // implies 13
    );
    expect(conflicts).toHaveLength(0);
  });

  it("XC-R1: does not fire when either side is declined or unknown", () => {
    expect(checkConsistency(
      CORE.monthsHomeless3yr, A(4),
      { [CORE.episodeStart]: { state: "declined" } }, ASOF
    )).toHaveLength(0);
    expect(checkConsistency(
      CORE.monthsHomeless3yr, { state: "unknown" },
      { [CORE.episodeStart]: A("2024-02") }, ASOF
    )).toHaveLength(0);
  });

  it("XC-R2: one occasion but total far exceeds this episode", () => {
    const conflicts = checkConsistency(
      CORE.monthsHomeless3yr, A(20),
      { [CORE.episodeStart]: A("2026-04"), [CORE.occasions3yr]: A(1) }, ASOF // episode ~3 months
    );
    expect(conflicts.map((c) => c.ruleId)).toContain("XC-R2");
  });

  it("XC-R3: episode longer than time since permanent housing", () => {
    const conflicts = checkConsistency(
      CORE.monthsSincePermanentHousing, A(4),
      { [CORE.episodeStart]: A("2024-02") }, ASOF
    );
    expect(conflicts.map((c) => c.ruleId)).toContain("XC-R3");
  });

  it("XC-R4/XC-R5: currently homeless means occasions and months are at least 1", () => {
    const c4 = checkConsistency(
      CORE.occasions3yr, A(0),
      { [CORE.livingSituation]: A("emergency_shelter") }, ASOF
    );
    expect(c4.map((c) => c.ruleId)).toContain("XC-R4");
    const c5 = checkConsistency(
      CORE.monthsHomeless3yr, A(0),
      { [CORE.livingSituation]: A("unsheltered") }, ASOF
    );
    expect(c5.map((c) => c.ruleId)).toContain("XC-R5");
    // Doubled up now: zero is legitimate.
    expect(checkConsistency(
      CORE.occasions3yr, A(0),
      { [CORE.livingSituation]: A("doubled_up") }, ASOF
    )).toHaveLength(0);
  });

  it("consistent history passes with no conflicts", () => {
    const conflicts = checkConsistency(
      CORE.monthsHomeless3yr, A(13),
      {
        [CORE.episodeStart]: A("2025-06"),
        [CORE.occasions3yr]: A(1),
        [CORE.monthsSincePermanentHousing]: A(14),
        [CORE.livingSituation]: A("unsheltered")
      },
      ASOF
    );
    expect(conflicts).toHaveLength(0);
  });
});

/* ---------------------------------------------------------------------------
   2026-08-11 ILLOGIC AUDIT. Three rules and one voice fix.

   XC-R6 closes the hole XC-R4 and XC-R5 leave: those two catch a zeroed
   timeline count only for people who are homeless RIGHT NOW, from the
   living-situation side. Everyone doubled up today with a street or shelter
   period earlier in the window (a large share of every access point's volume)
   could enter "0 times" and "8 months", or "3 times" and "0 months", and
   nothing said anything.

   XC-R7 and XC-R8 bound the two long-duration answers by how long the person
   can have been alive, generously: the band's top plus a whole year. They
   catch a year typed into a months box and a mistyped episode year, and they
   are arranged so they can only ever fire on a physically impossible answer.

   The voice fix: these messages have two subjects, the person who typed
   (always "you") and the person the assessment is about (not the same person
   in proxy mode). "your only time without housing" about someone not in the
   room is practitioner flags 188-199 on the one surface voice.test could not
   see.
--------------------------------------------------------------------------- */
describe("XC-R6: the two timeline counts have to agree that there was a period", () => {
  const DOUBLED = { [CORE.livingSituation]: A("doubled_up") };

  it("zero times with months entered is caught, in both edit directions", () => {
    const editingOccasions = checkConsistency(
      CORE.occasions3yr, A(0), { ...DOUBLED, [CORE.monthsHomeless3yr]: A(8) }, ASOF
    );
    expect(editingOccasions.map((c) => c.ruleId)).toEqual(["XC-R6"]);
    expect(editingOccasions[0]!.otherItemId).toBe(CORE.monthsHomeless3yr);
    expect(editingOccasions[0]!.message).toContain("8 months");

    const editingMonths = checkConsistency(
      CORE.monthsHomeless3yr, A(8), { ...DOUBLED, [CORE.occasions3yr]: A(0) }, ASOF
    );
    expect(editingMonths.map((c) => c.ruleId)).toEqual(["XC-R6"]);
    expect(editingMonths[0]!.otherItemId).toBe(CORE.occasions3yr);
  });

  it("times entered with zero months is caught, in both edit directions", () => {
    const editingMonths = checkConsistency(
      CORE.monthsHomeless3yr, A(0), { ...DOUBLED, [CORE.occasions3yr]: A(3) }, ASOF
    );
    expect(editingMonths.map((c) => c.ruleId)).toEqual(["XC-R6"]);
    expect(editingMonths[0]!.message).toContain("3 times");

    const editingOccasions = checkConsistency(
      CORE.occasions3yr, A(3), { ...DOUBLED, [CORE.monthsHomeless3yr]: A(0) }, ASOF
    );
    expect(editingOccasions.map((c) => c.ruleId)).toEqual(["XC-R6"]);
  });

  it("counts one time as “1 time”, never “1 times”", () => {
    const c = checkConsistency(
      CORE.monthsHomeless3yr, A(0), { ...DOUBLED, [CORE.occasions3yr]: A(1) }, ASOF
    );
    expect(c[0]!.message).toContain("1 time in the past 3 years");
    expect(c[0]!.message).not.toContain("1 times");
  });

  it("boundaries: both zero and both one are ordinary answers", () => {
    expect(checkConsistency(
      CORE.occasions3yr, A(0), { ...DOUBLED, [CORE.monthsHomeless3yr]: A(0) }, ASOF
    )).toHaveLength(0);
    expect(checkConsistency(
      CORE.occasions3yr, A(1), { ...DOUBLED, [CORE.monthsHomeless3yr]: A(1) }, ASOF
    )).toHaveLength(0);
    // Many times, few months: possible (a partial month counts as a whole one,
    // and occasions can share months). Never flagged.
    expect(checkConsistency(
      CORE.occasions3yr, A(4), { ...DOUBLED, [CORE.monthsHomeless3yr]: A(1) }, ASOF
    )).toHaveLength(0);
  });

  it("never fires on a declined or unknown side", () => {
    expect(checkConsistency(
      CORE.occasions3yr, { state: "declined" }, { [CORE.monthsHomeless3yr]: A(8) }, ASOF
    )).toHaveLength(0);
    expect(checkConsistency(
      CORE.monthsHomeless3yr, A(0), { [CORE.occasions3yr]: { state: "unknown" } }, ASOF
    )).toHaveLength(0);
  });

  it("stands down when XC-R4 or XC-R5 already said the same thing better", () => {
    // Unsheltered + 0 occasions: R4 explains that tonight counts. One row, not two.
    const r4 = checkConsistency(
      CORE.occasions3yr, A(0), { [CORE.livingSituation]: A("unsheltered"), [CORE.monthsHomeless3yr]: A(5) }, ASOF
    );
    expect(r4.map((c) => c.ruleId)).toEqual(["XC-R4"]);
    const r5 = checkConsistency(
      CORE.monthsHomeless3yr, A(0), { [CORE.livingSituation]: A("emergency_shelter"), [CORE.occasions3yr]: A(3) }, ASOF
    );
    expect(r5.map((c) => c.ruleId)).toEqual(["XC-R5"]);
    // ...but the gap R6 exists for is still covered: editing MONTHS to a
    // non-zero number with 0 occasions never reaches R4 or R5.
    const gap = checkConsistency(
      CORE.monthsHomeless3yr, A(5), { [CORE.livingSituation]: A("unsheltered"), [CORE.occasions3yr]: A(0) }, ASOF
    );
    expect(gap.map((c) => c.ruleId)).toEqual(["XC-R6"]);
  });
});

describe("XC-R7: months since a permanent place cannot exceed a lifetime", () => {
  const YOUNG = { [CORE.ageCategory]: A("18_24") };

  it("catches a duration nobody that age could have", () => {
    const c = checkConsistency(CORE.monthsSincePermanentHousing, A(400), YOUNG, ASOF);
    expect(c.map((x) => x.ruleId)).toEqual(["XC-R7"]);
    expect(c[0]!.otherItemId).toBe(CORE.ageCategory);
    expect(c[0]!.message).toContain("counts months");
  });

  it("fires symmetrically when the age is the answer being changed", () => {
    const c = checkConsistency(
      CORE.ageCategory, A("18_24"), { [CORE.monthsSincePermanentHousing]: A(400) }, ASOF
    );
    expect(c.map((x) => x.ruleId)).toEqual(["XC-R7"]);
    expect(c[0]!.otherItemId).toBe(CORE.monthsSincePermanentHousing);
    // The other-side message names no pronoun, so it needs no voice variant.
    expect(c[0]!.message).toContain("someone 18 to 24");
  });

  it("boundary: the band top plus a whole year is allowed, one more month is not", () => {
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(300), YOUNG, ASOF)).toHaveLength(0);
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(301), YOUNG, ASOF).map((c) => c.ruleId))
      .toEqual(["XC-R7"]);
  });

  it("every band's bound, and silence for the one band that can never have one", () => {
    /* Six bands now, not four. The 2026-08-28 honest-answer sweep raised the
       item's ceiling from 600 to 1200 months, because 600 is fifty years and a
       person over sixty could truthfully have gone longer than that. Every
       band up to 60-61 became reachable and got its bound; leaving them out
       would have been the rule quietly ceasing to cover the answers that grew. */
    const bounds: [string, number][] = [
      ["under_18", 216], ["18_24", 300], ["25_34", 420], ["35_44", 540],
      ["45_54", 660], ["55_59", 720], ["60_61", 744]
    ];
    for (const [band, max] of bounds) {
      const at = { [CORE.ageCategory]: A(band) };
      expect(checkConsistency(CORE.monthsSincePermanentHousing, A(max), at, ASOF), band).toHaveLength(0);
      expect(checkConsistency(CORE.monthsSincePermanentHousing, A(max + 1), at, ASOF).map((c) => c.ruleId), band)
        .toEqual(["XC-R7"]);
    }
    /* 62 or older is the one band with no top, so there is no age to compute a
       bound from and no answer inside the range that could be impossible. The
       silence here is a stated limit, not an omission. */
    expect(checkConsistency(
      CORE.monthsSincePermanentHousing, A(1200), { [CORE.ageCategory]: A("62_plus") }, ASOF
    )).toHaveLength(0);
  });

  it("stays inside the range the field itself accepts, so it is reachable", () => {
    /* The item caps at 1200 (raised from 600 on 2026-08-28). Every band's
       bound is below that, so there is a real window (bound+1 .. 1200) where
       this rule, not the range check, is what the person sees. A bound above
       the cap would be a rule nobody could ever trigger. */
    for (const maxMonths of [216, 300, 420, 540, 660, 720, 744]) {
      expect(maxMonths).toBeLessThan(1200);
    }
  });

  it("never fires without an answered age", () => {
    for (const state of ["declined", "unknown"] as const) {
      expect(checkConsistency(
        CORE.monthsSincePermanentHousing, A(500), { [CORE.ageCategory]: { state } }, ASOF
      )).toHaveLength(0);
    }
    expect(checkConsistency(CORE.monthsSincePermanentHousing, A(500), {}, ASOF)).toHaveLength(0);
  });
});

describe("XC-R8: this period cannot have started before the person was born", () => {
  const YOUNG = { [CORE.ageCategory]: A("18_24") };

  it("catches a mistyped episode year", () => {
    // ASOF is 2026-07: a start in 1996 is 361 months, and nobody 18 to 24 has
    // been alive that long.
    const c = checkConsistency(CORE.episodeStart, A("1996-06"), YOUNG, ASOF);
    expect(c.map((x) => x.ruleId)).toEqual(["XC-R8"]);
    expect(c[0]!.otherItemId).toBe(CORE.ageCategory);
    expect(c[0]!.message).toContain("Check the year");
  });

  it("fires symmetrically when the age is the answer being changed", () => {
    const c = checkConsistency(CORE.ageCategory, A("18_24"), { [CORE.episodeStart]: A("1996-06") }, ASOF);
    expect(c.map((x) => x.ruleId)).toEqual(["XC-R8"]);
    expect(c[0]!.otherItemId).toBe(CORE.episodeStart);
  });

  it("boundary: exactly a lifetime is allowed, one month more is not", () => {
    // 300 months before 2026-07 is 2001-07.
    expect(checkConsistency(CORE.episodeStart, A("2001-07"), YOUNG, ASOF)).toHaveLength(0);
    expect(checkConsistency(CORE.episodeStart, A("2001-06"), YOUNG, ASOF).map((c) => c.ruleId))
      .toEqual(["XC-R8"]);
  });

  it("a future start date is never a lifetime conflict (monthsBetween declines to guess)", () => {
    // The UI refuses a future month at the field; if one ever arrived, the
    // duration is null and every duration rule stays silent rather than
    // computing a negative age.
    expect(checkConsistency(CORE.episodeStart, A("2027-01"), YOUNG, ASOF)).toHaveLength(0);
  });
});

describe("conflict messages carry the administration mode's voice", () => {
  /** Every message a proxy assessment can produce, one per rule that has a
      subject clause, gathered by walking the rules that need one. */
  const proxyCases: { ruleId: string; run: () => string }[] = [
    {
      ruleId: "XC-R2",
      run: () => checkConsistency(
        CORE.monthsHomeless3yr, A(20),
        { [CORE.episodeStart]: A("2026-04"), [CORE.occasions3yr]: A(1) }, ASOF, "third"
      )[0]!.message
    },
    {
      ruleId: "XC-R3",
      run: () => checkConsistency(
        CORE.monthsSincePermanentHousing, A(4), { [CORE.episodeStart]: A("2024-02") }, ASOF, "third"
      )[0]!.message
    },
    {
      ruleId: "XC-R4",
      run: () => checkConsistency(
        CORE.occasions3yr, A(0), { [CORE.livingSituation]: A("emergency_shelter") }, ASOF, "third"
      )[0]!.message
    },
    {
      ruleId: "XC-R7",
      run: () => checkConsistency(
        CORE.monthsSincePermanentHousing, A(2020), { [CORE.ageCategory]: A("18_24") }, ASOF, "third"
      )[0]!.message
    },
    {
      ruleId: "XC-R8",
      run: () => checkConsistency(
        CORE.episodeStart, A("1996-06"), { [CORE.ageCategory]: A("18_24") }, ASOF, "third"
      )[0]!.message
    }
  ];

  it("proxy mode says “they” about the person, and keeps “you” for the answerer", () => {
    for (const { ruleId, run } of proxyCases) {
      const m = run();
      expect(m, ruleId).toMatch(/\b(they|them|their)\b/);
    }
  });

  it("the second-person message and the third-person message are actually different", () => {
    const second = checkConsistency(
      CORE.occasions3yr, A(0), { [CORE.livingSituation]: A("emergency_shelter") }, ASOF, "second"
    )[0]!.message;
    const third = checkConsistency(
      CORE.occasions3yr, A(0), { [CORE.livingSituation]: A("emergency_shelter") }, ASOF, "third"
    )[0]!.message;
    expect(second).toBe("Where you are staying now counts as one of the times. Enter at least 1.");
    expect(third).toBe("Where they are staying now counts as one of the times. Enter at least 1.");
  });

  it("second person is the default, so an unvoiced caller cannot silently get proxy text", () => {
    const explicit = checkConsistency(
      CORE.monthsSincePermanentHousing, A(4), { [CORE.episodeStart]: A("2024-02") }, ASOF, "second"
    )[0]!.message;
    const defaulted = checkConsistency(
      CORE.monthsSincePermanentHousing, A(4), { [CORE.episodeStart]: A("2024-02") }, ASOF
    )[0]!.message;
    expect(defaulted).toBe(explicit);
    expect(defaulted).toContain("since you had a permanent place");
  });
});

describe("the guards stay out of the way of real lives", () => {
  it("a parenting minor is never a conflict, whichever answer comes first", () => {
    const kidsFirst = checkConsistency(
      CORE.ageCategory, A("under_18"), { [CORE.householdChildren]: A(2) }, ASOF
    );
    const ageFirst = checkConsistency(
      CORE.householdChildren, A(2), { [CORE.ageCategory]: A("under_18") }, ASOF
    );
    expect(kidsFirst).toHaveLength(0);
    expect(ageFirst).toHaveLength(0);
  });

  it("an unaccompanied minor answering 0 adults is never a conflict", () => {
    expect(checkConsistency(
      CORE.householdAdults, A(0), { [CORE.ageCategory]: A("under_18") }, ASOF
    )).toHaveLength(0);
  });

  /* -------------------------------------------------------------------------
     A PAST PERIOD IS NOT A RUNNING ONE (2026-08-11, v0.49 audit).

     XC-R1, XC-R2 and XC-R3 all compare the episode date to a DURATION, which
     only works while the period is still running. For someone with a place
     tonight the item asks, in its housed wording, when the most recent time on
     the streets or in a shelter STARTED; that period ended, so "it began 29
     months ago" says nothing about how long it lasted, and the honest answer
     "6 months" was being called a contradiction. Every other guard, including
     the before-you-were-born check on the date itself, is unaffected: those
     are about the date, not about a duration.
  ------------------------------------------------------------------------- */
  describe("the three duration rules are silent for a person who has a place tonight", () => {
    for (const living of ["doubled_up", "own_housing"]) {
      it(`${living}: XC-R1 does not fire on a period that ended`, () => {
        expect(checkConsistency(
          CORE.monthsHomeless3yr, A(4),
          { [CORE.episodeStart]: A("2024-02"), [CORE.livingSituation]: A(living) }, ASOF
        )).toHaveLength(0);
      });

      it(`${living}: XC-R2 does not fire`, () => {
        expect(checkConsistency(
          CORE.monthsHomeless3yr, A(20),
          { [CORE.episodeStart]: A("2026-04"), [CORE.occasions3yr]: A(1), [CORE.livingSituation]: A(living) }, ASOF
        ).map((c) => c.ruleId)).not.toContain("XC-R2");
      });

      it(`${living}: XC-R3 does not fire`, () => {
        expect(checkConsistency(
          CORE.monthsSincePermanentHousing, A(4),
          { [CORE.episodeStart]: A("2024-02"), [CORE.livingSituation]: A(living) }, ASOF
        ).map((c) => c.ruleId)).not.toContain("XC-R3");
      });

      it(`${living}: XC-R8 still catches a date before the person was born`, () => {
        const c = checkConsistency(
          CORE.episodeStart, A("1996-06"),
          { [CORE.ageCategory]: A("18_24"), [CORE.livingSituation]: A(living) }, ASOF
        );
        expect(c.map((x) => x.ruleId)).toContain("XC-R8");
        expect(c[0]!.message).toContain("June 1996");
      });

      it(`${living}: XC-R6 still requires the two counts to agree`, () => {
        expect(checkConsistency(
          CORE.monthsHomeless3yr, A(8),
          { [CORE.occasions3yr]: A(0), [CORE.livingSituation]: A(living) }, ASOF
        ).map((c) => c.ruleId)).toContain("XC-R6");
      });

      it(`${living}: zero times and zero months is an ordinary answer`, () => {
        expect(checkConsistency(
          CORE.occasions3yr, A(0),
          { [CORE.monthsHomeless3yr]: A(0), [CORE.livingSituation]: A(living) }, ASOF
        )).toHaveLength(0);
      });
    }

    for (const living of ["unsheltered", "emergency_shelter", "institution", "other"]) {
      it(`${living}: the duration rules still fire, because the period can still be running`, () => {
        expect(checkConsistency(
          CORE.monthsHomeless3yr, A(4),
          { [CORE.episodeStart]: A("2024-02"), [CORE.livingSituation]: A(living) }, ASOF
        ).map((c) => c.ruleId)).toContain("XC-R1");
      });
    }

    it("an unanswered living situation keeps the duration rules on", () => {
      expect(checkConsistency(
        CORE.monthsHomeless3yr, A(4), { [CORE.episodeStart]: A("2024-02") }, ASOF
      ).map((c) => c.ruleId)).toContain("XC-R1");
      expect(checkConsistency(
        CORE.monthsHomeless3yr, A(4),
        { [CORE.episodeStart]: A("2024-02"), [CORE.livingSituation]: { state: "declined" } }, ASOF
      ).map((c) => c.ruleId)).toContain("XC-R1");
    });
  });

  it("a long consistent history with a young age still passes", () => {
    expect(checkConsistency(
      CORE.monthsHomeless3yr, A(30),
      {
        [CORE.ageCategory]: A("18_24"),
        [CORE.episodeStart]: A("2024-01"),
        [CORE.occasions3yr]: A(1),
        [CORE.monthsSincePermanentHousing]: A(40),
        [CORE.livingSituation]: A("unsheltered")
      },
      ASOF
    )).toHaveLength(0);
  });
});
