#!/usr/bin/env node
/**
 * EVERY REAL COMMUNITY DEPLOYMENT, BY NAME AND HOST (v0.105.0).
 *
 * Read from configs/<name>/deployment.json, demos left out. The page
 * generators use it to refuse any page that names a community (a community
 * is named on its own deployment only), so no community name is typed into
 * a generator. This function lived in tools/build-register-communities.mjs,
 * which rendered the register page's community directory; the register was
 * removed in v0.105.0 (D-178) and this is the part that is still needed.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
    if (dep.deployment !== name) {
      throw new Error(
        `communities: configs/${name}/deployment.json says ` +
        `"deployment": ${JSON.stringify(dep.deployment)}. It has to be the folder name.`
      );
    }
    if (!dep.displayName || !dep.host) {
      throw new Error(`communities: configs/${name}/deployment.json needs displayName and host`);
    }
    out[name] = { name: dep.displayName, host: dep.host };
  }
  return out;
}
