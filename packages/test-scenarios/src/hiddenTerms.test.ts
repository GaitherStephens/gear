/* ---------------------------------------------------------------------------
   WORDS A COMMUNITY DOES NOT USE, KEPT OUT OF ITS HELP TEXT (v0.98.1).

   Register item 17, scoped to one pilot community, finishing what v0.98.0
   started. v0.98.0 hid the safe haven ANSWER; the help text kept explaining
   what a safe haven is and saying one counts. `hiddenTerms` in a deployment's
   local-config.json names the term, apps/web/src/hideable-terms.json holds its
   forms, and apps/web/src/hidden-terms.mjs drops every sentence that names it.

   What this file proves:

   1. Whole sentences only. Every string the filter returns is made of whole
      sentences of the string it was given, in order, and ends the way a
      sentence ends. A "; " list loses one clause, never a part of one.
   2. The public beta and the demo pass no terms, and every help string comes
      back byte for byte.
   3. The build refuses an unknown term, a duplicate, and a term that occurs
      nowhere in the instrument.
   4. On the demo community, nothing in the instrument's help, on /questions or on
      /revision still names the term, except the one line that says what to
      pick instead.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { LocalConfig } from "@heat/output-schema";
// @ts-expect-error plain mjs tool module
import { checkHiddenTerms, hideQuestionOptions, hideQuestionTerms, hideRevisionTerms, renderCommunitySettings } from "../../../tools/build-deployment.mjs";
import { dropHiddenSentences, resolveHiddenTerms, type HideableTermRow } from "../../../apps/web/src/hidden-terms.mjs";
import termsJson from "../../../apps/web/src/hideable-terms.json";
import coreJson from "../../../instruments/core/0.1.0-pilot/core.json";
import esJson from "../../../instruments/core/0.1.0-pilot/core.es.json";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const cfg = (name: string) => JSON.parse(read(`../../../configs/${name}/local-config.json`)) as LocalConfig;
const community = cfg("example-community");
const TABLE = (termsJson as { terms: Record<string, HideableTermRow> }).terms;
const SAFE = resolveHiddenTerms(["safe haven"], TABLE);
const NONE = resolveHiddenTerms(undefined, TABLE);
const NAMES = /safe havens?|refugios? seguros?/i;

const HELP_FIELDS = new Set(["helpText", "helpTextProxy", "helpTextSelf", "rangeHint", "rangeHintProxy"]);
function helpStrings(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) { for (const v of node) helpStrings(v, out); return out; }
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (HELP_FIELDS.has(k) && typeof v === "string") out.push(v);
      else helpStrings(v, out);
    }
  }
  return out;
}
const EN = helpStrings(coreJson);
const ES = helpStrings(esJson);

/** The sentences of a string, the way a reader would count them. */
const pieces = (s: string) => s.split("\n").flatMap((l) => l.split(/(?<=[.?!][”"’)]?)\s+/)).map((x) => x.trim()).filter(Boolean);

describe("hiddenTerms: whole sentences only", () => {
  it("drops the sentence and keeps the spacing of the rest", () => {
    const r = dropHiddenSentences("Being awake outside counts as outside. A safe haven is a low barrier program for people coming from the street. Pick the motel choice only when a program paid.", SAFE);
    expect(r).toEqual({ text: "Being awake outside counts as outside. Pick the motel choice only when a program paid.", dropped: 1 });
  });
  it("drops an Easy Read line, and the continuation only when the line before it went", () => {
    const r = dropHiddenSentences("Outside counts.\nA safe haven is a low barrier program.\nIt is for people coming from the street.\nPick the motel.", SAFE);
    expect(r).toEqual({ text: "Outside counts.\nPick the motel.", dropped: 2 });
    expect(dropHiddenSentences("Outside counts.\nIt is for people coming from the street.", SAFE).dropped).toBe(0);
  });
  it("splits a list on \"; \" and drops one clause, keeping the heading and the full stop", () => {
    expect(dropHiddenSentences("Must keep: the past 3 years; a safe haven counts; transitional housing does not count.", SAFE).text)
      .toBe("Must keep: the past 3 years; transitional housing does not count.");
    expect(dropHiddenSentences("Must keep: a safe haven counts; time with family does not count.", SAFE).text)
      .toBe("Must keep: time with family does not count.");
    expect(dropHiddenSentences("Must keep: a park counts; a safe haven counts.", SAFE).text).toBe("Must keep: a park counts.");
  });
  it("matches the Spanish, the bracketed English inside it, the plural, and never inside a longer word", () => {
    expect(dropHiddenSentences("Un refugio seguro (safe haven) cuenta aquí. El resto sigue.", SAFE).text).toBe("El resto sigue.");
    expect(dropHiddenSentences("Safe havens count. Rest.", SAFE).text).toBe("Rest.");
    expect(dropHiddenSentences("A safe havenly place. Rest.", SAFE).dropped).toBe(0);
  });
  it("returns empty when nothing is left, so no empty box is drawn", () => {
    expect(dropHiddenSentences("A safe haven counts.", SAFE).text).toBe("");
  });
  for (const [lang, list] of [["en", EN], ["es", ES]] as const) {
    it(`every ${lang} help string comes back as whole sentences of itself, ending like a sentence, with no term left`, () => {
      let dropped = 0;
      for (const s of list) {
        const r = dropHiddenSentences(s, SAFE);
        dropped += r.dropped;
        if (r.dropped === 0) { expect(r.text).toBe(s); continue; }
        expect(r.text).not.toMatch(NAMES);
        if (r.text === "") continue;
        expect(r.text.trimEnd(), r.text).toMatch(/[.?!][”"’)]?$/);
        const orig = pieces(s);
        let at = 0;
        for (const p of pieces(r.text)) {
          const k = orig.indexOf(p, at);
          expect(k, `"${p}" is not a whole sentence of the original`).toBeGreaterThanOrEqual(0);
          at = k + 1;
        }
      }
      expect(dropped).toBe(24);
    });
    /* Instrument 0.41.0-pilot. The timeline help said a safe haven and a paid
       motel count in ONE sentence, so dropping it took the motel rule off
       the pilot community too. The sentence is two now; this keeps it that way: a
       dropped sentence may name the hidden term and nothing else a rule
       depends on, so every motel the help names is still there afterwards. */
    it(`no ${lang} help sentence that names the term also carries the motel rule`, () => {
      const MOTEL = /motel/gi;
      let before = 0;
      let after = 0;
      for (const s of list) {
        before += (s.match(MOTEL) ?? []).length;
        after += (dropHiddenSentences(s, SAFE).text.match(MOTEL) ?? []).length;
      }
      expect(before).toBeGreaterThan(0);
      expect(after).toBe(before);
    });
  }
});

describe("hiddenTerms: the public site passes nothing and changes nothing", () => {
  it("no term, every string byte for byte", () => {
    for (const s of [...EN, ...ES]) expect(dropHiddenSentences(s, NONE).text).toBe(s);
  });
  it("only the demo community configures a term", () => {
    expect(community.hiddenTerms).toEqual(["safe haven"]);
    for (const name of ["beta-public", "demo-coc"]) expect(cfg(name).hiddenTerms, name).toBeUndefined();
  });
  it("the public questions page, /revision and governance settings are untouched by the transform", () => {
    const pub = cfg("beta-public");
    const q = read("../../../apps/web/questions.html");
    expect(hideQuestionTerms(q, pub).html).toBe(q);
    const r = read("../../../apps/web/revision.html");
    expect(hideRevisionTerms(r, pub).html).toBe(r);
    expect(renderCommunitySettings(pub, { scenarioTesting: false })).not.toContain("<b>Help text.</b>");
  });
});

describe("hiddenTerms: the build refuses what it should", () => {
  const err = (list: unknown, table?: unknown) => () => checkHiddenTerms(list, "test", ...(table ? [table] : []));
  it("absent is legal", () => {
    expect(checkHiddenTerms(undefined).dropped).toEqual({ en: 0, es: 0 });
  });
  it("a term the table does not have (a typo)", () => {
    expect(err(["safe havn"])).toThrow(/does not have/);
  });
  it("an empty list, a non-string, a duplicate", () => {
    expect(err([])).toThrow(/non-empty array/);
    expect(err([3])).toThrow(/non-empty array/);
    expect(err(["safe haven", "safe haven"])).toThrow(/twice/);
  });
  it("a term none of whose forms occurs in the instrument", () => {
    expect(err(["drop-in center"], { "drop-in center": { forms: { en: ["drop-in center"] } } })).toThrow(/occurs in the help/);
  });
  it("a continuation the instrument does not have", () => {
    expect(err(["safe haven"], { "safe haven": { forms: { en: ["safe haven"] }, continuations: { en: ["Nobody wrote this."] } } }))
      .toThrow(/continuation/);
  });
  it("counts what the demo community drops, per language", () => {
    expect(checkHiddenTerms(community.hiddenTerms).dropped).toEqual({ en: 24, es: 24 });
  });
});

describe("hiddenTerms: the demo community's pages say what its screens say", () => {
  it("/questions names the term only in the line that says what to pick instead", () => {
    const q = read("../../../apps/web/questions.html");
    const { html, dropped } = hideQuestionTerms(hideQuestionOptions(q, community), community);
    expect(dropped).toBeGreaterThan(20);
    const left = html.replace(/<script[\s\S]*?<\/script>/g, "").match(/safe havens?|refugios? seguros?/gi) ?? [];
    expect(left.length).toBe(1);
    expect(html).toContain("Not shown in this community: “A safe haven program”.");
    // No paragraph left empty, and every help paragraph that was cut still ends a sentence.
    expect(html).not.toMatch(/<p class="q[^"]*"><\/p>/);
    for (const m of html.matchAll(/<p class="(qhelp|qproxy|qeasy)">([^<]*(?:<br>[^<]*)*)<\/p>/g)) {
      if (!q.includes(m[0])) expect(m[2]!.trimEnd(), m[2]).toMatch(/[.?!”]$/);
    }
    expect(html).toContain("a park is a place not meant for people to live in; a motel counts only when a program or charity paid;");
  });
  it("/revision shows the same filtered text and keeps the two guidance lines", () => {
    const r = read("../../../apps/web/revision.html");
    const { html, linesRemoved } = hideRevisionTerms(r, community);
    expect(linesRemoved).toBe(2);
    const data = JSON.parse(html.match(/<script id="revision-chunks" type="application\/json">([\s\S]*?)<\/script>/)![1]!);
    const lines = data.chunks.flatMap((c: { l: unknown[] }) => c.l) as { en: string; es: string; ee?: string; en2?: string }[];
    expect(data.totalLines).toBe(lines.length);
    const naming = lines.filter((l) => [l.en, l.es, l.ee ?? "", l.en2 ?? ""].some((s) => NAMES.test(s)));
    expect(naming.map((l) => l.en).sort()).toEqual([
      "If it was a safe haven, pick “An emergency shelter”; HUD counts them the same.",
      "There is no safe haven here.\nIf it was one, pick “An emergency shelter”.\nHUD counts them the same."
    ]);
    expect(html).toContain(`, ${lines.length} lines, `);
  });
  it("the governance settings say the help leaves it out", () => {
    const lc = renderCommunitySettings(community, { deployment: "example-community", scenarioTesting: true }) as string;
    expect(lc).toContain("Every sentence of help that names “safe haven” is left out here");
  });
  it("the question screen reads the same filter, for help, Easy Read help and range hints", () => {
    const app = read("../../../apps/web/src/app.ts");
    expect(app).toContain('return withoutHiddenTerms(resolveVariant(item, "helpText", variantContext(item, false)));');
    expect(app).toContain('return withoutHiddenTerms(resolveVariant(item, "rangeHint", variantContext(item, false)));');
    expect(app).toContain('return withoutHiddenTerms(resolveVariant(item, "helpText", variantContext(item, easyFor(item) !== undefined)));');
  });
});
