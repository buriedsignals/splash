import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { valueSaid } from "../craft/_shared/gesture-core.mjs";

// sealed-cm-map-2024 (12B, 2026-11-23): "undefined is not one of the class limits … set breaks to include undefined",
// three times. A refusal says a missing value is missing; it never prints the raw field.
describe("a gesture's value in a refusal", () => {
  it("should say a missing value is missing", () => {
    expect(valueSaid(undefined)).toBe("the missing value");
  });

  it("should say an empty value is missing", () => {
    expect(valueSaid("")).toBe("the missing value");
  });

  it("should print a given value as it was given", () => {
    expect(valueSaid(94)).toBe("94");
  });

  it("should leave no refusal in a gesture kit printing a raw g.value", () => {
    const dir = join(import.meta.dirname, "..", "craft", "_shared");
    const raw = readdirSync(dir)
      .filter((f) => /^gesture-.*\.mjs$/.test(f))
      .flatMap((f) => readFileSync(join(dir, f), "utf8").split("\n").filter((l) => /GestureRefusal\(/.test(l) && /\$\{g\.value\}/.test(l)).map((l) => `${f}: ${l.trim().slice(0, 80)}`));
    expect(raw).toEqual([]);
  });
});
