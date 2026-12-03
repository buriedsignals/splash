// sealed6-gr-summer-maxima run 8 (12B, 2026-12-03): a bar per station over a table of daily readings was refused
// "rows holds the same name twice: give each row ONE value (filter data.json to one year / one series)" three times.
// Filtering to one year still leaves eighty readings a station: each bar is the station's aggregate over its rows.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sameNameHint } from "../src/tools/run.ts";

const story = mkdtempSync(join(tmpdir(), "same-name-"));
const dir = join(story, "beats", "1");
mkdirSync(dir, { recursive: true });
writeFileSync(join(story, "STORYBOARD.md"), '---\ntakeaway: "In summer 2024 Kalamata recorded the highest maximum, 42.6 °C."\n---\n');
const rows = ["Kalamata", "Larissa", "Corfu"].flatMap((e) => [1, 2, 3].flatMap((d) => [[e, `2024-07-0${d}`, 30 + d], [e, `2023-07-0${d}`, 29 + d]]));
writeFileSync(join(dir, "data.json"), JSON.stringify({ columns: [{ name: "entity" }, { name: "date" }, { name: "tmax_c" }], rows }));
afterAll(() => rmSync(story, { recursive: true, force: true }));

const REFUSAL = "REFUSED — rows holds the same name twice: give each row ONE value (filter data.json to one year / one series)";

describe("a name held twice over a table of many rows per thing", () => {
  it("should say each row is the thing's aggregate over its rows of the year", () => {
    expect(sameNameHint(dir, REFUSAL)).toContain('data.json holds 6 rows per entity: each row of the chart is one entity\'s aggregate over its rows of 2024');
  });
  it("should say nothing for another refusal", () => {
    expect(sameNameHint(dir, "REFUSED — the title states 42.6")).toBe("");
  });
});
