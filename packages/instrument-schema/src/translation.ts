import { z } from "zod";
import type { InstrumentSpec, Item } from "./index.js";

/* ---------------------------------------------------------------------------
   INSTRUMENT TRANSLATIONS ARE A PARALLEL FILE, NEVER A SECOND INSTRUMENT.

   IR-15 (owner-approved, 2026-09-03): Spanish for everything a person being
   assessed reads. The obvious way to do that is to add a `wording_es` next to
   every `wording`, and it is the wrong way for one reason that outranks every
   convenience: the English instrument is the SCORED source. Rules, gates,
   item versions, the Evidence Register and every engine read core.json, and a
   translator working inside that file is one keystroke away from changing an
   id, a version, an option value or a condition. So the Spanish lives in
   instruments/core/<v>/core.es.json, keyed by item id and field name, and it
   can express exactly one thing: different words for a string a person reads.
   It cannot add an item, remove one, rename a value, or alter a rule, because
   there is nowhere in this schema to say any of those.

   THE STALENESS PROBLEM, AND THE ANSWER TO IT.

   A translation is a copy of something that changes. When an English item is
   reworded its `version` is bumped, and a Spanish string written against the
   old wording is now a confident, fluent, WRONG question: worse than no
   translation, because nothing on the screen says it is out of date. Copy
   decks in every other project solve this with a review process and it fails
   in every other project, for the same reason the em-dash convention failed
   here: it is a promise rather than a mechanism.

   So every translated item carries `itemVersion`, and the parity gate below
   fails the build unless it equals the English item's `version` exactly. A
   reworded question therefore breaks the build the moment it ships, and the
   only ways to fix it are to retranslate (and update itemVersion) or to move
   the field into `untranslated`, which is the honest declaration that Spanish
   speakers see English for that string. There is no third option, and that is
   the point.

   WHAT IS TRANSLATABLE. Every field a person can be SHOWN, in every voice and
   every situation variant, and nothing else. `purpose`, `semantics` and
   `citation` are documentation read by workers and reviewers, and the
   worker-facing surfaces stay English in this phase (stated on the page, see
   the language-access note in governance.html). Values, ids, versions,
   conditions and rules are absent from this schema by construction.
--------------------------------------------------------------------------- */

/** Every item-level string a person being assessed can be shown. */
export const TRANSLATABLE_ITEM_FIELDS = [
  "wording", "wordingProxy", "helpText", "helpTextProxy", "helpTextSelf",
  "rangeHint", "rangeHintProxy"
] as const;
export type TranslatableItemField = (typeof TRANSLATABLE_ITEM_FIELDS)[number];

/** The subset a minorVariant or a housedVariant may carry. `helpTextSelf` is
    absent from both variants in the English schema, so it is absent here. */
/* ---------------------------------------------------------------------------
   THE EASY READ TRACK IS A SECOND COMPLETENESS COUNT, NOT A SECOND FILE.

   v0.72.0 shipped an Easy Read layer for all 38 items in English and did NOT
   ship its Spanish. The obvious way to say that with the machinery already
   here is to drop all 160-odd Easy Read keys onto `untranslated` and flip
   `completeness` back to "incomplete", and it is the wrong way, because it
   says something false: it says the Spanish assessment is incomplete, and it
   is not. Every string a Spanish speaker is shown by default has Spanish.
   What has no Spanish is an OPTIONAL PRESENTATION of those strings, and a
   reader deciding whether to trust the Spanish deserves to be told those two
   things separately rather than have the good number pulled down by the new
   one.

   So the Easy Read keys are counted on their own track, with their own
   completeness word and their own deferral list, and the gate below is as
   strict on that track as it is on the first one: every Easy Read key is
   either translated or written down by name, never neither and never both.
   The three states are deliberately not two:

     deferred    Nothing on this track is translated, and `easyReadNote` says
                 so with a date and a reason. This is the honest v0.72.0
                 state. It may not be claimed while any Easy Read string HAS
                 Spanish, because "deferred" is a statement about the whole
                 layer.
     incomplete  Some of it is translated. Ordinary in-progress state.
     complete    None of it is missing.

   The first track cannot borrow any of this: `completeness: "complete"` still
   means every DEFAULT string is translated, and it still fails the moment a
   new question ships without Spanish.
--------------------------------------------------------------------------- */

