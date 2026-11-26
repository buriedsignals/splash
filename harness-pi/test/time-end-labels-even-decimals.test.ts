import { describe, expect, it } from "bun:test";
import { readPoints, timeModel } from "../craft/_shared/gesture-family-time.mjs";
import { timeFormat, printedTogether } from "../craft/_shared/gesture-time-run.mjs";
import { legibleFormat } from "../craft/_shared/guards.mjs";

// sealed2-wp-world-rise seeded (12B on Osaurus, 2026-11-26): the beat's format stripped a trailing ".0", and the end
// labels read "Europe 32.6", "World 27", "Africa 24.8" — one plate, two precisions, the world's figure looking rounded.
const model = timeModel({
  variant: "line",
  points: readPoints(
    (
      [
        ["World", 1990, 9.3],
        ["World", 2025, 27.0],
        ["Europe", 1990, 13.5],
        ["Europe", 2025, 32.6],
        ["Africa", 1990, 7.3],
        ["Africa", 2025, 24.8],
      ] as [string, number, number][]
    ).map(([series, t, value]) => ({ series, t, value })),
  ),
});
const stripped = (v: number) => v.toFixed(1).replace(/\.0$/, "");
const ends = (raw: (v: number) => string) => {
  const f = timeFormat(model, "line", raw, []);
  return printedTogether(model, "line").ends.map((v: number) => f(v));
};

describe("the end labels of one plate", () => {
  it("should print a stripped trailing zero at the others' decimals", () => {
    expect(ends(stripped)).toEqual(["27.0", "32.6", "24.8"]);
  });

  it("should keep a decimal comma", () => {
    expect(ends((v) => stripped(v).replace(".", ","))).toEqual(["27,0", "32,6", "24,8"]);
  });

  it("should leave an axis tick at the beat's own format", () => {
    expect(timeFormat(model, "line", stripped, [])(10)).toBe("10");
  });

  it("should leave a format that already agrees alone", () => {
    expect(ends((v) => v.toFixed(1))).toEqual(["27.0", "32.6", "24.8"]);
  });
});

// sealed2-wp-half-seats seeded (12B on Osaurus, 2026-11-26): the bars' format was `${v}%`, and the scrolly printed
// "55.7%" beside "55%" and "50%". Every family's labels printed together go through legibleFormat.
describe("bar labels printed together", () => {
  const values = [63.8, 55.7, 55, 50.8, 50];
  const labels = (format: (v: number) => string) => values.map(legibleFormat(values, format));

  it("should print a whole value at the others' decimals, its unit kept", () => {
    expect(labels((v) => `${v}%`)).toEqual(["63.8%", "55.7%", "55.0%", "50.8%", "50.0%"]);
  });

  it("should not read a thousands group as decimals", () => {
    expect([2000, 500].map(legibleFormat([2000, 500], (v) => v.toLocaleString("en-US")))).toEqual(["2,000", "500"]);
  });

  it("should leave a grouped figure as the beat wrote it", () => {
    expect([1234.5, 2000].map(legibleFormat([1234.5, 2000], (v) => v.toLocaleString("en-US")))).toEqual(["1,234.5", "2,000"]);
  });
});
