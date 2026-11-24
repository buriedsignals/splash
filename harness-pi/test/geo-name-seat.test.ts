import { describe, expect, it } from "bun:test";
import { seatName } from "../craft/_shared/geo-label-clear.mjs";

const box = { x: 0, y: 0, width: 400, height: 300 };
const base = { r: 10, w: 80, fontSize: 16, box };

describe("seatName: where a named place's label sits", () => {
  it("should sit below the ring when there is room", () => {
    expect(seatName({ ...base, x: 200, y: 100, placed: [] }).y).toBeGreaterThan(100);
  });

  it("should move above the ring when below would leave the map band (Malta at the band's foot)", () => {
    expect(seatName({ ...base, x: 200, y: 285, placed: [] }).y).toBeLessThan(285);
  });

  it("should not take a seat that overlaps a label already placed (Andorra beside Malta)", () => {
    const placed: any[] = [];
    seatName({ ...base, x: 200, y: 80, placed });
    seatName({ ...base, x: 210, y: 75, placed });
    const [a, b] = placed;
    expect(b.x1 <= a.x0 || b.x0 >= a.x1 || b.y1 <= a.y0 || b.y0 >= a.y1).toBe(true);
  });

  it("should keep every chosen box inside the band when a clear seat exists", () => {
    const placed: any[] = [];
    seatName({ ...base, x: 380, y: 285, placed });
    const b = placed[0];
    expect(b.x1 <= 400 && b.y1 <= 300 && b.x0 >= 0 && b.y0 >= 0).toBe(true);
  });
});
