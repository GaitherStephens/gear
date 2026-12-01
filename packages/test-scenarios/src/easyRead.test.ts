/* ---------------------------------------------------------------------------
   EASY READ IS A PRESENTATION. THIS IS THE FILE THAT KEEPS IT ONE.

   v0.72.0, owner-approved 2026-09-06. Every question screen carries a "Say it
   simpler" button and pressing it swaps the wording and the help for the
   instrument's Easy Read layer. The reading-level gate on that layer lives in
   readability.test.ts (tier 0), the voice rules live in voice.test.ts, and the
   meaning-parity map is enforced by the schema itself. What is left is the
   promise the whole feature rests on, and it is a promise about what does NOT
   change:

     the item id, the item version, the option values, the engines, the
     payload, the check-your-answers read-back and the printed record.

   Every one of those is asserted here, most of them from the app's source
   rather than from a rendered page, because the failure mode is not a bug that
   throws: it is somebody, later, quite reasonably deciding that wordingFor()
   should "just know" about the toggle. That change would compile, pass every
   other test, and silently move the simple wording into the record. So the
   line is drawn as an assertion about which functions may read the layer.

   The end-to-end half (aria-pressed flips, the wording really changes,
   something is announced, and off/on/off leaves the question screen byte for
   byte where it started) is a browser measurement and lives in
   assurance/a11y-semantics.mjs, which blocks the same builds.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  InstrumentSpecSchema,
  InstrumentTranslationSchema,
  allEasyReadTranslatableKeys,
  allTranslatableKeys,
  checkTranslationParity,
  easyReadTranslatableKeys,
  englishValueForKey,
  localizeItem,
  type InstrumentSpec,
  type InstrumentTranslation,
  type Item
} from "@heat/instrument-schema";
import { runAssessment } from "@heat/assessment-engine";
import { canonicalize } from "@heat/assessment-engine";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";
import localConfigJson from "../../../configs/beta-public/local-config.json";
import type { LocalConfig } from "@heat/output-schema";
import { SCENARIOS } from "./scenarios";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const esInstrument: InstrumentTranslation = InstrumentTranslationSchema.parse(esInstrumentJson);
const localConfig = localConfigJson as unknown as LocalConfig;
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
const allItems: Item[] = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];

describe("Easy Read: the layer is complete and is what it claims to be", () => {
  it("all 38 items carry it, in the required voices", () => {
    expect(allItems.length).toBe(38);
    const missing = allItems.filter((i) => !i.easyRead).map((i) => i.id);
    expect(missing, "an item with no Easy Read layer is a question the button cannot simplify").toEqual([]);
    for (const item of allItems) {
      const er = item.easyRead!;
      expect(er.wording.length, item.id).toBeGreaterThan(0);
      expect(er.wordingProxy.length, item.id).toBeGreaterThan(0);
      expect(er.helpText.length, item.id).toBeGreaterThan(0);
    }
  });

  it("carries the minor and housed variants where the base item has them", () => {
    /* Not everywhere the base has one: the ruling is "where the base has them
       AND the difference matters". Both of the items with a minor variant and
       all four with a housed variant change something a person could get
       wrong, so all six are carried, and this asserts the six rather than a
       rule that would let the seventh be forgotten. */
    const withMinor = allItems.filter((i) => i.minorVariant).map((i) => i.id);
    const withHoused = allItems.filter((i) => i.housedVariant).map((i) => i.id);
    expect(withMinor).toEqual(["household_adults", "household_children"]);
    expect(withHoused).toEqual(["housing_trajectory", "episode_start", "occasions_3yr", "months_homeless_3yr"]);
    for (const id of withMinor) {
      expect(allItems.find((i) => i.id === id)!.easyRead!.minorVariant, `${id} easyRead.minorVariant`).toBeDefined();
    }
    for (const id of withHoused) {
      expect(allItems.find((i) => i.id === id)!.easyRead!.housedVariant, `${id} easyRead.housedVariant`).toBeDefined();
    }
  });

  it("never offers an answer the item does not, and never renames a value", () => {
    for (const item of allItems) {
      const offered = new Set((item.options ?? []).map((o) => o.value));
      for (const eo of item.easyRead?.options ?? []) {
        expect(offered.has(eo.value), `${item.id}.easyRead.option[${eo.value}]`).toBe(true);
      }
      /* The counts must match too, or an Easy Read screen would show fewer
         answers than the standard one. Easy Read overrides labels; it never
         subtracts a choice, and the renderer maps over the ITEM's options. */
      expect(appSource).toMatch(/shownLabelFor\(item, o\)/);
    }
  });
});