/** Every Easy Read string a person being assessed can be shown. */
export const EASY_READ_TRANSLATABLE_FIELDS = [
  "wording", "wordingProxy", "helpText", "helpTextProxy"
] as const;
export type EasyReadTranslatableField = (typeof EASY_READ_TRANSLATABLE_FIELDS)[number];

export const TRANSLATABLE_VARIANT_FIELDS = [
  "wording", "wordingProxy", "helpText", "helpTextProxy", "rangeHint", "rangeHintProxy"
] as const;
export type TranslatableVariantField = (typeof TRANSLATABLE_VARIANT_FIELDS)[number];

const optionalString = z.string().min(1).optional();

const LabelPairSchema = z
  .object({ label: optionalString, labelProxy: optionalString })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "an empty label translation says nothing" });

const VariantTranslationSchema = z
  .object({
    wording: optionalString,
    wordingProxy: optionalString,
    helpText: optionalString,
    helpTextProxy: optionalString,
    rangeHint: optionalString,
    rangeHintProxy: optionalString
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "an empty variant translation says nothing" });

const EasyReadVariantTranslationSchema = z
  .object({
    wording: optionalString,
    wordingProxy: optionalString,
    helpText: optionalString,
    helpTextProxy: optionalString
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "an empty Easy Read variant translation says nothing" });

const EasyReadTranslationSchema = z
  .object({
    wording: optionalString,
    wordingProxy: optionalString,
    helpText: optionalString,
    helpTextProxy: optionalString,
    options: z.record(z.string().min(1), LabelPairSchema).optional(),
    minorVariant: EasyReadVariantTranslationSchema.optional(),
    housedVariant: EasyReadVariantTranslationSchema.optional()
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "an empty Easy Read translation says nothing" });

export const ItemTranslationSchema = z
  .object({
    /** MUST equal the English item's `version`. See the block comment above:
        this single field is what stops a fluent translation of a question
        that no longer exists. */
    itemVersion: z.string().min(1),
    wording: optionalString,
    wordingProxy: optionalString,
    helpText: optionalString,
    helpTextProxy: optionalString,
    helpTextSelf: optionalString,
    rangeHint: optionalString,
    rangeHintProxy: optionalString,
    /** Keyed by the English option VALUE, which is an identifier and is never
        translated. Only the labels are words. */
    options: z.record(z.string().min(1), LabelPairSchema).optional(),
    namedAnswers: z.record(z.string().min(1), LabelPairSchema).optional(),
    minorVariant: VariantTranslationSchema.optional(),
    housedVariant: VariantTranslationSchema.optional(),
    /** The Easy Read layer's Spanish. Counted on its own track; see the block
        comment above EASY_READ_TRANSLATABLE_FIELDS. */
    easyRead: EasyReadTranslationSchema.optional()
  })
  .strict();
export type ItemTranslation = z.infer<typeof ItemTranslationSchema>;

export const InstrumentTranslationSchema = z
  .object({
    standard: z.literal("HEAT"),
    /** BCP 47 primary subtag. One file per language, named core.<lang>.json. */
    language: z.string().regex(/^[a-z]{2}(-[A-Za-z0-9]+)*$/),
    /** The instrument this file translates. Must equal the English spec's
        instrumentVersion, so a translation cannot be carried forward silently
        onto a different instrument. */
    instrumentVersion: z.string().min(1),
    /* draft   = machine or bilingual-staff Spanish, not certified. HEAT says
                 so on the page: a Spanish translation nobody has reviewed is
                 still better than no Spanish, and pretending otherwise is the
                 dishonest half. LEP best practice is to publish the state.
       certified = reviewed by a qualified translator, recorded in the
                 Evidence Register. Nothing is certified today. */
    status: z.enum(["draft", "certified"]),
    /** Completion state. `incomplete` is the honest part-1 value and the
        parity gate refuses to let it lie in either direction (see below). */
    completeness: z.enum(["incomplete", "complete"]),
    note: z.string().min(1),
    items: z.record(z.string().min(1), ItemTranslationSchema),
    /* THE ALLOWLIST. Every translatable English key that has NO Spanish yet,
       written out as "<itemId>.<field>". It is not decoration: the gate below
       fails if a key is missing from both the translation and this list, and
       fails again if a key is in this list AND translated. So a new English
       question cannot ship without somebody deciding, in writing, whether it
       is translated or knowingly left in English. Part 2 of IR-15 empties it,
       and an empty list is the only state in which `completeness` may say
       "complete". */
    untranslated: z.array(z.string().min(1)),
    /* THE SECOND TRACK. All three are optional in the SCHEMA and required by
       the GATE the moment the instrument carries any Easy Read string, which
       is the only way a translation file for an instrument without the layer
       can stay honest by saying nothing about it. */
    easyReadCompleteness: z.enum(["deferred", "incomplete", "complete"]).optional(),
    /** Why the Easy Read Spanish is not here yet, with a date. Required while
        the track says "deferred": a deferral with no reason and no date is a
        gap nobody ever comes back to. */
    easyReadNote: z.string().min(1).optional(),
    /** Every Easy Read key with no Spanish, as "<itemId>.easyRead.<field>". */
    untranslatedEasyRead: z.array(z.string().min(1)).optional()
  })
  .strict();
