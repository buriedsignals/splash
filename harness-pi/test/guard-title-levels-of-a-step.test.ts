// sealed6-pl-mix-change video (12B, Osaurus, 2026-12-03): the takeaway "W latach 2015–2025 produkcja energii
// elektrycznej z węgla w Polsce spadła o 43,2 TWh, ze 130,5 do 87,3 TWh, a ze słońca wzrosła o 19,5 TWh" over a
// waterfall whose coal step drew −43.2 was refused: 130.5 and 87.3 are coal's two levels, the ends of a step the
// waterfall draws, and the title names coal in Polish while data.json names it "Coal".
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assertHeadlineNumbersDrawn } from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "levels-of-a-step-"));
const dataPath = join(dir, "data.json");
writeFileSync(
  dataPath,
  JSON.stringify({
    columns: [{ name: "source" }, { name: "group" }, { name: "year" }, { name: "generation_twh" }],
    rows: [
      ["Coal", "fossil", 2015, 130.52],
      ["Coal", "fossil", 2024, 93.5],
      ["Coal", "fossil", 2025, 87.334],
      ["Solar", "renewable", 2015, 0.06],
      ["Solar", "renewable", 2025, 19.543],
      ["Gas", "fossil", 2015, 7.8],
      ["Gas", "fossil", 2025, 27.1],
    ],
  }),
);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const steps = [164.9, -43.19, 19.48, 19.3, 160.5];
const TITLE = "W latach 2015–2025 produkcja energii elektrycznej z węgla w Polsce spadła o 43,2 TWh, ze 130,5 do 87,3 TWh, a ze słońca wzrosła o 19,5 TWh.";

describe("the two levels of a step the title states", () => {
  it("should pass the ends of a drawn change, read from the years the title names", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, steps, "steps", dataPath)).not.toThrow();
  });
  it("should still refuse levels whose gap no mark draws", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [164.9, -40, 19.48, 19.3, 160.5], "steps", dataPath)).toThrow(/130.5/);
  });
  it("should still refuse a level from a year the title does not name", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(TITLE.replace("87,3", "93,5").replace("43,2", "37,0"), [164.9, -37.02, 19.48, 19.3, 160.5], "steps", dataPath),
    ).toThrow(/93.5/);
  });
});

// Run 10 (12B, 2026-12-03): the steps were fossil, nuclear and renewable, the fossil one labelled "Węgiel". Told only
// that 43.2 "is computed", the 12B kept its groups for three rounds. The refusal now names whose change it is.
describe("a change the steps do not draw", () => {
  it("should name the thing and the years whose change the title states", () => {
    expect(() => assertHeadlineNumbersDrawn(TITLE, [164.9, -24.3, 0, 19.9, 160.5], "steps", dataPath)).toThrow(
      /43\.2 is Coal's change from 2015 to 2025/,
    );
  });
});

