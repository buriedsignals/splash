import { describe, expect, it } from "bun:test";
import { figureWithUnit } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): format printed "40.5 %" and the unit read
// "% of seats held by women", so every place's detail said "United Kingdom · 40.5 % % of seats held by women".
describe("a place's figure and the unit after it", () => {
  it("should state the per cent sign once", () => {
    expect(figureWithUnit("40.5 %", "% of seats held by women")).toBe("40.5 % of seats held by women");
  });

  it("should keep a unit the figure does not end with", () => {
    expect(figureWithUnit("36.1", "Ukrainians per 1,000 inhabitants")).toBe("36.1 Ukrainians per 1,000 inhabitants");
  });

  it("should leave a figure alone with no unit", () => {
    expect(figureWithUnit("1.2", "")).toBe("1.2");
  });
});
