#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   WHICH PAGES DOES THIS SITE SERVE? Asked once, answered from the directory.

   Six files kept their own hand-typed copy of this list: coherence-check,
   build-sprite, build-sitemap's predecessor (a checked-in sitemap.xml),
   alignment-audit, and the two assurance route files. Every one of them is a
   list a NEW PAGE silently falls out of, and falling out of them is invisible
   in exactly the way the four defects of 2026-09-21 were invisible: the page
   ships, it looks fine, and the gate that would have caught its drift simply
   does not read it.

   So there is one answer and it comes from the filesystem. A page that exists
   is a page that is checked, from the moment it exists.

   THREE KINDS, because the three genuinely behave differently:

     served      every .html in apps/web. What Cloudflare Pages will serve.
     chrome      served, minus the standalone pages. These carry the shared
                 header, footer, sprite and version string, and the chrome
                 contract compares them byte for byte.
     public      chrome, minus anything whose own head says noindex. What
                 belongs in sitemap.xml.

   The standalone set is named here, with its reason, and it is the only
   hand-kept thing left in this file. 404.html carries no site header ON
   PURPOSE: Pages serves it for every unknown path, including paths served
   while the stylesheet or the sprite is failing, so it must not depend on any
   of the chrome it would otherwise be compared against.
--------------------------------------------------------------------------- */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
export const WEB = join(ROOT, "apps/web");

/** Pages that deliberately carry none of the shared chrome, and why. */
export const STANDALONE = new Map([
  ["404.html", "served for every unknown path, so it may not depend on the chrome"],
]);

/** index.html first, then alphabetical. The order is fixed rather than
 *  whatever readdir hands back, because several callers use the first entry
 *  as the chrome reference and a comparison whose reference moves between
 *  machines is not a comparison. */
export function servedPages() {
  const all = readdirSync(WEB).filter((f) => f.endsWith(".html")).sort();
  return ["index.html", ...all.filter((f) => f !== "index.html")];
}

/** Every page that carries the shared header, footer, sprite and version. */
export function chromePages() {
  return servedPages().filter((f) => !STANDALONE.has(f));
}

/** Is this page asking not to be indexed? Read from the page, never guessed:
 *  /assessment and /revision both say so in their own heads and the answer
 *  has to come from the same place a crawler reads it. */
export function isNoindex(file) {
  const html = readFileSync(join(WEB, file), "utf8");
  return /<meta\s+name="robots"[^>]*content="[^"]*noindex/i.test(html);
}

/** The pages that belong in a sitemap. */
export function publicPages() {
  return chromePages().filter((f) => !isNoindex(f));
}

/** The extensionless route Cloudflare Pages serves a page at. */
export function routeOf(file) {
  return file === "index.html" ? "/" : "/" + file.replace(/\.html$/, "");
}
