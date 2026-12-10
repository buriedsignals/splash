// sealed6-gr-summer-maxima on Qwen3.5-9B (2026-12-10): byEntity was keyed on r[ENTITY] after a .map() that kept only
// { date, value }, so its one row was { name: undefined, values: [2273 numbers] }. "no row of rows holds the readings a
// box plot draws" sent it to the dates, then to the title a NOTE above the refusal spoke of, until the 15-minute cap.
import { describe, expect, it } from "bun:test";
import * as familyModule from "../craft/_shared/gesture-family-position.mjs";
import { report } from "../src/tools/run.ts";

const { rowsShapeRefusal } = familyModule as any;

describe("a beat whose every row was left out", () => {
  it("should name the missing name and show the row", () => {
    expect(rowsShapeRefusal("box-plot", [{ name: undefined, values: [1, 2, 3] }])).toMatch(/rows\[0\] is \{ name: undefined, values: \[3 numbers\] \}: its name is undefined/);
  });
  it("should say where a name goes missing", () => {
    expect(rowsShapeRefusal("box-plot", [{ name: undefined, values: [1, 2, 3] }])).toMatch(/\.map\(\).*keep the name/);
  });
  it("should name the readings that are no numbers", () => {
    expect(rowsShapeRefusal("box-plot", [{ name: "A", values: ["1", "2"] }])).toMatch(/its values hold no number/);
  });
  it("should name a missing field of a paired row", () => {
    expect(rowsShapeRefusal("slope-slopegraph", [{ name: "A", from: 1 }])).toMatch(/its to is undefined/);
  });
  it("should say the list is empty when a filter kept nothing", () => {
    expect(rowsShapeRefusal("box-plot", [])).toMatch(/rows is empty: the filter/);
  });
});

describe("a refused render's report", () => {
  const out = 'NOTE — title: its form 2, "x", drops the claim\nNOTE — rows: named in the story\'s language\nREFUSED — rows is empty';
  const said = (exitCode: number) => report(["bun", "render-beat.mjs"], { exitCode, stdout: out, stderr: "" }).content[0]!.text;
  const text = said(1);
  it("should open with the refusal", () => {
    expect(text).toMatch(/stdout:\nREFUSED — rows is empty/);
  });
  it("should hold back a note on the title until the beat renders", () => {
    expect(text).not.toContain("NOTE — title");
  });
  it("should keep a note on the rows", () => {
    expect(text).toContain("NOTE — rows");
  });
  it("should keep every note of a render that passes", () => {
    expect(said(0)).toContain("NOTE — title");
  });
});
