import { describe, expect, it } from "bun:test";
import { join } from "node:path";
// @ts-expect-error untyped kit module
import { readShapes } from "../craft/_shared/gesture-geo-area-run.mjs";
// @ts-expect-error untyped kit module
import {
  fitFrame,
  layoutCells,
} from "../craft/_shared/gesture-geo-area-shapes.mjs";

// sealed-cm-map-2024 seeded (12B on Osaurus, 2026-11-28): the world choropleth was laid in a 900 × 600 frame, the
// countries filled 394 of its 600 units of height, and the page — whose plot is as tall as the window allows — drew
// the world 860 px wide in a 1,872 px column. The frame now takes the map's own ratio, so the map fills the plot.
const kit = join(import.meta.dirname, "..", "craft", "_shared");
const shapes = readShapes(kit);
const rowsOf = (keys: string[]) =>
  keys.map((key, i) => ({ key, name: key, value: i % 7 }));
const world = rowsOf(
  shapes.features
    .map((f: any) => f.properties.iso)
    .filter((k: string) => k !== "ATA" && k !== "-99"),
);
const heightUsed = (rows: any[], frame: { width: number; height: number }) => {
  const layout = layoutCells("choropleth", {
    rows,
    shapes,
    points: [],
    box: { x: 0, y: 0, ...frame },
  });
  const ys = layout.cells.flatMap((c: any) =>
    [...String(c.d).matchAll(/-?\d+(?:\.\d+)?\s+(-?\d+(?:\.\d+)?)/g)].map((m) =>
      Number(m[1]),
    ),
  );
  return (Math.max(...ys) - Math.min(...ys)) / frame.height;
};

describe("fitFrame", () => {
  it("should give a world map a frame its countries fill", () => {
    expect(
      heightUsed(
        world,
        fitFrame("choropleth", { rows: world, shapes, points: [] }),
      ),
    ).toBeGreaterThan(0.9);
  });

  it("should keep the width the page lays the map at", () => {
    expect(
      fitFrame("choropleth", { rows: world, shapes, points: [] }).width,
    ).toBe(900);
  });

  it("should not make a tall country's frame taller than the page's", () => {
    expect(
      fitFrame("choropleth", {
        rows: rowsOf(["CHL", "ARG"]),
        shapes,
        points: [],
      }).height,
    ).toBe(600);
  });

  it("should leave a grid's frame as it is", () => {
    expect(
      fitFrame("hex-grid-spatial-binning-and-hex-cartogram", {
        rows: world,
        shapes,
        points: [],
      }),
    ).toEqual({ width: 900, height: 600 });
  });
});
