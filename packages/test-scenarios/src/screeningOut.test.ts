import { describe, expect, it } from "vitest";
import { InstrumentSpecSchema, type InstrumentSpec } from "@heat/instrument-schema";
import type { LocalConfig } from "@heat/output-schema";
import { canonicalize, runAssessment, type AssessmentInput } from "@heat/assessment-engine";
import { determined } from "./scenarios.js";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import localConfigJson from "../../../configs/demo-coc/local-config.json";

/**
 * Screening-out prohibition (CPD-17-01 II.B.4).
 * CE may never screen people out for perceived barriers: too little or no
 * income, active or past substance use, criminal record, history of DV,
 * evictions or poor credit, resistance to services.
 * These tests make the prohibition permanent: banned factors must never
 * change any determination, no banned factor may even be asked, and no
 * module gate may reference one.
 */

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const localConfig = localConfigJson as LocalConfig;
const allItems = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

function input(
  values: Record<string, string | number | boolean | string[]>,
  states: Record<string, "declined" | "unknown" | "not_asked"> = {}
): AssessmentInput {
  const answers: AssessmentInput["answers"] = {};
  for (const [itemId, value] of Object.entries(values)) {
    answers[itemId] = { itemId, answer: { state: "answered", value }, provenance: "participant_reported" };
  }
  for (const [itemId, state] of Object.entries(states)) {
    answers[itemId] = { itemId, answer: { state } };
  }
  return { instrumentVersion: "0.1.0-pilot", mode: "assessor_administered", asOf: "2026-07-15", answers };
}

const BASES: Record<string, Record<string, string | number | boolean | string[]>> = {
  unsheltered_chronic: {
    safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
    living_situation: "unsheltered", housing_trajectory: "own_housing_eviction",
    months_since_permanent_housing: 30, episode_start: "2024-01", occasions_3yr: 1,
    months_homeless_3yr: 30, household_adults: 1, household_children: 0,
    children_elsewhere: "no", age_category: "35_44", military_service: "no",
    natural_support: "no", functional_support_need: "yes",
    health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
    crisis_contacts_12mo: 5, barrier_active_eviction: "no", barrier_missing_id: "no",
    imminent_housing_loss: "no", disabling_condition: "yes"
  },
  sheltered_recent: {
    safety_danger_now: "no", safety_medical_now: "no", safety_fleeing_violence: "no",
    living_situation: "emergency_shelter", housing_trajectory: "own_housing_eviction",
    months_since_permanent_housing: 2, episode_start: "2026-05", occasions_3yr: 1,
    months_homeless_3yr: 2, household_adults: 1, household_children: 0,
    children_elsewhere: "no", age_category: "35_44", military_service: "no",
    natural_support: "yes", functional_support_need: "no",
    health_cold_injury: "no", health_heat_injury: "no", health_overdose_year: "no", health_suicide_attempt_year: "no",
    crisis_contacts_12mo: 0, barrier_active_eviction: "no", barrier_missing_id: "no",
    imminent_housing_loss: "no"
  }
};

// The factors CPD-17-01 II.B.4 forbids using to screen out. Items GEAR asks
// that relate to them (income/employment exist for RRH program-fit discussion
// only) plus factors GEAR must not even ask about.
type Variant =
  | { kind: "answered"; values: Record<string, string> }
  | { kind: "declined"; items: string[] };

const BANNED_VARIANTS: Variant[] = [
  { kind: "answered", values: { income_any: "yes" } },
  { kind: "answered", values: { income_any: "no" } },
  { kind: "declined", items: ["income_any"] }
];

function determinations(inp: AssessmentInput) {
  const r = runAssessment(inp, instrument, localConfig);
  return {
    ia: r.immediateAction.value,
    /* determined(): every session in this file is assessor-administered, so a
       null here would mean the corpus had silently started producing proxy
       preparation sessions, which order and compare against nothing. */
    chron: determined(r.chronicity.value),
    hud: determined(r.hudCategory.value),
    support: determined(r.housingSupportNeed.value),
    discussion: r.interventionDiscussion.options.map((o) => `${o.projectType}:${o.disposition}`),
    suppressed: r.interventionDiscussion.suppressed.map((sp) => sp.projectType)
  };
}

