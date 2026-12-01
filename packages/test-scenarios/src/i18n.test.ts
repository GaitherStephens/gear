/* ---------------------------------------------------------------------------
   THE LANGUAGE GATES (IR-15 part 1).

   Part 1 ships infrastructure and no Spanish, which is exactly the condition
   under which a translation system is never really tested: every path taken is
   the fallback path, everything renders English, and the machinery is declared
   working on the strength of a green build that proved nothing. So this file
   is written the other way round. It asserts four things, and the first is the
   one part 1 is actually accountable for:

     1. ENGLISH DID NOT MOVE. The client-facing corpus of app.ts is frozen in
        i18n-en-baseline.json, extracted from the last commit before this work,
        and re-extracted here from the CURRENT source. Equal, string for
        string, or this fails. This is the before-and-after proof that putting
        150 sentences behind an accessor changed none of them.

     2. EVERY CLIENT SENTENCE IS BEHIND THE ACCESSOR. A sentence that is not
        cannot be translated in part 2 and nobody would find out until a
        Spanish speaker met it. Enumerated from the source, not listed here.

     3. THE MECHANISM WORKS, proven on a FIXTURE table rather than on the
        shipped empty one, through the same code the browser runs (which is
        what makeI18n exists for). Falls back per string, never blanks,
        reorders placeholders, and marks a fallback sentence as English.

     4. THE PARITY GATES REFUSE THE THINGS THEY CLAIM TO REFUSE. A stale item
        version, an item that no longer exists, a field the English item never
        had, a string that is neither translated nor declared, and a
        completeness flag that lies in either direction. Each one is exercised
        against a fixture, because a gate nobody has watched fail is a gate
        nobody knows works (the rule tools/language-check.mjs already lives by).
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  InstrumentSpecSchema,
  InstrumentTranslationSchema,
  allTranslatableKeys,
  checkTranslationParity,
  englishValueForKey,
  localizeInstrument,
  localizeItem,
  translatableKeys,
  type InstrumentSpec,
  type InstrumentTranslation,
  type Item
} from "@heat/instrument-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";
import uiEn from "../../../apps/web/src/ui.en.json";
import uiEs from "../../../apps/web/src/ui.es.json";
import baseline from "./i18n-en-baseline.json";
import { makeI18n, templateKey } from "../../../apps/web/src/i18n";
import { clientFacingStrings, wordsIn } from "./source-scan";

const instrument: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const esInstrument: InstrumentTranslation = InstrumentTranslationSchema.parse(esInstrumentJson);
const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
const prefsSource = readFileSync(new URL("../../../apps/web/prefs.js", import.meta.url), "utf8");
const themeInitSource = readFileSync(new URL("../../../apps/web/theme-init.js", import.meta.url), "utf8");
const i18nSource = readFileSync(new URL("../../../apps/web/src/i18n.ts", import.meta.url), "utf8");
const glossarySource = readFileSync(new URL("../../../apps/web/glossary.js", import.meta.url), "utf8");

const enKeys: string[] = uiEn.keys;
const enKeySet = new Set(enKeys);

/** A key as the SOURCE SCANNER sees it: the reading-level machinery flattens
    every ${...} to a one-syllable placeholder, so an interpolated sentence is
    "... on it ." there and "... on {0}." in the key list. Same sentence. */
const scannedForm = (key: string): string =>
  key.replace(/\{\d+\}/g, " it ").replace(/\s+/g, " ").trim();

describe("i18n part 1: the English corpus did not move", () => {
  it("renders the same client-facing strings as the commit before IR-15", () => {
    /* The whole claim of part 1, in one assertion. If a sentence was retyped,
       re-wrapped wrongly, or lost inside a template, it shows up here as a
       diff rather than on somebody's screen. */
    expect(clientFacingStrings(appSource)).toEqual(baseline.strings);
  });

  it("the baseline names the commit it was taken from", () => {
    expect(baseline.baselineCommit).toMatch(/^[0-9a-f]{40}$/);
    expect(baseline.strings.length).toBeGreaterThan(120);
  });

  it("t() is the identity function in English, for every key that ships", () => {
    const en = makeI18n({ en: {}, es: { "Before you start": "Antes de empezar" } });
    for (const key of enKeys) expect(en.t(key)).toBe(key);
  });
});

