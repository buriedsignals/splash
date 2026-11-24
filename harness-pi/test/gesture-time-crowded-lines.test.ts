import { describe, expect, it } from "bun:test";
import { foldCrowdedLines } from "../craft/_shared/gesture-time-run.mjs";

// sealed2-fr-world-halved (12B, 2026-11-24): the line drew World, Africa, Asia and 237 countries — 17,760 readings —
// and verify-web timed out in Chrome three minutes into every render. The line sheet's limit is five series.
const series = ["World", "Africa", "Asia", ...Array.from({ length: 30 }, (_, i) => `Country ${i}`)];
const points = series.flatMap((s) => [1950, 2023].map((t) => ({ series: s, t, key: String(t), value: 2 })));
const gestures = [
  { do: "highlight", mark: "World" },
  { do: "compare", marks: ["2023 · World", "2023 · Africa"] },
];
const claim = { takeaway: "The world's fertility rate more than halved, while Africa's was still 4.06.", comparison: "Asia" };
const drawn = (out: { points: { series: string }[] }) => [...new Set(out.points.map((p) => p.series))];

describe("foldCrowdedLines", () => {
  it("should keep only the series the gestures and the claim name", () => {
    expect(drawn(foldCrowdedLines(points, { variant: "line", gestures, claim }))).toEqual(["World", "Africa", "Asia"]);
  });
  it("should report how many series it left out", () => {
    expect(foldCrowdedLines(points, { variant: "line", gestures, claim }).left).toHaveLength(30);
  });
  it("should keep the first five when nothing names a series", () => {
    expect(drawn(foldCrowdedLines(points, { variant: "line", gestures: [], claim: {} }))).toHaveLength(5);
  });
  it("should leave five series or fewer alone", () => {
    const few = points.filter((p) => ["World", "Country 1", "Country 2"].includes(p.series));
    expect(foldCrowdedLines(few, { variant: "line", gestures: [], claim: {} }).points).toBe(few);
  });
  it("should leave a stack whole, its total needs every layer", () => {
    expect(foldCrowdedLines(points, { variant: "area-and-stacked-area", gestures, claim }).points).toBe(points);
  });
});
