/* ---------------------------------------------------------------------------
   THE UI STRING ACCESSOR (IR-15 part 1).

   THE KEY IS THE ENGLISH SENTENCE. That is the whole design, and it is chosen
   over a table of dotted names ("intro.privacy.line2") for one reason that
   outranks tidiness: with the English text as the key, t() is the IDENTITY
   FUNCTION in English. Not "byte-identical if the table is right", not
   "byte-identical until somebody edits one side": identical by construction,
   because the string the page renders in English is the same object that was
   written in app.ts. A dotted-key table asks a reviewer to trust that 150
   entries were transcribed correctly, and the one that was not is a sentence
   nobody reads again until a person in a shelter reads it.

   Three further things fall out of it, all of which a dotted-key table has to
   build by hand:

     - Per-string fallback is the default. A key with no Spanish returns
       itself, so a half-translated screen is mixed, never blank. There is no
       code path in this file that can produce an empty string.
     - The English extraction cannot go stale, because there is nothing to
       extract: tools/build-i18n.mjs reads the call sites and writes the key
       list, and CI regenerates it, so a new sentence is in the list the day it
       is written (same contract as questions.html and evidence.html).
     - The readability, em-dash, retired-wording and person-first gates keep
       reading app.ts unchanged. Every one of them scans string literals in
       source, and the literals never left.

   The cost, stated: two identical English sentences on two screens share one
   Spanish translation, and a very long sentence is a very long key. Both are
   acceptable. The first is usually correct anyway, and the second is a JSON
   file nobody edits by hand.

   INTERPOLATION uses the tagged template ti`...`, which keeps the same
   property: the key is the English sentence with {0}, {1} standing in for the
   values, and in English the tag simply rejoins the pieces it was given. A
   Spanish pattern may reorder the placeholders, which is the reason a
   positional token is used rather than concatenation.

   WHAT THIS FILE DOES NOT DO. It holds no worker-facing copy. In this phase
   Spanish covers the assessment and the participant page; the case manager's
   half of the results page, the governance pages and the Evidence Register
   stay English, and the app says so on screen rather than leaving a reader to
   discover it. See the language-access note in governance.html.
--------------------------------------------------------------------------- */
import esJson from "./ui.es.json";

export type Lang = "en" | "es";

/** The languages the switch offers. Adding one means adding a ui.<lang>.json,
    a core.<lang>.json and a row here, and nothing else. */
export const LANGS: readonly Lang[] = ["en", "es"] as const;

/** Same key shape as the theme and colour-vision preferences (theme-init.js).
    A preference, never an answer: nothing about an assessment is stored.

    IT LIVES IN sessionStorage, NOT localStorage (v0.79.0). A language changes
    the WORDS a person reads, and GEAR is used on the shared computer in a
    housing help office: the next person at that keyboard must not inherit the
    last person's language, and nobody should inherit a click they made days
    ago. The theme and the colour palette stay on the device because they only
    change how the page looks. The rule, and the decision for every key, is in
    the comment block at the head of apps/web/prefs.js and in
    docs/DESIGN_SYSTEM.md section 7. */
export const LANG_STORAGE_KEY = "heat.gaitherdyn:lang";

interface UiTable {
  language: string;
  status: string;
  completeness: string;
  note: string;
  strings: Record<string, string>;
  untranslated: string[];
}

const ES = esJson as UiTable;

/* ---------------------------------------------------------------------------
   THE ACCESSOR IS A FACTORY, so the shipped tables and a test fixture run the
   SAME code. A gate that exercises a reimplementation of the thing it is
   gating proves only that the reimplementation works; part 1 ships with the
   Spanish table empty, so without this the fallback path would be the only
   path anything had ever run.
--------------------------------------------------------------------------- */
export interface I18n {
  getLang(): Lang;
  setLang(lang: unknown): boolean;
  langOf(key: string): Lang;
  langAttrFor(key: string): string | null;
  t(key: string): string;
  ti(strings: TemplateStringsArray, ...values: unknown[]): string;
}

/** Positional placeholders, filled in the order the values were given. A
    Spanish pattern may put {1} before {0}; that is the reason for the token. */
export function fill(pattern: string, values: readonly unknown[]): string {
  return pattern.replace(/\{(\d+)\}/g, (whole, digits: string) => {
    const at = Number(digits);
    return at >= 0 && at < values.length ? String(values[at]) : whole;
  });
}

/** The key a tagged template produces: its English text with {0}, {1} ...
    standing in for the interpolated values. Exported because
    tools/build-i18n.mjs has to produce exactly the same string from the
    SOURCE, and one statement of that rule is better than two. */