describe("i18n part 1: every client sentence is behind the accessor", () => {
  it("no client-facing prose is left where a translation cannot reach it", () => {
    const scannedKeys = new Set(enKeys.map(scannedForm));
    /* Fragments are class lists, icon names and two-word chips; the same
       six-word floor the reading-level gate uses separates them from prose,
       and for the same reason. */
    const uncovered = clientFacingStrings(appSource)
      .filter((s) => wordsIn(s).length >= 6)
      .filter((s) => !enKeySet.has(s) && !scannedKeys.has(scannedForm(s)));
    expect(uncovered, `\n${uncovered.join("\n")}\n`).toEqual([]);
  });

  it("the key list is generated, not typed", () => {
    expect(uiEn.note).toMatch(/tools\/build-i18n\.mjs/);
    expect(enKeys.length).toBeGreaterThan(150);
    expect(new Set(enKeys).size).toBe(enKeys.length);
  });

  it("a key holds only positional placeholders, never a stray brace", () => {
    for (const key of enKeys) {
      expect(/^(?:[^{}]|\{\d+\})*$/.test(key), `bad placeholder in ${JSON.stringify(key)}`).toBe(true);
    }
  });
});

describe("i18n part 1: the accessor, on a fixture rather than on an empty table", () => {
  const table = {
    en: {},
    es: {
      "Before you start": "Antes de empezar",
      "Hello {0} and {1}": "Hola {1} y {0}",
      /* An EMPTY translation is not a translation. The English has to win, or
         a half-finished row blanks a sentence on a screen. */
      "Get results": ""
    }
  };

  it("renders Spanish when Spanish is selected", () => {
    const i = makeI18n(table);
    expect(i.setLang("es")).toBe(true);
    expect(i.t("Before you start")).toBe("Antes de empezar");
  });

  it("falls back per string to English, and never to a blank", () => {
    const i = makeI18n(table);
    i.setLang("es");
    expect(i.t("Check your answers")).toBe("Check your answers");
    expect(i.t("Get results")).toBe("Get results");
    for (const key of enKeys) expect(i.t(key).length).toBeGreaterThan(0);
  });

  it("marks a fallback sentence as English, and a translated one not at all", () => {
    const i = makeI18n(table);
    i.setLang("es");
    expect(i.langOf("Before you start")).toBe("es");
    expect(i.langAttrFor("Before you start")).toBe(null);
    expect(i.langOf("Check your answers")).toBe("en");
    expect(i.langAttrFor("Check your answers")).toBe("en");
    // In English nothing is marked: the document already says what it is.
    i.setLang("en");
    expect(i.langAttrFor("Check your answers")).toBe(null);
  });

  it("an interpolated sentence rejoins byte-identically in English", () => {
    const i = makeI18n(table);
    expect(i.ti`Hello ${"Ana"} and ${"Luis"}`).toBe("Hello Ana and Luis");
    expect(i.ti`Everyone is asked the same ${24} questions.`)
      .toBe("Everyone is asked the same 24 questions.");
  });

  it("an interpolated sentence may reorder its placeholders in Spanish", () => {
    const i = makeI18n(table);
    i.setLang("es");
    expect(i.ti`Hello ${"Ana"} and ${"Luis"}`).toBe("Hola Luis y Ana");
  });

  it("the template key is the one tools/build-i18n.mjs writes", () => {
    expect(templateKey(["Hello ", " and ", ""])).toBe("Hello {0} and {1}");
    /* The same rule applied by the generator to the same template, read off a
       real key: the question-screen header interpolates three values. */
    expect(enKeys).toContain("Question {0} of about {1} · {2}");
  });

  it("an unknown language is English, not a blank page", () => {
    const i = makeI18n(table);
    i.setLang("es");
    i.setLang("klingon");
    expect(i.getLang()).toBe("en");
    expect(i.t("Before you start")).toBe("Before you start");
  });

  it("setLang reports whether anything changed, so a screen is redrawn once", () => {
    const i = makeI18n(table);
    expect(i.setLang("en")).toBe(false);
    expect(i.setLang("es")).toBe(true);
    expect(i.setLang("es")).toBe(false);
  });
});

