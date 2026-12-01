// No em-dashes in anything a person reads (2026-08-05).
//
// Gaither's standing rule, stated plainly: no em-dashes in our words. The
// nuanced version of this rule (keep "genuine" dashes in parentheticals and
// title separators) was tried and failed, because every session drew the line
// somewhere different and they crept back in. Absolute is enforceable.
//
// Scope is the SERVED HTML plus the copy that JavaScript writes into it. A
// code comment is not user-facing copy, and gating on comments would train
// people to work around the check instead of fixing the page, so comments are
// stripped before the scripts are read rather than exempting the files.
//
// The second pass was added 2026-08-07: three em-dashes were living on the
// register page in register.js and register-count.js, invisible to an
// HTML-only gate because that page builds itself at runtime. A rule that stops
// at the file extension is not the rule Gaither stated.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const web = "apps/web";
const bad = [];
// Also the ESCAPED forms, because the assessment page ships as a minified
// bundle where an em-dash is written \\u2014. The bundle was one commit stale
// on 2026-08-07 and still served two of them after the source was cleaned,
// which no gate could see.
const DASH = /\u2014|&mdash;|&#8212;|&#x2014;|\\u2014|\\x2014/i;
const hit = (f, i, line) => {
  const at = line.search(DASH);
  bad.push(`${f}:${i + 1}  ...${line.slice(Math.max(0, at - 45), at + 45).trim()}...`);
};

for (const f of readdirSync(web).filter((n) => n.endsWith(".html"))) {
  const text = readFileSync(join(web, f), "utf8");
  text.split("\n").forEach((line, i) => {
    if (DASH.test(line)) hit(f, i, line);
  });
}

// Scripts that render copy. Block comments are blanked (line-for-line, so
// reported line numbers stay true) and whole-line // comments are skipped;
// what is left is code, and an em-dash in code is in a string a person reads.
const scripts = [
  ...readdirSync(web).filter((n) => n.endsWith(".js")).map((n) => [n, join(web, n)]),
  ["src/app.ts", join(web, "src", "app.ts")],
  ["src/i18n.ts", join(web, "src", "i18n.ts")],
];
for (const [label, path] of scripts) {
  const text = readFileSync(path, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  text.split("\n").forEach((line, i) => {
    if (/^\s*\/\//.test(line)) return;
    if (DASH.test(line)) hit(label, i, line);
  });
}
/* TRANSLATIONS (IR-15). The rule is Gaither's, not English's: no em-dashes in
   anything a person reads, in any language. Spanish punctuation has its own
   conventions for the job (the colon, the comma, and the parenthesis), and a
   machine translation of an English sentence is one of the likeliest places
   for one to arrive, because that is what the model was trained on. These are
   DATA files rather than scripts, so they are read whole: every string in them
   is copy by definition. */
const translations = [
  ["instruments/core/0.1.0-pilot/core.es.json", "instruments/core/0.1.0-pilot/core.es.json"],
  ["apps/web/src/ui.es.json", join(web, "src", "ui.es.json")],
];
for (const [label, path] of translations) {
  readFileSync(path, "utf8").split("\n").forEach((line, i) => {
    if (DASH.test(line)) hit(label, i, line);
  });
}

if (bad.length) {
  console.error("EM-DASH CHECK FAILED: " + bad.length + " in user-facing copy.");
  console.error("Use a comma, colon, period, or parentheses. For title separators use ' · '.");
  for (const b of bad) console.error("  " + b);
  process.exit(1);
}
console.log("em-dash check passed: 0 in " +
  readdirSync(web).filter((n) => n.endsWith(".html")).length + " served pages, " +
  scripts.length + " scripts and " + translations.length + " translation files");
