import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { evaluateChronicity, type ChronicityInput } from "./index.js";

/**
 * M2 scenario corpus. Every row is a claim about 24 CFR 578.3 as encoded in
 * docs/CHRONICITY_RULES.md. REVIEWED 2026-07-27: 51 rows verified against
 * verbatim primary sources, 3 policy rows ruled by the instrument owner
 * (see Review record in CHRONICITY_RULES.md). Grows toward 100+ with
 * break-sequence and household-variation cases.
 *
 * asOf is fixed at 2026-07-15. Continuous months from episode start:
 * 2025-08=11, 2025-07=12, 2025-06=13, 2024-07=24, 2023-07=36, 2016-07=120.
 */
const ASOF = "2026-07-15";

type V = "meets_on_entered_information" | "likely_meets_documentation_incomplete" |
  "does_not_currently_appear_to_meet" | "unable_to_determine";

interface Row { id: string; d: ChronicityInput["disablingCondition"]; s: ChronicityInput["currentSituation"];
  ep: string | null; occ: number | null; cum: number | null; expect: V; }

const R = (id: string, d: Row["d"], s: Row["s"], ep: string | null, occ: number | null, cum: number | null, expect: V): Row =>
  ({ id, d, s, ep, occ, cum, expect });

interface InstRow extends Row {
  stay: ChronicityInput["institutionalStay"];
  prior: ChronicityInput["priorQualifying"];
  /* Months of the current stay 24 CFR 578.3 "chronically homeless" (1)(ii)
     allows into the 12-month total, or null when the length is not on the
     record. null on every pre-0.32.0 row on purpose: those rows were written
     when the item collected no length at all, and they are the proof that a
     stay with no length behaves exactly as it always did. */
  stayMonths?: number | null;
}
const RI = (id: string, d: Row["d"], stay: InstRow["stay"], prior: InstRow["prior"],
  ep: string | null, occ: number | null, cum: number | null, expect: V, stayMonths: number | null = null): InstRow =>
  ({ id, d, s: "institution", stay, prior, ep, occ, cum, expect, stayMonths });

const INSTITUTION_CORPUS: InstRow[] = [
  RI("i01 under90 from street, 13mo continuous", "yes", "under_90", "yes", "2025-06", 1, 13, "meets_on_entered_information"),
  RI("i02 under90 from street, episodic met", "yes", "under_90", "yes", "2026-05", 4, 12, "meets_on_entered_information"),
  RI("i03 under90 from street, duration not met", "yes", "under_90", "yes", "2026-06", 1, 1, "does_not_currently_appear_to_meet"),
  RI("i04 90+ days, long history", "yes", "ninety_plus", "yes", "2025-06", 5, 13, "does_not_currently_appear_to_meet"),
  RI("i05 under90 from housed", "yes", "under_90", "no", "2025-06", 1, 13, "does_not_currently_appear_to_meet"),
  RI("i06 stay length missing, duration met", "yes", "missing", "yes", "2025-06", 1, 13, "unable_to_determine"),
  RI("i07 prior missing, under90, duration met", "yes", "under_90", "missing", "2025-06", 1, 13, "unable_to_determine"),
  RI("i08 under90 from street, disability missing, met", "missing", "under_90", "yes", "2025-06", 1, 13, "unable_to_determine"),
  RI("i09 under90 from street, no disability", "no", "under_90", "yes", "2025-06", 1, 13, "does_not_currently_appear_to_meet"),

  /* --- 0.32.0-pilot: the INCLUSION half of 24 CFR 578.3 (1)(ii) ---

     "...including any time living or residing in an institutional care
     facility for fewer than 90 days, as long as the individual was living or
     residing in [a qualifying situation] immediately before entering". Every
     row below turns on months that the two-way version of the item could not
     carry, so none of them could exist before. The credited figure is always
     the band's LOWER bound: an approximation that opens a pathway rounds
     down, never up. */
  RI("j01 89-day stay from street, 4 occasions, 10 entered months: the 2 credited months reach 12",
     "yes", "under_90", "yes", "2026-05", 4, 10, "meets_on_entered_information", 2),
  RI("j02 the same person with a 90-day stay: a break, no credit, no pathway",
     "yes", "ninety_plus", "yes", "2026-05", 4, 10, "does_not_currently_appear_to_meet", null),
  RI("j03 the same person entering from a housed situation: no credit either",
     "yes", "under_90", "no", "2026-05", 4, 10, "does_not_currently_appear_to_meet", 2),
  RI("j04 89-day stay from street, but the credit cannot reach the threshold on its own",
     "yes", "under_90", "yes", "2026-05", 4, 6, "does_not_currently_appear_to_meet", 2),
  RI("j05 length not on the record and the missing months would decide it: unable, never the lower figure",
     "yes", "under_90", "yes", "2026-05", 4, 10, "unable_to_determine", null),
  RI("j06 length not on the record and the missing months could not decide it: still a clean no",
     "yes", "under_90", "yes", "2026-05", 4, 2, "does_not_currently_appear_to_meet", null),
  RI("j07 shortest band credits nothing, and still does not break the episode",
     "yes", "under_90", "yes", "2025-06", 1, 13, "meets_on_entered_information", 0),
  RI("j08 the 3-year window is a ceiling: 36 entered months plus a credited stay is still 36",
     "yes", "under_90", "yes", "2023-07", 4, 36, "meets_on_entered_information", 2),
  RI("j09 a stay crossing the 36-month boundary cannot push the total past the window",
     "yes", "under_90", "yes", "2016-07", 4, 35, "meets_on_entered_information", 2),
];

