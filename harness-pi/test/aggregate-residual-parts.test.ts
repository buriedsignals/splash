// sealed6-pl-exports-partners (12B, 2026-12-06): a donut of Poland's exports by partner, whose 380.3 bn total counts
// Comtrade's unallocated rows ("Areas, nes", "Bunkers", "Special Categories"…), was bounced between two refusals: the
// parts guard asked for those rows (the drawn whole is not the data's), the aggregate guard forbade them (not a
// country code). A residual is a part of the whole that no country holds, not an aggregate of countries.
import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertNoAggregates } from "../craft/_shared/guards.mjs";

const story = () => {
  const dir = mkdtempSync(join(tmpdir(), "splash-residual-"));
  writeFileSync(
    join(dir, "data.json"),
    JSON.stringify({
      columns: [{ name: "partner", type: "text" }, { name: "code", type: "text" }, { name: "exports_usd", type: "number" }],
      rows: [["Germany", "DEU", 102.9], ["Czechia", "CZE", 23.2], ["France", "FRA", 23.1], ["United Kingdom", "GBR", 20.1], ["Netherlands", "NLD", 17.5], ["Italy", "ITA", 16.0], ["Sweden", "SWE", 8.8], ["Spain", "ESP", 8.2], ["Hungary", "HUN", 7.9], ["Slovakia", "SVK", 7.8], ["Austria", "AUT", 7.1], ["Belgium", "BEL", 7.0], ["Romania", "ROU", 6.8], ["Areas, nes", "_X", 1.07], ["Bunkers", "X1", 0.52], ["Other Asia, nes", "S19", 0.34], ["Special Categories", "XX", 0.00001], ["Africa", "F97", 3.1]],
    }),
  );
  return dir;
};

describe("a residual row among countries", () => {
  it("should not be refused as an aggregate", () => {
    expect(() => assertNoAggregates(["Germany", "Czechia", "Areas, nes", "Bunkers", "Other Asia, nes", "Special Categories"], story())).not.toThrow();
  });
  it("should still refuse a continent drawn among countries", () => {
    expect(() => assertNoAggregates(["Germany", "Czechia", "Africa"], story())).toThrow(/"Africa" is an aggregate/);
  });
});
