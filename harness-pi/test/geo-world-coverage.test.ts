// THE MAPS DREW EUROPE AND ITS NEIGHBOURS ONLY (sealed3 ur-africa-map, 2026-11-27, defect V).
//
// Every area map carried one 64-country file clipped to Europe, laid out in a fixed Europe window, and the tile and hex
// cartograms carried one designed Europe grid. A map asked for a story about Africa was silently turned into a chart at
// the storyboard. The map now carries the world (Natural Earth admin-0, the same source and precision as the Europe
// file, whose 64 shapes are kept as they were) and frames the places of the study: a Europe story keeps its window, an
// Africa story is framed on Africa, a world story on the world.
import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
// @ts-ignore — plain ESM kit module
import {
  generatedGrid,
  gridCodes,
  layoutCells,
} from "../craft/_shared/gesture-geo-area-shapes.mjs";
import { mapCountries } from "../src/map-coverage.ts";

const shapes = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "..", "craft", "_shared", "shapes.geojson"),
    "utf8",
  ),
);
const box = { x: 0, y: 0, width: 1200, height: 800 };
const rowsOf = (keys: string[]) =>
  keys.map((key, i) => ({ key, name: key, value: i + 1 }));
const inside = (p: { x: number; y: number }) =>
  p.x >= box.x &&
  p.x <= box.x + box.width &&
  p.y >= box.y &&
  p.y <= box.y + box.height;
const span = (cells: any[]) => {
  const xs = cells.map((c) => c.seat.x);
  const ys = cells.map((c) => c.seat.y);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    h: Math.max(...ys) - Math.min(...ys),
  };
};

const AFRICA = ["NGA", "KEN", "ZAF", "EGY", "MAR", "COD", "ETH", "SEN"];
const WORLD = ["USA", "BRA", "CHN", "IND", "NGA", "AUS", "RUS", "CAN"];

describe("the map's country file", () => {
  it("should hold every inhabited continent's countries", () => {
    const held = new Set(shapes.features.map((f: any) => f.properties.iso));
    expect(
      ["NGA", "BRA", "CHN", "USA", "AUS", "IND", "MWI", "BDI"].filter(
        (k) => !held.has(k),
      ),
    ).toEqual([]);
  });
  it("should keep the Europe file's 64 shapes as they were", () => {
    // The Europe file's features, in its order, hashed as it held them before the world joined it.
    const europe = shapes.features
      .slice(0, 64)
      .map((f: any) => f.properties.iso + JSON.stringify(f.geometry))
      .join("\n");
    expect(createHash("sha1").update(europe).digest("hex").slice(0, 16)).toBe(
      "4370d878327d648e",
    );
  });
  it("should tell the storyboard that an African country is on the map", () => {
    expect(mapCountries().codes.has("BDI")).toBe(true);
  });
});

describe("a choropleth framed on the study's places", () => {
  it("should seat every African row inside the frame", () => {
    const { cells } = layoutCells("choropleth", {
      rows: rowsOf(AFRICA),
      shapes,
      box,
    });
    expect(
      cells.filter((c: any) => !inside(c.seat)).map((c: any) => c.key),
    ).toEqual([]);
  });
  it("should fill the frame with Africa rather than a corner of a Europe window", () => {
    const { cells } = layoutCells("choropleth", {
      rows: rowsOf(AFRICA),
      shapes,
      box,
    });
    const s = span(cells);
    expect(Math.max(s.w / box.width, s.h / box.height)).toBeGreaterThan(0.6);
  });
  it("should seat every row of a world study inside the frame", () => {
    const { cells } = layoutCells("choropleth", {
      rows: rowsOf(WORLD),
      shapes,
      box,
    });
    expect(
      cells.filter((c: any) => !inside(c.seat)).map((c: any) => c.key),
    ).toEqual([]);
  });
  it("should draw the land around the study as ground", () => {
    const { land } = layoutCells("choropleth", {
      rows: rowsOf(AFRICA),
      shapes,
      box,
    });
    expect(land.map((l: any) => l.key)).toContain("TCD");
  });
  it("should keep a Europe study's window exactly as it was", () => {
    const rows = rowsOf(["FRA", "DEU", "POL", "ESP", "RUS", "TUR"]);
    const { cells } = layoutCells("choropleth", { rows, shapes, box });
    const seat = (k: string) => {
      const c = cells.find((x: any) => x.key === k);
      return [Math.round(c.seat.x * 10) / 10, Math.round(c.seat.y * 10) / 10];
    };
    expect([seat("FRA"), seat("DEU"), seat("TUR")]).toEqual([
      [513.7, 511.4],
      [623.5, 421.9],
      [1018.5, 622.7],
    ]);
  });
});

