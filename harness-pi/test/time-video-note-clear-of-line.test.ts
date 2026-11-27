// gx-line video, Qwen3.5-9B (mvq39, 2026-11-17): "pic de 1973 : 46,2 Mt" was set right of the peak, where the line
// runs on at 44–46 Mt for thirty years; the note's halo erased the line under the words. The video's notes stepped
// clear of each other only — the still's (nudgeNotes) already stepped clear of the drawn lines.
import { describe, expect, it } from "bun:test";
import { crossesLine, placeNoteBeside } from "../craft/_shared/gesture-time-notes.mjs";

// A peak at x=100, then a plateau just under it running right to x=600 (y grows downward).
const lines = [[[0, 400], [100, 100], [130, 160], [200, 96], [600, 94], [700, 300]]];
const plot = { left: 0, right: 700, top: 0, bottom: 500 };
const opts = { width: 180, gap: 8, lead: 30, fontSize: 24, plot, placed: [] as any[], lines };
const boxOf = (ax: number, ay: number, n: { dx: number; dy: number }) => ({ left: ax + n.dx, right: ax + n.dx + 180, top: ay + n.dy - 24, bottom: ay + n.dy + 24 * 0.3 });

describe("a video note beside a reading", () => {
  it("should not sit on the drawn line", () => {
    const n = placeNoteBeside({ ...opts, placed: [], ax: 100, ay: 100 });
    expect(crossesLine(lines, boxOf(100, 100, n))).toBe(false);
  });
  it("should keep its first place when nothing is under it", () => {
    const n = placeNoteBeside({ ...opts, placed: [], lines: [], ax: 100, ay: 100 });
    expect([n.dx, n.dy]).toEqual([8, -8]);
  });
});

// mvq39 again: cleared of the line on its right side only, the peak's note fell four leads, onto the comparison's
// rule, while the space left of the peak was free.
describe("a video note whose right side is crossed at every near distance", () => {
  // The peak at (400, 100); a plateau right of it at the note's height and a lead either side; the rise left of it far below.
  const plateau = [[[200, 400], [400, 100], [420, 95], [700, 95]], [[420, 65], [700, 65]], [[420, 125], [700, 125]]];
  it("should sit beside the reading on the free side rather than step far away", () => {
    const n = placeNoteBeside({ ...opts, plot: { left: 0, right: 700, top: 0, bottom: 500 }, placed: [], lines: plateau, ax: 400, ay: 100 });
    expect([n.dx, n.dy]).toEqual([-8 - 180, -8]);
  });
});

// sealed2-wp-world-rise (12B, Osaurus, 2026-11-25): a 470-px compare note at the series' last year found no place clear
// of three rising lines within four leads, and was set on them; the space above the lines, six leads up, was free.
describe("a long video note among lines crowded for four leads around its reading", () => {
  // Lines left of the reading at (600, 300), every 20 px from y=150 to y=430: each band within four leads is crossed.
  const crowded = Array.from({ length: 15 }, (_, k) => [[0, 150 + k * 20], [600, 150 + k * 20]]);
  it("should step further, clear of the lines, before falling back onto them", () => {
    const wide = { ...opts, width: 470, plot: { left: 0, right: 620, top: 0, bottom: 500 }, placed: [], lines: crowded, ax: 600, ay: 300 };
    const n = placeNoteBeside(wide);
    expect(crossesLine(crowded, { left: 600 + n.dx, right: 600 + n.dx + 470, top: 300 + n.dy - 24, bottom: 300 + n.dy + 24 * 0.3 })).toBe(false);
  });
});

// sealed3-ur-world-half (Qwen3.5-9B, line video, 2026-11-27): the compare note at the world's 2025 reading was set
// twelve leads under it and its leader ran through Africa's line, where a place above, its leader crossing nothing, was free.
describe("a video note whose nearest clear place draws its leader through another line", () => {
  // The reading at (600, 300); lines left of it through the note's band at steps 0, -1, 1 and -2; a short line right
  // of the box under the reading, which the leader to step 2 would cross.
  const lines = [[[450, 285], [580, 285]], [[450, 255], [580, 255]], [[450, 315], [580, 315]], [[450, 225], [580, 225]], [[594, 330], [610, 330]]];
  it("should take a place whose leader crosses no line", () => {
    const n = placeNoteBeside({ ...opts, width: 100, plot: { left: 0, right: 620, top: 0, bottom: 500 }, placed: [], lines, ax: 600, ay: 300 });
    expect(n.dy).toBe(-8 - 3 * 30);
  });
});
