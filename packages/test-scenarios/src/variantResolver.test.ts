/* ---------------------------------------------------------------------------
   ONE VARIANT RESOLVER, AND THE PROOF THAT IT CHANGED NOTHING (v0.74.0).

   An item can carry the same sentence in up to twelve forms: second person and
   third person, standard and simpler words, and on top of either the under-18
   replacement or the past-tense replacement for somebody who has a place
   tonight. Until this release apps/web/src/app.ts decided between them in
   SEVEN functions, each with its own hand-written fallback chain
   (wordingFor, helpFor, rangeHintFor, shownWordingFor, shownHelpFor,
   easyOptionFor, shownLabelFor). Two of the seven had already drifted: the
   stem tried every third-person string before any second-person one, while
   help text and range hints tried both forms of each source in turn.

   They are now one function, resolveVariant() in @heat/instrument-schema, with
   one precedence table. The divergence turned out to be unobservable, and the
   schema is why: a variant that supplies a stem must supply its third-person
   twin, so no variant can contribute a second-person stem without a
   third-person one, which is the only case where the two chains could differ.

   THE PROOF. Before the refactor, every string every item renders was captured
   in every context: three administration modes x under-18 or not x has a place
   tonight or not x simpler words on or off x English and Spanish, which is 48
   contexts over 38 items, 1824 rows of eight fields each. The full capture
   (1.9 MB of strings) was compared byte for byte against the new resolver's
   output and was identical, cell for cell. What is committed here is one
   digest per row rather than 1.9 MB of strings the questions page already
   publishes; this file recomputes the same rows and the same digests.

   It stays useful after the refactor: any future change to the precedence
   table, to a variant, or to a question's wording shows up as a named cell
   rather than as a screen somebody eventually notices. When a wording change
   is deliberate, regenerate:

     HEAT_UPDATE_VARIANT_FIXTURE=1 npx vitest run variantResolver
--------------------------------------------------------------------------- */
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import {
  InstrumentSpecSchema,
  InstrumentTranslationSchema,
  localizeInstrument,
  resolveOptionLabel,
  resolveVariant,
  variantSources,
  type InstrumentSpec,
  type Item,
  type VariantContext
} from "@heat/instrument-schema";
import instrumentJson from "../../../instruments/core/0.1.0-pilot/core.json";
import esInstrumentJson from "../../../instruments/core/0.1.0-pilot/core.es.json";

const FIXTURE = new URL("./variant-resolution.json", import.meta.url);
const fixture = JSON.parse(readFileSync(FIXTURE, "utf8")) as {
  note: string; capturedAt: string; fields: string[]; rows: number;
  digests: Record<string, Record<string, string>>;
};

const base: InstrumentSpec = InstrumentSpecSchema.parse(instrumentJson);
const es = InstrumentTranslationSchema.parse(esInstrumentJson);
const MODES = ["self_administered", "assessor_administered", "proxy_administered"] as const;

/** The row as the pre-refactor capture wrote it: same fields, same order. */
function row(item: Item, plain: VariantContext, shown: VariantContext) {
  return {
    wording: resolveVariant(item, "wording", plain),
    help: resolveVariant(item, "helpText", plain) ?? null,
    rangeHint: resolveVariant(item, "rangeHint", plain) ?? null,
    /* minFor() is not part of the resolver: a range is a number, not a voice,
       and only the under-18 variant may move it. It is captured anyway, so a
       future attempt to fold it in cannot pass unnoticed. */
    min: (plain.minor ? item.minorVariant?.min : undefined) ?? item.min ?? null,
    shownWording: resolveVariant(item, "wording", shown),
    shownHelp: resolveVariant(item, "helpText", shown) ?? null,
    labels: (item.options ?? []).map((o) => resolveOptionLabel(item, o, plain)),
    shownLabels: (item.options ?? []).map((o) => resolveOptionLabel(item, o, shown))
  };
}
const digest = (r: unknown) => createHash("sha256").update(JSON.stringify(r)).digest("hex").slice(0, 12);

