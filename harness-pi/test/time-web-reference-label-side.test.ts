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

// The same story, re-run seeded (Qwen3.5-9B on Osaurus, 2026-11-26): "2.25 in 2023, down from 4.85 in 1950" moved to the
// right end, where Africa crosses 4.85 in 2010 — inside the words, outside the last 15 % of the width the rule checked.
// The words are checked over their own width, and when both ends are crossed they take the first clear stretch.
describe("a reference rule's words crossed at both ends", () => {
  const span = (x: number, width: number) => (x / W > 0.58 ? [x - 8 - width, x - 8] : [x + 8, x + 8 + width]);
  const LABEL = 220;
  const crossedAt = (x: number) => {
    const [a, b] = span(x, LABEL);
    const band = (q: { t: number; y1: number }) => X(q.t) >= a && X(q.t) <= b && Y(q.y1) >= Y(4.85) - H * 0.08 && Y(q.y1) <= Y(4.85) + H * 0.01;
    const dense = (s: { t: number; y1: number }[]) => s.slice(1).flatMap((q, i) => Array.from({ length: 21 }, (_, k) => ({ t: s[i].t + ((q.t - s[i].t) * k) / 20, y1: s[i].y1 + ((q.y1 - s[i].y1) * k) / 20 })));
    return [WORLD, AFRICA].some((s) => dense(s).some(band));
  };

  it("should set them where no line passes through them", () => {
    expect(crossedAt(referenceLabelX(4.85, [WORLD, AFRICA], X, Y, W, H, LABEL))).toBe(false);
  });
});
