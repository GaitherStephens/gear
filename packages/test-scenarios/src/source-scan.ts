/* ---------------------------------------------------------------------------
   READING THE REFERENCE UI'S COPY OUT OF ITS SOURCE.

   apps/web/src/app.ts writes its own sentences; there is no template file to
   read and no runtime to render in a node test. Every gate that needs to see
   that copy therefore scans the source for string literals, and this module
   holds the scanner so that the newer gates (IR-15's i18n coverage and English
   baseline) ask the question the same way the reading-level gate does.

   The regions and the two client-branch shapes are the ones
   readability.test.ts enumerates and documents at length; the definitions here
   are deliberately the same, so a rename that breaks one breaks both instead
   of quietly narrowing one.
--------------------------------------------------------------------------- */

/** Index of the closing quote of the literal that opens at `open`. Template
    literals may contain ${ ... } holding further literals, so they nest. */
export function endOfString(src: string, open: number): number {
  const q = src[open]!;
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i]!;
    if (c === "\\") { i += 1; continue; }
    if (q === "`" && c === "$" && src[i + 1] === "{") {
      let depth = 1;
      i += 2;
      for (; i < src.length && depth > 0; i++) {
        const d = src[i]!;
        if (d === '"' || d === "'" || d === "`") { i = endOfString(src, i); continue; }
        if (d === "{") depth += 1;
        else if (d === "}") depth -= 1;
      }
      i -= 1;
      continue;
    }
    if (c === q) return i;
  }
  throw new Error("unterminated string literal in app.ts");
}

/** The body of a function or object literal, from a marker that must exist. */
export function bodyAfter(src: string, marker: string): string {
  const at = src.indexOf(marker);
  if (at < 0) throw new Error(`${marker} not found in app.ts`);
  let i = src.indexOf("{", at);
  const start = i;
  let depth = 0;
  for (; i < src.length; i++) {
    const c = src[i]!;
    const next = src[i + 1];
    if (c === "/" && next === "/") { i = src.indexOf("\n", i); continue; }
    if (c === "/" && next === "*") { i = src.indexOf("*/", i) + 1; continue; }
    if (c === '"' || c === "'" || c === "`") { i = endOfString(src, i); continue; }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error(`unbalanced block for ${marker}`);
}

/** Every string literal in a slice, with template holes flattened to a
    one-syllable placeholder. Same normalisation the reading-level gate uses,
    so a string collected here is the string scored there. */
export function literalsIn(src: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    const next = src[i + 1];
    if (c === "/" && next === "/") { i = src.indexOf("\n", i); if (i < 0) break; continue; }
    if (c === "/" && next === "*") { i = src.indexOf("*/", i) + 1; continue; }
    if (c !== '"' && c !== "'" && c !== "`") continue;
    const end = endOfString(src, i);
    out.push(
      src.slice(i + 1, end)
        .replace(/\$\{[\s\S]*?\}/g, " it ")
        .replace(/\\u([0-9a-fA-F]{4})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
        .replace(/\\n/g, " ")
        .replace(/\\"/g, '"')
        .replace(/\\'/g, "'")
        .replace(/\s+/g, " ")
        .trim()
    );
    i = end;
  }
  return out;
}

/** Prose is what has spaces, letters, and no markup or URL in it. */
export function looksLikeProse(s: string): boolean {
  if (!/[a-z]/.test(s)) return false;
  if (!/\s/.test(s)) return false;
  if (/https?:|<[a-z/]|[a-z]\(\)|^#|\{|\}/.test(s)) return false;
  return true;
}

export function wordsIn(s: string): string[] {
  return s
    .replace(/[‘’]/g, "'")
    .split(/\s+/)
    .map((w) => w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, ""))
    .filter((w) => /[A-Za-z0-9]/.test(w));
}

/** The tier-1 client regions of app.ts: the screens a person being assessed
    reads. Identical to readability.test.ts's APP_REGIONS list. */
export const CLIENT_REGIONS: readonly string[] = [
  "function showIntro(",
  "function showSafetyStop(",
  "function showDiversionOffer(",
  "function showDiversionStop(",
  "function clientSteps(",
  "function buildParticipantCard(",
  "function declineReassurance(",
  "function chronicityGapClientLines(",
  "const GAP_ITEM_NAMES",
  "const MODE_LABELS",
  /* The Start over control and the question it now asks (v0.88.1). The control
     moved out of the three screens that draw it and into one builder, so the
     region moved with it; the card is new copy, written to whoever is holding
     the device, and belongs behind the accessor like every other sentence a
     person reads. */
  "function startOverButton(",
  "function startOverConfirmCard(",
  "function confirmAnnouncement("
];

/** The client-only slices of showResults, in the two shapes it writes them:
    a block of client-only nodes, and a client branch of a ternary. */
export function clientBranchSlices(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/if \(v === "client"\) \{/g)) {
    const open = src.indexOf("{", m.index!);
    let depth = 0;
    let i = open;
    for (; i < src.length; i++) {
      const c = src[i]!;
      const next = src[i + 1];
      if (c === "/" && next === "/") { i = src.indexOf("\n", i); continue; }
      if (c === "/" && next === "*") { i = src.indexOf("*/", i) + 1; continue; }
      if (c === '"' || c === "'" || c === "`") { i = endOfString(src, i); continue; }
      if (c === "{") depth += 1;
      else if (c === "}") { depth -= 1; if (depth === 0) break; }
    }
    out.push(src.slice(open, i + 1));
  }
  for (const m of src.matchAll(/v === "client"\s*(?:\r?\n\s*)?\?\s*/g)) {
    const at = m.index! + m[0].length;
    const q = src[at];
    if (q === '"' || q === "`" || q === "'") { out.push(src.slice(at, endOfString(src, at) + 1)); continue; }
    if (q !== "(" && !/^t[i(]/.test(src.slice(at, at + 2))) continue;
    /* A parenthesised branch, or one behind the i18n accessor: t( ... ) and
       ti`...` both start with an identifier where a quote used to be. */
    if (src.startsWith("ti`", at)) { out.push(src.slice(at, endOfString(src, at + 2) + 1)); continue; }
    const openAt = src.indexOf("(", at);
    let depth = 0;
    let i = openAt;
    for (; i < src.length; i++) {
      const c = src[i]!;
      if (c === '"' || c === "'" || c === "`") { i = endOfString(src, i); continue; }
      if (c === "(") depth += 1;
      else if (c === ")") { depth -= 1; if (depth === 0) break; }
    }
    out.push(src.slice(at, i + 1));
  }
  return out;
}

/** Every prose string the client-facing regions and branches of app.ts hold,
    unique and sorted. This is the corpus the English baseline freezes and the
    i18n coverage gate reads. */
export function clientFacingStrings(src: string): string[] {
  const out = new Set<string>();
  for (const marker of CLIENT_REGIONS) {
    for (const s of literalsIn(bodyAfter(src, marker))) if (looksLikeProse(s)) out.add(s);
  }
  for (const slice of clientBranchSlices(src)) {
    for (const s of literalsIn(slice)) if (looksLikeProse(s)) out.add(s);
  }
  return [...out].sort();
}
