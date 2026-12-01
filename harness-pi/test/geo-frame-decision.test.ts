// One camera for every map (plan U13): the Europe window only when every place is Europe's, otherwise the places' own
// padded box, never across the globe. sealed5 framed BR states and Oceania studies through per-kit Europe windows.
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cameraFor, EUROPE_WINDOW } from "../craft/_shared/geo-frame.mjs";
import { frameFor } from "../craft/_shared/gesture-geo-area-shapes.mjs";

const SHARED = join(import.meta.dir, "..", "craft", "_shared");
const world = JSON.parse(readFileSync(join(SHARED, "shapes.geojson"), "utf8")).features;
const admin1 = JSON.parse(readFileSync(join(SHARED, "admin1.geojson"), "utf8")).features;
const all = [...world, ...admin1];
const brStates = admin1.filter((f: { properties: { adm0: string } }) => f.properties.adm0 === "BRA").map((f: { properties: { iso: string } }) => f.properties.iso);
type Box = [[number, number], [number, number]];
const holds = (cam: Box, lon: number, lat: number) => lon >= cam[0][0] && lon <= cam[1][0] && lat >= cam[0][1] && lat <= cam[1][1];
const width = (cam: Box) => cam[1][0] - cam[0][0];

describe("one camera for any set of places", () => {
  it("should frame Brazil for the 27 Brazilian states", () => {
    const cam = cameraFor(all, brStates);
    expect([brStates.length, holds(cam, -47.9, -15.8), holds(cam, -60, -3), holds(cam, -25, 20)]).toEqual([27, true, true, false]);
  });

  it("should frame Nevada alone, padded, without the rest of the United States", () => {
    const cam = cameraFor(all, ["US-NV"]);
    expect([holds(cam, -116.5, 39), holds(cam, -120.5, 41.5), holds(cam, -80, 35)]).toEqual([true, true, false]);
  });

  it("should frame Oceania on the Pacific, not the world", () => {
    const cam = cameraFor(all, ["AUS", "NZL", "FJI", "PNG"]);
    expect([holds(cam, 133, -25), holds(cam, 174, -41), holds(cam, 178, -17.8), holds(cam, 0, 0)]).toEqual([true, true, true, false]);
  });

  it("should return the Europe window for places all in Europe", () => {
    expect(cameraFor(all, ["FRA", "DEU", "POL", "ITA"])).toBe(EUROPE_WINDOW);
  });

  it("should never return the Europe window for Europe and Brazil together", () => {
    const cam = cameraFor(all, ["FRA", "DEU", "BRA"]);
    expect([cam === EUROPE_WINDOW, holds(cam, -47.9, -15.8), holds(cam, 2.3, 48.8)]).toEqual([false, true, true]);
  });

  it("should not span the globe for places either side of the antimeridian", () => {
    expect(width(cameraFor(all, ["FJI", "NZL"]))).toBeLessThan(180);
  });
});

describe("the projection frame and the camera agree", () => {
  const featuresOf = (codes: string[]) => all.filter((f: { properties: { iso: string } }) => codes.includes(f.properties.iso));

  it("should use the Europe frame exactly when the camera is the Europe window", () => {
    expect(frameFor(featuresOf(["FRA", "DEU", "POL", "ITA"])).name).toBe("europe");
  });

  it("should leave the Europe frame for Brazil's states", () => {
    expect(frameFor(featuresOf(brStates)).name).not.toBe("europe");
  });
});
