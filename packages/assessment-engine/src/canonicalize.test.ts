import { describe, expect, it } from "vitest";
import { canonicalize, CanonicalizationError } from "./canonicalize.js";

describe("canonicalize", () => {
  it("is key-order independent", () => {
    expect(canonicalize({ b: 1, a: 2 })).toBe(canonicalize({ a: 2, b: 1 }));
    expect(canonicalize({ x: { z: 1, y: [1, 2] }, w: null })).toBe(
      canonicalize({ w: null, x: { y: [1, 2], z: 1 } })
    );
  });

  it("produces stable, sorted output", () => {
    expect(canonicalize({ b: "two", a: 1 })).toBe('{"a":1,"b":"two"}');
    expect(canonicalize([true, false, null])).toBe("[true,false,null]");
  });

  it("preserves array order (arrays are semantic, not sets)", () => {
    expect(canonicalize([1, 2])).not.toBe(canonicalize([2, 1]));
  });

  it("rejects non-finite numbers", () => {
    expect(() => canonicalize({ a: NaN })).toThrow(CanonicalizationError);
    expect(() => canonicalize({ a: Infinity })).toThrow(CanonicalizationError);
  });

  it("rejects top-level undefined and undefined in arrays", () => {
    expect(() => canonicalize(undefined)).toThrow(CanonicalizationError);
    expect(() => canonicalize([1, undefined])).toThrow(CanonicalizationError);
  });

  it("skips undefined-valued object properties (exactOptionalPropertyTypes compatibility)", () => {
    expect(canonicalize({ a: 1, b: undefined })).toBe('{"a":1}');
  });
});
