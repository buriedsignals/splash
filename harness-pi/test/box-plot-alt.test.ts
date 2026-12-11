// Two deliveries of sealed6-gr-summer-maxima on 2026-12-11, two false alt texts: Qwen3.5-9B's median was "undefined °C",
// and the 12B gave Kalamata "the highest median, 35,0" under a title that gives it to Larissa. No picture corrects an alt
// for the reader who needs it, so the kit writes it from the takeaway and the drawn statistics.
import { describe, expect, it } from "bun:test";
import { boxPlotAlt } from "../craft/_shared/box-plot-alt.mjs";
import { LANGUAGES, readerString } from "../craft/_shared/reader-strings.mjs";

const rows = [
  { name: "Larissa", stats: { median: 36.4, min: 30.8, max: 40.4 } },
  { name: "Kalamata", stats: { median: 34.95, min: 29.4, max: 42.6 } },
];
const format = (v: number) => v.toFixed(1);
const alt = (over = {}) => boxPlotAlt({ rows, takeaway: "Kalamata hit 42.6 °C; Larissa had the highest median, 36.4 °C.", unit: "°C", format, language: "en", ...over });

describe("a box plot's alt text", () => {
  it("should open with the chart's kind and the journalist's takeaway", () => {
    expect(alt()).toStartWith("Box plot, 2 groups. Kalamata hit 42.6 °C; Larissa had the highest median, 36.4 °C.");
  });
  it("should give each group its own median, lowest and highest reading", () => {
    expect(alt()).toContain("Larissa: median 36.4, from 30.8 to 40.4; Kalamata: median 35.0, from 29.4 to 42.6 (°C).");
  });
  it("should close the takeaway's sentence when it has no stop", () => {
    expect(alt({ takeaway: "Larissa leads" })).toContain("Larissa leads. Larissa: median");
  });
  it("should not nest the unit's own brackets", () => {
    expect(alt({ unit: "daily high (°C)" })).toEndWith("from 29.4 to 42.6 — daily high (°C).");
  });
  it("should be written in the page's language", () => {
    expect(alt({ language: "el" })).toContain("διάμεσος 36.4, από 30.8 έως 40.4");
  });
  it("should print nothing undefined in any language", () => {
    expect(LANGUAGES.filter((language: string) => /undefined|NaN/.test(alt({ language }) as string))).toEqual([]);
  });
});

describe("a box plot's resting option", () => {
  it("should be named by the kit in every language", () => {
    expect(LANGUAGES.filter((language: string) => !readerString("allGroups", language))).toEqual([]);
  });
});