const CORPUS: Row[] = [
  // --- continuous pathway boundaries (disability yes, qualifying situation) ---
  R("c01 11mo continuous", "yes", "qualifying", "2025-08", 1, 11, "does_not_currently_appear_to_meet"),
  R("c02 12mo continuous exactly", "yes", "qualifying", "2025-07", 1, 12, "meets_on_entered_information"),
  R("c03 13mo continuous", "yes", "qualifying", "2025-06", 1, 13, "meets_on_entered_information"),
  R("c04 24mo continuous", "yes", "qualifying", "2024-07", 1, 24, "meets_on_entered_information"),
  R("c05 10yr continuous", "yes", "qualifying", "2016-07", 1, 36, "meets_on_entered_information"),
  R("c06 same-month start", "yes", "qualifying", "2026-07", 1, 1, "does_not_currently_appear_to_meet"),
  // --- episodic pathway boundaries ---
  R("e01 4occ 12cum", "yes", "qualifying", "2026-05", 4, 12, "meets_on_entered_information"),
  R("e02 4occ 11cum", "yes", "qualifying", "2026-05", 4, 11, "does_not_currently_appear_to_meet"),
  R("e03 3occ 12cum", "yes", "qualifying", "2026-01", 3, 12, "does_not_currently_appear_to_meet"),
  R("e04 5occ 13cum", "yes", "qualifying", "2026-06", 5, 13, "meets_on_entered_information"),
  R("e05 4occ 36cum", "yes", "qualifying", "2025-10", 4, 36, "meets_on_entered_information"),
  R("e06 12occ 12cum", "yes", "qualifying", "2026-06", 12, 12, "meets_on_entered_information"),
  // --- disability variations ---
  R("d01 no disability, long history", "no", "qualifying", "2023-07", 6, 36, "does_not_currently_appear_to_meet"),
  R("d02 no disability, short", "no", "qualifying", "2026-06", 1, 1, "does_not_currently_appear_to_meet"),
  R("d03 disability missing, duration met", "missing", "qualifying", "2025-06", 1, 13, "unable_to_determine"),
  R("d04 disability missing, duration NOT met (complete)", "missing", "qualifying", "2026-06", 1, 1, "does_not_currently_appear_to_meet"),
  R("d05 disability missing, no duration data", "missing", "qualifying", null, null, null, "unable_to_determine"),
  // --- current situation variations ---
  R("s01 doubled up, chronic-length history", "yes", "non_qualifying", "2025-06", 5, 13, "does_not_currently_appear_to_meet"),
  R("s02 own housing, episodic history", "yes", "non_qualifying", "2026-05", 4, 12, "does_not_currently_appear_to_meet"),
  R("s03 institution, duration met", "yes", "institution", "2025-06", 1, 13, "unable_to_determine"),
  R("s04 institution, duration not met complete", "yes", "institution", "2026-06", 1, 1, "does_not_currently_appear_to_meet"),
  R("s05 institution, duration data missing", "yes", "institution", null, null, null, "unable_to_determine"),
  R("s06 unknown situation, duration met", "yes", "unknown", "2025-06", 1, 13, "likely_meets_documentation_incomplete"),
  R("s07 unknown situation, duration not met complete", "yes", "unknown", "2026-06", 1, 1, "does_not_currently_appear_to_meet"),
  R("s08 unknown situation, no data", "yes", "unknown", null, null, null, "unable_to_determine"),
  R("s09 non-qualifying, no duration data", "yes", "non_qualifying", null, null, null, "does_not_currently_appear_to_meet"),
  // --- missing duration combinations (qualifying situation, disability yes) ---
  // r0.4.0 owner ruling 2026-07-27: flipped to unable, matching the HMIS
  // Glossary decision table (times-homeless missing => CH missing).
  R("m01 cum 12+, occasions missing", "yes", "qualifying", "2026-02", null, 14, "unable_to_determine"),
  R("m02 cum 12+, occasions missing, no start", "yes", "qualifying", null, null, 14, "unable_to_determine"),
  R("m03 cum 11, occasions missing", "yes", "qualifying", "2026-02", null, 11, "unable_to_determine"),
  R("m04 only episode start, 13mo", "yes", "qualifying", "2025-06", null, null, "meets_on_entered_information"),
  R("m05 only episode start, 5mo", "yes", "qualifying", "2026-02", null, null, "unable_to_determine"),
  R("m06 only occasions 5", "yes", "qualifying", null, 5, null, "unable_to_determine"),
  R("m07 only cum 6", "yes", "qualifying", null, null, 6, "unable_to_determine"),
  R("m08 occ 4 cum missing", "yes", "qualifying", "2026-04", 4, null, "unable_to_determine"),
  R("m09 nothing at all", "yes", "qualifying", null, null, null, "unable_to_determine"),
  // --- contradictions (always unable, reconcile in session) ---
  R("x01 42mo start vs 6 cum", "yes", "qualifying", "2023-01", 2, 6, "unable_to_determine"),
  R("x02 24mo start vs 4 cum", "yes", "qualifying", "2024-07", 1, 4, "unable_to_determine"),
  R("x04 tolerance: 13mo start vs 12 cum ok", "yes", "qualifying", "2025-06", 1, 12, "meets_on_entered_information"),
  R("x05 contradiction beats situation gate", "yes", "non_qualifying", "2023-01", 2, 6, "unable_to_determine"),
  R("x06 contradiction beats disability-no", "no", "qualifying", "2023-01", 2, 6, "unable_to_determine"),
  /* --- the tolerance band (0.30.0-pilot, IR-36) ---
     The gate still voids on a real disagreement; what changed is that a
     disagreement inside the instrument's own stated precision no longer costs
     the person their whole determination. Both edges of the band are pinned in
     both directions, and every soft row is checked to produce the result the
     LOWER figure supports, never the higher one, so the band can only ever be
     conservative. Case ids keep the x-prefix because they are the same class of
     input; x03 moved from unable to a determination and is renamed to say so. */
  /* x03 moved AGAIN in 0.32.0-pilot, and in the person's favour. The two
     figures are 13 and 11, inside the recall band, and 12 sits between them:
     the difference is the whole determination. Collapsing to the lower one and
     ruling the person out was the engine spending its own uncertainty against
     them, which is the one thing a tolerance rule may never do (CH-R1c). */
  R("x03 13mo start vs 11 cum: soft, and the difference decides, so no determination", "yes", "qualifying", "2025-06", 1, 11, "unable_to_determine"),
  R("x07 band edge: 15mo start vs 12 cum (gap 3) soft, lower figure meets", "yes", "qualifying", "2025-04", 1, 12, "meets_on_entered_information"),
  R("x08 just outside the band: 16mo start vs 12 cum (gap 4) still voids", "yes", "qualifying", "2025-03", 1, 12, "unable_to_determine"),
  R("x09 saturated window, estimate 30: soft, meets on the lower figure", "yes", "qualifying", "2016-07", 1, 30, "meets_on_entered_information"),
  R("x10 saturated window, estimate 11: still a real disagreement", "yes", "qualifying", "2016-07", 1, 11, "unable_to_determine"),
  R("x11 soft conflict never invents a pathway: 4mo start vs 2 cum", "yes", "qualifying", "2026-03", 1, 2, "does_not_currently_appear_to_meet"),
  R("x12 saturated soft conflict does not survive the situation gate", "yes", "non_qualifying", "2016-07", 1, 30, "does_not_currently_appear_to_meet"),
  /* --- transitional housing (0.30.0-pilot, IR-25) ---
     Category 1 homeless to the HUD-category engine, and outside the chronic
     definition here, whatever the duration answers say. These rows are the
     rollback condition of IR-25 written as tests: transitional-housing time
     may never reach a continuous or episodic pathway total. */
  R("t01 transitional, 13mo continuous, disability yes", "yes", "transitional", "2025-06", 1, 13, "does_not_currently_appear_to_meet"),
  R("t02 transitional, episodic met", "yes", "transitional", "2026-05", 4, 12, "does_not_currently_appear_to_meet"),
  R("t03 transitional, duration missing", "yes", "transitional", null, null, null, "does_not_currently_appear_to_meet"),
  R("t04 transitional, no disability", "no", "transitional", "2025-06", 1, 13, "does_not_currently_appear_to_meet"),
  R("t05 transitional, saturated history", "yes", "transitional", "2016-07", 6, 36, "does_not_currently_appear_to_meet"),
  // --- malformed / future dates degrade to missing, never crash ---
  // Malformed/future start = missing info: cannot rule in (continuous unknown)
  // nor out (a long-enough real episode could exist), so unable, never a guess.
  R("f01 malformed episode start", "yes", "qualifying", "June 2025" as string, 1, 13, "unable_to_determine"),
  R("f02 future episode start", "yes", "qualifying", "2027-01", 1, 13, "unable_to_determine"),
  // --- boundary cum caps ---
  R("b01 36mo window cap consistent", "yes", "qualifying", "2020-01", 1, 36, "meets_on_entered_information"),
  R("b02 cum 12 exactly, 4 occ, tight", "yes", "qualifying", "2026-06", 4, 12, "meets_on_entered_information"),
];

