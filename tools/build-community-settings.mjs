#!/usr/bin/env node
/**
 * Renders the "This community's settings" section on the PUBLIC governance
 * page from configs/beta-public/local-config.json.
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
const PAGE = path.join(ROOT, "apps", "web", "governance.html");
const local = JSON.parse(fs.readFileSync(path.join(ROOT, "configs", "beta-public", "local-config.json"), "utf8"));

/* The public site is not a deployment and has no deployment.json. It is not
   scenario testing either: it is a public beta anyone can open, which the beta
   badge on every page already says, and claiming a scenario-testing phase it
   is not in would be a second, quieter status for the same build. */
const PUBLIC_DEPLOYMENT = { scenarioTesting: false };

const before = fs.readFileSync(PAGE, "utf8");
const after = replaceCommunitySettings(before, local, PUBLIC_DEPLOYMENT, "apps/web/governance.html");
if (after !== before) {
  fs.writeFileSync(PAGE, after);
  console.log("build-community-settings: apps/web/governance.html updated from configs/beta-public/local-config.json");
} else {
  console.log("build-community-settings: apps/web/governance.html already current");
}
