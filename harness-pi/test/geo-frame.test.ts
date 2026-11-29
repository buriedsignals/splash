// The flow kits framed a fixed Europe camera: a flow from Senegal to its neighbours had no seat in it and was refused
// with "widen bounds". The camera now follows the story's countries (Rémy, 2026-11-28).
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cameraOnCountries, cameraOverPoints } from "../craft/_shared/geo-frame.mjs";

const CRAFT = join(import.meta.dir, "..", "craft");
const world = JSON.parse(readFileSync(join(CRAFT, "_shared", "shapes.geojson"), "utf8")).features;
const EUROPE: [[number, number], [number, number]] = [[-25, 34], [48, 68]];
const holds = (cam: number[][], lon: number, lat: number) => lon >= cam[0][0] && lon <= cam[1][0] && lat >= cam[0][1] && lat <= cam[1][1];

describe("a camera on the story's countries", () => {
  it("should keep the worked example's camera when every country fits in it", () => {
    expect(cameraOnCountries(world, ["UKR", "POL", "DEU", "CZE"], EUROPE)).toBe(EUROPE);
  });
  it("should frame West Africa for a flow from Senegal", () => {
    const cam = cameraOnCountries(world, ["SEN", "MLI", "GIN", "CIV"], EUROPE);
    expect([holds(cam, -14.5, 14.5), holds(cam, -5.5, 7.5)]).toEqual([true, true]);
  });
  it("should not let the Azores or the Canaries pull the camera off Iberia", () => {
    const iberia: [[number, number], [number, number]] = [[-10, 35], [5, 45]];
    expect(cameraOnCountries(world, ["PRT", "ESP"], iberia)).toBe(iberia);
  });
});

describe("a camera over the story's points", () => {
  const SITES_EU = [[30.1, 47.5], [16.5, 49.1], [2.3, 48.9], [-8.6, 41.1]];
  const SITES_BR = [[-42.8, -5.2], [-35.9, -9.7], [-51, -29]];
  it("should keep the worked example's camera when every point and country fits in it", () => {
    expect(cameraOverPoints(world, SITES_EU, ["UKR"], EUROPE)).toBe(EUROPE);
  });
  it("should accept points given as { lon, lat }", () => {
    expect(cameraOverPoints(world, SITES_EU.map(([lon, lat]) => ({ lon, lat })), [], EUROPE)).toBe(EUROPE);
  });
  it("should hold every Brazilian site", () => {
    const cam = cameraOverPoints(world, SITES_BR, [], EUROPE);
    expect(SITES_BR.every(([lon, lat]) => holds(cam, lon, lat))).toBe(true);
  });
  it("should hold Brazil's main parts when the story names Brazil", () => {
    const cam = cameraOverPoints(world, SITES_BR, ["BRA"], EUROPE);
    expect([holds(cam, -73.5, -33.5), holds(cam, -34.8, 5)]).toEqual([true, true]);
  });
  it("should pad a lone point instead of collapsing to it", () => {
    const [[w, s], [e, n]] = cameraOverPoints(world, [[-47.9, -15.8]], [], EUROPE);
    expect(e - w >= 4 && n - s >= 4).toBe(true);
  });
  it("should keep a lone site in Fiji within 180 degrees of longitude", () => {
    const cam = cameraOverPoints(world, [[178.4, -18.1]], ["FJI"], EUROPE);
    expect(cam[1][0] - cam[0][0] <= 180 && holds(cam, 178.4, -18.1)).toBe(true);
  });
  it("should not span the globe for sites on both sides of the antimeridian", () => {
    const cam = cameraOverPoints(world, [[179.2, -16.5], [178.4, -18.1], [-178.1, -14.3]], [], EUROPE);
    expect(cam[1][0] - cam[0][0] <= 180).toBe(true);
  });
  it("should stay inside the Mercator latitudes", () => {
    const cam = cameraOverPoints(world, [[-40, 83.5], [-20, 70]], [], EUROPE);
    expect(cam[0][1] >= -84 && cam[1][1] <= 84).toBe(true);
  });
});

describe("the flow kits' camera", () => {
  it("should follow the flow's countries in all four formats", () => {
    const read = (f: string) => readFileSync(join(CRAFT, f, "flow-map-route-and-origin-destination.gestures", "render-beat.mjs"), "utf8");
    expect(["static", "web", "video", "scrolly"].every((f) => /beat\.bounds \?\? cameraOnCountries\(/.test(read(f)))).toBe(true);
  });
});
