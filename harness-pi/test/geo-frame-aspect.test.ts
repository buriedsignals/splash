// A wide frame shows more map, never a letterboxed scope (plan U15, Rémy's wide-maps rule): the camera fits the scope
// to the frame by growing its short side, so the scope stays whole and the land beside it fills the rest.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { layoutCells } from "../craft/_shared/gesture-geo-area-shapes.mjs";

const shapes = JSON.parse(readFileSync(join(import.meta.dir, "..", "craft", "_shared", "shapes.geojson"), "utf8"));
const LATAM = "ARG BOL BRA CHL COL ECU GUY PRY PER SUR URY VEN MEX GTM HND SLV NIC CRI PAN CUB DOM HTI".split(" ");
const rows = LATAM.map((key, i) => ({ key, name: key, value: 10 + i }));

const extent = (ds: string[]) => {
  const pts = ds.flatMap((d) => [...d.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]));
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const frame = (width: number, height: number) => {
  const box = { x: 0, y: 0, width, height };
  const layout = layoutCells("choropleth", { rows, shapes, box });
  const scope = extent(layout.cells.map((c: { d: string }) => c.d));
  // Land the reader sees inside the frame, beside the scope.
  const seen = layout.land
    .map((l: { d: string }) => extent([l.d]))
    .filter((e: ReturnType<typeof extent>) => e.x1 > 0 && e.x0 < width && e.y1 > 0 && e.y0 < height);
  return { scope, seen, width, height };
};

describe("the camera on a wide or tall frame", () => {
  it("should keep the whole Latin American scope inside a 21:9 frame, filling its height", () => {
    const { scope, height, width } = frame(2100, 900);
    expect([scope.x0 >= -1, scope.x1 <= width + 1, scope.y0 >= -1, scope.y1 <= height + 1, (scope.y1 - scope.y0) / height > 0.75]).toEqual([true, true, true, true, true]);
  });

  it("should show the land east and west of the scope on a 21:9 frame, not a letterbox", () => {
    const { scope, seen } = frame(2100, 900);
    expect([seen.some((e) => e.x1 > scope.x1 + 50), seen.some((e) => e.x0 < scope.x0 - 50)]).toEqual([true, true]);
  });

  it("should keep the whole scope inside a 9:16 frame, filling its width", () => {
    const { scope, width, height } = frame(900, 1600);
    expect([scope.x0 >= -1, scope.x1 <= width + 1, scope.y0 >= -1, scope.y1 <= height + 1, (scope.x1 - scope.x0) / width > 0.75]).toEqual([true, true, true, true, true]);
  });
});
