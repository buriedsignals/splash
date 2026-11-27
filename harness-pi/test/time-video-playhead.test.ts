import { describe, expect, it } from "bun:test";
import { sceneAt } from "../craft/_shared/gesture-time-scene.mjs";

// sealed3-ob-us-rise (12B) and sealed3-ur-world-half (Qwen3.5-9B), line video, 2026-11-27: the moving year tag was
// written in the accent while it rode the grey World line, a second accent beside the argued series.
const STATE = { x0: 1950, x1: 2025, grown: 1, play: 0.5, lead: 0.5, release: 0, title: 0, furniture: 1, source: 0, accent0: 0, accent1: 1, ring0: 0, ring1: 0, back0: 0, back1: 0 };
const pts = [1950, 1990, 2025].map((t, i) => [t, 0, 30 + 10 * i, false]);
const props = (accent: string) => ({
  states: Array.from({ length: 24 }, () => STATE),
  windows: {},
  timing: {},
  linear: [],
  plot: { left: 0, right: 750, top: 0, bottom: 300 },
  domain: [0, 60],
  t0: 1950,
  t1: 2025,
  variant: "line",
  plan: [],
  items: [],
  accent,
  series: [
    { name: "World", pts, traced: true },
    { name: "Africa", pts, traced: false },
  ],
  keys: [[1950, "1950"], [1985, "1985"]],
  keyWidths: { "1950": 40, "1985": 40 },
  xTicks: { full: [], zoom: [] },
});

describe("the year a drawing line writes at its tip", () => {
  it("should not be in the accent on a series the beat does not accent", () => {
    expect(sceneAt(props("Africa"), 0).playhead.accent).toBe(false);
  });

  it("should be in the accent on the accented series", () => {
    expect(sceneAt(props("World"), 0).playhead.accent).toBe(true);
  });
});
