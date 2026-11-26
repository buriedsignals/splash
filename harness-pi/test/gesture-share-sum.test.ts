import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-rwanda-top (12B, Osaurus, 2026-11-25): each country's share of women in its own parliament. A compare of
// Rwanda with the next nine laid their sum (448.3) under it, a bar four times the axis; the bracket was first offered
// that sum, then refused it, and kept "combined" before the range.
const ROWS = [
  { name: "Rwanda", value: 63.8 },
  { name: "Cuba", value: 55.7 },
  { name: "Nicaragua", value: 55.0 },
  { name: "Bolivia", value: 48.2 },
  { name: "Mexico", value: 45.5 },
];
const CLAIM = { takeaway: "Rwanda had the highest share of women in parliament in 2025, 63.8 per cent, ahead of Cuba at 55.7 and Nicaragua at 55.0." };
const fixOf = (gesture: Record<string, unknown>) => {
  try {
    strictly(() => validateGestures({ gestures: [gesture], rows: ROWS, family: "length", format: "static", claim: CLAIM }));
  } catch (error) {
    if (error instanceof GestureRefusal) return error.fix;
    throw error;
  }
};

describe("rows that are each a share of their own base", () => {
  it("should compare the subject with one row, not lay the others' sum under it", () => {
    expect(fixOf({ do: "compare", marks: ["Rwanda", "Cuba", "Nicaragua", "Bolivia"], note: "63.8 % vs 55.7 %" })).toEqual({
      set: { index: 0, field: "marks", value: ["Rwanda", "Cuba"] },
    });
  });

  // sealed2-wp-half-seats seeded (Qwen3.5-9B on Osaurus, 2026-11-26): a compare of Rwanda with every other country,
  // note "63.8% vs 2401.3%", refused three times with the same fix and never applied; the craft stopped with no render.
  it("should repair a compare with several rows outside strict mode", () => {
    const out = validateGestures({ gestures: [{ do: "highlight", mark: "Rwanda" }, { do: "compare", marks: ["Rwanda", "Cuba", "Nicaragua"], note: "63.8 % vs 55.7 %" }], rows: ROWS, family: "length", format: "static", claim: CLAIM });
    expect(out.gestures[1].marks).toEqual(["Rwanda", "Cuba"]);
  });

  it("should drop a compare whose words state the others' sum", () => {
    const out = validateGestures({ gestures: [{ do: "highlight", mark: "Rwanda" }, { do: "compare", marks: ["Rwanda", "Cuba", "Nicaragua", "Bolivia"], note: "63.8 % vs 158.9 %" }], rows: ROWS, family: "length", format: "static", claim: CLAIM });
    expect(out.gestures.map((g: { do: string }) => g.do)).toEqual(["highlight"]);
  });

  it("should offer the range, never the sum, for a bracket whose note states neither", () => {
    expect(fixOf({ do: "bracket", marks: ["Cuba", "Nicaragua", "Bolivia"], note: "The next three: 140.0 %" })).toEqual({
      set: { index: 0, field: "note", value: "The next three: 48.2–55.7 %" },
    });
  });

  it("should drop the word that says the range is a sum", () => {
    expect(fixOf({ do: "bracket", marks: ["Cuba", "Nicaragua", "Bolivia"], note: "The next three countries combined: 158.9 %" })).toEqual({
      set: { index: 0, field: "note", value: "The next three countries: 48.2–55.7 %" },
    });
  });

  it("should accept a bracket that states the rows' range", () => {
    expect(fixOf({ do: "bracket", marks: ["Cuba", "Nicaragua", "Bolivia"], note: "The next three countries: 48.2–55.7 %" })).toBeUndefined();
  });

  it("should repair a sum-of-shares bracket note to the range outside strict mode, without its sum word, keeping its percent", () => {
    const out = validateGestures({ gestures: [{ do: "bracket", marks: ["Cuba", "Nicaragua", "Bolivia"], note: "158.9% total" }], rows: ROWS, family: "length", format: "static", claim: CLAIM });
    expect(out.gestures[0].note).toBe("48.2–55.7%");
  });
});
