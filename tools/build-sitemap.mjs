#!/usr/bin/env node
/* ---------------------------------------------------------------------------
   THE SITEMAP IS GENERATED (v0.91.0).

   apps/web/sitemap.xml was ten hand-typed URLs. A page added to this site was
   in the sitemap only if somebody remembered, and "somebody remembered" is
   the mechanism that lost the pilot deployment its register votes and its
   whole performance history in the same week. A missing sitemap entry is the
   quietest failure of the lot: the page is live, it is linked, it simply is
   not offered to a crawler, and nothing anywhere says so.

   So the list comes from the directory (tools/served-pages.mjs), noindex is
   read out of each page's own head rather than assumed, and the file is
   written on every gate run. Change the pages; the sitemap follows.

   THE HOST. This writes the canonical site. tools/build-deployment.mjs
   rewrites it to the deployment's own host when it copies the bundle, for the
   same reason it rewrites the canonical link: a deployment whose sitemap and
   whose robots.txt both name a DIFFERENT site is a deployment that has told
   every crawler to go and read somebody else.

   Runs in `npm run gate` before stamp-assets.
--------------------------------------------------------------------------- */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WEB, publicPages, servedPages, isNoindex } from "./served-pages.mjs";

export const CANONICAL_HOST = "https://housingtriage.org";

const pages = publicPages();
const body = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  // Extensionless, as every page's canonical link is (2026-09-23). Pages
  // answers /evidence.html with a redirect to /evidence, so a sitemap of .html
  // names offered crawlers eight redirects out of nine URLs.
  ...pages.map((f) =>
    `  <url><loc>${CANONICAL_HOST}/${f === "index.html" ? "" : f.replace(/\.html$/, "")}</loc></url>`),
  "</urlset>",
  "",
].join("\n");

const out = join(WEB, "sitemap.xml");
const before = readFileSync(out, "utf8");
if (before !== body) writeFileSync(out, body);

const omitted = servedPages().filter((f) => !pages.includes(f));
console.log(
  `build-sitemap: ${pages.length} public page(s)${before === body ? "" : " (updated)"}; ` +
  `${omitted.length} omitted (${omitted.map((f) => f + (isNoindex(f) ? " noindex" : " standalone")).join(", ")})`);
