/* ---------------------------------------------------------------------------
   READ AND WRITE apps/web/services.js FROM NODE (v0.102.0).

   apps/web/services.js is the one file that names this copy's outside
   services (feedback, counters, register, error reporting and the rest). The
   browser reads it as window.GEAR_SERVICES; the build tools and the browser
   gates read it through this module, so no tool carries a second copy of an
   address. Values are plain double-quoted strings, one key per line, and
   this parser refuses anything else rather than guess.
--------------------------------------------------------------------------- */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SERVICES_FILE = join(ROOT, "apps", "web", "services.js");

/** The keys a services file must carry, in order. */
export const SERVICE_KEYS = [
  "feedback", "counter", "visits", "speed", "register", "spanishReview",
  "errorReporting", "analytics", "pilotMeeting",
];

const LINE = /^(\s*)([A-Za-z]+): "([^"\\]*)"(,?)\s*$/;

function objectBody(src) {
  const start = src.indexOf("window.GEAR_SERVICES = {");
  if (start < 0) throw new Error("services.js: no `window.GEAR_SERVICES = {` found");
  const open = src.indexOf("{", start);
  const close = src.indexOf("};", open);
  if (close < 0) throw new Error("services.js: the services object is not closed with `};`");
  return { open, close };
}

/** Parse a services.js source into { key: value }. Throws on any key that is
    missing, unknown, duplicated or not a plain string. */
export function parseServices(src) {
  const { open, close } = objectBody(src);
  const out = {};
  for (const raw of src.slice(open + 1, close).split("\n")) {
    if (raw.trim() === "") continue;
    const m = LINE.exec(raw);
    if (!m) throw new Error(`services.js: cannot read the line ${JSON.stringify(raw.trim())}`);
    const [, , key, value] = m;
    if (!SERVICE_KEYS.includes(key)) throw new Error(`services.js: unknown key "${key}"`);
    if (key in out) throw new Error(`services.js: "${key}" is named twice`);
    out[key] = value;
  }
  for (const k of SERVICE_KEYS) {
    if (!(k in out)) throw new Error(`services.js: "${k}" is missing (an empty string switches it off)`);
  }
  return out;
}

export function readServices(file = SERVICES_FILE) {
  return parseServices(readFileSync(file, "utf8"));
}

/** The same source with some values replaced. Every comment and the code
    around the object are kept byte for byte. */
export function withServices(src, values) {
  parseServices(src);
  const { open, close } = objectBody(src);
  const body = src.slice(open + 1, close).split("\n").map((raw) => {
    const m = LINE.exec(raw);
    if (!m || !(m[2] in values)) return raw;
    return `${m[1]}${m[2]}: ${JSON.stringify(String(values[m[2]]))}${m[4]}`;
  }).join("\n");
  return src.slice(0, open + 1) + body + src.slice(close);
}

/** Every value emptied: the services file a copy of GEAR starts with. */
export function emptyServices(src) {
  return withServices(src, Object.fromEntries(SERVICE_KEYS.map((k) => [k, ""])));
}
