import { describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fallbackFits } from "../src/craft-kit.ts";

// A per-type kit whose contract draws Europe only (craft/web/choropleth) cannot take over a world map
// (sealed4-el-world-map, Qwen3.5-9B, 2026-11-29: 15 minutes on a kit that could never draw the data).
const kit = (contract: string) => {
  const dir = mkdtempSync(join(tmpdir(), "kit-"));
  writeFileSync(join(dir, "CONTRACT.md"), contract);
  return dir;
};
const beat = (codes: string[]) => {
  const dir = mkdtempSync(join(tmpdir(), "beat-"));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "data.json"), JSON.stringify({ columns: [{ name: "entity" }, { name: "code" }, { name: "value" }], rows: codes.map((c, i) => [`P${i}`, c, i]) }));
  return dir;
};
const EUROPE_KIT = "# Choropleth\n\n**Europe only.** The camera holds Europe and its neighbours.\n";
const WORLD = ["AFG", "BRA", "CHN", "IND", "NGA", "USA", "FRA", "DEU"];
const EUROPE = ["FRA", "DEU", "ESP", "ITA", "POL", "SWE", "TUR"];

describe("fallbackFits", () => {
  it("should refuse a Europe-only kit for a beat whose countries are mostly outside Europe", () => {
    expect(fallbackFits(beat(WORLD), kit(EUROPE_KIT))).toBe(false);
  });
  it("should allow a Europe-only kit for a European beat", () => {
    expect(fallbackFits(beat(EUROPE), kit(EUROPE_KIT))).toBe(true);
  });
  it("should allow a kit that names no region", () => {
    expect(fallbackFits(beat(WORLD), kit("# Bars\n"))).toBe(true);
  });
  it("should allow a beat with no country codes", () => {
    expect(fallbackFits(beat(["a", "b", "c"]), kit(EUROPE_KIT))).toBe(true);
  });
});

// sealed5-us-states-map (Qwen3.5-9B, 2026-11-30): the beat's places are US states ("US-AL"), no country code, and the
// world-keyed per-type choropleth took over for 15 minutes on rows it can never draw.
describe("fallbackFits on subdivisions", () => {
  const STATES = ["US-AL", "US-AK", "US-DC", "US-SD", "US-NY", "US-TX"];
  it("should refuse a country-keyed map kit for a beat whose places are subdivisions", () => {
    expect(fallbackFits(beat(STATES), kit("# Choropleth\n\niso must be the ISO 3166 alpha-3 code (iso3Of).\n"))).toBe(false);
  });
  it("should allow a map kit that draws subdivisions", () => {
    expect(fallbackFits(beat(STATES), kit("# Choropleth\n\nalpha-3, or an ISO 3166-2 code for an admin1 map.\n"))).toBe(true);
  });
  it("should allow a kit that keys no place", () => {
    expect(fallbackFits(beat(STATES), kit("# Bars\n"))).toBe(true);
  });
});
