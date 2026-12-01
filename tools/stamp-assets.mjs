// Version-stamp local CSS and JS links (2026-08-05).
//
// heat serves hand-written static HTML with plain asset names, so nothing is
// content-addressed and a browser or the edge can keep an old copy after a
// deploy. That produced three separate "bugs" in one session, none of which
// were bugs:
//   - the register callout icon rendered 1040x1040 on the homepage (new HTML,
//     old CSS, so nothing constrained a bare <svg>)
//   - the assessment block lost its styling entirely (same cause)
//   - assessments stayed collapsed and the columns kept their old headings
//     after being changed (new HTML, old register.js)
//
// Appending ?v=<hash of the file> makes the URL change whenever the file
// does, so a stale copy cannot be reused. It started as CSS-only, which is
// exactly why the third one still got through.
//
// Run before the site is deployed (npm run gate runs it).
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const web = "apps/web";
const hashes = new Map();
function hashOf(name) {
  if (hashes.has(name)) return hashes.get(name);
  const p = join(web, name);
  const h = existsSync(p)
    ? createHash("md5").update(readFileSync(p)).digest("hex").slice(0, 8)
    : null;
  hashes.set(name, h);
  return h;
}

// href="/x.css" and src="/x.js", with or without an existing ?v=
const RE = /(href|src)="\/([A-Za-z0-9_.-]+\.(?:css|js))(\?v=[a-f0-9]+)?"/g;

let touched = 0;
const stamped = new Set();
for (const f of readdirSync(web).filter((n) => n.endsWith(".html"))) {
  const p = join(web, f);
  const before = readFileSync(p, "utf8");
  const after = before.replace(RE, (m, attr, name) => {
    /* services.js is NOT stamped (v0.102.0). It is the one file a copy of
       GEAR swaps to name its own outside services, and a stamp would put a
       hash of the owner's values into every page of every copy. It is small,
       it is served with must-revalidate like every script (_headers), and a
       page asks for it by one fixed address. */
    if (name === "services.js") return m.replace(/\?v=[a-f0-9]+/, "");
    const h = hashOf(name);
    if (!h) return m;                    // not a local file we ship; leave it
    stamped.add(name);
    return attr + '="/' + name + "?v=" + h + '"';
  });
  if (after !== before) { writeFileSync(p, after); touched++; }
}
console.log(
  "stamp-assets: " + stamped.size + " asset(s) stamped across " + touched + " page(s)\n  " +
  [...stamped].sort().map((n) => n + "=" + hashOf(n)).join("\n  ")
);