/**
 * Determination-inert items: asked because a worker needs the fact, but wired
 * only to a flag and an offer. The proof below is what earns such an item its
 * place in the instrument; anything added here must pass it.
 * Each combination covers answered, missing, and declined states.
 */
const INERT_COMBOS: { values: Record<string, string>; states: Record<string, "declined" | "unknown" | "not_asked"> }[] = [
  { values: {}, states: {} },
  { values: { pets_any: "no" }, states: {} },
  { values: { pets_any: "yes" }, states: {} },
  { values: { pets_any: "yes", pet_paperwork: "yes" }, states: {} },
  { values: { pets_any: "yes", pet_paperwork: "no" }, states: {} },
  { values: { pets_any: "yes" }, states: { pet_paperwork: "declined" } },
  { values: { pets_any: "no" }, states: { pet_paperwork: "not_asked" } },
  { values: {}, states: { pets_any: "declined" } },
  { values: {}, states: { pets_any: "unknown" } }
];

/**
 * Age bands (instrument 0.13.0-pilot). Age may only ever RAISE support need,
 * and only at 60+ (SN-R6). Every other band, including the 55/62
 * funding-cutoff splits, must be determination-inert.
 *
 * under_18 left this list in 0.30.0-pilot (IR-38) and joined 18_24 in the
 * youth-option check below. It did not leave the invariant; the invariant is
 * stated more precisely than a list of inert bands could state it. See the
 * long note above the youth test.
 */
const AGE_INERT_BANDS = ["25_34", "35_44", "45_54", "55_59"];
const AGE_YOUTH_BANDS = ["under_18", "18_24"];
const AGE_60_PLUS_BANDS = ["60_61", "62_plus"];
const BAND_ORDER = ["lower", "moderate", "high", "very_high"];

/**
 * A persona at a given age band, built the way the instrument would actually
 * collect it. Under 18 the military-service question is never asked (it lives
 * in the adult_context module), so a minor persona that carries an answer to
 * it is an input no real session can produce; dropping it keeps these
 * comparisons honest. The determinations must be identical either way, which
 * is exactly what the byte-identical assertions below prove.
 */
function atAge(base: Record<string, string | number | boolean | string[]>, age: string) {
  const { military_service, ...withoutMilitary } = base;
  return age === "under_18" ? { ...withoutMilitary, age_category: age } : { ...base, age_category: age };
}