describe("a dot map's points outside Europe", () => {
  it("should frame the dots it draws", () => {
    const points = [
      { lon: -46.6, lat: -23.5, key: "a" },
      { lon: -43.2, lat: -22.9, key: "a" },
      { lon: -60.0, lat: -3.1, key: "b" },
    ];
    const { dots } = layoutCells("dot-density", {
      rows: [
        { key: "a", name: "a", value: 2 },
        { key: "b", name: "b", value: 1 },
      ],
      shapes,
      points,
      box,
    });
    expect(dots.filter((d: any) => !inside(d))).toEqual([]);
  });
});

describe("a tile or hex cartogram of places the designed grid lacks", () => {
  for (const variant of [
    "cartogram-area-distortion-and-tile-cartogram",
    "hex-grid-spatial-binning-and-hex-cartogram",
  ]) {
    it(`should place every African row in its own ${variant.split("-")[0]} cell`, () => {
      const { cells } = layoutCells(variant, {
        rows: rowsOf(AFRICA),
        shapes,
        box,
      });
      const seats = new Set(
        cells.map(
          (c: any) => `${Math.round(c.seat.x)},${Math.round(c.seat.y)}`,
        ),
      );
      expect([cells.length, seats.size]).toEqual([
        AFRICA.length,
        AFRICA.length,
      ]);
    });
    it(`should keep the ${variant.split("-")[0]} grid's geography: Morocco west of Kenya, Egypt north of South Africa`, () => {
      const { cells } = layoutCells(variant, {
        rows: rowsOf(AFRICA),
        shapes,
        box,
      });
      const at = (k: string) => cells.find((c: any) => c.key === k).seat;
      expect([at("MAR").x < at("KEN").x, at("EGY").y < at("ZAF").y]).toEqual([
        true,
        true,
      ]);
    });
    it(`should give the ${variant.split("-")[0]} grid's codes for the rows it places`, () => {
      expect(
        gridCodes(variant, undefined, rowsOf(AFRICA), shapes).sort(),
      ).toEqual([...AFRICA].sort());
    });
  }
  // A static frame is about twice as wide as tall: Africa's 48 countries on a lattice of their own shape got 10 rows,
  // and cells too small to hold their codes (the kit refused the map, 2026-11-28).
  it("should lean the generated lattice toward a wide frame", () => {
    const all = "DZA AGO BEN BWA BFA BDI CMR CAF TCD COD COG CIV DJI EGY GNQ ERI ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MAR MOZ NAM NER NGA RWA SEN SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE".split(" ");
    const lines = generatedGrid("cartogram-area-distortion-and-tile-cartogram", rowsOf(all), shapes, 541 / 256);
    expect(lines.length).toBeLessThan(lines[0].trim().split(/\s+/).length);
  });
  it("should keep the designed Europe grid when it holds every row", () => {
    const rows = rowsOf(["FRA", "DEU", "ESP"]);
    expect(
      gridCodes(
        "cartogram-area-distortion-and-tile-cartogram",
        undefined,
        rows,
        shapes,
      ),
    ).toContain("ISL");
  });
});
