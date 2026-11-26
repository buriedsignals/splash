import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): beside a reference at 45 %, the filter on "Cyprus and
// Hungary, at the bottom" was refused as a hand-typed copy of the two rows above 45 — it is the two lowest rows, a
// set the ranking computes, three times over. The T8 case stays refused: a set the size of one side, mixed across it.
const ROWS = [
  { name: "Iceland", value: 46 },
  { name: "Finland", value: 45.5 },
  { name: "France", value: 37 },
  { name: "Italy", value: 32 },
  { name: "Hungary", value: 15.6 },
  { name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament and 45.5 per cent in Finland's, against 14.7 per cent in Cyprus and 15.6 per cent in Hungary." };
const stage = (marks: string[]) => () =>
  strictly(() =>
    validateGestures({
      gestures: [{ do: "reference", value: 45, note: "Above 45: the top tier" }, { do: "highlight", marks, note: "the pair" }],
      rows: ROWS,
      family: "length",
      format: "static",
      claim,
    }),
  );

describe("a set beside a reference line", () => {
  it("should accept the lowest rows, a set the ranking computes", () => {
    expect(stage(["Cyprus", "Hungary"])).not.toThrow();
  });

  it("should still refuse a set the size of one side that straddles the line", () => {
    expect(stage(["Iceland", "Hungary"])).toThrow(/not above 45/);
  });
});
