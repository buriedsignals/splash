// The flow kits framed a fixed Europe camera: a flow from Senegal to its neighbours had no seat in it and was refused
// with "widen bounds". The camera now follows the story's countries (Rémy, 2026-11-28).
import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cameraOnCountries } from "../craft/_shared/geo-frame.mjs";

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

describe("the flow kits' camera", () => {
  it("should follow the flow's countries in all four formats", () => {
    const read = (f: string) => readFileSync(join(CRAFT, f, "flow-map-route-and-origin-destination.gestures", "render-beat.mjs"), "utf8");
    expect(["static", "web", "video", "scrolly"].every((f) => /beat\.bounds \?\? cameraOnCountries\(/.test(read(f)))).toBe(true);
  });
});
