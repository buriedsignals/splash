import { describe, expect, it } from "bun:test";
import { strictly, validateGestures } from "../craft/_shared/gesture-core.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): the map draws Europe with its neighbours, and
// `{ do: "annotate", mark: "CYP", note: "Lowest in Europe" }` was refused — "Cyprus ranks 47 of 50 and Iran is the
// lowest" — though Cyprus is the lowest European row. A region the note names is the set the rank word is about.
const ROWS = [
  { name: "Iceland", key: "ISL", value: 46 },
  { name: "Finland", key: "FIN", value: 45.5 },
  { name: "Turkey", key: "TUR", value: 20 },
  { name: "Hungary", key: "HUN", value: 15.6 },
  { name: "Cyprus", key: "CYP", value: 14.7 },
  { name: "Iran", key: "IRN", value: 5.6 },
  { name: "Egypt", key: "EGY", value: 4 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament, against 14.7 per cent in Cyprus and 15.6 per cent in Hungary." };
const stage = (mark: string, note: string) => () =>
  strictly(() => validateGestures({ gestures: [{ do: "annotate", mark, note }], rows: ROWS, family: "length", format: "static", claim }));

describe("a rank word scoped to a region the note names", () => {
  it("should accept the lowest in Europe on Europe's lowest row", () => {
    expect(stage("Cyprus", "Cyprus, 14.7 %: lowest in Europe")).not.toThrow();
  });

  it("should accept the second lowest in Europe on Europe's second lowest row", () => {
    expect(stage("Hungary", "Hungary, 15.6 %: second lowest in Europe")).not.toThrow();
  });

  it("should refuse the lowest in Europe on a row that is not Europe's lowest", () => {
    expect(stage("Hungary", "Hungary, 15.6 %: lowest in Europe")).toThrow(/Cyprus is the lowest/);
  });

  it("should still rank over every row when the note names no region", () => {
    expect(stage("Cyprus", "Cyprus, 14.7 %: the lowest")).toThrow(/Egypt is the lowest/);
  });
});
