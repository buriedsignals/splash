// sealed5-cc-oceanie (Qwen3.5-9B, Osaurus, 2026-11-30): the beat's rows held every year of data.json (4850 rows, 194
// places); the generated hex grid framed one outline per ROW, spread every vertex into Math.min(...), and the render
// died on "Maximum call stack size exceeded" — a refusal that named neither the field nor a value that works.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { frameFor, generatedGrid } from "../craft/_shared/gesture-geo-area-shapes.mjs";

const shapes = JSON.parse(readFileSync(join(import.meta.dir, "..", "craft", "_shared", "shapes.geojson"), "utf8"));
const many = Array.from({ length: 30 }, () => shapes.features).flat();
const everyYear = Array.from({ length: 25 }, () => shapes.features.map((ft: any) => ({ key: ft.properties.iso }))).flat();

describe("a generated grid over every country", () => {
  it("should frame more vertices than a call's arguments can hold", () => {
    expect(frameFor(many).name).toBe("world");
  });
  it("should lay out a hex grid when every place comes back once per year", () => {
    expect(generatedGrid("hex-grid-spatial-binning-and-hex-cartogram", everyYear, shapes, 16 / 9).length).toBeGreaterThan(0);
  });
});
