/**
 * Deterministic canonical JSON: sorted object keys, no undefined, no NaN/Infinity,
 * no functions. Identical logical payloads produce byte-identical strings.
 * Envelope metadata (issuedAt, nonce, signature) must never enter the canonicalized payload.
 */

export class CanonicalizationError extends Error {}

export function canonicalize(value: unknown): string {
  return serialize(value, "$");
}

function serialize(value: unknown, path: string): string {
  if (value === null) return "null";
  const t = typeof value;
  if (t === "string") return JSON.stringify(value);
  if (t === "boolean") return value ? "true" : "false";
  if (t === "number") {
    if (!Number.isFinite(value as number)) {
      throw new CanonicalizationError(`non-finite number at ${path}`);
    }
    return JSON.stringify(value);
  }
  if (t === "undefined") throw new CanonicalizationError(`undefined at ${path}`);
  if (t === "function" || t === "symbol" || t === "bigint") {
    throw new CanonicalizationError(`unserializable ${t} at ${path}`);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v, i) => serialize(v, `${path}[${i}]`)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const body = keys.map((k) => `${JSON.stringify(k)}:${serialize(obj[k], `${path}.${k}`)}`);
  return `{${body.join(",")}}`;
}
