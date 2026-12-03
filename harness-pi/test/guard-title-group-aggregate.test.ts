// sealed6-gr-summer-maxima web (12B, 2026-12-03): the takeaway "Kalamata recorded the highest daily maximum, 42.6 °C;
// Larissa and Elliniko had the highest median, 36.4 °C" over a table of daily readings. The refusal located 42.6 in
// Kalamata's row of 18 July and said to draw that column "filtered to rows like that one (keep date = 2024-07-18)":
// one day, where the figure is each station's maximum over the summer.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "group-aggregate-"));
const dataPath = join(dir, "data.json");
const day = (entity: string, d: number, t: number) => [entity, `2024-07-${String(d).padStart(2, "0")}`, t];
writeFileSync(
  dataPath,
  JSON.stringify({
    columns: [{ name: "entity" }, { name: "date" }, { name: "tmax_c" }],
    rows: [
      day("Kalamata", 1, 33.1), day("Kalamata", 2, 42.6), day("Kalamata", 3, 34.0),
      day("Larissa", 1, 36.4), day("Larissa", 2, 38.0), day("Larissa", 3, 35.0),
      day("Corfu", 1, 30.2), day("Corfu", 2, 31.5), day("Corfu", 3, 29.9),
      // 2023: other summers, which the 2024 aggregates must leave out (one of them shares a day with 36.4).
      ["Kalamata", "2023-07-01", 44.4], ["Larissa", "2023-07-01", 36.4], ["Corfu", "2023-07-01", 36.4],
      ["Kalamata", "2023-07-02", 30.0], ["Larissa", "2023-07-02", 31.0], ["Corfu", "2023-07-02", 29.0],
    ],
  }),
);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const TITLE = "In summer 2024 Kalamata recorded the highest daily maximum, 42.6 °C; Larissa had the highest median, 36.4 °C.";

describe("a figure that is one group's aggregate", () => {
  it("should name the aggregate and the group, not one row of it", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [34.0, 36.4, 30.2], "columns", dataPath)).toThrow(
      /42\.6 is the maximum of "tmax_c" over the 3 rows where entity = "Kalamata" in 2024/,
    );
  });
  it("should not send the model to one date", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [34.0, 36.4, 30.2], "columns", dataPath)).not.toThrow(/date = /);
  });
});

// Run 3 (12B, 2026-12-03): 36.4 was named "the maximum of tmax_c over the 4 rows where date = 2020-07-23", a date read
// as a group. The groups are the table's entities, and the rows are the year the title names.
describe("a figure two groups share as their median", () => {
  it("should read it over the year the title names, by entity", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [42.6, 38.0, 31.5], "marks", dataPath)).toThrow(
      /36\.4 is the median of "tmax_c" over the 3 rows where entity = "Larissa" in 2024/,
    );
  });
});


// Run 4 (12B, 2026-12-03): the bars drew each station's maximum over every summer (44.4, 44, 43, 42.2, 40.4, 40), whose
// mean, 42.33, sits within 2 % of the title's 42.6. The refusal said to check "the columns each mark sums or divides
// by": a mean the title never meant. 42.6 is Kalamata's 2024 maximum, and the hint says so.
describe("a figure a group aggregate explains, near the marks' mean", () => {
  it("should name the aggregate, not the mean", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [44.4, 44, 43, 42.2, 40.4, 40], "bars", dataPath)).toThrow(
      /42\.6 is the maximum of "tmax_c" over the 3 rows where entity = "Kalamata" in 2024/,
    );
  });
});

// Run 5 (12B, 2026-12-03): the hint named Kalamata's maximum and Larissa's median, then said "draw one mark per entity,
// each its aggregate": one mark cannot be both, and the 12B drew Kalamata's maximum beside the others' medians, a
// measure no reader can name. Two kinds of aggregate are drawn as the readings themselves, each group's in its row.
describe("figures that are aggregates of two kinds", () => {
  it("should ask for every reading of the year, by entity", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [34.0, 38.0, 30.2], "marks", dataPath)).toThrow(
      /two kinds of aggregate \(maximum, median\): draw every reading of 2024 as its own mark, in its entity's row/,
    );
  });
});
