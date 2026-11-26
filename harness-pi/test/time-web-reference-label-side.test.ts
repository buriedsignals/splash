import { describe, expect, it } from "bun:test";
import { referenceLabelX } from "../craft/_shared/gesture-time-notes.mjs";

// sealed2-fr-world-halved (Qwen3.5-9B on Osaurus, 2026-11-26): a rule at World's 1950 reading, 4.85, wrote "4.85 in
// 1950" at its left end — over the start of World's own line, which the label's ground cut for five years.
const W = 900;
const H = 400;
const X = (t: number) => ((t - 1950) / 73) * W;
const Y = (v: number) => H - ((v - 2) / 5) * H;
const series = (pairs: [number, number][]) => pairs.map(([t, y1]) => ({ t, y1 }));
const WORLD = series([[1950, 4.852], [1963, 5.3], [1990, 3.3], [2023, 2.25]]);
const AFRICA = series([[1950, 6.4], [1975, 6.6], [2010, 4.85], [2023, 4.06]]);

describe("the side a reference rule's words take", () => {
  it("should move to the right end when a line starts on the rule", () => {
    expect(referenceLabelX(4.85, [WORLD, AFRICA], X, Y, W, H)).toBeGreaterThan(W / 2);
  });

  it("should keep the left end when the left is clear", () => {
    expect(referenceLabelX(3, [WORLD, AFRICA], X, Y, W, H)).toBeLessThan(W / 2);
  });
});
