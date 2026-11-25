import { describe, expect, it } from "bun:test";
import {
  GestureRefusal,
  strictly,
  validateGestures,
} from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "Hong Kong", value: 0.705 },
  { name: "South Korea", value: 0.721 },
  { name: "Saint Barthelemy", value: 0.801 },
  { name: "Taiwan", value: 0.865 },
];
const CLAIM = {
  takeaway: "Macao had the lowest fertility rate in the data.",
  unit: "children per woman",
};
const check = (note: string) =>
  validateGestures({
    gestures: [{ do: "compare", marks: ["Macao", "Saint Barthelemy"], note }],
    rows: ROWS,
    family: "length",
    format: "static",
    claim: CLAIM,
  });
const refusalOf = (note: string): GestureRefusal | undefined => {
  try {
    strictly(() => check(note));
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a compare's words name the row it lays under its subject", () => {
  it("should refuse vs. 0.80 with a fix that names Saint Barthelemy", () => {
    expect(refusalOf("vs. 0.80")?.fix).toEqual({
      set: { index: 0, field: "note", value: "vs. 0.80 (Saint Barthelemy)" },
    });
  });

  it("should apply the naming itself outside strict mode", () => {
    expect(check("vs. 0.80").gestures[0].note).toBe(
      "vs. 0.80 (Saint Barthelemy)",
    );
  });

  it("should accept a note that already names the compared row", () => {
    expect(refusalOf("0.66 vs. 0.80 in Saint Barthelemy")).toBeUndefined();
  });
});
