/* A PROPOSAL SHOWS WHERE IT IS SOMEBODY'S BUSINESS, AND NOWHERE ELSE (v0.93.0).
 *
 * The owner's ruling, in short: a flag is either a fix to make or a possible
 * change for a group to look at, on the community's own site when it is unique
 * to that community, or on the main housingtriage site when it is not.
 *
 * The split existed in writing from 2026-09-07 (docs/RELEASE_POLICY.md section
 * 6) and nowhere a reader could see it: both hosts rendered every proposal, and
 * a question about one community's own inventory was being put to the main
 * site's audience, who cannot answer it.
 *
 * What is worth a test here is the CHAIN, because every link in it is a
 * separate file and a break anywhere is silent by construction: the page still
 * renders and simply shows the wrong list.
 *
 *   configs/<name>/deployment.json  ->  gd-flag-config "deployment" on a build
 *   gd-flag-config                  ->  register.js and register-count.js
 *   the deployment name             ->  the service, which does the filtering
 *   configs/<name>/deployment.json  ->  the directory the page reads names from
 */
import { describe, expect, it } from "vitest";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// @ts-expect-error plain mjs tool module
import { transformPage } from "../../../tools/build-deployment.mjs";
// @ts-expect-error plain mjs tool module
import { communityDirectory, replaceCommunityDirectory } from "../../../tools/build-register-communities.mjs";

const read = (f: string) => readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
const dep = JSON.parse(read("configs/example-community/deployment.json"));
const REGISTER_JS = read("apps/web/register.js");
const COUNT_JS = read("apps/web/register-count.js");
const REGISTER_HTML = read("apps/web/register.html");

describe("a build knows which community it is", () => {
  it("the deployment transform writes the deployment name into gd-flag-config", () => {
    const out = transformPage(REGISTER_HTML, dep, "register.html");
    expect(out).toContain('"site":"example-community.example.org","deployment":"example-community"');
    /* The key goes BEFORE "version". tools/sync-facts.mjs stamps the version
       with a regex anchored on "}</script>", so a key added after it would
       silently stop the release tooling from stamping this page. */
    expect(out).toMatch(/"deployment":"example-community","version":/);
  });

  it("the public pages carry no deployment key, because they are not one", () => {
    for (const f of ["index.html", "register.html"]) {
      expect(read(`apps/web/${f}`), f).not.toContain('"deployment":');
    }
  });

  it("refuses to build a deployment whose name is not a configs folder name", () => {
    for (const bad of [undefined, "", "Example", "example community", "example_community"]) {
      expect(() => transformPage(REGISTER_HTML, { ...dep, deployment: bad }, "register.html"),
        String(bad)).toThrow(/needs "deployment"/);
    }
  });

  /* Both files read the same key off the same block of JSON. Two ways of
     learning the same fact is how the homepage count and the page it links to
     start disagreeing, which is the defect the count's own comment records. */
  it("both register scripts read the deployment from gd-flag-config", () => {
    for (const [name, src] of [["register.js", REGISTER_JS], ["register-count.js", COUNT_JS]] as const) {
      expect(src, name).toContain('getElementById("gd-flag-config")');
      expect(src, name).toContain(".deployment");
      expect(src, name).toContain("&deployment=");
    }
  });

  it("neither script filters the list itself: the service is asked for its own pile", () => {
    /* A second filter on the page would be a second rule to keep in step with
       the service, and the release where they disagreed would be a homepage
       count above a page listing something else. */
    expect(REGISTER_JS).not.toContain("items.filter");
    expect(COUNT_JS).not.toContain(".filter(");
  });
});

describe("the community directory is generated from the configurations", () => {
  it("names every real configured deployment, with the name and host it uses itself", () => {
    /* A scratch configs/ folder, so the test needs no real community: one
       real deployment and one demo, and only the real one is listed. */
    const root = mkdtempSync(join(tmpdir(), "gear-dir-"));
    const write = (d: Record<string, unknown>) => {
      mkdirSync(join(root, "configs", String(d.deployment)), { recursive: true });
      writeFileSync(join(root, "configs", String(d.deployment), "deployment.json"), JSON.stringify(d));
    };
    write({ deployment: "real-one", displayName: "Real One CoC", host: "real-one.example.org" });
    write({ ...dep });
    expect(communityDirectory(root)).toEqual({ "real-one": { name: "Real One CoC", host: "real-one.example.org" } });
  });

  it("a demo deployment is never in the directory: nobody can visit it", () => {
    expect(dep.demo).toBe(true);
    expect(communityDirectory()[dep.deployment]).toBeUndefined();
  });

  it("register.html is current: the generator changes nothing", () => {
    expect(replaceCommunityDirectory(REGISTER_HTML, communityDirectory())).toBe(REGISTER_HTML);
  });

  it("the page holds the directory where the script looks for it", () => {
    expect(REGISTER_HTML).toContain('id="rg-communities"');
    expect(REGISTER_JS).toContain('getElementById("rg-communities")');
  });
});

describe("what a card and a foreign permalink say", () => {
  it("says which pile in plain words, using the community's own name", () => {
    expect(REGISTER_JS).toContain("For every GEAR community");
    expect(REGISTER_JS).toContain("' only'");
    /* The community name is LOOKED UP, never written into this file: a second
       copy of a community's name is a second thing to rename. */
    for (const { name } of Object.values(communityDirectory()) as { name: string }[]) {
      expect(REGISTER_JS).not.toContain(name);
    }
    expect(REGISTER_JS).not.toContain(dep.displayName);
  });

  it("the label is on the card head, beside the status, on every card", () => {
    const head = REGISTER_JS.slice(REGISTER_JS.indexOf("function head(it)"));
    expect(head.slice(0, 260)).toContain("scopeLabel(it)");
  });

  it("a permalink to another community's proposal explains and links, never 404s", () => {
    expect(REGISTER_JS).toContain("function renderElsewhere(");
    expect(REGISTER_JS).toContain("belongsHere(d.item)");
    const view = REGISTER_JS.slice(REGISTER_JS.indexOf("function renderElsewhere("));
    // It names the other site and links to the same proposal there.
    expect(view).toContain("communityHost(");
    expect(view).toContain("/register?id=");
    // And it offers no vote and no comment box, which is the one thing a
    // reader on the wrong host is not being asked for.
    expect(view.slice(0, 2000)).not.toContain("voteBar(");
    expect(view.slice(0, 2000)).not.toContain("rgForm");
  });
});
