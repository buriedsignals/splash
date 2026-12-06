// sealed6-syria-refugees-flow run 4 (12B, 2026-12-06): Syria's refugees in Jordan, Lebanon, Iraq and Egypt were refused
// "has no seat on the map": the flow-map scrolly seats a country at the mean of its vertices inside a fixed Europe
// window (34°N to 72°N), and Jordan and Egypt have none there. A country with no vertex in the window takes all of its own.
import { describe, expect, it } from "bun:test";
import { seatsOf } from "../craft/scrolly/flow-map-route-and-origin-destination/seats.mjs";

const square = (iso: string, west: number, south: number, size = 2) => ({
  properties: { iso },
  geometry: { type: "Polygon", coordinates: [[[west, south], [west + size, south], [west + size, south + size], [west, south + size], [west, south]]] },
});
const identity = (p: number[]) => p;
const WINDOW = { west: -25, east: 45, south: 34, north: 72 };
const geo = { features: [square("DEU", 8, 48), square("JOR", 35, 30), square("FRA", 2, 44), square("GUF", -54, 3), square("ATA", -60, -90, 6)] };
// The shared projection refuses a latitude past Web Mercator's limit, as the kit's own does.
const mercator = (p: number[]) => {
  if (Math.abs(p[1]) > 85.05) throw new Error(`latitude ${p[1]} is beyond the Web Mercator limit`);
  return p;
};

describe("the seat of each country on the flow map", () => {
  it("should seat a country that lies wholly outside the window", () => {
    expect(seatsOf(geo, WINDOW, identity, identity).JOR).toEqual([35.8, 30.8]);
  });
  it("should keep a country with vertices inside the window seated by those alone", () => {
    expect(seatsOf(geo, WINDOW, identity, identity).DEU).toEqual([8.8, 48.8]);
  });
});

// The first rerun (2026-12-06) refused "latitude -89.999 is beyond the Web Mercator limit": every vertex was projected,
// Antarctica's pole among them. Vertices past the limit are left out of a seat.
describe("a country that reaches past Web Mercator's limit", () => {
  it("should seat every country without projecting a pole", () => {
    expect(seatsOf(geo, WINDOW, mercator, identity).JOR).toEqual([35.8, 30.8]);
  });
});

