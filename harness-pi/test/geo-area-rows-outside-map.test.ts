import { describe, expect, it } from "bun:test";
import { rowsOnMap } from "../craft/_shared/world-codes.mjs";

// sealed2-fr-europe-lowest (Gemma 12B, Osaurus, 2026-11-24): the beat passed every country of data.json to the Europe
// choropleth. YEM, ZMB, ZWE… are real codes the 64 shapes do not hold, and the refusal told the model each one was a
// misspelling of GBR ("closest: uk"); three craft sessions failed on it in a row. A real code outside the map is a row
// the map cannot draw, not a key to correct.
describe("rowsOnMap", () => {
  const drawable = new Set(["FRA", "DEU", "UKR", "MLT"]);
  const rows = [
    { key: "FRA", name: "France", value: 1.6 },
    { key: "YEM", name: "Yemen", value: 3.6 },
    { key: "OWID_WRL", name: "World", value: 2.2 },
    { key: "France", name: "France", value: 1.6 },
  ];

  it("should leave out a row whose key is a real country code outside the map", () => {
    expect(rowsOnMap(rows, drawable).outside.map((r) => r.key)).toContain("YEM");
  });

  it("should leave out a row keyed by an aggregate code", () => {
    expect(rowsOnMap(rows, drawable).outside.map((r) => r.key)).toContain("OWID_WRL");
  });

  it("should keep a key that is no code, for the refusal that names its code", () => {
    expect(rowsOnMap(rows, drawable).kept.map((r) => r.key)).toEqual(["FRA", "France"]);
  });

  it("should keep a three-letter key that is no real code, so a typo is still refused", () => {
    expect(rowsOnMap([{ key: "CZK", name: "Czechia", value: 1.4 }], drawable).kept.length).toBe(1);
  });
});
