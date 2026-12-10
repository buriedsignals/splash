// sealed6-syria-refugees-flow rerun (Qwen3.5-9B, 2026-12-10): the beat's percent() already printed "48.3 %" and the
// card wrote `${percent(r.first.share)} %`, so the delivered scrolly read "48.3 % %" and "62.0 % %".
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unitTwice } from "../craft/_shared/unit-twice.mjs";

describe("a unit printed twice after a figure", () => {
  it("should be found", () => {
    expect(unitTwice("Türkiye: 2,347,756 people, 48.3 % %.")?.printed).toBe("48.3 % %");
  });
  it("should be found for a word unit", () => {
    expect(unitTwice("spadła o 43,2 TWh TWh")?.unit).toBe("TWh");
  });
  it("should not be found when the unit is printed once", () => {
    expect(unitTwice("Türkiye: 48.3 %, then 62.0 % together")).toBeUndefined();
  });
  it("should be checked by the scrolly map cards' figure check", () => {
    expect(readFileSync(join(import.meta.dirname, "../craft/_shared/scrolly-map.mjs"), "utf8")).toMatch(/const twice = unitTwice\(plain\(text\)\);\n\s*if \(twice\)\n\s*throw/);
  });
});
