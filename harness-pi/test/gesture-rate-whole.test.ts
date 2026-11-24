import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-fr-korea-lowest run g (12B, Osaurus, 2026-11-24): a compare of South Korea's fertility rate with of: "whole"
// drew a bar for the sum of ten countries' rates, which measures nothing, and stretched the scale until every real bar
// was a sliver. "children per woman" and "fertility rates" were not read as a rate.
const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.717 },
  { name: "South Korea", value: 0.72 },
  { name: "Taiwan", value: 0.87 },
];
const CLAIM = {
  takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, all under 0.75 children per woman.",
  unit: "children per woman",
};
const refusal = (gestures: object[]): GestureRefusal | undefined => {
  try {
    strictly(() => validateGestures({ gestures, rows: ROWS, family: "length", format: "static", claim: CLAIM }));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a whole over a rate", () => {
  it("should refuse of whole when the measure is a rate per woman", () => {
    expect(refusal([{ do: "compare", mark: "South Korea", of: "whole" }])?.message).toMatch(/rate.*marks: \["South Korea", "/);
  });
  it("should offer a second row, never the whole, when a rate's compare names one row", () => {
    expect(refusal([{ do: "compare", mark: "South Korea" }])?.message).not.toContain('of: "whole"');
  });
  it("should accept a compare of two rows of the rate", () => {
    expect(refusal([{ do: "compare", marks: ["South Korea", "Macao"] }])).toBeUndefined();
  });
});
