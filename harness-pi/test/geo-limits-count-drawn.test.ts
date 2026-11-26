import { describe, expect, it } from "bun:test";
import { limitsCounted } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed2-fr-europe-lowest static choropleth (12B, Osaurus, 2026-11-26): the beat passed every country of data.json for
// "Europe", the map kept the 61 its window holds, the alt was recounted to 61 — and the standfirst still printed
// "Fertility rate in 2023, 238 European countries."
const rows = Array.from({ length: 63 }, (_, i) => ({ key: `K${i}`, name: `P${i}`, value: i < 61 ? 1 + i / 100 : null }));

describe("a standfirst that counts the places the beat holds, over a map that left some out", () => {
  it("should count the places the map draws with a value", () => {
    expect(limitsCounted(["Fertility rate in 2023, 238 European countries."], 238, 238, rows)).toEqual(["Fertility rate in 2023, 61 European countries."]);
  });
  it("should leave a count the map draws as it is", () => {
    expect(limitsCounted(["Fertility rate in 2023, 61 European countries."], 238, 238, rows)).toEqual(["Fertility rate in 2023, 61 European countries."]);
  });
  it("should still count one place per row when the beat gave a row per place and year", () => {
    expect(limitsCounted(["Across 189 countries."], 189, 61, rows.slice(0, 61))).toEqual(["Across 61 countries."]);
  });
});