/** Every context, in the order the capture walked them. */
function everyContext(): { key: string; items: Item[]; plain: VariantContext; shown: VariantContext }[] {
  const out = [];
  for (const lang of ["en", "es"]) {
    const inst = localizeInstrument(base, es, lang);
    const items: Item[] = [...inst.core, ...inst.modules.flatMap((m) => m.items)];
    for (const mode of MODES) {
      for (const minor of [false, true]) {
        for (const housed of [false, true]) {
          for (const simple of [false, true]) {
            const plain: VariantContext = {
              proxy: mode === "proxy_administered",
              selfService: mode === "self_administered",
              minor, housed, simple: false
            };
            out.push({
              key: `${lang}|${mode}|minor=${minor}|housed=${housed}|simple=${simple}`,
              items, plain, shown: { ...plain, simple }
            });
          }
        }
      }
    }
  }
  return out;
}

const CONTEXTS = everyContext();

if (process.env.HEAT_UPDATE_VARIANT_FIXTURE === "1") {
  const digests: Record<string, Record<string, string>> = {};
  let rows = 0;
  for (const c of CONTEXTS) {
    digests[c.key] = {};
    for (const item of c.items) { digests[c.key]![item.id] = digest(row(item, c.plain, c.shown)); rows++; }
  }
  writeFileSync(FIXTURE, JSON.stringify({ ...fixture, rows, digests }, null, 1) + "\n");
}

describe("one variant resolver: the strings are the ones the seven accessors rendered", () => {
  it("covers every item in every context, and the fixture is the same shape", () => {
    expect(CONTEXTS.length, "48 contexts: 2 languages x 3 modes x minor x housed x simpler words").toBe(48);
    expect(Object.keys(fixture.digests).sort()).toEqual(CONTEXTS.map((c) => c.key).sort());
    expect(CONTEXTS.reduce((n, c) => n + c.items.length, 0)).toBe(fixture.rows);
  });

  it("every rendered string is byte for byte what it was before the refactor", () => {
    const changed: string[] = [];
    for (const c of CONTEXTS) {
      const want = fixture.digests[c.key]!;
      for (const item of c.items) {
        const got = digest(row(item, c.plain, c.shown));
        if (got !== want[item.id]) changed.push(`${c.key}|${item.id}`);
      }
      const extra = Object.keys(want).filter((id) => !c.items.some((i) => i.id === id));
      for (const id of extra) changed.push(`${c.key}|${id} (in the fixture, not in the instrument)`);
    }
    expect(changed, "a rendered string moved; if that was deliberate, regenerate the fixture").toEqual([]);
  });
});