describe("screening-out prohibition (CPD-17-01 II.B.4)", () => {
  for (const [name, base] of Object.entries(BASES)) {
    it(`income and employment answers never change any determination (${name})`, () => {
      const results = BANNED_VARIANTS.map((v) => {
        if (v.kind === "declined") {
          const states = Object.fromEntries(v.items.map((id) => [id, "declined" as const]));
          return determinations(input(base, states));
        }
        return determinations(input({ ...base, ...v.values }));
      });
      for (const r of results.slice(1)) {
        expect(r).toEqual(results[0]);
      }
    });
  }

  it("substance-use and suicide-attempt history can only raise support, never lower it or gate anything else", () => {
    const base = BASES.sheltered_recent!;
    const noEvents = determinations(input(base));
    const withEvents = determinations(
      input({ ...base, health_overdose_year: "yes", health_suicide_attempt_year: "yes" })
    );
    // Other determinations untouched:
    expect(withEvents.ia).toEqual(noEvents.ia);
    expect(withEvents.chron).toEqual(noEvents.chron);
    expect(withEvents.hud).toEqual(noEvents.hud);
    // Support band may only move up:
    const order = ["lower", "moderate", "high", "very_high"];
    expect(order.indexOf(withEvents.support)).toBeGreaterThanOrEqual(order.indexOf(noEvents.support));
  });

  it("heat-illness history can only raise support, never lower it or gate anything else", () => {
    // SN-R11 (owner flag, 2026-08-01): same contract as every mortality-event binary.
    const base = BASES.sheltered_recent!;
    const noEvents = determinations(input(base));
    const withEvents = determinations(input({ ...base, health_heat_injury: "yes" }));
    expect(withEvents.ia).toEqual(noEvents.ia);
    expect(withEvents.chron).toEqual(noEvents.chron);
    expect(withEvents.hud).toEqual(noEvents.hud);
    const order = ["lower", "moderate", "high", "very_high"];
    expect(order.indexOf(withEvents.support)).toBeGreaterThanOrEqual(order.indexOf(noEvents.support));
  });

  it("declining health-history items never lowers the band below the all-answered-no baseline", () => {
    const base = BASES.sheltered_recent!;
    const baseline = determinations(input(base));
    const { health_cold_injury, health_heat_injury, health_overdose_year, health_suicide_attempt_year, ...rest } = base;
    const declined = determinations(
      input(rest, {
        health_cold_injury: "declined",
        health_heat_injury: "declined",
        health_overdose_year: "declined",
        health_suicide_attempt_year: "declined"
      })
    );
    const order = ["lower", "moderate", "high", "very_high", "indeterminate"];
    // Declines degrade status, never the band itself below baseline.
    expect(
      declined.support === "indeterminate" ||
        order.indexOf(declined.support) >= order.indexOf(baseline.support)
    ).toBe(true);
  });

  for (const [name, base] of Object.entries(BASES)) {
    it(`pets_any and pet_paperwork can never change any determination (${name})`, () => {
      const results = INERT_COMBOS.map((c) => determinations(input({ ...base, ...c.values }, c.states)));
      for (const r of results.slice(1)) {
        expect(r).toEqual(results[0]);
      }
    });
  }

  it("reporting a pet changes only flags and soft supports; the rest of the payload is byte-identical", () => {
    const base = BASES.unsheltered_chronic!;
    const noPet = runAssessment(input({ ...base, pets_any: "no" }), instrument, localConfig);
    const withPet = runAssessment(
      input({ ...base, pets_any: "yes", pet_paperwork: "no" }),
      instrument,
      localConfig
    );
    expect(noPet.flags).not.toContain("pet_household");
    expect(withPet.flags).toContain("pet_household");
    expect(noPet.softSupports.map((sp) => sp.ruleId)).not.toContain("SS-R19");
    expect(withPet.softSupports.map((sp) => sp.ruleId)).toContain("SS-R19");
    // Everything a determination touches, including the reasoning trace and the
    // documentation checklist, is identical once flags and offers are removed.
    const strip = (p: typeof noPet) => canonicalize({ ...p, flags: [], softSupports: [] });
    expect(strip(withPet)).toBe(strip(noPet));
  });

  for (const [name, base] of Object.entries(BASES)) {
    it(`age never lowers a determination, and only 60+ raises support need (${name})`, () => {
      const inert = AGE_INERT_BANDS.map((a) => determinations(input(atAge(base, a))));
      // Under 18 and every working-age band land on identical determinations:
      // the 55 and 62 splits are match-relevant facts, not rules.
      for (const r of inert.slice(1)) {
        expect(r).toEqual(inert[0]);
      }
      for (const older of AGE_60_PLUS_BANDS) {
        const r = determinations(input({ ...base, age_category: older }));
        expect(r.ia).toEqual(inert[0]!.ia);
        expect(r.chron).toEqual(inert[0]!.chron);
        expect(r.hud).toEqual(inert[0]!.hud);
        expect(BAND_ORDER.indexOf(r.support)).toBeGreaterThanOrEqual(BAND_ORDER.indexOf(inert[0]!.support));
      }
      /* ---------------------------------------------------------------------
         THE YOUTH BANDS, AND WHAT "ROUTES BUT NEVER DECIDES" MEANS EXACTLY.

         Under 18 and 18 to 24 add the youth transitional-housing option to the
         DISCUSSION SET, and nothing else. Until 0.30.0-pilot the option started
         at 18, which put an age cliff at the exact boundary the youth system
         exists to bridge: HUD's own youth definition (YHDP, RHY, and Category 3
         of the homeless definition) is under 25 and names unaccompanied minors
         explicitly, so a 17-year-old was offered nothing where an 18-year-old
         with identical answers was offered something.

         The under-18 invariant is not weakened by that and is not exempted
         from: it is stated here in the terms it always meant. Age may never
         change a DETERMINATION, may never remove an option, and may never
         narrow what anyone is eligible for. A discussion option is none of
         those things. It is an additive routing output in the same family as
         SS-R20, which has always sent minors to a youth access point, and the
         asymmetry test below proves the additive half mechanically rather than
         asserting it.
      --------------------------------------------------------------------- */
      for (const youthBand of AGE_YOUTH_BANDS) {
        const youth = determinations(input(atAge(base, youthBand)));
        expect(youth.ia, youthBand).toEqual(inert[0]!.ia);
        expect(youth.chron, youthBand).toEqual(inert[0]!.chron);
        expect(youth.hud, youthBand).toEqual(inert[0]!.hud);
        expect(youth.support, youthBand).toEqual(inert[0]!.support);
        /* Strictly additive: every option an adult is offered is still offered,
           with the same disposition, and the only new entry anywhere is youth
           TH. Options and suppressions are compared together, because whether
           TH surfaces as an option or as a documented suppression is a property
           of the LOCAL CONFIG (demo-coc does not offer TH), and the contract
           being proved here is about the instrument, not about one community's
           bed list. */
        const adultEntries = [...inert[0]!.discussion, ...inert[0]!.suppressed];
        const youthEntries = [...youth.discussion, ...youth.suppressed];
        for (const entry of adultEntries) {
          expect(youthEntries, `${youthBand} kept ${entry}`).toContain(entry);
        }
        const added = youthEntries.filter((e) => !adultEntries.includes(e));
        expect(added, youthBand).toHaveLength(1);
        expect(added[0]!.startsWith("th"), `${youthBand} added ${added[0]}`).toBe(true);
      }
      // The two youth bands are offered the same thing as each other: there is
      // no cliff left at the boundary.
      const minorSet = determinations(input(atAge(base, "under_18")));
      const youngAdultSet = determinations(input(atAge(base, "18_24")));
      expect(minorSet.discussion).toEqual(youngAdultSet.discussion);
      expect(minorSet.suppressed).toEqual(youngAdultSet.suppressed);
    });
  }

  it("under 18 changes only flags and soft supports; the rest of the payload is byte-identical", () => {
    const base = BASES.unsheltered_chronic!;
    const adult = runAssessment(input(atAge(base, "35_44")), instrument, localConfig);
    // The minor is built without a military-service answer, because a minor is
    // never asked one. That skip must not move a single byte of the record.
    const minor = runAssessment(input(atAge(base, "under_18")), instrument, localConfig);
    expect(adult.flags).not.toContain("minor");
    expect(minor.flags).toContain("minor");
    expect(adult.softSupports.map((sp) => sp.ruleId)).not.toContain("SS-R20");
    const routing = minor.softSupports.find((sp) => sp.ruleId === "SS-R20")!;
    expect(routing).toBeDefined();
    expect(routing.suggestion).toMatch(/youth access point|McKinney-Vento/);
    expect(routing.why).toMatch(/designed for adults/);
    /* The veteran fact is the ONE honest difference, and it is a difference in
       what was ASKED rather than in what was decided: a minor is never asked
       about military service, so her record says "not asked" where his says
       "no". prioritizationFacts (2026-08-28) records that, which is its job.
       Naming the difference exactly is stronger than excusing the whole
       object, so it is asserted here and then set aside. */
    expect(adult.prioritizationFacts.veteranHousehold).toEqual({ value: "no", missing: null });
    expect(minor.prioritizationFacts.veteranHousehold).toEqual({ value: null, missing: "not_asked" });
    /* The youth transitional-housing option is the second honest difference,
       added in 0.30.0-pilot (IR-38), and like the veteran fact it is named
       exactly rather than excused. It is a DISCUSSION OPTION, which is a
       conversation to have and not a determination: it adds one row, it removes
       nothing, and its disposition is "consider", the weakest one the schema
       has. Asserted here in full, then set aside. */
    const adultTypes = [
      ...adult.interventionDiscussion.options.map((o) => o.projectType),
      ...adult.interventionDiscussion.suppressed.map((s) => s.projectType)
    ];
    const minorTypes = [
      ...minor.interventionDiscussion.options.map((o) => o.projectType),
      ...minor.interventionDiscussion.suppressed.map((s) => s.projectType)
    ];
    expect(adultTypes).not.toContain("th");
    expect(minorTypes).toContain("th");
    expect(minorTypes.filter((t) => t !== "th")).toEqual(adultTypes);

    // The under-18 answer routes; it never decides. Everything a determination
    // touches, including the reasoning trace and every other gathered fact, is
    // identical once flags, offers, the youth conversation and that one
    // asked-or-not fact are removed.
    const strip = (p: typeof adult) => canonicalize({
      ...p, flags: [], softSupports: [],
      interventionDiscussion: {
        ...p.interventionDiscussion,
        options: p.interventionDiscussion.options.filter((o) => o.projectType !== "th"),
        suppressed: p.interventionDiscussion.suppressed.filter((s) => s.projectType !== "th")
      },
      /* The trace carries one line per discussion-set output, including the
         suppression note, so the youth conversation has to come out of it too
         or the strip would be removing the option and leaving its shadow. It is
         the LAST line either way, so every other order number is untouched. */
      reasoningTrace: p.reasoningTrace.filter(
        (t) => t.ruleId !== "ID-R8" && !(t.ruleId === "ID-SUPPRESS" && t.statement.includes("Suppressed th"))
      ),
      prioritizationFacts: { ...p.prioritizationFacts, veteranHousehold: null }
    });
    expect(strip(minor)).toBe(strip(adult));
  });

  /* ---------------------------------------------------------------------
     THE TWO UNSCORED FOLLOW-UPS (public register items 1 and 2, adopted
     2026-08-11).

     Both were adopted on the explicit condition that they are display only:
     the recency of past stable housing must not narrow who the protective
     factor reaches, and naming the kinds of help someone would use must never
     become a disability profile that moves a band. An unscored item earns its
     place in this instrument by proving it, so the proof is stronger than the
     one the pet items get: not "the determinations match" but "the entire
     canonical payload, flags and offers included, is byte-identical".
  --------------------------------------------------------------------- */
  const WORKED_BASE = {
    ...BASES.unsheltered_chronic!, housing_worked_before: "yes", housing_worked_factor: "services"
  };
  const RECENCY_COMBOS: { values: Record<string, string>; states: Record<string, "declined" | "unknown" | "not_asked"> }[] = [
    { values: {}, states: {} },
    { values: { housing_worked_when: "past_3_years" }, states: {} },
    { values: { housing_worked_when: "longer_ago" }, states: {} },
    { values: { housing_worked_when: "child_or_teen" }, states: {} },
    { values: {}, states: { housing_worked_when: "declined" } },
    { values: {}, states: { housing_worked_when: "unknown" } },
    { values: {}, states: { housing_worked_when: "not_asked" } }
  ];

  it("when the stable housing was changes nothing at all, not one byte", () => {
    const results = RECENCY_COMBOS.map((c) =>
      canonicalize(runAssessment(input({ ...WORKED_BASE, ...c.values }, c.states), instrument, localConfig)));
    for (const r of results.slice(1)) expect(r).toBe(results[0]);
  });

  it("the recency answer never narrows the protective factor: the what-worked offer fires on every value", () => {
    for (const c of RECENCY_COMBOS) {
      const r = runAssessment(input({ ...WORKED_BASE, ...c.values }, c.states), instrument, localConfig);
      expect(r.softSupports.map((sp) => sp.ruleId), JSON.stringify(c)).toContain("SS-R18");
    }
  });

  const KIND_COMBOS: { values: Record<string, string[]>; states: Record<string, "declined" | "unknown" | "not_asked"> }[] = [
    { values: {}, states: {} },
    { values: { support_types_needed: ["life_skills"] }, states: {} },
    { values: { support_types_needed: ["health"] }, states: {} },
    { values: { support_types_needed: ["money_benefits", "rides", "home_upkeep"] }, states: {} },
    { values: { support_types_needed: ["life_skills", "money_benefits", "work", "rides", "health", "home_upkeep", "other"] }, states: {} },
    { values: {}, states: { support_types_needed: "declined" } },
    { values: {}, states: { support_types_needed: "unknown" } },
    { values: {}, states: { support_types_needed: "not_asked" } }
  ];

  for (const [name, base] of Object.entries(BASES)) {
    it(`naming kinds of support changes nothing at all, not one byte (${name})`, () => {
      const results = KIND_COMBOS.map((c) =>
        canonicalize(runAssessment(input({ ...base, ...c.values }, c.states), instrument, localConfig)));
      for (const r of results.slice(1)) expect(r).toBe(results[0]);
    });
  }

  it("naming every kind of support cannot raise the support planning level", () => {
    const base = BASES.sheltered_recent!;
    const none = determinations(input(base));
    const all = determinations(input({
      ...base, functional_support_need: "yes",
      support_types_needed: ["life_skills", "money_benefits", "work", "rides", "health", "home_upkeep", "other"]
    }));
    const onlyYes = determinations(input({ ...base, functional_support_need: "yes" }));
    // The yes/no item is the assessed one and may move the band; the list under
    // it may not move anything, so the two runs with a yes must be identical.
    expect(all).toEqual(onlyYes);
    expect(BAND_ORDER.indexOf(onlyYes.support)).toBeGreaterThanOrEqual(BAND_ORDER.indexOf(none.support));
  });

  it("no item asks about criminal record, credit, evictions-as-worthiness, or sobriety", () => {
    const banned = [/criminal/i, /felon/i, /credit score/i, /sober/i, /\bclean\b/i, /service resist/i];
    for (const item of allItems) {
      const text = `${item.id} ${item.wording} ${item.helpText ?? ""}`;
      for (const re of banned) {
        expect(text).not.toMatch(re);
      }
    }
  });

  it("no module gate references income, employment, or health history", () => {
    const bannedGateItems = new Set([
      "income_any",
      "health_cold_injury", "health_heat_injury", "health_overdose_year", "health_suicide_attempt_year"
    ]);
    /* Every module gate, listed. A gate decides which QUESTIONS get asked, and
       the support_kinds gate (added 2026-08-11) reads the daily-help answer:
       that is a follow-up on a yes, not a screen on a health history, and the
       byte-identical proofs above are what keep it that way. */
    expect(instrument.modules.map((m) => m.id).sort()).toEqual([
      "adult_context", "chronicity_documentation", "housing_risk", "institutional_stay",
      "pets", "protective_history", "safety_leaving", "safety_routing", "support_kinds"
    ]);
    // The pets module gates on pets_any, which gates nothing else: no module
    // entered by any other item may read a pet answer.
    const petItems = new Set(["pets_any", "pet_paperwork"]);
    const collect = (node: unknown, acc: string[]): string[] => {
      if (!node || typeof node !== "object") return acc;
      const n = node as { kind?: string; itemId?: string; of?: unknown };
      if (n.kind === "item" && n.itemId) acc.push(n.itemId);
      if (Array.isArray(n.of)) for (const c of n.of) collect(c, acc);
      else if (n.of) collect(n.of, acc);
      return acc;
    };
    for (const m of instrument.modules) {
      for (const id of collect(m.entryCondition, [])) {
        expect(bannedGateItems.has(id)).toBe(false);
        if (m.id !== "pets") expect(petItems.has(id)).toBe(false);
      }
    }
  });
});
