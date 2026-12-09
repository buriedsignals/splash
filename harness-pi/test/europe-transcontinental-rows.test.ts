// An Eurostat table titled about Europe holds Cyprus (an EU member) and Turkey; the geo kits dropped both as "outside
// Europe" (UN M49 places them in Asia), so the drawn mean left the title's (alt-figure.test.ts, kept Qwen run).
import { describe, expect, it } from "bun:test";
import { join } from "node:path";

const { rowsInRegion } = await import(join(import.meta.dir, "..", "craft", "_shared", "gesture-geo-area-run.mjs"));
const rows = ["FRA", "DEU", "CYP", "TUR", "GEO", "JPN"].map((key) => ({ key, name: key, value: 1 }));
const scoped = rowsInRegion(rows, "Half of Europe is low-carbon");

describe("a Europe takeaway's rows", () => {
  it("should keep the European Union's and the Council of Europe's transcontinental members", () => {
    expect(scoped.kept.map((r: { key: string }) => r.key)).toEqual(["FRA", "DEU", "CYP", "TUR", "GEO"]);
  });
  it("should still leave out a place no reading puts in Europe", () => {
    expect(scoped.outside.map((r: { key: string }) => r.key)).toEqual(["JPN"]);
  });
});
