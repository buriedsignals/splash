import { describe, expect, it } from "bun:test";
import { tickLabel } from "../craft/_shared/gesture-family-time.mjs";

// sealed2-fr-france-italie seeded (12B on Osaurus, 2026-11-26): a two-decimal format printed the axis "1 · 1,50 · 2 ·
// 2,50 · 3" — whole ticks stripped, half ticks padded, one axis at two precisions.
const fr = (v: number) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const axis = (ticks: number[], format: (v: number) => string = fr) => ticks.map((v) => tickLabel(format, v, ticks));

describe("an axis's tick labels", () => {
  it("should print every tick at the decimals the step needs", () => {
    expect(axis([1, 1.5, 2, 2.5, 3])).toEqual(["1,0", "1,5", "2,0", "2,5", "3,0"]);
  });

  it("should print whole ticks whole", () => {
    expect(axis([1, 2, 3])).toEqual(["1", "2", "3"]);
  });

  it("should keep a unit after the figure", () => {
    expect(axis([0, 0.5, 1], (v) => `${v.toFixed(2)} %`)).toEqual(["0.0 %", "0.5 %", "1.0 %"]);
  });

  it("should leave a thousands group alone", () => {
    expect(axis([0, 1250000], (v) => v.toLocaleString("en-US", { minimumFractionDigits: 1 }))).toEqual(["0", "1,250,000"]);
  });
});

describe("the time kits' value axes", () => {
  const { readFileSync } = require("node:fs");
  const src = (f: string) => readFileSync(new URL(`../craft/_shared/${f}`, import.meta.url), "utf8");
  it("should hand the ticks to every label on a still and the web", () => {
    expect(src("GestureTimeStatic.tsx")).toContain("tickLabel(format, v, yTicks)");
  });
  it("should hand the ticks to every label in a scrolly", () => {
    expect(src("gesture-time-run-scrolly.mjs")).toContain("tickLabel(format, v, yTicks)");
  });
  it("should hand the ticks to every label in a video", () => {
    expect(src("gesture-time-video-build.mjs")).toContain("tickLabel(F, v, niceTicks(lo, hi, 5))");
  });
});
