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
    ],
  }),
);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const TITLE = "Kalamata recorded the highest daily maximum, 42.6 °C; Larissa had the highest median, 36.4 °C.";

describe("a figure that is one group's aggregate", () => {
  it("should name the aggregate and the group, not one row of it", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [34.0, 36.4, 30.2], "columns", dataPath)).toThrow(
      /42\.6 is the maximum of "tmax_c" over the 3 rows where entity = "Kalamata"/,
    );
  });
  it("should not send the model to one date", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [34.0, 36.4, 30.2], "columns", dataPath)).not.toThrow(/date = /);
  });
});