describe("Easy Read: the scored wording is untouched", () => {
  it("no item version moved, because a presentation variant is not a new question", () => {
    /* The instrument went 0.33.0-pilot to 0.34.0-pilot and every item version
       stayed where it was. That is the decision, written down: an additive
       presentation variant changes nothing about what the item ASKS, so
       bumping 38 item versions would have told every reader, every Evidence
       Register entry and every translation that 38 questions had changed when
       none had. The Spanish parity gate is the proof it is true rather than
       intended: core.es.json carries an itemVersion per item and would fail
       the build on the first one that moved. */
    /* 0.36.0-pilot (IR-46) is the first release since that decision to move an
       item version, and it moves exactly three. months_homeless_3yr gained an
       answer, "More than a year, I am not sure how many months", which is a
       change to what the question ACCEPTS rather than to how it is presented.
       natural_support and safety_other_housing_resources, the two elements of
       24 CFR 578.3 "homeless" (4) that no HMIS record holds, each gained a
       sentence saying the question can be skipped and that skipping is never
       written down as a no (IR-49). A reassurance that changes what a person
       believes an answer will do to them is a change to the question, not a
       presentation of it. Every other item is still where the Easy Read layer
       left it.

       0.37.0-pilot (IR-58) moves one more: housing_worked_factor, whose
       "support_person" answer was labelled "A person who supported me" and was
       interpolated into two surfaces that do not read in the first person. The
       label is voice-neutral now and its third-person twin is gone with it.
       An answer LABEL is instrument text, so the item version moves; nothing
       about what the answer means, or about any rule that reads the value,
       moved with it. IR-55 moved safety_leave_help into its own module and did
       NOT move its item version: where a question is asked is a property of
       the module, and not one word of the question changed.

       0.38.0-pilot moves one: household_adults, from flag 297 on a
       pilot. Its help told a person to count anyone who would move
       with them "even if you are apart right now", which reads, to somebody
       who has just left a person who hurts them, as an instruction to count
       that person. Two sentences now follow it: do not count someone you are
       leaving or getting away from, and your household is the people who will
       live with you next. Help text that changes what an answer MEANS is a
       change to the question, so the version moves; the parity map gained two
       boundaries in the same change, so neither half can fall out of the Easy
       Read layer in either language.

       0.39.0-pilot moves one: functional_support_need, from flag 350 on a
       pilot, which asked whether money from friends or family
       counts. It does not, for the same reason money from a program does not:
       the item asks about a person's help, and being given money is not that.
       The help now says so for both, and the parity map gained a boundary so
       the family half cannot fall out of the Easy Read layer in either
       language.

       0.40.0-pilot moves twenty-four, and not one of them changes what an
       answer means. It is the out-loud pass of v0.97.0: every sentence was
       read as a tired worker would say it to a tired person, and the ones
       nobody would say were rewritten in both languages and every voice
       ("Where were you staying just before this time without housing began?"
       is now "Where were you staying right before you ended up with no place
       to live?"). Two of the twenty-four changed only in the Easy Read layer
       (housing_worked_before, dv_provider_pref), which earlier releases
       treated as presentation and did not version. They are versioned here
       because the release policy says wording is never edited in place, and a
       pass that rewrote two dozen items should not leave two of them
       carrying a version their words no longer match. The answer sweep is
       byte for byte what it was.

       0.41.0-pilot moves three: episode_start, occasions_3yr and
       months_homeless_3yr. Their help said a safe haven and a paid motel
       count in one sentence, so a community that hides the safe haven term
       (v0.98.1, a pilot community) lost the motel rule with it. The sentence is two
       now, in both languages, with every word of meaning kept. Easy Read
       already had them apart and is unchanged.

       0.42.0-pilot moves two, from the outside review of 2026-10
       (docs/EXTERNAL_REVIEW_2026-10.md). inst_stay_length: the band the
       engine credits as under 90 days was labelled "up to 90 days", which
       overlapped "90 days or more" at day 90; it says "but less than 90
       days" now. pet_paperwork: the help never said that a service animal
       does not need a letter, and now does, in every voice, Easy Read and
       Spanish. An answer label and a help sentence that changes what a
       person believes are both changes to the question, so both versions
       move; no option value and no rule moved with them.

       0.43.0-pilot moves one, on the owner's ruling on IR-66.
       barrier_active_eviction asked about a case "in court right now" while
       its help counted a case a judge had already ruled on, so the stem now
       asks both: "Is there an eviction case against you, or has a judge
       already ruled on one?", in every voice, Easy Read and Spanish. The help
       no longer has to explain the gap, and it says instead that an old case
       from years ago does not count, which keeps the question to the case
       the legal aid offer is for. No option value and no rule moved. */
    expect(instrument.instrumentVersion).toBe("0.43.0-pilot");
    const versions = Object.fromEntries(allItems.map((i) => [i.id, i.version]));
    expect(versions).toEqual({
      safety_danger_now: "0.3.0", safety_medical_now: "0.6.0", safety_fleeing_violence: "0.7.0",
      natural_support: "0.7.0", age_category: "0.7.0", household_adults: "0.6.0",
      household_children: "0.6.0", children_elsewhere: "0.8.0", living_situation: "0.8.0",
      housing_trajectory: "0.9.0", months_since_permanent_housing: "0.6.0", episode_start: "0.11.0",
      occasions_3yr: "0.12.0", months_homeless_3yr: "0.12.0", income_any: "0.4.0",
      housing_worked_before: "0.5.0", functional_support_need: "0.7.0", crisis_contacts_12mo: "0.3.0",
      health_cold_injury: "0.7.0", health_heat_injury: "0.6.0", health_overdose_year: "0.8.0",
      health_suicide_attempt_year: "0.5.0", barrier_missing_id: "0.6.0", pets_any: "0.3.0",
      pet_paperwork: "0.7.0", military_service: "0.5.0", barrier_active_eviction: "0.3.0",
      disabling_condition: "0.3.0", inst_stay_length: "0.4.0", inst_prior_situation: "0.5.0",
      inst_discharge_soon: "0.3.0", safety_leave_help: "0.4.0", safety_other_housing_resources: "0.4.0",
      dv_provider_pref: "0.5.0", housing_worked_factor: "0.5.0", housing_worked_when: "0.3.0",
      imminent_housing_loss: "0.4.0", support_types_needed: "0.2.0"
    });
  });

  it("no engine, rule or condition can see the layer", () => {
    /* A lexical guard, and it is the right shape here: the layer is data on
       an item, so the only way an engine could read it is by naming it. */
    for (const dir of ["assessment-engine", "chronicity-engine"]) {
      const files = readFileSync(new URL(`../../${dir}/src/index.ts`, import.meta.url), "utf8");
      expect(files, `${dir} names easyRead`).not.toMatch(/easyRead/);
    }
    for (const rule of instrument.rules) {
      expect(JSON.stringify(rule)).not.toMatch(/easyRead/);
    }
  });

  it("every payload is byte-identical to one computed with the layer stripped out", () => {
    /* The strongest form of "presentation only" that can be measured from
       here: run every shipped scenario against the real instrument and
       against an instrument with the whole Easy Read layer deleted, and
       compare the canonicalized payloads. Anything that read the layer, now
       or later, shows up as a diff. */
    const stripped: InstrumentSpec = {
      ...instrument,
      core: instrument.core.map(({ easyRead: _drop, ...rest }) => rest as Item),
      modules: instrument.modules.map((m) => ({
        ...m,
        items: m.items.map(({ easyRead: _drop, ...rest }) => rest as Item)
      }))
    };
    expect(SCENARIOS.length).toBeGreaterThan(3);
    for (const s of SCENARIOS) {
      const built = s.build();
      const withLayer = canonicalize(runAssessment(built, instrument, localConfig));
      const without = canonicalize(runAssessment(built, stripped, localConfig));
      expect(without, `${s.id}: the Easy Read layer moved a payload`).toBe(withLayer);
    }
  });

  it("no payload field carries it: the session flag rides the record, beside the sensitive-fields tick", () => {
    const payload = runAssessment(SCENARIOS[0]!.build(), instrument, localConfig);
    expect(canonicalize(payload)).not.toMatch(/easyRead/i);
    /* Where it DOES live, asserted from the source so the two facts are held
       together: on the downloaded record object, outside `payload`. */
    const record = appSource.slice(appSource.indexOf("const record = {"));
    const end = record.indexOf("};");
    const literal = record.slice(0, end);
    expect(literal).toMatch(/easyReadUsed,/);
    expect(literal).toMatch(/sensitiveSafetyFieldsIncluded: includeSensitive,/);
    expect(literal.indexOf("easyReadUsed")).toBeLessThan(literal.indexOf("payload:"));
  });
});