export type InstrumentTranslation = z.infer<typeof InstrumentTranslationSchema>;

/* ---------------------------------------------------------------------------
   KEYS
--------------------------------------------------------------------------- */

/** Every translatable key on one item, as "<field>" / "options[v].label" /
    "minorVariant.wording", in a fixed order. Only keys the English item
    ACTUALLY carries are produced: a translation of a help text that does not
    exist would be a string nobody can ever see. */
export function translatableKeys(item: Item): string[] {
  const rec = item as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const f of TRANSLATABLE_ITEM_FIELDS) {
    if (typeof rec[f] === "string") out.push(f);
  }
  for (const o of item.options ?? []) {
    out.push(`options[${o.value}].label`);
    if (o.labelProxy !== undefined) out.push(`options[${o.value}].labelProxy`);
  }
  for (const na of item.namedAnswers ?? []) {
    out.push(`namedAnswers[${na.value}].label`);
    out.push(`namedAnswers[${na.value}].labelProxy`);
  }
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const variant = rec[v] as Record<string, unknown> | undefined;
    if (!variant) continue;
    for (const f of TRANSLATABLE_VARIANT_FIELDS) {
      if (typeof variant[f] === "string") out.push(`${v}.${f}`);
    }
  }
  return out;
}

/** Every translatable key in the instrument, as "<itemId>.<key>". */
export function allTranslatableKeys(spec: InstrumentSpec): string[] {
  return allItems(spec).flatMap((item) => translatableKeys(item).map((k) => `${item.id}.${k}`));
}

/** Every Easy Read key on one item, as "easyRead.<field>" /
    "easyRead.options[v].label" / "easyRead.minorVariant.wording". Only keys
    the English item ACTUALLY carries, same rule as translatableKeys. */
export function easyReadTranslatableKeys(item: Item): string[] {
  const er = item.easyRead;
  if (!er) return [];
  const rec = er as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
    if (typeof rec[f] === "string") out.push(`easyRead.${f}`);
  }
  for (const o of er.options ?? []) {
    out.push(`easyRead.options[${o.value}].label`);
    if (o.labelProxy !== undefined) out.push(`easyRead.options[${o.value}].labelProxy`);
  }
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const variant = er[v] as Record<string, unknown> | undefined;
    if (!variant) continue;
    for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
      if (typeof variant[f] === "string") out.push(`easyRead.${v}.${f}`);
    }
  }
  return out;
}

/** Every Easy Read key in the instrument, as "<itemId>.easyRead.<key>". */
export function allEasyReadTranslatableKeys(spec: InstrumentSpec): string[] {
  return allItems(spec).flatMap((item) => easyReadTranslatableKeys(item).map((k) => `${item.id}.${k}`));
}

function allItems(spec: InstrumentSpec): Item[] {
  return [...spec.core, ...spec.modules.flatMap((m) => m.items)];
}