/* ---------------------------------------------------------------------------
   IR-46: A 3-YEAR TOTAL THAT IS A FLOOR RATHER THAN A POINT (0.36.0-pilot).

   Two answers produce one: 3.917 Field 5 code 113, "more than 12 months",
   which is an interval of 13 to 36; and the person's own "More than a year, I
   am not sure how many months". The rows below are the four corners the
   improvement register named, plus the three that pin what did NOT change.

   THE FOURTH CORNER IS A PROOF THAT IT CANNOT EXIST, and that is the honest
   answer rather than a missing test. The register asked for "a bound above the
   threshold with a date that genuinely disagrees", and with a three-year
   window there is no such case: the gate reads one direction only (the date
   implying MORE months than the total), the top of a bounded total is the edge
   of the window, and the date's own figure is capped at that same edge. So a
   floor can never be too small for a date. y04 is the strongest disagreement
   the arithmetic can produce, y05 is the same session with the total ENTERED
   as a figure, and it still voids: the pair is what shows the change is the
   interval reading and nothing else.
--------------------------------------------------------------------------- */
interface BoundRow extends Row { bound: "exact" | "at_least"; }
const RB = (id: string, d: Row["d"], s: Row["s"], ep: string | null, occ: number | null,
  cum: number | null, bound: BoundRow["bound"], expect: V): BoundRow =>
  ({ id, d, s, ep, occ, cum, bound, expect });

