import { describe, expect, it } from "bun:test";
import { closeView, wholeView } from "../craft/_shared/gesture-geo-area-shapes.mjs";

// gx-hex-grid scrolly (Gemma 12B, mvg125, 2026-11-19): the card naming Germany's 14,8 per 1 000 sat over DEU's own
// cell, because the close-up centred the compared pair on the stage, and the prose card rests at 42–63 % of it.
// Same defect class as the contour scrolly's card 5 (mvg115).

const W = 900;
const H = 600;
const focus = { x: 400, y: 250, width: 160, height: 120 };

function seat() {
  const v = closeView({ box: focus, W, H });
  return { top: (focus.y - v.vy) / v.vh, bottom: (focus.y + focus.height - v.vy) / v.vh, zoom: W / v.vw };
}

describe("an area map scrolly's close-up", () => {
  it("should seat the focus below the prose card", () => {
    expect(seat().top).toBeGreaterThanOrEqual(0.64);
  });

  it("should keep the focus inside the frame", () => {
    expect(seat().bottom).toBeLessThanOrEqual(1);
  });

  it("should still close in on the focus", () => {
    expect(seat().zoom).toBeGreaterThan(1);
  });
});

// mvg125 again, at the whole-map camera: card 2 names DEU while the map stands whole, and DEU's cell rests at
// half height, under the card.
describe("an area map scrolly's whole view", () => {
  const deu = { x: 380, y: 250, width: 90, height: 90 };
  const clear = (v: { vx: number; vy: number; vw: number; vh: number }) =>
    (deu.y + deu.height - v.vy) / v.vh <= 0.4 ||
    (deu.y - v.vy) / v.vh >= 0.65 ||
    (deu.x - v.vx) / v.vw >= 0.67 ||
    (deu.x + deu.width - v.vx) / v.vw <= 0.33;

  it("should move a named place out from under the prose card", () => {
    expect(clear(wholeView({ box: deu, W, H }))).toBe(true);
  });

  it("should leave the map whole when the named place is clear of the card", () => {
    expect(wholeView({ box: { x: 40, y: 40, width: 90, height: 90 }, W, H })).toEqual({ vx: 0, vy: 0, vw: W, vh: H });
  });
});

// LatAm probe (plan U15, 2026-12-01): Argentina and Bolivia, named on every card, run down the lower half of a tall
// continent; pulling the camera back until they cleared the card shrank the whole map ×1.6 on every card. Beside the
// card there is room: sliding the map sideways keeps more of it than shrinking it does.
describe("an area map scrolly's whole view on a tall named place", () => {
  const subject = { x: 150, y: 0, width: 600, height: 600 };
  const south = { x: 400, y: 300, width: 150, height: 300 };
  const beside = (b: typeof south, v: { vx: number; vw: number }) => (b.x - v.vx) / v.vw >= 0.67 || (b.x + b.width - v.vx) / v.vw <= 0.33;

  it("should slide the map so the named place sits beside the card", () => {
    expect(beside(south, wholeView({ box: south, W, H, subject }))).toBe(true);
  });

  it("should not shrink the map to do it", () => {
    expect(wholeView({ box: south, W, H, subject }).vw).toBe(W);
  });

  it("should still pull back when the place only grazes the card's lower edge", () => {
    const grazing = { x: 380, y: 390, width: 90, height: 60 };
    expect(wholeView({ box: grazing, W, H, subject: { x: 0, y: 0, width: W, height: H } }).vx).toBeLessThan(0);
  });
});

// gx-choropleth scrolly (repair replay, 2026-11-22): the close-up padded every focus by 8 % of the frame (72 px), more
// than a small country itself, so even Albania alone stood ×1.3 — no zoom could pass the magnification guard.
describe("an area map scrolly's close-up on one small place", () => {
  const { closeUpBox } = require("../craft/_shared/gesture-geo-area-shapes.mjs");
  const cells = [{ key: "ALB", seat: { x: 520, y: 400 }, size: 14 }, { key: "FRA", seat: { x: 300, y: 250 }, size: 120 }];
  it("should magnify it at least twice", () => {
    expect(W / closeView({ box: closeUpBox(cells, ["ALB"]), W, H }).vw).toBeGreaterThanOrEqual(2);
  });
  it("should still frame the whole of a large place", () => {
    expect(closeUpBox(cells, ["FRA"]).width).toBeGreaterThanOrEqual(120);
  });
});
