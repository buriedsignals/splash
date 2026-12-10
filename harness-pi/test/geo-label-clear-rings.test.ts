// sealed6-me-water-stress (Qwen3.5-9B, 2026-12-09): « Bahrain 133.7 % » sat on Kuwait's ring. A label is kept clear of
// every other place's ring, not only of the labels already placed.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ringBoxes, seatName } from "../craft/_shared/geo-label-clear.mjs";

describe("a name placed beside another place's ring", () => {
  const kuwait = { x: 200, y: 100, r: 12 };
  it("should not cover the ring", () => {
    const placed = ringBoxes([kuwait]);
    const seat = seatName({ x: 205, y: 80, r: 4, w: 120, fontSize: 20, box: { x: 0, y: 0, width: 600, height: 400 }, placed: [...placed], name: "Bahrain" });
    const b = seat.b;
    const ring = placed[0];
    expect(b.x1 <= ring.x0 || b.x0 >= ring.x1 || b.y1 <= ring.y0 || b.y0 >= ring.y1).toBe(true);
  });
  it("should be seeded with the circled rings in the static area plate", () => {
    expect(readFileSync(join(import.meta.dirname, "../craft/_shared/GestureGeoAreaStatic.tsx"), "utf8")).toMatch(/const placed[^=]*= ringBoxes\(/);
  });
});
