import { describe, expect, it } from "bun:test";
import { layoutCells, seatOf } from "../craft/_shared/gesture-geo-area-shapes.mjs";

// sealed2-wp-europe-map (12B, Osaurus, 2026-11-25): Finland's ring was drawn around the Bothnian Bay. The seat was the
// mean of the outline's vertices, and a coast drawn in detail pulls that mean off the land and into the sea it wraps.
const inside = ([x, y]: number[], ring: number[][]) => {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
// A "C" open to the east whose inner coast carries most of the vertices, as a fjorded coast does.
const coast = Array.from({ length: 60 }, (_, i) => [3 + 0.3 * Math.abs(Math.sin(i)), 2 + (6 * i) / 59]);
const C = [[0, 0], [8, 0], [8, 2], ...coast, [8, 8], [8, 10], [0, 10], [0, 0]];

describe("where a place's ring sits", () => {
  it("should seat a hooked shape on its own land, where the vertex mean falls in its bay", () => {
    const mean = [C.reduce((s, p) => s + p[0], 0) / C.length, C.reduce((s, p) => s + p[1], 0) / C.length];
    expect([inside(mean, C), inside(seatOf(C), C)]).toEqual([false, true]);
  });

  it("should seat a mapped country inside its drawn outline", () => {
    const ring = C.map(([x, y]) => [10 + x * 0.6, 50 + y * 0.6]);
    const { cells } = layoutCells("choropleth", {
      rows: [{ key: "AAA", name: "A", value: 1 }],
      shapes: { features: [{ properties: { iso: "AAA" }, geometry: { type: "Polygon", coordinates: [ring] } }] },
      box: { x: 0, y: 0, width: 900, height: 600 },
    });
    const pts = cells[0].d.replace(/[MZ]/g, "").split("L").map((s: string) => s.trim().split(/\s+/).map(Number));
    expect(inside([cells[0].seat.x, cells[0].seat.y], pts)).toBe(true);
  });
});
