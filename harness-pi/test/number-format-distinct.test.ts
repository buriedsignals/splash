// sealed2-fr-korea-lowest video (12B, Osaurus, 2026-11-24): fertility rates of 0.66 to 6.1 printed at one decimal from
// 1 tied eleven drawn bars into six labels; the kit refused its own default format and the beat fell back to the
// per-type kit. With no decimals given, the format takes the fewest decimals that keep different values apart.
import { describe, expect, it } from "bun:test";
import { numberFormat } from "../craft/_shared/number-format.mjs";
import { valueText } from "../craft/_shared/gesture-video.mjs";

const values = [6.1, 5.9, 1.21, 1.24, 1.26, 1.29, 1.11, 1.13, 0.97, 0.94, 0.87, 0.75, 0.72, 0.66];

describe("the default number format over close values", () => {
  it("should print different values as different labels when no decimals are given", () => {
    const f = numberFormat({ lang: "en", max: 6.1, values });
    expect(new Set(values.map((v) => valueText(v, f))).size).toBe(values.length);
  });
  it("should keep the worked example's one decimal when it already tells values apart", () => {
    expect(numberFormat({ lang: "en", max: 6.1, values: [6.1, 4.2, 2.3, 1.5] }).decimals).toBe(1);
  });
  // Asked decimals that tie drawn values rise (requested-decimals-read-apart.test.ts); ones that read apart are kept.
  it("should keep the decimals the beat gives when they tell values apart", () => {
    expect(numberFormat({ lang: "en", max: 6.1, values: [6.1, 4.2, 2.3, 1.5], decimals: 2 }).decimals).toBe(2);
  });
});
