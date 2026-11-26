import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-half-seats (Qwen3.5-9B on Osaurus, 2026-11-26): a filter on all 165 countries, noted "6 of 165
// countries", kept every row; the scrolly draws every row a gesture names, so 165 bars and their names piled up.
const ROWS = Array.from({ length: 20 }, (_, i) => ({ name: `Country ${String.fromCharCode(65 + i)}`, value: 60 - i * 2.5 }));
const ALL = ROWS.map((r) => r.name);
const claim = { takeaway: "Country A, Country B and Country C had women in at least half the seats of their parliament in 2025." };
const filtered = (note?: string) =>
  validateGestures({
    gestures: [{ do: "highlight", mark: ALL[0], card: "The highest." }, { do: "filter", marks: ALL, ...(note ? { note } : {}), card: "Few reach half." }],
    rows: ROWS,
    family: "length",
    format: "scrolly",
    claim,
  });

describe("a filter that keeps every row", () => {
  it("should refuse it in a measurement", () => {
    expect(() => strictly(() => filtered("3 of 20 countries"))).toThrow(/keeps every row/);
  });

  it("should keep the count its note states", () => {
    expect(filtered("3 of 20 countries").gestures[1].marks).toEqual(ALL.slice(0, 3));
  });

  it("should drop it when no count says which rows it keeps", () => {
    expect(filtered().gestures.map((g: { do: string }) => g.do)).toEqual(["highlight"]);
  });
});