/** The Spanish for one key, or undefined. Mirrors translatableKeys' shapes. */
export function translatedValue(tr: ItemTranslation, key: string): string | undefined {
  const optionMatch = /^(options|namedAnswers)\[(.+)\]\.(label|labelProxy)$/.exec(key);
  if (optionMatch) {
    const [, bucket, value, field] = optionMatch as unknown as [string, "options" | "namedAnswers", string, "label" | "labelProxy"];
    return tr[bucket]?.[value]?.[field];
  }
  const variantMatch = /^(minorVariant|housedVariant)\.(.+)$/.exec(key);
  if (variantMatch) {
    const [, variant, field] = variantMatch as unknown as [string, "minorVariant" | "housedVariant", TranslatableVariantField];
    return variant === "minorVariant" ? tr.minorVariant?.[field] : tr.housedVariant?.[field];
  }
  return (tr as unknown as Record<string, string | undefined>)[key];
}

/* ---------------------------------------------------------------------------
   THE PARITY GATE
--------------------------------------------------------------------------- */
export interface TranslationParity {
  /** Everything wrong. Empty means the file may ship. */
  errors: string[];
  /** Keys with no Spanish, computed from the data rather than declared. */
  missing: string[];
  /** Keys that do have Spanish. */
  translated: string[];
  /** The SECOND track, counted apart from the first on purpose. */
  missingEasyRead: string[];
  translatedEasyRead: string[];
}

/** Check a translation against the English instrument it claims to translate.
    Every failure mode is an error rather than a warning: a translation that is
    only mostly aligned with its source is a translation nobody can trust, and
    a warning in CI is a warning nobody reads. */
