import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { dataSummary } from "../src/data-summary.ts";

// sealed-itu-online-extremes (12B, 2026-11-23): data.json mixed "East Asia and Pacific (WB)" and income groups with
// countries; the render was refused for an aggregate 10 times, the 12B listing aggregates by hand and missing one.
const table = {
  columns: [
    { name: "entity", type: "string" },
    { name: "code", type: "string" },
    { name: "year", type: "number" },
    { name: "share", type: "number" },
  ],
  rows: [
    ["Afghanistan", "AFG", 2024, 17.7],
    ["Burundi", "BDI", 2024, 8.6],
    ["Chad", "TCD", 2024, 12.6],
    ["Niger", "NER", 2024, 16.9],
    ["Malawi", "MWI", 2024, 17.9],
    ["Uganda", "UGA", 2024, 8.9],
    ["Somalia", "SOM", 2024, 19.9],
    ["Africa", "", 2024, 38.2],
    ["East Asia and Pacific (WB)", "", 2024, 77.0],
  ],
};
const write = (t: unknown) => {
  const p = join(mkdtempSync(join(tmpdir(), "ds-")), "data.json");
  writeFileSync(p, JSON.stringify(t));
  return p;
};

describe("the data summary in front of the craft prompt", () => {
  it("should give the filter that keeps countries when a code column tells them from aggregates", () => {
    expect(dataSummary(write(table), "")).toContain(`/^([A-Z]{3}|OWID_KOS)$/.test(row[table.columns.findIndex((c) => c.name === "code")])`);
  });

  it("should name the aggregates that filter drops", () => {
    expect(dataSummary(write(table), "")).toContain(`"East Asia and Pacific (WB)"`);
  });

  it("should keep an aggregate the takeaway names", () => {
    expect(dataSummary(write(table), "Africa trails every other region.")).toContain(`except "Africa"`);
  });

  it("should say nothing of aggregates when the table holds none", () => {
    expect(dataSummary(write({ ...table, rows: table.rows.slice(0, 7) }), "")).not.toContain("aggregate");
  });
});

// sealed6-pl-exports-partners run 2 (12B, 2026-12-06): the summary told the model to drop Comtrade's "Areas, nes" and
// "Bunkers" as aggregates, and the parts guard then refused a whole of 221 of 227 rows, three times running.
describe("a residual row in the data summary", () => {
  const residual = { ...table, rows: [...table.rows.slice(0, 7), ["Areas, nes", "_X", 2024, 1.1], ["Bunkers", "X1", 2024, 0.5]] };
  it("should not call a residual an aggregate", () => {
    expect(dataSummary(write(residual), "")).not.toContain("aggregate");
  });
  it("should keep the residuals in the filter beside the countries when aggregates are dropped", () => {
    expect(dataSummary(write({ ...residual, rows: [...residual.rows, ["Africa", "", 2024, 38.2]] }), "")).toContain(`["Areas, nes","Bunkers"].includes(`);
  });
});