const BOUNDED_CORPUS: BoundRow[] = [
  RB("y01 bound BELOW the threshold, episodic pathway open: a floor cannot rule anyone out (CH-R7b)",
     "yes", "qualifying", "2026-05", 4, 6, "at_least", "unable_to_determine"),
  RB("y01b bound below the threshold, but the occasion count cannot carry the pathway: a clean no is still honest",
     "yes", "qualifying", "2026-05", 1, 6, "at_least", "does_not_currently_appear_to_meet"),
  RB("y02 bound exactly AT the threshold: the floor itself meets, so nothing is left open",
     "yes", "qualifying", "2026-06", 4, 12, "at_least", "meets_on_entered_information"),
  RB("y03 bound ABOVE the threshold with a date that agrees: the case IR-46 is about",
     "yes", "qualifying", "2024-07", 1, 13, "at_least", "meets_on_entered_information"),
  RB("y04 the widest gap the arithmetic can produce, 120 months of date against a floor of 13: still no conflict, because 36 is the top of the range and the top of the window",
     "yes", "qualifying", "2016-07", 1, 13, "at_least", "meets_on_entered_information"),
  RB("y05 the same session with the total ENTERED as a figure: a real disagreement, and it still voids",
     "yes", "qualifying", "2024-07", 1, 13, "exact", "unable_to_determine"),
  RB("y06 a bound never manufactures a determination: disability missing is still unable",
     "missing", "qualifying", "2024-07", 1, 13, "at_least", "unable_to_determine"),
  RB("y07 a bound does not survive the current-situation gate",
     "yes", "non_qualifying", "2024-07", 1, 13, "at_least", "does_not_currently_appear_to_meet"),
];

