import { describe, expect, it } from "bun:test";
import { GestureRefusal, validateGestures } from "../craft/_shared/gesture-core.mjs";

const ROWS = [
  { name: "Macao", value: 0.662 },
  { name: "South Korea", value: 0.721 },
  { name: "Hong Kong", value: 0.75 },
];
const CLAIM = { takeaway: "In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data." };
// sealed2-fr-korea-lowest video (12B, Osaurus, 2026-11-24): `mark: subjects[0].name` where subjects held names, not
// rows, so mark was undefined. "give mark" read as already done, and the model re-sent the same line three times.
const refusal = (gestures: object[]): GestureRefusal | undefined => {
  try {
    validateGestures({ gestures, rows: ROWS, family: "length", format: "video", claim: CLAIM });
  } catch (error) {
    if (error instanceof GestureRefusal) return error;
    throw error;
  }
};

describe("a mark written but undefined", () => {
  it("should say the mark came out undefined when the key is present", () => {
    expect(refusal([{ do: "highlight", mark: undefined }])?.message).toContain("undefined");
  });

  it("should keep asking for a mark when the key is absent", () => {
    expect(refusal([{ do: "highlight" }])?.message).toContain("give mark");
  });
});
