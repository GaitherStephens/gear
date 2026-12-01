#!/usr/bin/env node
/**
 * THE COMMUNITY DIRECTORY THE REGISTER PAGE READS (v0.93.0).
 *
 * Every proposal in the register now carries a scope: `network`, meaning a
 * change to GEAR itself that every community sees, or `community:<name>`,
 * meaning a change to how GEAR is configured for one community, which belongs
 * on that community's site and nowhere else (docs/RELEASE_POLICY.md section 6).
 *
 * `community:<name>` is a key, not a sentence. The page has two jobs that
 * need it turned back into something a person can read:
 *
 *   1. Say on the card which pile a proposal is in, in plain words, using the
 *      community's own name for itself rather than a folder name.
 *   2. Answer a permalink to a proposal that is not this host's business. A
 *      link somebody sent somebody else must never dead-end on "not found":
 *      the page says which site the proposal belongs to and links there.
 *
 * Both need a map from the key to a display name and a host, and both facts
 * are already written down exactly once, in configs/<name>/deployment.json.
 * So this renders that map into register.html between its own markers, the
 * same arrangement tools/build-community-settings.mjs uses for the governance
 * page and for the same reason: a page that disagrees with the configuration
 * it describes is the failure the whole split exists to prevent, and a
 * hand-kept copy of a list is how that starts.
 *
 * It reads the deployments the same way any release tool should derive them
 * (every configs/<name>/deployment.json that is not a demo), so they cannot
 * disagree about what a deployment is. Runs in `npm run gate`; a new deployment that nobody
 * re-rendered fails the build rather than shipping a register that cannot
 * name it.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE = path.join(ROOT, "apps", "web", "register.html");
const START = "<!-- register-communities:start -->";
const END = "<!-- register-communities:end -->";

/** Every configured deployment, keyed by its configs/ folder name. */
export function communityDirectory(root = ROOT) {
  const out = {};
  const configs = path.join(root, "configs");
  for (const name of fs.readdirSync(configs).sort()) {
    const file = path.join(configs, name, "deployment.json");
    if (!fs.existsSync(file)) continue;
    const dep = JSON.parse(fs.readFileSync(file, "utf8"));
    /* A demo deployment is not a community anybody can visit (v0.102.0). */
    if (dep.demo === true) continue;
    /* The same three fields the register needs, checked here rather than
       trusted: a directory entry with no host produces a link to nowhere and
       a directory entry under the wrong key matches no proposal. */
    if (dep.deployment !== name) {
      throw new Error(
        `build-register-communities: configs/${name}/deployment.json says ` +
        `"deployment": ${JSON.stringify(dep.deployment)}. It has to be the folder name, ` +
        "because that is the name a proposal's scope is written with."
      );
    }
    if (!dep.displayName || !dep.host) {
      throw new Error(`build-register-communities: configs/${name}/deployment.json needs displayName and host`);
    }
    out[name] = { name: dep.displayName, host: dep.host };
  }
  return out;
}

/** The marked block, as HTML. */
export function renderCommunityDirectory(dir) {
  return [
    START,
    '    <script id="rg-communities" type="application/json">' +
      JSON.stringify(dir).replace(/</g, "\\u003c") + "</script>",
    "    " + END,
  ].join("\n");
}

export function replaceCommunityDirectory(html, dir, where = "register.html") {
  const i = html.indexOf(START);
  const j = html.indexOf(END);
  if (i < 0 || j < 0 || j < i) {
    throw new Error(`build-register-communities: markers missing in ${where}`);
  }
  return html.slice(0, i) + renderCommunityDirectory(dir) + html.slice(j + END.length);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dir = communityDirectory();
  const before = fs.readFileSync(PAGE, "utf8");
  const after = replaceCommunityDirectory(before, dir);
  const names = Object.keys(dir);
  if (after !== before) {
    fs.writeFileSync(PAGE, after);
    console.log(`build-register-communities: apps/web/register.html updated (${names.length}: ${names.join(", ")})`);
  } else {
    console.log(`build-register-communities: apps/web/register.html already current (${names.length}: ${names.join(", ")})`);
  }
}
