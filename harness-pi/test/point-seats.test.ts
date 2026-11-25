import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pointSeats } from "../craft/_shared/point-seats.mjs";

// sealed2-fr-europe-lowest run 12 (Qwen3.5-9B on Osaurus, 2026-11-25): a table of countries by ISO code, no
// coordinates. The symbol kit asked for lon and lat columns, the beat named "lon", and the kit and its fallback both
// refused the data's shape — a refusal no edit of beat.mjs could answer.
const square = (x: number, y: number, s: number) => [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]];
const geo = {
  type: "FeatureCollection",
  features: [
    { type: "Feature", properties: { iso: "UKR" }, geometry: { type: "MultiPolygon", coordinates: [square(22, 45, 10), square(40, 40, 1)] } },
    { type: "Feature", properties: { iso: "MLT" }, geometry: { type: "Polygon", coordinates: square(14, 35.8, 0.4) } },
  ],
};
const table = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "rate", type: "number" },
  ],
  rows: [["Ukraine", "UKR", 0.98], ["Malta", "MLT", 1.1], ["Europe", "OWID_EUR", 1.4], ["Africa", null, 4.1]],
};

describe("pointSeats", () => {
  it("should read coordinates from the columns the beat names when data.json has them", () => {
    const t = { columns: [{ name: "x", type: "number" }, { name: "y", type: "number" }], rows: [[2.35, 48.85]] };
    expect(pointSeats(t, { lon: "x", lat: "y" }, geo).at(t.rows[0])).toEqual([2.35, 48.85]);
  });

  it("should seat a row on its country's largest outline when data.json names places by code", () => {
    const [lon, lat] = pointSeats(table, { lon: "lon", lat: "lat" }, geo).at(table.rows[0])!;
    expect(lon > 22 && lon < 32 && lat > 45 && lat < 55).toBe(true);
  });

  // The same check: Natural Earth gives Kosovo no ISO code ("-99"), OWID writes OWID_KOS, and the plate asked the
  // journalist to say Kosovo was "not on the map" while its outline was drawn.
  it("should seat Kosovo, whose outline carries no ISO code, by OWID_KOS or XKX", () => {
    const g = { ...geo, features: [...geo.features, { type: "Feature", properties: { iso: "-99", name: "Kosovo" }, geometry: { type: "Polygon", coordinates: square(20.5, 42.3, 1) } }] };
    const t = { ...table, rows: [...table.rows, ["Kosovo", "OWID_KOS", 1.5], ["Kosovo", "XKX", 1.5]] };
    const seats = pointSeats(t, {}, g);
    expect([seats.at(t.rows[4]), seats.at(t.rows[5])].every((s) => s && s[0] > 20.5 && s[0] < 21.5)).toBe(true);
  });

  it("should seat no row on an outline that only says it has no code", () => {
    const g = { ...geo, features: [...geo.features, { type: "Feature", properties: { iso: "-99", name: "N. Cyprus" }, geometry: { type: "Polygon", coordinates: square(33, 35, 1) } }] };
    const t = { ...table, rows: [...table.rows, ["?", "-99", 1]] };
    expect(pointSeats(t, {}, g).at(t.rows[4])).toBeNull();
  });

  it("should leave out a row whose code has no outline on the map, and count it", () => {
    const seats = pointSeats(table, { lon: "lon", lat: "lat" }, geo);
    expect(table.rows.filter((r) => !seats.at(r)).length).toBe(2);
  });

  it("should take the code column the beat names as key, over one holding more codes", () => {
    const t = {
      columns: [{ name: "home", type: "text" }, { name: "iso", type: "text" }, { name: "n", type: "number" }],
      rows: [["UKR", "MLT", 1], ["UKR", null, 2], ["MLT", null, 3]],
    };
    expect(pointSeats(t, { key: "iso" }, geo).column).toBe("iso");
  });

  it("should refuse a table with neither coordinates nor codes, naming both ways to place a circle", () => {
    const t = { columns: [{ name: "city", type: "text" }, { name: "n", type: "number" }], rows: [["Lyon", 3]] };
    expect(() => pointSeats(t, { lon: "lon", lat: "lat" }, geo)).toThrow(/lon and lat naming two columns of data\.json, or key naming its column of ISO codes/);
  });
});

describe("the bubble-map gesture kits", () => {
  for (const kit of ["static", "web", "video", "scrolly"].map((f) => `${f}/proportional-symbol-symbol-bubble-map.gestures`).concat("static/proportional-symbol-symbol-bubble-map"))
    it(`should place the circles of ${kit} through pointSeats`, () => {
      const src = readFileSync(join(import.meta.dirname, "..", "craft", kit, "render-beat.mjs"), "utf8");
      expect(src).toMatch(/pointSeats\(table, beat, /);
    });
});