/* ---------------------------------------------------------------------------
   THE UI TABLE'S PARITY. tools/i18n-check.mjs is the build gate; this asserts
   the SHIPPED state is the one part 2 promises, so "Spanish for everything a
   person being assessed reads" is a fact on the file rather than a line in a
   commit message.
--------------------------------------------------------------------------- */
describe("i18n part 2: the Spanish UI table is complete and says so", () => {
  it("every English key is either translated or explicitly deferred", () => {
    const deferred = new Set<string>(uiEs.untranslated as readonly string[]);
    const strings: Record<string, string> = uiEs.strings;
    const unaccounted = enKeys.filter((k) => !(k in strings) && !deferred.has(k));
    expect(unaccounted, `\n${unaccounted.join("\n")}\n`).toEqual([]);
    for (const k of deferred) expect(enKeySet.has(k), `stale: ${k}`).toBe(true);
  });

  it("says on the file that it is finished, and that it is still a draft", () => {
    expect(uiEs.status).toBe("draft");
    expect(uiEs.completeness).toBe("complete");
    expect(uiEs.note).toMatch(/DRAFT/);
  });

  it("every English key has Spanish, and the allowlist is empty", () => {
    const missing = enKeys.filter((k) => !(k in (uiEs.strings as Record<string, string>)));
    expect(missing, `\n${missing.join("\n")}\n`).toEqual([]);
    expect(uiEs.untranslated).toEqual([]);
    expect(Object.keys(uiEs.strings).length).toBe(enKeys.length);
    // No blank, ever: a blank is the one outcome worse than the English.
    for (const [k, v] of Object.entries(uiEs.strings as Record<string, string>)) {
      expect(v.length, `empty Spanish for ${k}`).toBeGreaterThan(0);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE INSTRUMENT TRANSLATION
--------------------------------------------------------------------------- */
const fixtureItem = (over: Partial<Item> = {}): Item =>
  ({
    id: "demo_item",
    version: "1.0.0",
    construct: "gating",
    purpose: "fixture",
    wording: "Where did you stay last night?",
    wordingProxy: "Where did they stay last night?",
    helpText: "Any answer is fine.",
    responseType: "single_select",
    options: [
      { value: "outside", label: "Outside", labelProxy: "Outside (third person)" },
      { value: "shelter", label: "A shelter" }
    ],
    allowUnknown: true,
    allowDecline: true,
    sensitivity: "low",
    telemetryEligible: false,
    translationKey: "core.demo_item",
    readingLevelStatus: "pending",
    cognitiveTestingStatus: "pending",
    reviewStatus: "placeholder",
    ...over
  }) as Item;

const fixtureSpec = (item: Item): InstrumentSpec =>
  ({
    standard: "HEAT",
    instrumentVersion: "9.9.9-fixture",
    status: "placeholder",
    questionCap: 30,
    core: [item],
    modules: [],
    rules: [],
    supportNeedBands: [{ min: 0, value: "lower" }]
  }) as unknown as InstrumentSpec;

const fixtureTranslation = (over: Partial<InstrumentTranslation> = {}): InstrumentTranslation =>
  ({
    standard: "HEAT",
    language: "es",
    instrumentVersion: "9.9.9-fixture",
    status: "draft",
    completeness: "incomplete",
    note: "fixture",
    items: {},
    untranslated: [],
    ...over
  }) as InstrumentTranslation;

describe("instrument translation: the shipped Spanish file", () => {
  it("parses, and cannot carry anything but words", () => {
    expect(esInstrument.language).toBe("es");
    expect(esInstrument.instrumentVersion).toBe(instrument.instrumentVersion);
    // The schema is strict: an id, a version, a condition or a rule inside a
    // translation is a parse error, not a merge conflict discovered later.
    expect(() =>
      InstrumentTranslationSchema.parse({ ...esInstrumentJson, items: { safety_danger_now: { itemVersion: "0.2.0", id: "renamed" } } })
    ).toThrow();
  });

  it("is in parity with the English instrument", () => {
    const parity = checkTranslationParity(instrument, esInstrument);
    expect(parity.errors, `\n${parity.errors.join("\n")}\n`).toEqual([]);
  });

  it("declares exactly the state part 2 ships: every string translated, nothing deferred", () => {
    /* Part 1's version of this test asserted the opposite, and it was the
       honest statement of that day. The allowlist is empty now, so the only
       state the file may claim is "complete", and a new English string will
       fail this the day it is written. */
    const parity = checkTranslationParity(instrument, esInstrument);
    expect(parity.missing, `\n${parity.missing.join("\n")}\n`).toEqual([]);
    expect(parity.translated.length).toBe(allTranslatableKeys(instrument).length);
    expect(esInstrument.untranslated).toEqual([]);
    /* DRAFT, not certified, and the file has to keep saying so: nothing in
       this translation has been through a qualified translator or cognitive
       testing, and the page tells a reader that rather than leaving them to
       assume otherwise. */
    expect(esInstrument.status).toBe("draft");
    expect(esInstrument.completeness).toBe("complete");
    expect(esInstrument.note).toMatch(/[Dd][Rr][Aa][Ff][Tt]/);
  });

  it("every deferred key names a string the English instrument really has", () => {
    for (const key of esInstrument.untranslated) {
      expect(englishValueForKey(instrument, key), `no English behind ${key}`).toBeTypeOf("string");
    }
  });
});

describe("instrument translation: the parity gate refuses what it claims to", () => {
  const item = fixtureItem();
  const spec = fixtureSpec(item);
  const allKeys = allTranslatableKeys(spec);

  it("a translation written against an older item version", () => {
    const tr = fixtureTranslation({
      items: { demo_item: { itemVersion: "0.9.0", wording: "¿Dónde durmió anoche?" } },
      untranslated: allKeys.filter((k) => k !== "demo_item.wording")
    });
    const errors = checkTranslationParity(spec, tr).errors;
    expect(errors.join("\n")).toMatch(/written against item version 0\.9\.0/);
  });

  it("a translation of an item the instrument no longer has", () => {
    const tr = fixtureTranslation({
      items: { gone_item: { itemVersion: "1.0.0", wording: "x" } },
      untranslated: allKeys
    });
    expect(checkTranslationParity(spec, tr).errors.join("\n")).toMatch(/is not in the instrument/);
  });

  it("a translation of a field the English item does not have", () => {
    const tr = fixtureTranslation({
      items: { demo_item: { itemVersion: "1.0.0", helpTextSelf: "no English twin" } },
      untranslated: allKeys
    });
    expect(checkTranslationParity(spec, tr).errors.join("\n")).toMatch(/no such string/);
  });

  it("a string that is neither translated nor declared", () => {
    const tr = fixtureTranslation({ items: {}, untranslated: allKeys.slice(1) });
    const errors = checkTranslationParity(spec, tr).errors.join("\n");
    expect(errors).toMatch(/not on the untranslated list/);
  });

  it("a string that is both translated and declared untranslated", () => {
    const tr = fixtureTranslation({
      items: { demo_item: { itemVersion: "1.0.0", wording: "¿Dónde durmió anoche?" } },
      untranslated: allKeys
    });
    expect(checkTranslationParity(spec, tr).errors.join("\n")).toMatch(/both translated and listed/);
  });

  it("a completeness flag that lies, in either direction", () => {
    const stillMissing = fixtureTranslation({ items: {}, untranslated: allKeys, completeness: "complete" });
    expect(checkTranslationParity(spec, stillMissing).errors.join("\n")).toMatch(/says "complete"/);

    const everything: InstrumentTranslation["items"] = {
      demo_item: {
        itemVersion: "1.0.0",
        wording: "¿Dónde durmió anoche?",
        wordingProxy: "¿Dónde durmió esa persona anoche?",
        helpText: "Cualquier respuesta sirve.",
        options: {
          outside: { label: "Afuera", labelProxy: "Afuera (tercera persona)" },
          shelter: { label: "Un refugio" }
        }
      }
    };
    const done = fixtureTranslation({ items: everything, untranslated: [], completeness: "incomplete" });
    expect(checkTranslationParity(spec, done).errors.join("\n")).toMatch(/set it to "complete"/);
    const honest = fixtureTranslation({ items: everything, untranslated: [], completeness: "complete" });
    expect(checkTranslationParity(spec, honest).errors).toEqual([]);
  });

  it("an instrument version the translation was not written for", () => {
    const tr = fixtureTranslation({ instrumentVersion: "1.2.3-other", items: {}, untranslated: allKeys });
    expect(checkTranslationParity(spec, tr).errors.join("\n")).toMatch(/translation targets instrument/);
  });

  it("enumerates only the keys the English item really carries", () => {
    expect(translatableKeys(item)).toEqual([
      "wording", "wordingProxy", "helpText",
      "options[outside].label", "options[outside].labelProxy",
      "options[shelter].label"
    ]);
  });
});

describe("instrument translation: localizing overlays words and nothing else", () => {
  const item = fixtureItem();
  const spec = fixtureSpec(item);
  const tr = fixtureTranslation({
    items: {
      demo_item: {
        itemVersion: "1.0.0",
        wording: "¿Dónde durmió anoche?",
        options: { outside: { label: "Afuera" } }
      }
    },
    untranslated: allTranslatableKeys(spec).filter(
      (k) => k !== "demo_item.wording" && k !== "demo_item.options[outside].label"
    )
  });

  it("English is returned untouched, by identity", () => {
    expect(localizeInstrument(spec, tr, "en")).toBe(spec);
  });

  it("Spanish replaces the translated strings and keeps the rest in English", () => {
    const es = localizeInstrument(spec, tr, "es");
    const localized = es.core[0]!;
    expect(localized.wording).toBe("¿Dónde durmió anoche?");
    // No Spanish for these two: they keep their English, never a blank.
    expect(localized.wordingProxy).toBe(item.wordingProxy);
    expect(localized.helpText).toBe(item.helpText);
    expect(localized.options?.[0]?.label).toBe("Afuera");
    expect(localized.options?.[1]?.label).toBe("A shelter");
  });

  it("ids, versions, option values and every rule input are unchanged", () => {
    const localized = localizeInstrument(spec, tr, "es").core[0]!;
    expect(localized.id).toBe(item.id);
    expect(localized.version).toBe(item.version);
    expect(localized.responseType).toBe(item.responseType);
    expect(localized.options?.map((o) => o.value)).toEqual(["outside", "shelter"]);
    expect(localized.sensitivity).toBe(item.sensitivity);
  });

  it("a proxy label with no Spanish keeps its English proxy, not its English label", () => {
    /* The one substitution that would silently break the voice rule: falling
       back to `label` instead of `labelProxy` puts a first-person answer under
       a third-person question, which is the defect voice.test.ts exists for. */
    const localized = localizeItem(item, {
      itemVersion: "1.0.0",
      options: { outside: { label: "Afuera" } }
    });
    expect(localized.options?.[0]?.labelProxy).toBe("Outside (third person)");
  });

  it("a stale instrument version never renders: the English deck is returned whole", () => {
    const stale = fixtureTranslation({
      instrumentVersion: "0.0.1-old",
      items: { demo_item: { itemVersion: "1.0.0", wording: "no debería verse" } },
      untranslated: []
    });
    expect(localizeInstrument(spec, stale, "es")).toBe(spec);
  });

  it("the shipped Spanish instrument really replaces the words, and only the words", () => {
    /* Part 1 asserted the two decks were byte-identical, because there was no
       Spanish. Part 2 asserts the pair of things that matter now: every string
       a person reads CHANGED, and nothing that is not a string did. */
    const es = localizeInstrument(instrument, esInstrument, "es");
    expect(JSON.stringify(es)).not.toBe(JSON.stringify(instrument));
    const enItems = [...instrument.core, ...instrument.modules.flatMap((m) => m.items)];
    const esItems = [...es.core, ...es.modules.flatMap((m) => m.items)];
    expect(esItems.map((i) => i.id)).toEqual(enItems.map((i) => i.id));
    expect(esItems.map((i) => i.version)).toEqual(enItems.map((i) => i.version));
    expect(esItems.map((i) => (i.options ?? []).map((o) => o.value)))
      .toEqual(enItems.map((i) => (i.options ?? []).map((o) => o.value)));
    expect(esItems.map((i) => (i.namedAnswers ?? []).map((o) => o.value)))
      .toEqual(enItems.map((i) => (i.namedAnswers ?? []).map((o) => o.value)));
    expect(es.rules).toEqual(instrument.rules);
    // And no field a person reads was left in English.
    for (const [a, b] of esItems.map((i, n) => [i, enItems[n]!] as const)) {
      expect(a.wording, `${a.id}.wording still English`).not.toBe(b.wording);
    }
  });
});

/* ---------------------------------------------------------------------------
   THE SWITCH ITSELF. Source assertions, because the control lives in the
   shared header (a .js file loaded by eight static pages) and the assessment
   is a browser bundle: there is no DOM here to click. The chrome uniformity of
   the control is proven by tools/coherence-check.mjs, which compares the prefs
   block byte for byte across all eight pages.
--------------------------------------------------------------------------- */
describe("the language switch is wired end to end", () => {
  it("the header control stores the preference and announces the change", () => {
    expect(prefsSource).toMatch(/#langSeg input/);
    expect(prefsSource).toMatch(/sessionSet\("heat\.gaitherdyn:lang", v\)/);
    expect(prefsSource).toMatch(/heat:langchange/);
  });

  it("the preference is read before first paint, like the theme", () => {
    expect(themeInitSource).toMatch(/heat\.gaitherdyn:lang/);
    expect(themeInitSource).toMatch(/d\.dataset\.lang/);
  });

  /* -------------------------------------------------------------------------
     THE SHELF RULE (v0.79.0). A preference that changes the WORDS a person
     reads, or the mode they are assessed in, lasts one visit; a preference
     that only changes how the page looks stays on the device. The behaviour is
     run rather than read in prefs-language.test.ts; these three assertions
     hold the SHELF each key sits on, which is a thing a later refactor can
     quietly get wrong in a file with two sets of accessors.
  ------------------------------------------------------------------------- */
  it("the language and Easy Read are on the visit shelf, theme and palette on the device", () => {
    expect(appSource).toMatch(/sessionStorage\.getItem\(EASY_READ_KEY\)/);
    expect(appSource).toMatch(/sessionStorage\.setItem\(EASY_READ_KEY/);
    expect(appSource).not.toMatch(/localStorage\.(get|set)Item\(EASY_READ_KEY/);
    expect(i18nSource).toMatch(/sessionStorage\.getItem\(LANG_STORAGE_KEY\)/);
    expect(i18nSource).toMatch(/sessionStorage\.setItem\(LANG_STORAGE_KEY/);
    expect(i18nSource).not.toMatch(/localStorage\.\w+Item/);
    // The two display preferences did not follow it, and must not.
    expect(prefsSource).toMatch(/set\("heat\.gaitherdyn:theme", e\.target\.value\)/);
    expect(prefsSource).toMatch(/set\("heat\.gaitherdyn:vision"/);
  });

  it("the old device key is deleted on every boot, and never read first", () => {
    /* Unconditional. A read-then-migrate would carry a stale "es" into the new
       shelf, and the person it was written for, the owner included, would
       still land in Spanish on a clean address. */
    expect(themeInitSource).toMatch(/localStorage\.removeItem\("heat\.gaitherdyn:lang"\)/);
    expect(themeInitSource).toMatch(/localStorage\.removeItem\("heat\.gaitherdyn:easyread"\)/);
    expect(themeInitSource).not.toMatch(/localStorage\.getItem\("heat\.gaitherdyn:lang"\)/);
  });

  /* -------------------------------------------------------------------------
     THE ENGLISH WAY OUT (v0.79.0). A page must never trap a reader in a
     language they cannot read. The Spanish assessment therefore opens with one
     line of English, above the fold, that restores English in one click and
     forgets the language rather than storing a choice the reader never made.
     assurance/language-switch.mjs clicks it in a real browser; this holds the
     three properties that make it an escape rather than a control.
  ------------------------------------------------------------------------- */
  describe("the English escape on a Spanish assessment", () => {
    const body = appSource.slice(
      appSource.indexOf("function englishEscape("),
      appSource.indexOf("\n}", appSource.indexOf("function englishEscape("))
    );

    it("exists, and is drawn only when the screen is Spanish", () => {
      expect(body.length).toBeGreaterThan(100);
      expect(body).toMatch(/if \(getLang\(\) !== "es"\) return null;/);
      const intro = appSource.slice(appSource.indexOf("function showIntro("));
      expect(intro.slice(0, 3000)).toMatch(/const escape = englishEscape\(\);/);
    });

    it("its words are an English literal, never a key, so they cannot be translated", () => {
      expect(body).toMatch(/"Switch to English"/);
      expect(body).not.toMatch(/t\("Switch to English"\)/);
      expect(body).toMatch(/setAttribute\("lang", "en"\)/);
      // Not in the translated corpus, in either direction.
      expect(enKeySet.has("Switch to English")).toBe(false);
      expect(Object.keys(uiEs.strings)).not.toContain("Switch to English");
    });

    it("one click forgets the language rather than choosing one", () => {
      expect(body).toMatch(/clearStoredLang\(\)/);
      expect(body).not.toMatch(/storeLang\(/);
      expect(body).toMatch(/applyLang\(routeLang\("en"\), true\)/);
      // and the header control is left agreeing with the page.
      expect(body).toMatch(/#langSeg input/);
    });

    it("clearStoredLang empties the visit shelf and touches nothing else", () => {
      expect(i18nSource).toMatch(/sessionStorage\.removeItem\(LANG_STORAGE_KEY\)/);
    });
  });

  it("the assessment listens, re-localizes the instrument, and redraws", () => {
    expect(appSource).toMatch(/addEventListener\("heat:langchange"/);
    expect(appSource).toMatch(/instrument = localizeInstrument\(baseInstrument, esInstrument, getLang\(\)\)/);
    expect(appSource).toMatch(/if \(changed && redraw\) \{ captureScreenState\?\.\(\); renderCurrent\(\); \}/);
  });

  it("every screen can redraw itself, so a language change costs nobody an answer", () => {
    /* One assignment per screen entry point. A new show* function that forgets
       it would send a person back to the intro, having answered fourteen
       questions, for using the language control. */
    const entries = [...appSource.matchAll(/^function (show[A-Z]\w*)\(/gm)].map((m) => m[1]!);
    expect(entries.length).toBeGreaterThan(5);
    for (const name of entries) {
      const body = appSource.slice(appSource.indexOf(`function ${name}(`));
      expect(body.slice(0, 400), `${name} does not record itself for redraw`).toMatch(/renderCurrent = \(\) =>/);
    }
    // Answers are never cleared on a language change.
    const handler = appSource.slice(appSource.indexOf('addEventListener("heat:langchange"'));
    expect(handler.slice(0, 400)).not.toMatch(/answers\.clear\(\)/);
  });

  it("a half-made choice survives the redraw too", () => {
    /* A person is most likely to find the language control on the screen they
       are stuck on, which is the screen with a radio already pressed. The
       question screen's own "keep what they typed" capture runs before the
       redraw, so the redraw restores it. */
    expect(appSource).toMatch(/captureScreenState = captureRaw;/);
    expect(appSource).toMatch(/if \(changed && redraw\) \{ captureScreenState\?\.\(\); renderCurrent\(\); \}/);
  });

  it("printing keeps the chosen language", () => {
    /* The print path opens every collapsed section and does nothing else. A
       reset to English before printing would hand a Spanish speaker an English
       page at the one moment the page leaves the device. */
    const before = appSource.slice(appSource.indexOf('addEventListener("beforeprint"'));
    const body = before.slice(0, before.indexOf("});") + 3);
    expect(body).toMatch(/details/);
    expect(body).not.toMatch(/setLang|lang\s*=/);
    expect(appSource).toMatch(/window\.print\(\)/);
  });

  it("the glossary answers in the page's language, term by term", () => {
    expect(glossarySource).toMatch(/var TERMS_ES = \{/);
    expect(glossarySource).toMatch(/function definitionOf\(/);
    expect(glossarySource).toMatch(/definitionOf\(key, entry\)/);
  });
});
