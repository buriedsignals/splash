// One geography for every map kit: countries anywhere and, when the keys name them, subdivisions (craft/_shared/places.mjs).
import { describe, expect, it } from "bun:test";
import { join } from "node:path";
import { readPlaces, unknownPlaces } from "../craft/_shared/places.mjs";
import { cameraFor } from "../craft/_shared/geo-frame.mjs";

const SHARED = join(import.meta.dir, "..", "craft", "_shared");
const PROVINCES = ["CA-ON", "CA-QC", "CA-BC", "CA-AB"];

describe("readPlaces", () => {
  it("should carry a shape for every Canadian province a beat keys", () => {
    const places = readPlaces(SHARED, PROVINCES);
    expect(unknownPlaces(places.features, PROVINCES)).toEqual([]);
  });

  it("should carry countries outside Europe", () => {
    const codes = ["BRA", "NGA", "IND", "AUS", "CAN"];
    expect(unknownPlaces(readPlaces(SHARED, codes).features, codes)).toEqual(
      [],
    );
  });

  it("should frame Canada's provinces on Canada, not the Europe window", () => {
    const places = readPlaces(SHARED, PROVINCES);
    const [[west], [east]] = cameraFor(places.features, PROVINCES);
    expect(west < -100 && east < -40).toBe(true);
  });

  it("should leave the countries alone when no key is a subdivision", () => {
    const places = readPlaces(SHARED, ["FRA", "DEU"]);
    expect(
      places.features.some(
        (f: { properties: { iso: string } }) => f.properties.iso === "CA-ON",
      ),
    ).toBe(false);
  });
});