export function checkTranslationParity(
  spec: InstrumentSpec,
  tr: InstrumentTranslation
): TranslationParity {
  const errors: string[] = [];
  if (tr.instrumentVersion !== spec.instrumentVersion) {
    errors.push(
      `translation targets instrument ${tr.instrumentVersion}, the instrument is ${spec.instrumentVersion}`
    );
  }
  const items = new Map(allItems(spec).map((i) => [i.id, i]));
  const validKeys = new Set(allTranslatableKeys(spec));
  const translated: string[] = [];

  for (const [itemId, itemTr] of Object.entries(tr.items)) {
    const item = items.get(itemId);
    if (!item) {
      errors.push(`${itemId}: translated item is not in the instrument (renamed or removed?)`);
      continue;
    }
    if (itemTr.itemVersion !== item.version) {
      errors.push(
        `${itemId}: translation was written against item version ${itemTr.itemVersion}, the item is now ${item.version}. ` +
          `Retranslate and update itemVersion, or move its fields to untranslated. A fluent translation of a question that changed is worse than none.`
      );
    }
    for (const key of translatableKeysOfTranslation(itemTr)) {
      const full = `${itemId}.${key}`;
      if (!validKeys.has(full)) {
        errors.push(`${full}: translated, but the English instrument has no such string`);
        continue;
      }
      translated.push(full);
    }
  }

  const translatedSet = new Set(translated);
  const missing = [...validKeys].filter((k) => !translatedSet.has(k));
  const declared = new Set(tr.untranslated);

  for (const k of tr.untranslated) {
    if (!validKeys.has(k)) errors.push(`untranslated names ${k}, which is not a translatable English string`);
    else if (translatedSet.has(k)) errors.push(`${k} is both translated and listed as untranslated`);
  }
  for (const k of missing) {
    if (!declared.has(k)) {
      errors.push(
        `${k}: no Spanish and not on the untranslated list. Translate it, or say out loud that it stays English.`
      );
    }
  }
  if (tr.completeness === "complete" && missing.length > 0) {
    errors.push(`completeness says "complete" with ${missing.length} untranslated string(s)`);
  }
  if (tr.completeness === "incomplete" && missing.length === 0) {
    errors.push('completeness says "incomplete" but every string is translated: set it to "complete"');
  }

  /* ------------------------------------------------------------------------
     THE EASY READ TRACK. Same rule, counted separately. See the block comment
     above EASY_READ_TRANSLATABLE_FIELDS for why it is not folded into the
     first count.
  ------------------------------------------------------------------------ */
  const easyValidKeys = new Set(allEasyReadTranslatableKeys(spec));
  const translatedEasyRead: string[] = [];
  for (const [itemId, itemTr] of Object.entries(tr.items)) {
    if (!items.has(itemId)) continue; // already reported above
    for (const key of easyReadKeysOfTranslation(itemTr)) {
      const full = `${itemId}.${key}`;
      if (!easyValidKeys.has(full)) {
        errors.push(`${full}: translated, but the English instrument has no such Easy Read string`);
        continue;
      }
      translatedEasyRead.push(full);
    }
  }
  const translatedEasySet = new Set(translatedEasyRead);
  const missingEasyRead = [...easyValidKeys].filter((k) => !translatedEasySet.has(k));
  const declaredEasy = new Set(tr.untranslatedEasyRead ?? []);

  if (easyValidKeys.size === 0) {
    /* An instrument with no Easy Read layer. A translation file that declares
       a track for it is describing something that is not there. */
    if (tr.easyReadCompleteness !== undefined || (tr.untranslatedEasyRead ?? []).length > 0) {
      errors.push("the instrument carries no Easy Read strings, so a translation may not declare an Easy Read track");
    }
  } else {
    if (tr.easyReadCompleteness === undefined) {
      errors.push(
        `the instrument carries ${easyValidKeys.size} Easy Read string(s) and this translation says nothing about them. ` +
          `Set easyReadCompleteness, and list what is not translated. Silence is the one answer the gate refuses.`
      );
    }
    if (tr.untranslatedEasyRead === undefined) {
      errors.push("untranslatedEasyRead is missing: every Easy Read key is translated or named, never neither");
    }
    for (const k of tr.untranslatedEasyRead ?? []) {
      if (!easyValidKeys.has(k)) errors.push(`untranslatedEasyRead names ${k}, which is not a translatable Easy Read string`);
      else if (translatedEasySet.has(k)) errors.push(`${k} is both translated and listed as untranslatedEasyRead`);
    }
    for (const k of missingEasyRead) {
      if (!declaredEasy.has(k)) {
        errors.push(
          `${k}: no Spanish and not on the untranslatedEasyRead list. Translate it, or say out loud that it stays English.`
        );
      }
    }
    if (tr.easyReadCompleteness === "complete" && missingEasyRead.length > 0) {
      errors.push(`easyReadCompleteness says "complete" with ${missingEasyRead.length} Easy Read string(s) still in English`);
    }
    if (tr.easyReadCompleteness !== "complete" && missingEasyRead.length === 0) {
      errors.push('every Easy Read string is translated: set easyReadCompleteness to "complete" and empty untranslatedEasyRead');
    }
    if (tr.easyReadCompleteness === "deferred" && translatedEasyRead.length > 0) {
      errors.push(
        `easyReadCompleteness says "deferred" with ${translatedEasyRead.length} Easy Read string(s) already translated. ` +
          `"deferred" is a claim about the whole layer; use "incomplete".`
      );
    }
    if (tr.easyReadCompleteness === "incomplete" && translatedEasyRead.length === 0) {
      errors.push('easyReadCompleteness says "incomplete" with nothing translated at all: that state is "deferred", and it needs easyReadNote');
    }
    if (tr.easyReadCompleteness === "deferred" && (tr.easyReadNote ?? "") === "") {
      errors.push("easyReadCompleteness is \"deferred\" with no easyReadNote. A deferral with no date and no reason is a gap nobody returns to.");
    }
  }
  return { errors, missing, translated, missingEasyRead, translatedEasyRead };
}

/** The Easy Read keys one item translation actually carries. */
function easyReadKeysOfTranslation(tr: ItemTranslation): string[] {
  const er = tr.easyRead;
  if (!er) return [];
  const rec = er as unknown as Record<string, unknown>;
  const out: string[] = [];
  for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
    if (typeof rec[f] === "string") out.push(`easyRead.${f}`);
  }
  for (const [value, pair] of Object.entries(er.options ?? {})) {
    if (pair.label !== undefined) out.push(`easyRead.options[${value}].label`);
    if (pair.labelProxy !== undefined) out.push(`easyRead.options[${value}].labelProxy`);
  }
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const variant = er[v] as Record<string, unknown> | undefined;
    if (!variant) continue;
    for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
      if (typeof variant[f] === "string") out.push(`easyRead.${v}.${f}`);
    }
  }
  return out;
}

