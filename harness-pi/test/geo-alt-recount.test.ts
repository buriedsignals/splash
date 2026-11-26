import { describe, expect, it } from "bun:test";
import { assertAltsDrawn, recountAlt } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): the alt said "across 166 European countries", the count of
// every place data.json reports in 2025, over a plate that draws 50 of them; refused until the craft's cap ran out.
describe("an alt that counts the places before the map left some out", () => {
  it("should count the places the map draws", () => {
    expect(recountAlt("Women's share of seats in 2025, across 166 European countries.", 166, 50)).toBe("Women's share of seats in 2025, across 50 European countries.");
  });

  it("should leave a count the beat did not make from its rows", () => {
    expect(recountAlt("Seven of 50 countries pass 40 per cent.", 166, 50)).toBe("Seven of 50 countries pass 40 per cent.");
  });

  it("should leave a figure inside a longer number", () => {
    expect(recountAlt("1660 seats in 2025", 166, 50)).toBe("1660 seats in 2025");
  });
});

describe("the alt the render checks", () => {
  const values = Array.from({ length: 50 }, (_, k) => 14.7 + k * 0.6);
  it("should pass, recounted, an alt that counted the places the map left out", () => {
    expect(assertAltsDrawn("Women's share of seats in 2025, across 166 European countries.", [...values, 50], "places", values, true, undefined, 166)).toBe(
      "Women's share of seats in 2025, across 50 European countries.",
    );
  });
});
