import { describe, expect, it } from "bun:test";
import { GestureRefusal, strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): the beat read Iceland's first row, an unreported year, and
// its note printed "Iceland, null %: the highest". The repair offered "Iceland, null 46 %: the highest", keeping null.
const ROWS = [
  { name: "ISL", value: 46 },
  { name: "FIN", value: 45.5 },
  { name: "CYP", value: 14.7 },
];
const fixOf = (note: string) => {
  try {
    strictly(() => validateGestures({ gestures: [{ do: "highlight", mark: "ISL", note }], rows: ROWS, family: "length", format: "web", claim: { takeaway: "In 2025 women held 46 per cent of the seats in Iceland." } }));
  } catch (e) {
    if (e instanceof GestureRefusal) return (e as any).fix?.set?.value;
    throw e;
  }
};

describe("a note that printed a value its beat never found", () => {
  it("should put the mark's figure where null stands", () => {
    expect(fixOf("Iceland, null %: the highest")).toBe("Iceland, 46 %: the highest");
  });

  it("should put the mark's figure where undefined stands", () => {
    expect(fixOf("Iceland, undefined %: the highest")).toBe("Iceland, 46 %: the highest");
  });
});