/** The keys one item translation actually carries. */
function translatableKeysOfTranslation(tr: ItemTranslation): string[] {
  const out: string[] = [];
  for (const f of TRANSLATABLE_ITEM_FIELDS) {
    if (typeof (tr as unknown as Record<string, unknown>)[f] === "string") out.push(f);
  }
  for (const bucket of ["options", "namedAnswers"] as const) {
    for (const [value, pair] of Object.entries(tr[bucket] ?? {})) {
      if (pair.label !== undefined) out.push(`${bucket}[${value}].label`);
      if (pair.labelProxy !== undefined) out.push(`${bucket}[${value}].labelProxy`);
    }
  }
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const variant = tr[v];
    if (!variant) continue;
    for (const f of TRANSLATABLE_VARIANT_FIELDS) {
      if (typeof variant[f] === "string") out.push(`${v}.${f}`);
    }
  }
  return out;
}

/* ---------------------------------------------------------------------------
   LOCALIZING

   The overlay is applied to the ITEM, not to the accessors. Every voice and
   situation fallback in the reference UI (wordingFor, helpFor, rangeHintFor,
   labelFor, namedLabelFor) and every enumeration in voice.test.ts then runs
   UNCHANGED over the localized item, which is the whole reason to do it this
   way: there is one fallback chain in this product, not two, and a Spanish
   screen cannot pick a different variant from the English one.

   PER-STRING FALLBACK IS FREE, and it is the behaviour the gates want: a field
   with no Spanish keeps its English string, so a partly translated instrument
   renders a mixed screen rather than a blank one. Nothing here can ever
   produce an empty string.
--------------------------------------------------------------------------- */
export function localizeItem(item: Item, tr: ItemTranslation | undefined): Item {
  if (!tr) return item;
  const out = { ...item } as unknown as Record<string, unknown>;
  for (const f of TRANSLATABLE_ITEM_FIELDS) {
    const v = tr[f];
    if (typeof v === "string" && typeof out[f] === "string") out[f] = v;
  }
  if (item.options) {
    out["options"] = item.options.map((o) => {
      const pair = tr.options?.[o.value];
      if (!pair) return o;
      return {
        ...o,
        label: pair.label ?? o.label,
        ...(o.labelProxy !== undefined ? { labelProxy: pair.labelProxy ?? o.labelProxy } : {})
      };
    });
  }
  if (item.namedAnswers) {
    out["namedAnswers"] = item.namedAnswers.map((na) => {
      const pair = tr.namedAnswers?.[na.value];
      if (!pair) return na;
      return { ...na, label: pair.label ?? na.label, labelProxy: pair.labelProxy ?? na.labelProxy };
    });
  }
  for (const v of ["minorVariant", "housedVariant"] as const) {
    const english = item[v];
    const spanish = tr[v];
    if (!english || !spanish) continue;
    const merged = { ...english } as unknown as Record<string, unknown>;
    for (const f of TRANSLATABLE_VARIANT_FIELDS) {
      const s = spanish[f];
      if (typeof s === "string" && typeof merged[f] === "string") merged[f] = s;
    }
    out[v] = merged;
  }
  /* THE EASY READ LAYER, overlaid by the same rule and for the same reason:
     the app's easyReadWordingFor / easyReadHelpFor chains then run unchanged
     over a localized item, so a Spanish Easy Read screen can never pick a
     different variant from the English one. Per-string fallback is free here
     too, which is exactly what a deferred track needs: an item with no Easy
     Read Spanish keeps its English Easy Read rather than going blank. */
  if (item.easyRead && tr.easyRead) {
    const en = item.easyRead;
    const es = tr.easyRead;
    const merged = { ...en } as unknown as Record<string, unknown>;
    for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
      const v = es[f];
      if (typeof v === "string" && typeof merged[f] === "string") merged[f] = v;
    }
    if (en.options) {
      merged["options"] = en.options.map((o) => {
        const pair = es.options?.[o.value];
        if (!pair) return o;
        return {
          ...o,
          label: pair.label ?? o.label,
          ...(o.labelProxy !== undefined ? { labelProxy: pair.labelProxy ?? o.labelProxy } : {})
        };
      });
    }
    for (const v of ["minorVariant", "housedVariant"] as const) {
      const enV = en[v];
      const esV = es[v];
      if (!enV || !esV) continue;
      const mv = { ...enV } as unknown as Record<string, unknown>;
      for (const f of EASY_READ_TRANSLATABLE_FIELDS) {
        const t = esV[f];
        if (typeof t === "string" && typeof mv[f] === "string") mv[f] = t;
      }
      merged[v] = mv;
    }
    out["easyRead"] = merged;
  }
  return out as unknown as Item;
}

