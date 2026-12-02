/* ---------------------------------------------------------------------------
   WORDS A COMMUNITY DOES NOT USE, KEPT OUT OF ITS HELP TEXT (v0.98.1,
   register item 17, scoped to one pilot community).

   v0.98.0 took the safe haven ANSWER off the pilot community's screen. The help text
   kept explaining what a safe haven is and saying that one counts, about
   twenty-seven times on the questions page alone, so the owner's ruling ("take
   that out of their assessment") was half done. `hiddenTerms` in a
   deployment's local-config.json names the term; apps/web/src/hideable-terms.json
   holds every form of it in English and Spanish; this file drops, at render
   time, every SENTENCE that contains one.

   The rules, all of them here and nowhere else, because the question screen
   (apps/web/src/app.ts) and the questions page (and /revision until v0.105.0)
   (tools/build-deployment.mjs) must drop exactly the same sentences:

     - Whole sentences only, never part of one. A block is split into lines on
       "\n" (Easy Read is one idea to a line), and each line into sentences
       after ". ", "? " or "! ". The spacing between the sentences that stay is
       the spacing the instrument wrote.
     - A list written with "; " (the Easy Read boundary list on /questions) is
       split on "; " and only the clause that names the term goes. A heading
       before ": " stays with whatever clause comes first.
     - A continuation sentence from the table goes only when the sentence
       directly before it went.
     - A block left with nothing in it is reported as empty, and the caller
       draws no box at all.

   The instrument is never edited and the public build passes no terms, so
   every function here returns its input unchanged there.
--------------------------------------------------------------------------- */

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Resolve configured terms against the table. Throws on a term the table
    does not have, which is how a typo in a configuration is caught.
    Returns { terms, forms, continuations, matcher } (matcher null when none). */
export function resolveHiddenTerms(configured, table) {
  const terms = configured ?? [];
  if (!Array.isArray(terms)) throw new Error("hiddenTerms must be an array of terms");
  const forms = [];
  const continuations = [];
  for (const term of terms) {
    const row = table?.[term];
    if (!row) {
      throw new Error(`hiddenTerms names "${term}", which apps/web/src/hideable-terms.json does not have. ` +
        `Terms it knows: ${Object.keys(table ?? {}).join(", ") || "none"}.`);
    }
    for (const list of Object.values(row.forms ?? {})) forms.push(...list);
    for (const list of Object.values(row.continuations ?? {})) continuations.push(...list);
  }
  /* Longest form first, so "safe havens" is matched whole before "safe haven".
     Letters on either side end a match, so a form is never found inside a
     longer word. Every language's forms apply to every text, because the
     Spanish help carries the English term in brackets: "refugio seguro (safe
     haven)". */
  const sorted = [...new Set(forms)].sort((a, b) => b.length - a.length);
  const matcher = sorted.length
    ? new RegExp(`(?<![\\p{L}])(?:${sorted.map(escRe).join("|")})(?![\\p{L}])`, "iu")
    : null;
  return { terms: [...terms], forms: sorted, continuations: [...new Set(continuations)], matcher };
}

/** Split one line into sentences, each with the whitespace that followed it. */
function sentences(line) {
  const out = [];
  const re = /[.?!]+[”"’)]*(\s+)(?=\S)/g;
  let from = 0;
  let m;
  while ((m = re.exec(line)) !== null) {
    const end = m.index + m[0].length - m[1].length;
    out.push({ text: line.slice(from, end), sep: m[1] });
    from = m.index + m[0].length;
  }
  out.push({ text: line.slice(from), sep: "" });
  return out;
}

/** A "; " list: drop only the clauses that name a term. Returns the sentence
    rebuilt, or "" when every clause went, and how many clauses were dropped. */
function filterClauses(sentence, matcher) {
  const tail = (sentence.match(/[.?!]+[”"’)]*$/) || [""])[0];
  const body = sentence.slice(0, sentence.length - tail.length);
  const clauses = body.split("; ");
  let head = "";
  const colon = clauses[0].indexOf(": ");
  if (colon >= 0) {
    head = clauses[0].slice(0, colon + 2);
    clauses[0] = clauses[0].slice(colon + 2);
    if (matcher.test(head)) return { text: "", dropped: 1 };
  }
  const kept = clauses.filter((c) => !matcher.test(c));
  const dropped = clauses.length - kept.length;
  if (kept.length === 0) return { text: "", dropped: 1 };
  return { text: head + kept.join("; ") + tail, dropped };
}

/** Drop every sentence of `text` that names a hidden term.
    Returns { text, dropped } where text may be "" (draw nothing). */
export function dropHiddenSentences(text, resolved) {
  if (typeof text !== "string" || !resolved?.matcher || !resolved.matcher.test(text)) {
    return { text, dropped: 0 };
  }
  const { matcher, continuations } = resolved;
  let dropped = 0;
  let previousDropped = false;
  const lines = [];
  for (const line of text.split("\n")) {
    const kept = [];
    for (const s of sentences(line)) {
      const bare = s.text.trim();
      if (bare === "") continue;
      let keep = s.text;
      if (matcher.test(s.text)) {
        if (s.text.includes("; ")) {
          const r = filterClauses(s.text, matcher);
          dropped += r.dropped;
          keep = r.text;
        } else {
          dropped += 1;
          keep = "";
        }
      } else if (previousDropped && continuations.includes(bare)) {
        dropped += 1;
        keep = "";
      }
      previousDropped = keep === "";
      if (keep !== "") kept.push({ text: keep, sep: s.sep });
    }
    if (kept.length === 0) continue;
    lines.push(kept.map((k, i) => (i < kept.length - 1 ? k.text + (k.sep || " ") : k.text)).join(""));
  }
  return { text: lines.join("\n"), dropped };
}

/** The same rule over a fragment of generated HTML whose lines are "<br>"
    (the questions page). Escaped text is matched as written: no form contains
    a character the escaping changes. */
export function dropHiddenSentencesHtml(inner, resolved) {
  const r = dropHiddenSentences(inner.split("<br>").join("\n"), resolved);
  return { text: r.text.split("\n").join("<br>"), dropped: r.dropped };
}
