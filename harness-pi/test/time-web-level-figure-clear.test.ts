import { describe, expect, it } from "bun:test";
import { crossesLine, stemFigureAt } from "../craft/_shared/gesture-time-notes.mjs";

// sealed2-fr-world-halved seeded (Qwen3.5-9B on Osaurus, 2026-11-26): clicking "2023 · 2.25 / 1950 · 4.85" set
// "2.25 in 2023, down from 4.85 in 1950" at the top of the stem, running left along World's 1950 level — straight over
// Africa, which crosses that level in 2010. The figure takes the first place along its stem that no line passes through.
const W = 900;
const H = 400;
const X = (t: number) => ((t - 1950) / 73) * W;
const Y = (v: number) => H - ((v - 1.5) / 5.5) * H;
const run = (pairs: [number, number][]) => pairs.map(([t, v]) => [X(t), Y(v)] as [number, number]);
const WORLD = run([[1950, 4.85], [1963, 5.3], [1990, 3.3], [2010, 2.6], [2023, 2.25]]);
const AFRICA = run([[1950, 6.4], [1975, 6.6], [2000, 5.2], [2010, 4.85], [2023, 4.06]]);
const ASIA = run([[1950, 5.8], [1990, 3.3], [2010, 2.3], [2023, 1.88]]);
const WIDTH = 220;
const LH = 18;
const boxOf = (x: number, at: { y: number; below: boolean }) => {
  const [left, right] = x / W > 0.58 ? [x - 8 - WIDTH, x - 8] : [x + 8, x + 8 + WIDTH];
  return at.below ? { left, right, top: at.y + LH * 0.25, bottom: at.y + LH * 1.25 } : { left, right, top: at.y - LH * 1.1, bottom: at.y };
};

describe("a level compare's figure", () => {
  it("should sit where no line passes through it", () => {
    const at = stemFigureAt(X(2023), Y(4.85), Y(2.25), [WORLD, AFRICA, ASIA], WIDTH, LH, W, H);
    expect(crossesLine([WORLD, AFRICA, ASIA], boxOf(X(2023), at))).toBe(false);
  });

  it("should keep the top of the stem when nothing crosses there", () => {
    expect(stemFigureAt(X(2023), Y(4.85), Y(2.25), [WORLD, ASIA], WIDTH, LH, W, H)).toEqual({ y: Y(4.85), below: false });
  });
});