/** The whole instrument with one language's strings overlaid. Returns the
    English spec untouched for "en", for a missing translation, or for a
    translation whose instrumentVersion does not match: a mismatch is a build
    failure elsewhere, and rendering half of a stale deck is not a fallback. */
export function localizeInstrument(
  spec: InstrumentSpec,
  tr: InstrumentTranslation | null | undefined,
  lang: string
): InstrumentSpec {
  if (!tr || lang === "en" || lang !== tr.language) return spec;
  if (tr.instrumentVersion !== spec.instrumentVersion) return spec;
  return {
    ...spec,
    core: spec.core.map((i) => localizeItem(i, tr.items[i.id])),
    modules: spec.modules.map((m) => ({ ...m, items: m.items.map((i) => localizeItem(i, tr.items[i.id])) }))
  };
}

/** The ENGLISH string behind a "<itemId>.<key>" translation key. Read by the
    reference UI to work out which sentences a partly translated page is still
    rendering in English, so those elements can be marked lang="en" rather than
    inheriting a document language they are not written in. */
export function englishValueForKey(spec: InstrumentSpec, fullKey: string): string | undefined {
  const at = fullKey.indexOf(".");
  if (at < 0) return undefined;
  const item = allItems(spec).find((i) => i.id === fullKey.slice(0, at));
  if (!item) return undefined;
  const key = fullKey.slice(at + 1);
  /* Easy Read keys are the same shapes under one more level, and they reach
     this function by the same route: the reference UI asks which sentences a
     partly translated page is still rendering in English so it can mark them
     lang="en". A deferred Easy Read track makes that the ordinary case rather
     than the exception, so it has to answer for these too. */
  if (key.startsWith("easyRead.")) {
    const er = item.easyRead as unknown as Record<string, unknown> | undefined;
    if (!er) return undefined;
    const sub = key.slice("easyRead.".length);
    const eOpt = /^options\[(.+)\]\.(label|labelProxy)$/.exec(sub);
    if (eOpt) {
      const [, value, field] = eOpt as unknown as [string, string, "label" | "labelProxy"];
      const list = (item.easyRead?.options ?? []) as readonly { value: string; label: string; labelProxy?: string | undefined }[];
      return list.find((o) => o.value === value)?.[field];
    }
    const eVar = /^(minorVariant|housedVariant)\.(.+)$/.exec(sub);
    if (eVar) {
      const [, variant, field] = eVar as unknown as [string, "minorVariant" | "housedVariant", string];
      const v = er[variant] as Record<string, unknown> | undefined;
      const value = v?.[field];
      return typeof value === "string" ? value : undefined;
    }
    const value = er[sub];
    return typeof value === "string" ? value : undefined;
  }
  const optionMatch = /^(options|namedAnswers)\[(.+)\]\.(label|labelProxy)$/.exec(key);
  if (optionMatch) {
    const [, bucket, value, field] = optionMatch as unknown as [string, "options" | "namedAnswers", string, "label" | "labelProxy"];
    const list: readonly { value: string; label: string; labelProxy?: string | undefined }[] =
      bucket === "options" ? (item.options ?? []) : (item.namedAnswers ?? []);
    return list.find((o) => o.value === value)?.[field];
  }
  const variantMatch = /^(minorVariant|housedVariant)\.(.+)$/.exec(key);
  if (variantMatch) {
    const [, variant, field] = variantMatch as unknown as [string, "minorVariant" | "housedVariant", TranslatableVariantField];
    const v = variant === "minorVariant" ? item.minorVariant : item.housedVariant;
    return v?.[field];
  }
  const value = (item as unknown as Record<string, unknown>)[key];
  return typeof value === "string" ? value : undefined;
}