describe("the precedence table itself", () => {
  const item = base.core.find((i) => i.id === "household_adults")!;
  const ctx = (over: Partial<VariantContext>): VariantContext =>
    ({ proxy: false, selfService: false, minor: false, housed: false, simple: false, ...over });

  it("reads the under-18 replacement before the past-tense one before the item", () => {
    /* Declared rather than merely exercised: no item carries both variants
       today, so the order between them is a decision nothing in the data
       would reveal. Age falsity is the stronger claim, so it wins. */
    const both = { ...item, minorVariant: { wording: "M", wordingProxy: "MP" }, housedVariant: { wording: "H", wordingProxy: "HP" } } as Item;
    expect(resolveVariant(both, "wording", ctx({ minor: true, housed: true }))).toBe("M");
    expect(resolveVariant(both, "wording", ctx({ housed: true }))).toBe("H");
    expect(resolveVariant(both, "wording", ctx({}))).toBe(item.wording);
  });

  it("reads the third person first in proxy mode, and falls back within the same source", () => {
    expect(resolveVariant(item, "wording", ctx({ proxy: true }))).toBe(item.wordingProxy);
    const noTwin = { ...item, wordingProxy: undefined } as Item;
    expect(resolveVariant(noTwin, "wording", ctx({ proxy: true }))).toBe(item.wording);
  });

  it("reads helpTextSelf only when nobody is present to be told anything", () => {
    const withSelf = { ...item, helpText: "H", helpTextSelf: "S", helpTextProxy: "P" } as Item;
    expect(resolveVariant(withSelf, "helpText", ctx({ selfService: true }))).toBe("S");
    expect(resolveVariant(withSelf, "helpText", ctx({}))).toBe("H");
    /* Proxy beats it: nobody is present to be told anything is true of a
       self-administered session, and a proxy session is somebody else
       answering, which is a different sentence again. */
    expect(resolveVariant(withSelf, "helpText", ctx({ proxy: true }))).toBe("P");
  });

  it("simpler words swap the SOURCES, and an item with no layer keeps its own strings", () => {
    const withLayer = base.core.find((i) => i.easyRead)!;
    expect(resolveVariant(withLayer, "wording", ctx({ simple: true }))).toBe(withLayer.easyRead!.wording);
    const bare = { ...withLayer, easyRead: undefined } as Item;
    expect(resolveVariant(bare, "wording", ctx({ simple: true }))).toBe(withLayer.wording);
  });

  it("option labels resolve over the same stack and nothing else may hold the switch", () => {
    const withOpts = base.core.find((i) => (i.options ?? []).some((o) => o.labelProxy))!;
    const o = withOpts.options!.find((x) => x.labelProxy)!;
    expect(resolveOptionLabel(withOpts, o, ctx({}))).toBe(o.label);
    expect(resolveOptionLabel(withOpts, o, ctx({ proxy: true }))).toBe(o.labelProxy);
  });

  it("the source stack is the same one for every field, which is the whole point", () => {
    const both = { ...item, minorVariant: { wording: "M", wordingProxy: "MP" }, housedVariant: { rangeHint: "R" } } as Item;
    const stack = variantSources(both, ctx({ minor: true, housed: true }));
    expect(stack.length).toBe(3);
    expect(stack[0]).toBe(both.minorVariant);
    expect(stack[1]).toBe(both.housedVariant);
    expect(stack[2]).toBe(both);
  });
});

describe("app.ts keeps the vocabulary and holds none of the logic", () => {
  const appSource = readFileSync(new URL("../../../apps/web/src/app.ts", import.meta.url), "utf8");
  const bodyOf = (signature: string) => {
    const at = appSource.indexOf(signature);
    expect(at, signature).toBeGreaterThan(-1);
    return appSource.slice(at, appSource.indexOf("\n}", at));
  };

  it("every accessor delegates to the one resolver", () => {
    for (const sig of [
      "function wordingFor(item: Item): string {",
      "function helpFor(item: Item): string | undefined {",
      "function rangeHintFor(item: Item): string | undefined {",
      "function shownWordingFor(item: Item): string {",
      "function shownHelpFor(item: Item): string | undefined {"
    ]) {
      expect(bodyOf(sig), sig).toMatch(/resolveVariant\(item, "/);
    }
    expect(bodyOf("function shownLabelFor(item: Item")).toMatch(/resolveOptionLabel\(item, o, /);
  });

  it("no accessor carries a fallback chain of its own any more", () => {
    /* The shape that was copied seven times: `x?.field ?? y?.field ?? ...`.
       One is a fallback; three in a row is a precedence table, and there is
       one of those and it is not in this file. */
    const code = appSource.replace(/\/\*[\s\S]*?\*\//g, " ").split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
    const chains = [...code.matchAll(/\?\?[^\n;]*\?\?[^\n;]*\?\?/g)].map((m) => m[0]);
    expect(chains, "a multi-step fallback chain came back to app.ts").toEqual([]);
  });

  it("the context is built in one place, so no caller can invent an axis", () => {
    expect(appSource).toMatch(/function variantContext\(item: Item, simpler: boolean\): VariantContext \{/);
    const calls = [...appSource.matchAll(/variantContext\(/g)].length;
    // one declaration + the six accessors that read it
    expect(calls).toBe(7);
  });
});
