import { describe, expect, it } from "bun:test";
import { noteAnchorCss } from "../craft/_shared/gesture-time-notes.mjs";

// gx-area-and-stacked-area web, re-rendered 2026-11-27: on a 375 px phone the plot is ~185 px wide, and "pic de 1973 :
// 46,2 Mt" (~125 px), anchored left of its peak at 70 % of the plot, ran past the plot's left edge and over the "50"
// y tick. A note stays inside the plot at every width.
const px = (css: string, plot: number) =>
  Function(
    `return ${css
      .replace(/(\d+(?:\.\d+)?)%/g, (_, n) => String((Number(n) / 100) * plot))
      .replace(/px/g, "")
      .replace(/calc/g, "")
      .replace(/min/g, "Math.min")};`,
  )() as number;
const edges = (xPct: number, text: number, plot: number) => {
  const css = noteAnchorCss(xPct, text) as { left?: string; right?: string };
  const left = css.left !== undefined ? px(css.left, plot) : plot - px(css.right!, plot) - text;
  return { left, right: left + text };
};

describe("a web time note", () => {
  it("should not run past the plot's left edge on a phone", () => {
    expect(edges(70, 125, 185).left).toBeGreaterThanOrEqual(0);
  });

  it("should not run past the plot's right edge on a phone", () => {
    expect(edges(40, 125, 185).right).toBeLessThanOrEqual(185);
  });

  it("should stand 8 px from its anchor when the stretch holds it", () => {
    expect(edges(70, 125, 1200).right).toBeCloseTo(0.7 * 1200 - 8);
  });
});
