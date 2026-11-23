import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// gx-waterfall video, Gemma 12B repair replay (2026-11-23): { do: "reveal", mark: "ALL" } — a reveal acts on the whole
// chart; the refusal offered "2015", the closest row, and the student edited around it until it ran out of turns.
const BEAT = {
  rows: [
    { name: "2015", value: 650 },
    { name: "Charbon", value: -120 },
    { name: "2024", value: 507 },
  ],
  family: "length",
  format: "static",
  claim: { takeaway: "L'Allemagne a produit 143 TWh de moins en 2024 qu'en 2015" },
};

describe("a mark that means every row on a whole-chart gesture", () => {
  it("should drop the mark rather than refuse", () => {
    expect(() => validateGestures({ ...BEAT, gestures: [{ do: "reveal", mark: "ALL" }] })).not.toThrow();
  });

  it("should still refuse it on a gesture that needs one row", () => {
    expect(() => strictly(() => validateGestures({ ...BEAT, gestures: [{ do: "highlight", mark: "ALL" }] }))).toThrow(/not a drawn row/);
  });
});
