// sealed6-gr-summer-maxima (qwen3.5-9b, 2026-12-09): the takeaway names two measures — Kalamata's maximum, 42.6, and
// Larissa's median, 36.4. The bars drew each station's maximum and a compare note printed "Διάμεση: 36,4"; the guard
// knew only the bars and refused 36.4 three times running. A title figure a gesture prints on the plate passes when the
// data holds it as a group's aggregate; one the data does not hold is still refused.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "printed-note-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const data = join(dir, "data.json");
const rows: (string | number)[][] = [];
for (const [entity, temps] of [["Larissa", [35, 36.4, 38, 34, 37]], ["Kalamata", [33, 42.6, 31, 30, 32]], ["Athens", [30, 31, 32, 33, 29]]] as const)
  temps.forEach((t, i) => rows.push([entity, `2024-07-0${i + 1}`, t]));
writeFileSync(data, JSON.stringify({ columns: [{ name: "entity", type: "text" }, { name: "date" }, { name: "tmax_c" }], rows }));
const title = "In summer 2024 Kalamata reached 42.6 °C; Larissa had the highest median, 36.4 °C.";
const bars = [42.6, 38, 33];

describe("a title figure a gesture prints", () => {
  it("should pass when the data holds it as a group's aggregate", () => {
    expect(() => assertHeadlineNumbersDrawn(title, bars, "bars", data, { printed: ["Median: 36,4"] })).not.toThrow();
  });
  it("should still be refused when no gesture prints it", () => {
    expect(() => assertHeadlineNumbersDrawn(title, bars, "bars", data)).toThrow(/36\.4/);
  });
  it("should still be refused when the data does not hold it", () => {
    expect(() => assertHeadlineNumbersDrawn(title.replace("36.4", "36.9"), bars, "bars", data, { printed: ["Median: 36,9"] })).toThrow(/36\.9/);
  });
});

describe("a refused group aggregate where the kit counts notes", () => {
  it("should offer to print it in a gesture's note", () => {
    expect(() => assertHeadlineNumbersDrawn(title, bars, "bars", data, { printed: [] })).toThrow(/gesture's note/);
  });
  it("should not offer notes where the kit does not count them", () => {
    expect(() => assertHeadlineNumbersDrawn(title, bars, "bars", data)).not.toThrow(/gesture's note/);
  });
});
