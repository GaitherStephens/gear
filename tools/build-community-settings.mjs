#!/usr/bin/env node
/**
 * Keeps the "This community's settings" block on the PUBLIC About page
 * EMPTY (v0.105.0, D-178). The public site configures no community, so its
 * About page carries no settings section; tools/build-deployment.mjs fills
 * the same marked block from a community's own configuration on that
 * community's build. Until v0.105.0 the public page rendered the section from
 * configs/beta-public/local-config.json and said "no CoC configured" in seven
 * rows, which a new community reading the page did not need.
 *
 * The section is generated output inside a hand-written page, marked by
 * <!-- community-settings:start --> and <!-- community-settings:end -->.
 * Never hand-edit between those markers: change the configuration, or change
 * renderCommunitySettings() in tools/build-deployment.mjs, and run this.
 *
 * It is the same function the deployment builder calls, on purpose. A settings
 * page that disagrees with the configuration it describes is the one failure
 * this whole feature exists to prevent, and two renderers would produce it
 * eventually. Public GEAR configures no community, so the section says what is
 * true of it: every intervention type is named, nobody's written standards are
 * recorded, and there is no appeals contact because there is no CoC.
 *
 * Runs in `npm run gate`, so a configuration change that nobody re-rendered
 * fails the build rather than shipping a page that lies quietly.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { replaceCommunitySettings } from "./build-deployment.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "apps", "web", "about.html");

/* The public site is not a deployment and has no deployment.json. It is not
   scenario testing either: it is a public beta anyone can open, which the beta
   badge on every page already says, and claiming a scenario-testing phase it
   is not in would be a second, quieter status for the same build. */
const PUBLIC_DEPLOYMENT = { scenarioTesting: false };

const before = fs.readFileSync(PAGE, "utf8");
const after = replaceCommunitySettings(before, null, PUBLIC_DEPLOYMENT, "apps/web/about.html");
if (after !== before) {
  fs.writeFileSync(PAGE, after);
  console.log("build-community-settings: apps/web/about.html settings block emptied (the public site configures no community)");
} else {
  console.log("build-community-settings: apps/web/about.html already current");
}
