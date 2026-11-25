import { describe, expect, it } from "bun:test";
import { besideX, fitSpan, gainAxis } from "../craft/scrolly/small-multiples/multiples-drive.mjs";

// sealed2-wp-half-seats scrolly (12B, 2026-11-25): six panels between 46 and 64 % drew their fitted line from 0 to
// 100 %, from a gain of 10 at the left edge to below the axis at the right — a trend over levels no panel has.
describe("the scatter's fitted line", () => {
  const panels = [{ from: 46 }, { from: 50 }, { from: 64 }, { from: 55 }];
  it("should run between the lowest and the highest first level", () => {
    expect(fitSpan(panels, [0.1, 2], 10)).toEqual([46, 6.6, 64, 8.4].map((v) => expect.closeTo(v, 9)));
  });

  it("should stop where it leaves the gain axis rather than run under it", () => {
    expect(fitSpan(panels, [-0.5, 30], 10)).toEqual([46, 7, 60, 0]);
  });

  it("should stop at the top of the gain axis", () => {
    expect(fitSpan(panels, [1, -40], 10)).toEqual([46, 6, 50, 10]);
  });
});

// Same run: a largest gain of 4.6 points drew on an axis to 10, so every point sat in its lower half, the lowest
// starter's behind the centred card.
describe("the scatter's gain axis", () => {
  it("should top out at the first round step above the largest gain", () => {
    expect(gainAxis(4.6)).toEqual({ yMax: 6, yTicks: [0, 2, 4, 6] });
  });

  it("should keep a round top for a gain that is already round", () => {
    expect(gainAxis(10).yMax).toBe(10);
  });
});

// Same run: "United Arab Emirates" was set to the right of its point at (50, 0) and covered Cuba's at (55.7, 0).
describe("a name beside its point", () => {
  it("should turn to the left when a point lies under its right side", () => {
    expect(besideX(500, 300, 120, 16, 1600, [{ x: 540, y: 302 }])).toBe(372);
  });

  it("should stay on the right when nothing lies there", () => {
    expect(besideX(500, 300, 120, 16, 1600, [{ x: 540, y: 340 }])).toBe(508);
  });

  it("should turn to the left at the stage's right edge", () => {
    expect(besideX(1500, 300, 120, 16, 1600, [])).toBe(1372);
  });
});
