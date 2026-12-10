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

// sealed6-gr-summer-maxima (2026-12-10): the craft brief said "For EACH column below keep ONE value" over six stations
// whose daily readings are the story.
describe("a table of readings per group", () => {
  const day = (name: string, xs: number[]) => xs.map((x, i) => [name, `2024-07-0${i + 1}`, x]);
  const readings = {
    columns: [{ name: "entity", type: "text" }, { name: "date", type: "date" }, { name: "tmax_c", type: "number" }],
    rows: [...day("Kalamata", [33.1, 42.6, 34, 33, 35.2]), ...day("Larissa", [36.4, 38, 35, 37.1, 35.9])],
  };
  const told = "In summer 2024 Kalamata recorded the highest daily maximum, 42.6 °C; Larissa had the highest median, 36.4 °C.";
  it("should keep every group when the takeaway states two statistics of them", () => {
    expect(dataSummary(write(readings), told)).toContain("Keep EVERY entity, and only the rows of 2024");
  });
  const build = (t: { columns: unknown[]; rows: unknown[][] }) => {
    const code = dataSummary(write(t), told).match(/```js\n([\s\S]*?)```/)![1];
    return new Function("table", `${code}\nreturn rows;`)(t) as { name: string; values: number[] }[];
  };
  it("should hand over lines that build each group with its name and readings", () => {
    expect(build(readings)).toEqual([
      { name: "Kalamata", values: [33.1, 42.6, 34, 33, 35.2] },
      { name: "Larissa", values: [36.4, 38, 35, 37.1, 35.9] },
    ]);
  });
  it("should leave another year and an empty reading out of those lines", () => {
    const more = { ...readings, rows: [...readings.rows, ["Larissa", "2023-07-01", 44], ["Larissa", "2024-07-09", null]] };
    expect(build(more)[1]!.values).toEqual([36.4, 38, 35, 37.1, 35.9]);
  });
  it("should not ask for one value per column there", () => {
    expect(dataSummary(write(readings), told)).not.toContain("keep ONE value");
  });
  it("should still ask for one value when the takeaway follows one series", () => {
    expect(dataSummary(write(readings), "Kalamata reached 42.6 °C in 2024.")).toContain("keep ONE value");
  });
});