export function templateKey(parts: readonly string[]): string {
  return parts.reduce((acc, part, i) => (i === 0 ? part : `${acc}{${i - 1}}${part}`), "");
}

const cookedParts = (strings: TemplateStringsArray): string[] =>
  strings.map((s, i) => (s === undefined ? (strings.raw[i] ?? "") : s));

export function makeI18n(tables: Partial<Record<Lang, Record<string, string>>>): I18n {
  let current: Lang = "en";
  /** The Spanish for a key, or undefined. An EMPTY translation is treated as
      absent on purpose: a blank is the one outcome worse than the English. */
  const lookup = (key: string): string | undefined => {
    if (current === "en") return undefined;
    const hit = tables[current]?.[key];
    return hit === undefined || hit === "" ? undefined : hit;
  };
  const langOf = (key: string): Lang => (lookup(key) === undefined ? "en" : current);
  return {
    getLang: () => current,
    setLang(lang: unknown): boolean {
      const next: Lang = isLang(lang) ? lang : "en";
      if (next === current) return false;
      current = next;
      return true;
    },
    langOf,
    langAttrFor: (key: string) => (current !== "en" && langOf(key) === "en" ? "en" : null),
    t: (key: string) => lookup(key) ?? key,
    ti(strings: TemplateStringsArray, ...values: unknown[]): string {
      const key = templateKey(cookedParts(strings));
      return fill(lookup(key) ?? key, values);
    }
  };
}

/** The shipped accessor: English, plus every ui.<lang>.json this build carries. */
const shipped = makeI18n({ en: {}, es: ES.strings });

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

export const getLang = (): Lang => shipped.getLang();

/** Set the active language. Returns true when it CHANGED, so a caller can
    decide whether a re-render is needed. Never throws on an unknown value: a
    corrupted preference falls back to English rather than blanking a page. */
export const setLang = (lang: unknown): boolean => shipped.setLang(lang);

/** Which language a given key actually RESOLVES in. Read by the reference UI
    so a sentence that fell back to English inside a Spanish page can be marked
    as English on its own element. Marking a whole document Spanish while half
    of it is English is not a fallback; it is an English sentence read aloud
    with Spanish phonemes. */
export const langOf = (key: string): Lang => shipped.langOf(key);
export const langAttrFor = (key: string): string | null => shipped.langAttrFor(key);

/** A client-facing string. The argument is the English sentence, which is also
    the key; see the header. Never returns empty. */
export const t = (key: string): string => shipped.t(key);

/** Interpolated client-facing copy: ti`You have been here ${n} months.`
    In English this rejoins exactly what the caller wrote, so the rendered
    sentence is unchanged to the byte. */
export const ti = (strings: TemplateStringsArray, ...values: unknown[]): string =>
  shipped.ti(strings, ...values);

/** The language chosen in THIS VISIT, or English. Storage can throw (private
    mode, a blocked third-party context), and a preference is never worth an
    exception on a page somebody is using to find a shelter bed. */
export function readStoredLang(): Lang {
  try {
    const v = typeof sessionStorage === "undefined" ? null : sessionStorage.getItem(LANG_STORAGE_KEY);
    return isLang(v) ? v : "en";
  } catch {
    return "en";
  }
}

export function storeLang(lang: Lang): void {
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* a preference that cannot be saved is still applied for this screen */
  }
}

/** Forget the language entirely, so this visit continues in English and the
    next one starts there. This is what the English escape on a Spanish
    assessment does: a reader who cannot read the page they are on is not
    choosing English, they are undoing something, and leaving "en" written
    down would be recording a choice they never made. */
export function clearStoredLang(): void {
  try {
    if (typeof sessionStorage !== "undefined") sessionStorage.removeItem(LANG_STORAGE_KEY);
  } catch {
    /* nothing to forget if nothing could be stored */
  }
}

/** Publication state of a language's UI table, for the on-screen notice that
    GEAR's Spanish is a draft. Nothing here is inferred: the file says it. */
export function tableStatus(lang: Lang): { status: string; completeness: string; note: string } | null {
  if (lang === "es") return { status: ES.status, completeness: ES.completeness, note: ES.note };
  return null;
}

/** Keys this language has no words for yet. The parity gate keeps this list
    equal to reality; part 2 of IR-15 empties it. */
export function untranslatedKeys(lang: Lang): readonly string[] {
  return lang === "es" ? ES.untranslated : [];
}
