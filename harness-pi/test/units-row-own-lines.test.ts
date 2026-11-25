import { describe, expect, it } from "bun:test";
import { layoutRows } from "../craft/_shared/gesture-family-units.mjs";

// sealed2-wp-half-seats (12B, 2026-11-25): a block of 6 squares sat at the top of a band sized for the 169 below it,
// its ring framing four empty lines and its name and count centred on nothing.
const groups = [
  { name: "at least 50%", count: 6 },
  { name: "under 50%", count: 169 },
];
const box = { x: 0, y: 0, width: 1200, height: 600 };
const geo = (laid: any[] = []) => layoutRows({ groups: groups as any, variant: "pictogram-isotype", box, gutter: 100, laid });

describe("a pictogram row's squares sit on its own lines", () => {
  it("should centre a one-line block on its row's middle", () => {
    const { rows, cell } = geo();
    expect(Math.abs(rows[0].bandTop + cell / 2 - rows[0].mid)).toBeLessThan(1e-6);
  });

  it("should give a one-line block a ring one line tall", () => {
    const { rows, cell } = geo();
    expect(rows[0].bandHeight).toBeCloseTo(cell, 6);
  });

  it("should keep the room a count laid onto the row will fill", () => {
    const { rows, lines, cell } = geo([{ onto: "at least 50%", value: 169 }]);
    expect(rows[0].bandHeight).toBeCloseTo(lines * cell, 6);
  });

  it("should keep every row's room when a laid count names no row", () => {
    const { rows, lines, cell } = geo([169]);
    expect(rows[0].bandHeight).toBeCloseTo(lines * cell, 6);
  });
});
