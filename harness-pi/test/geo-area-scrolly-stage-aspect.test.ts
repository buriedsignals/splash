// A scrolly map's frame is 900 × 600; drawn with `meet` in a 16:9 window or a 9:16 phone it was letterboxed, the
// subject a fraction of the stage (plan U15: grow the short side, never letterbox). The drive now widens the camera to
// the stage's own ratio around the state's view; the land is drawn a whole frame beyond each edge.
import { describe, expect, it } from "bun:test";
import { applyGeoAreaState } from "../craft/_shared/gesture-geo-area-scrolly.mjs";

function paint(stageW: number, stageH: number, extra: Record<string, string> = {}) {
  const attrs: Record<string, string> = { "data-frame-w": "900", ...extra };
  const svg = {
    getAttribute: (k: string) => attrs[k] ?? null,
    setAttribute: (k: string, v: string) => void (attrs[k] = v),
    getBoundingClientRect: () => ({ width: stageW, height: stageH }),
    querySelectorAll: () => [],
  };
  const root = { querySelector: () => svg } as any;
  applyGeoAreaState(root, { vx: 0, vy: 0, vw: 900, vh: 600 }, { resized: true });
  return attrs.viewBox.split(" ").map(Number);
}

describe("a scrolly area map in a stage of another ratio", () => {
  it("should widen the view to a 16:9 window's ratio", () => {
    const [, , w, h] = paint(1600, 900);
    expect(w / h).toBeCloseTo(16 / 9, 3);
  });

  it("should keep the state's whole height in a wide window", () => {
    expect(paint(1600, 900)[3]).toBe(600);
  });

  it("should keep the state's view centred in a wide window", () => {
    const [x, , w] = paint(1600, 900);
    expect(x + w / 2).toBeCloseTo(450, 3);
  });

  it("should grow the view north-south on a phone", () => {
    const [, y, w, h] = paint(900, 1600);
    expect([w, h / w, y + h / 2].map((v) => Math.round(v * 1000) / 1000)).toEqual([900, Math.round((1600 / 900) * 1000) / 1000, 300]);
  });

  it("should frame a tall subject on its own width on a phone", () => {
    const [x, , w] = paint(900, 1600, { "data-subject": "150 0 600 600" });
    expect([Math.round(w), Math.round(x + w / 2)]).toEqual([636, 450]);
  });

  it("should leave a wide window's view on the frame even with a subject", () => {
    expect(paint(1600, 900, { "data-subject": "150 0 600 600" })[3]).toBe(600);
  });
});
