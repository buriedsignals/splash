// sealed6-me-water-stress run 2 (12B, 2026-12-06): a choropleth of water stress under "Kuwait withdrew 3,850.5 per cent …
// the United Arab Emirates at 1,509.9 per cent" was refused "states 9, which the drawn places do not contain": the title's
// figures were read as "1,509" and "9", the grouped thousands without their decimal tail.
import { describe, expect, it } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "grouped-decimal-"));
const dataPath = join(dir, "data.json");
writeFileSync(dataPath, JSON.stringify({ columns: [{ name: "entity" }, { name: "water_stress_pct" }], rows: [["Kuwait", 3850.5], ["United Arab Emirates", 1509.9], ["Saudi Arabia", 974.2], ["Qatar", 431], ["Lebanon", 12.4]] }));
const TITLE = "In 2022 Kuwait withdrew 3,850.5 per cent of its renewable freshwater, ahead of the United Arab Emirates at 1,509.9 per cent.";

describe("a thousands-grouped figure with decimals in a title", () => {
  it("should be read whole and found among the drawn places", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [3850.5, 1509.9, 974.2, 431, 12.4], "places", dataPath, { percent: true })).not.toThrow();
  });
});
