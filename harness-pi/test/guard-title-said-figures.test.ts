// sealed2-fr-korea-lowest video (12B, Osaurus, 2026-11-24): the takeaway "In 2023 Macao, Hong Kong and South Korea
// had the lowest fertility rates in the data, all under 0.75 children per woman; South Korea's was 4.46 in 1970" over
// bars of 2023 was refused four times: 0.75 is a bound, not a value, and 4.46 is South Korea's 1970 row, which the
// title itself names. The refusal then sent the model to draw the Cayman Islands in 1951, the first row holding 4.46.
import { afterAll, describe, expect, it } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assertHeadlineNumbersDrawn,
  locateStated,
} from "../craft/_shared/guards.mjs";

const dir = mkdtempSync(join(tmpdir(), "said-figures-"));
const dataPath = join(dir, "data.json");
writeFileSync(
  dataPath,
  JSON.stringify({
    columns: [
      { name: "entity" },
      { name: "code" },
      { name: "year" },
      { name: "fertility_rate_hist" },
    ],
    rows: [
      ["Cayman Islands", "CYM", 1951, 4.46],
      ["South Korea", "KOR", 1970, 4.46],
      ["South Korea", "KOR", 2023, 0.721],
      ["Macao", "MAC", 2023, 0.662],
      ["Hong Kong", "HKG", 2023, 0.75],
      ["Taiwan", "TWN", 2023, 0.865],
      ["Singapore", "SGP", 2023, 0.97],
    ],
  }),
);
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const drawn = [0.662, 0.721, 0.75, 0.865, 0.97];
const title = (tail: string) =>
  `In 2023 Macao, Hong Kong and South Korea had the lowest fertility rates in the data, ${tail}`;

describe("figures a title says without drawing them", () => {
  it("should pass a figure the data holds for a place and a year the title names", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        title("South Korea's was 4.46 in 1970."),
        drawn,
        "bars",
        dataPath,
      ),
    ).not.toThrow();
  });
  it("should still refuse a figure no row the title names holds", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        title("South Korea's was 4.46 in 1980."),
        drawn,
        "bars",
        dataPath,
      ),
    ).toThrow(/4\.46/);
  });
  it("should pass a bound some drawn value sits under", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        title("all under 0.73 children per woman."),
        drawn,
        "bars",
        dataPath,
      ),
    ).not.toThrow();
  });
  it("should refuse a bound no drawn value sits under", () => {
    expect(() =>
      assertHeadlineNumbersDrawn(
        title("all under 0.6 children per woman."),
        drawn,
        "bars",
        dataPath,
      ),
    ).toThrow(/0\.6/);
  });
  it("should point at the row whose place the title names, not the first row holding the figure", () => {
    expect(
      locateStated([4.46], [4.46], dataPath, "South Korea's was 4.46"),
    ).toContain('"South Korea"');
  });
});

// sealed2-fr-europe-lowest run 11 (Qwen3.5-9B, Osaurus, 2026-11-25): the alt counted 236 countries, every row of
// data.json, over a map of Europe that draws 63; the refusal called 236 a computed share or ratio.
describe("an alt that counts more places than the map draws", () => {
  // As the geo kit passes them: 63 values, the place count twice, the mean.
  const values = [0.98, 1.1, ...Array.from({ length: 61 }, (_, i) => 1.2 + i / 100)];
  const readings = [...values, 63, 63, 1.5];
  const refusal = () => {
    try {
      assertHeadlineNumbersDrawn("Map of Europe, 236 countries. Ukraine is lowest at 0.98.", readings, "places", dataPath, { field: "alt", counts: true, drawnCount: 63 });
    } catch (e) {
      return (e as Error).message;
    }
    return "";
  };
  it("should say the count is larger than the places drawn", () => {
    expect(refusal()).toContain("236 counts more places than the 63 the map draws");
  });
  it("should give the drawn count as the value that works", () => {
    expect(refusal()).toMatch(/a value that works: 63\b/);
  });
  it("should not call the count a computed measure", () => {
    expect(refusal()).not.toContain("computed from it");
  });
});

// sealed5-br-states-map (Qwen3.5-9B, Osaurus, 2026-11-30): "the highest illiteracy rate among people aged 15 and over,
// 13.1 per cent" was refused for 15, an age band the measure is defined on, and the refusal sent the model to draw
// Piauí's 2019 row. An age is no figure a mark draws.
describe("an age band in the title", () => {
  const drawn = [13.1, 13.1, 1.5, 6.2];
  it("should not hold the age in 'aged 15 and over' to the drawn marks", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("In 2025 Alagoas had the highest illiteracy rate among people aged 15 and over, 13.1 per cent", drawn, "places", dataPath),
    ).not.toThrow();
  });
  it("should not hold the age in a French '15 ans et plus' to the drawn marks", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("Le taux d'analphabétisme des 15 ans et plus atteint 13,1 en Alagoas", drawn, "places", dataPath),
    ).not.toThrow();
  });
  it("should still hold a figure the marks do not draw", () => {
    expect(() =>
      assertHeadlineNumbersDrawn("Alagoas had 27 per cent of people aged 15 and over", drawn, "places", dataPath, { percent: true }),
    ).toThrow(/states 27/);
  });
});
