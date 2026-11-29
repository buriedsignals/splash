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