describe("Easy Read: only the question screen reads it", () => {
  it("the app resolves the shown wording through its own accessors", () => {
    expect(appSource).toMatch(/function shownWordingFor\(item: Item\): string \{/);
    expect(appSource).toMatch(/function shownHelpFor\(item: Item\)/);
    expect(appSource).toMatch(/function shownLabelFor\(item: Item/);
    expect(appSource).toMatch(/function easyFor\(item: Item\)/);
    // The gate itself: nothing outside easyFor() decides whether the layer applies.
    /* Comments are stripped first: this is a claim about the CODE, and the
       two prose mentions of item.easyRead in the block comments above the
       accessors are exactly the documentation that should not have to be
       rewritten to keep a gate green. */
    const code = appSource
      .replace(/\/\*[\s\S]*?\*\//g, " ")
      .split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
    const reads = [...code.matchAll(/\bitem\.easyRead\b/g)].length;
    expect(reads, "item.easyRead is read outside easyFor()").toBe(1);
  });

  it("wordingFor() itself never learned about the toggle", () => {
    /* This is the assertion the whole file exists for. wordingFor() is what
       check-your-answers, the cross-check messages, the results page and the
       printed record all call. A conditional inside it would put the simple
       wording into all four, and the promise GEAR makes about the record is
       precisely that it does not. */
    const at = appSource.indexOf("function wordingFor(item: Item): string {");
    expect(at).toBeGreaterThan(-1);
    const body = appSource.slice(at, appSource.indexOf("\n}", at));
    expect(body).not.toMatch(/easy/i);
    for (const fn of ["function helpFor(item: Item)", "function labelFor(o: {"]) {
      const i = appSource.indexOf(fn);
      expect(i, fn).toBeGreaterThan(-1);
      expect(appSource.slice(i, appSource.indexOf("\n}", i))).not.toMatch(/easy/i);
    }
  });

  it("check-your-answers reads back the standard wording, and says so", () => {
    const at = appSource.indexOf("function showReview() {");
    const body = appSource.slice(at, appSource.indexOf("\n}", at));
    expect(body).toMatch(/el\("dt", "", wordingFor\(item\)\)/);
    expect(body).not.toMatch(/shownWordingFor/);
    expect(body).toMatch(/You used simpler words for some questions\. The record keeps the standard wording\./);
    expect(body).toMatch(/if \(easyReadUsed\)/);
  });

  it("the question screen is the surface that does read it", () => {
    const at = appSource.indexOf("function showQuestion(");
    const body = appSource.slice(at, appSource.indexOf("\nfunction ", at + 10));
    expect(body).toMatch(/shownWordingFor\(item\)/);
    expect(body).toMatch(/shownHelpFor\(item\)/);
    expect(body).toMatch(/shownLabelFor\(item, o\)/);
    expect(body).toMatch(/easyReadToggle\(\)/);
  });

  it("the control is a toggle, is stored like the theme, and is never a dead choice", () => {
    expect(appSource).toMatch(/b\.setAttribute\("aria-pressed", easyReadOn \? "true" : "false"\)/);
    expect(appSource).toMatch(/const EASY_READ_KEY = "heat\.gaitherdyn:easyread";/);
    expect(appSource).toMatch(/if \(!instrumentOffersEasyRead\) return null;/);
    // The announcement goes through the ONE shared status region.
    expect(appSource).toMatch(/announceScreen\(easyReadOn \? t\("Simpler words on\."\) : t\("Simpler words off\."\)\)/);
    // Turning it on is sticky for the session; turning it off does not unsay it.
    expect(appSource).toMatch(/if \(easyReadOn\) easyReadUsed = true;/);
  });

  it("the reassurances have Easy Read forms too, and both halves are real UI keys", () => {
    expect(appSource).toMatch(/easyReadOn \? t\("For example, 3\. Put 0 for none\."\) : t\("For example, 3\. Enter 0 for none\."\)/);
    expect(appSource).toMatch(/easyReadOn \? t\("A guess is fine\. For example, 3 2025\."\) : t\("An estimate is fine\. For example, 3 2025\."\)/);
    expect(appSource).toMatch(/Not answering is never counted as a no\./);
  });
});

describe("Easy Read: the Spanish track is complete, and says so", () => {
  it("the instrument half is in parity on both tracks at once", () => {
    const parity = checkTranslationParity(instrument, esInstrument);
    expect(parity.errors, `\n${parity.errors.join("\n")}\n`).toEqual([]);
  });

  it("the DEFAULT Spanish is still complete: the second track did not disturb it", () => {
    const parity = checkTranslationParity(instrument, esInstrument);
    expect(parity.missing).toEqual([]);
    expect(parity.translated.length).toBe(allTranslatableKeys(instrument).length);
    expect(esInstrument.completeness).toBe("complete");
    expect(esInstrument.untranslated).toEqual([]);
  });

  it("every one of the 168 Easy Read strings is Spanish, and the list of exceptions is empty", () => {
    /* v0.72.1. The deferral declared on 2026-09-06 is closed on the same day
       it was declared, and it is closed the honest way: the key list this test
       used to compare against untranslatedEasyRead is now compared against
       what is TRANSLATED, so a future item that adds an Easy Read string in
       English and forgets the Spanish fails here rather than quietly
       reappearing in an empty exception list. */
    const parity = checkTranslationParity(instrument, esInstrument);
    const keys = allEasyReadTranslatableKeys(instrument);
    /* 169 until v0.97.0, which removed one: safety_medical_now's Easy Read
       proxy help said the same thing as the standard help in other words, so
       the proxy voice now reads the standard line, which has no "you" in it. */
    expect(keys.length).toBe(168);
    expect(esInstrument.easyReadCompleteness).toBe("complete");
    expect(parity.missingEasyRead).toEqual([]);
    expect(parity.translatedEasyRead.sort()).toEqual([...keys].sort());
    expect(esInstrument.untranslatedEasyRead).toEqual([]);
    expect(esInstrument.easyReadNote ?? "").toMatch(/2026-09-06/);
    expect(esInstrument.easyReadNote ?? "").toMatch(/Lectura F\u00e1cil/);
    expect(esInstrument.easyReadNote ?? "", "a completed track may not still call itself deferred")
      .not.toMatch(/\bdeferred\b/i);
  });

  it("the lang=en escape hatch stays in the app, pointed at an empty list", () => {
    /* The list is empty and the loop is therefore a no-op today. It stays,
       and this asserts it stays, because the NEXT item added to the
       instrument arrives in English on both tracks: the day the Spanish is
       one string short, that string has to be marked lang="en" rather than
       read to a Spanish speaker as if it were Spanish. Deleting the mechanism
       on the grounds that the list is empty is how the defect comes back. */
    expect(esInstrument.untranslatedEasyRead).toEqual([]);
    for (const key of esInstrument.untranslatedEasyRead ?? []) {
      expect(englishValueForKey(instrument, key), `no English behind ${key}`).toBeTypeOf("string");
    }
    expect(appSource).toMatch(/for \(const key of esInstrument\.untranslatedEasyRead \?\? \[\]\)/);
    // The English behind every key is still resolvable, which is what the
    // loop would need on the day the list is not empty.
    for (const key of allEasyReadTranslatableKeys(instrument)) {
      expect(englishValueForKey(instrument, key), `no English behind ${key}`).toBeTypeOf("string");
    }
  });

  it("the Spanish Easy Read overlays cleanly: every item renders Spanish in both voices", () => {
    const english = new Set(allItems.flatMap((i) => [i.easyRead!.wording, i.easyRead!.wordingProxy]));
    for (const item of allItems) {
      const es = localizeItem(item, esInstrument.items[item.id]!);
      expect(es.easyRead, item.id).toBeDefined();
      expect(english.has(es.easyRead!.wording), `${item.id}: Easy Read stem still English`).toBe(false);
      expect(english.has(es.easyRead!.wordingProxy), `${item.id}: Easy Read proxy stem still English`).toBe(false);
      // And the SCORED wording is untouched by the Easy Read translation.
      expect(es.version).toBe(item.version);
    }
  });

  it("the key lists do not overlap: one string is on exactly one track", () => {
    const base = new Set(allTranslatableKeys(instrument));
    for (const k of allEasyReadTranslatableKeys(instrument)) expect(base.has(k), k).toBe(false);
    for (const item of allItems) {
      const own = easyReadTranslatableKeys(item);
      expect(own.every((k) => k.startsWith("easyRead.")), item.id).toBe(true);
    }
  });
});

describe("Easy Read: the parity gate on the second track refuses what it claims to", () => {
  const item = (over: Record<string, unknown> = {}): Item =>
    ({
      id: "demo_item", version: "1.0.0", construct: "gating", purpose: "fixture",
      wording: "Where did you stay last night?",
      wordingProxy: "Where did they stay last night?",
      responseType: "single_select",
      options: [{ value: "outside", label: "Outside" }],
      allowUnknown: true, allowDecline: true, sensitivity: "low", telemetryEligible: false,
      translationKey: "core.demo_item", readingLevelStatus: "pending",
      cognitiveTestingStatus: "pending", reviewStatus: "placeholder",
      easyRead: {
        wording: "Where did you sleep last night?",
        wordingProxy: "Where did they sleep last night?",
        helpText: "Think about last night.",
        mustMention: [{ concept: "last night", any: ["last night"] }]
      },
      ...over
    }) as unknown as Item;

  const spec = (it: Item): InstrumentSpec =>
    ({
      standard: "HEAT", instrumentVersion: "9.9.9-fixture", status: "placeholder",
      questionCap: 30, core: [it], modules: [], rules: [], supportNeedBands: [{ min: 0, value: "lower" }]
    }) as unknown as InstrumentSpec;

  const translation = (over: Partial<InstrumentTranslation> = {}): InstrumentTranslation =>
    ({
      standard: "HEAT", language: "es", instrumentVersion: "9.9.9-fixture", status: "draft",
      completeness: "complete", note: "fixture",
      items: {
        demo_item: {
          itemVersion: "1.0.0",
          wording: "¿Dónde durmió anoche?",
          wordingProxy: "¿Dónde durmió esa persona anoche?",
          options: { outside: { label: "Afuera" } }
        }
      },
      untranslated: [],
      easyReadCompleteness: "deferred",
      easyReadNote: "deferred 2026-09-06",
      untranslatedEasyRead: [
        "demo_item.easyRead.wording", "demo_item.easyRead.wordingProxy", "demo_item.easyRead.helpText"
      ],
      ...over
    }) as InstrumentTranslation;

  const errs = (s: InstrumentSpec, t: InstrumentTranslation) => checkTranslationParity(s, t).errors.join("\n");

  it("accepts the honest deferred state", () => {
    expect(errs(spec(item()), translation())).toBe("");
  });

  it("refuses silence about a layer the instrument carries", () => {
    const t = translation();
    delete (t as Record<string, unknown>).easyReadCompleteness;
    delete (t as Record<string, unknown>).untranslatedEasyRead;
    expect(errs(spec(item()), t)).toMatch(/says nothing about them/);
  });

  it("refuses an Easy Read key that is neither translated nor named", () => {
    expect(errs(spec(item()), translation({ untranslatedEasyRead: ["demo_item.easyRead.wording"] })))
      .toMatch(/not on the untranslatedEasyRead list/);
  });

  it('refuses "deferred" once anything on the track is translated', () => {
    const t = translation({
      items: {
        demo_item: {
          itemVersion: "1.0.0",
          wording: "¿Dónde durmió anoche?",
          wordingProxy: "¿Dónde durmió esa persona anoche?",
          options: { outside: { label: "Afuera" } },
          easyRead: { wording: "¿Dónde durmió anoche?" }
        }
      },
      untranslatedEasyRead: ["demo_item.easyRead.wordingProxy", "demo_item.easyRead.helpText"]
    });
    expect(errs(spec(item()), t)).toMatch(/"deferred" with 1 Easy Read string\(s\) already translated/);
  });

  it("refuses a deferral with no reason and no date", () => {
    const t = translation();
    delete (t as Record<string, unknown>).easyReadNote;
    expect(errs(spec(item()), t)).toMatch(/no easyReadNote/);
  });

  it("refuses a translated Easy Read string the English instrument does not have", () => {
    const t = translation({
      items: {
        demo_item: {
          itemVersion: "1.0.0",
          wording: "¿Dónde durmió anoche?",
          wordingProxy: "¿Dónde durmió esa persona anoche?",
          options: { outside: { label: "Afuera" } },
          easyRead: { helpTextProxy: "no English twin" }
        }
      }
    });
    expect(errs(spec(item()), t)).toMatch(/no such Easy Read string/);
  });

  it("refuses an Easy Read track on an instrument that has no layer", () => {
    const bare = item();
    delete (bare as unknown as Record<string, unknown>).easyRead;
    expect(errs(spec(bare), translation({ untranslatedEasyRead: [] })))
      .toMatch(/may not declare an Easy Read track/);
  });

  it("overlays the Spanish Easy Read when there is one, and keeps English per string when there is not", () => {
    const base = item();
    const half = localizeItem(base, {
      itemVersion: "1.0.0",
      easyRead: { wording: "¿Dónde durmió anoche, en palabras sencillas?" }
    } as never);
    expect(half.easyRead!.wording).toBe("¿Dónde durmió anoche, en palabras sencillas?");
    // The untranslated half keeps its English rather than going blank.
    expect(half.easyRead!.wordingProxy).toBe(base.easyRead!.wordingProxy);
    expect(half.easyRead!.helpText).toBe(base.easyRead!.helpText);
    // And the standard wording is untouched by an Easy Read translation.
    expect(half.wording).toBe(base.wording);
  });
});