describe("chronicity corpus (reviewed 2026-07-27, see CHRONICITY_RULES.md)", () => {
  for (const row of CORPUS) {
    it(row.id, () => {
      const r = evaluateChronicity({
        disablingCondition: row.d,
        currentSituation: row.s,
        institutionalStay: "missing",
        institutionalStayMonths: null,
        priorQualifying: "missing",
        episodeStartMonth: row.ep,
        occasions: row.occ,
        cumulativeMonths: row.cum,
        missingItems: []
      }, ASOF);
      expect(r.value).toBe(row.expect);
    });
  }

  for (const row of INSTITUTION_CORPUS) {
    it(row.id, () => {
      const r = evaluateChronicity({
        disablingCondition: row.d,
        currentSituation: "institution",
        institutionalStay: row.stay,
        institutionalStayMonths: row.stayMonths ?? null,
        priorQualifying: row.prior,
        episodeStartMonth: row.ep,
        occasions: row.occ,
        cumulativeMonths: row.cum,
        missingItems: []
      }, ASOF);
      expect(r.value).toBe(row.expect);
    });
  }

  for (const row of BOUNDED_CORPUS) {
    it(row.id, () => {
      const r = evaluateChronicity({
        disablingCondition: row.d,
        currentSituation: row.s,
        institutionalStay: "missing",
        institutionalStayMonths: null,
        priorQualifying: "missing",
        episodeStartMonth: row.ep,
        occasions: row.occ,
        cumulativeMonths: row.cum,
        cumulativeMonthsBound: row.bound,
        missingItems: []
      }, ASOF);
      expect(r.value).toBe(row.expect);
      expect(r.arithmetic.cumulativeMonthsBound).toBe(row.bound);
      /* THE PRESENTATION RULE, held here as well as on the page. A bounded
         record may never read as a claim that the person named a figure, so
         no statement in the trace may put the number next to "cumulative
         months" without "at least" in front of it. */
      if (row.bound === "at_least") {
        for (const s of r.reasoning.map((x) => x.statement)) {
          expect(s, s).not.toMatch(new RegExp(`(?<!at least )${row.cum} cumulative months`));
        }
      }
    });
  }

  it("a bounded total NEVER raises a hard conflict, at any date the window allows", () => {
    /* The mathematical claim behind the fourth corner, checked rather than
       asserted: the gate reads date-implies-more-than-total, the date's figure
       is capped at the 36-month window, and the top of a bounded total IS that
       window, so the two intervals always overlap. */
    for (const ep of ["2026-07", "2026-01", "2025-07", "2024-07", "2023-07", "2016-07"]) {
      for (const floor of [0, 1, 6, 12, 13, 24, 36]) {
        const r = evaluateChronicity({
          disablingCondition: "yes", currentSituation: "qualifying",
          institutionalStay: "missing", institutionalStayMonths: null, priorQualifying: "missing",
          episodeStartMonth: ep, occasions: 1, cumulativeMonths: floor,
          cumulativeMonthsBound: "at_least", missingItems: []
        }, ASOF);
        expect(r.contradictions.filter((c) => c.resolution === "reconcile_in_session"), `${ep}/${floor}`).toEqual([]);
      }
    }
  });

  it("invariants: never throws, always versioned, checklist always present, contradiction implies unable", () => {
    const dArb = fc.constantFrom<ChronicityInput["disablingCondition"]>("yes", "no", "missing");
    const sArb = fc.constantFrom<ChronicityInput["currentSituation"]>("qualifying", "transitional", "institution", "non_qualifying", "unknown");
    const epArb = fc.option(fc.constantFrom("2016-07", "2023-01", "2024-07", "2025-06", "2025-07", "2025-08", "2026-06", "garbage"), { nil: null });
    const nArb = fc.option(fc.nat({ max: 40 }), { nil: null });
    const stayArb = fc.constantFrom<ChronicityInput["institutionalStay"]>("under_90", "ninety_plus", "missing");
    const priorArb = fc.constantFrom<ChronicityInput["priorQualifying"]>("yes", "no", "missing");
    /* The three under-90 bands and the two ways a length can be absent. */
    const stayMonthsArb = fc.constantFrom<number | null>(0, 1, 2, null);
    fc.assert(
      fc.property(dArb, sArb, stayArb, priorArb, epArb, nArb, nArb, stayMonthsArb, (d, s, stay, prior, ep, occ, cum, stayMonths) => {
        const r = evaluateChronicity({ disablingCondition: d, currentSituation: s, institutionalStay: stay, institutionalStayMonths: stayMonths, priorQualifying: prior, episodeStartMonth: ep, occasions: occ, cumulativeMonths: cum, missingItems: [] }, ASOF);
        expect(r.rulesVersion).toContain("24CFR578.3");
        expect(r.documentationChecklist.length).toBeGreaterThan(0);
        /* A HARD contradiction still voids everything. A soft one is the
           0.30.0-pilot band: it is recorded and it does not void, and it is
           told apart from a hard one by its resolution, which is the field the
           results page already reads. Both are still RECORDED, which is the
           invariant CH-R1 exists for and the one that must not weaken. */
        const hard = r.contradictions.filter((c) => c.resolution === "reconcile_in_session");
        if (hard.length > 0) expect(r.value).toBe("unable_to_determine");
        if (r.contradictions.length > 0) {
          expect(r.contradictions.every((c) => c.description.includes("months"))).toBe(true);
        }
        /* The band may never raise a result. Where a soft conflict is present,
           the person's own cumulative estimate is what the pathway ran on, so a
           "meets" is only reachable when that estimate itself reaches 12. */
        const soft = r.contradictions.some((c) => c.resolution === "documentation_follow_up");
        if (soft && r.value === "meets_on_entered_information") {
          /* The band may never RAISE a result. The figure the pathway ran on
             is the person's own estimate plus any institutional months the
             regulation includes, so the floor is that figure, not the raw
             entry: crediting time 578.3 (1)(ii) names is the regulation
             speaking, not the tolerance. */
          expect(r.arithmetic.cumulativeMonthsForPathway !== null &&
            r.arithmetic.cumulativeMonthsForPathway >= 12).toBe(true);
        }
        /* THE ARITHMETIC ALWAYS SHOWS ITS WORK. Institutional months are only
           ever added on the regulation's own condition, are never negative,
           never exceed the window, and the trace field always agrees with the
           number beside it. */
        const a = r.arithmetic;
        if (a.institutionalTime === "included") {
          expect(s).toBe("institution");
          expect(stay).toBe("under_90");
          expect(prior).toBe("yes");
          expect(a.institutionalMonthsCounted).not.toBeNull();
        } else {
          expect(a.institutionalMonthsCounted).toBeNull();
        }
        if (s !== "institution") expect(a.institutionalTime).toBe("not_applicable");
        if (a.cumulativeMonthsForPathway !== null) {
          expect(a.cumulativeMonthsForPathway).toBeLessThanOrEqual(36);
          expect(a.cumulativeMonthsForPathway).toBeGreaterThanOrEqual(Math.min(36, cum ?? 0));
        }
        expect(a.cumulativeMonths).toBe(cum);
        if (r.value === "meets_on_entered_information") {
          expect(d).toBe("yes");
          expect(s === "qualifying" || (s === "institution" && stay === "under_90" && prior === "yes")).toBe(true);
        }
        /* Transitional housing can never meet, on any combination of answers
           (IR-25 rollback condition). */
        if (s === "transitional") {
          expect(r.value === "meets_on_entered_information" ||
            r.value === "likely_meets_documentation_incomplete").toBe(false);
          expect(r.arithmetic.pathway === "continuous_12_months" && r.value !== "unable_to_determine").toBe(false);
        }
      }),
      { numRuns: 500 }
    );
  });
});
