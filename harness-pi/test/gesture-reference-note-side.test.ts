import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map seeded run 16 (Qwen3.5-9B on Osaurus, 2026-11-26): "Above 15 %: Cyprus and Hungary at or below
// this level" beside a line at 15 shipped, though Hungary holds 15.6.
const ROWS = [
  { name: "Iceland", value: 46 },
  { name: "Finland", value: 45.5 },
  { name: "France", value: 37 },
  { name: "Italy", value: 32 },
  { name: "Hungary", value: 15.6 },
  { name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament and 45.5 per cent in Finland's, against 14.7 per cent in Cyprus and 15.6 per cent in Hungary." };
const ruled = (note: string) =>
  validateGestures({
    gestures: [{ do: "highlight", mark: "Iceland", note: "Iceland, 46" }, { do: "reference", value: 15, note }],
    rows: ROWS,
    family: "length",
    format: "static",
    claim,
  });

describe("a reference note that places named rows", () => {
  it("should refuse a row placed on the wrong side of the line", () => {
    expect(() => strictly(() => ruled("Above 15: Cyprus and Hungary at or below this level"))).toThrow(/Hungary \(15\.6\) at or below the line at 15/);
  });

  it("should accept rows each on the side the note says", () => {
    expect(() => strictly(() => ruled("Cyprus below 15, Hungary above it"))).not.toThrow();
  });

  it("should repair the note to the rows that hold outside strict mode", () => {
    expect(ruled("Above 15: Cyprus and Hungary at or below this level").gestures[1].note).toBe("Cyprus at or below 15");
  });
});
