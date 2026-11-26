import { describe, expect, it } from "bun:test";
import { strictly } from "../craft/_shared/gesture-core.mjs";
// @ts-expect-error untyped kit module
import { createGeo } from "../craft/_shared/gesture-family-geo.mjs";
// @ts-expect-error untyped kit module
import { stageGeo } from "../craft/_shared/gesture-geo-area-static.mjs";
// @ts-expect-error untyped kit module
import { scheduleGeoWeb } from "../craft/_shared/gesture-geo-area-web.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): a compare of Iceland and Cyprus, both already named and
// ringed by resting gestures, became a control whose picture differed from the resting one only by its note — the
// chart-web verification found 0 pixels changed and refused the whole page, six times over.
const ROWS = [
  { key: "ISL", name: "Iceland", value: 46 },
  { key: "FIN", name: "Finland", value: 45.5 },
  { key: "FRA", name: "France", value: 37 },
  { key: "ITA", name: "Italy", value: 32 },
  { key: "POL", name: "Poland", value: 28 },
  { key: "HUN", name: "Hungary", value: 15.6 },
  { key: "CYP", name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament, against 14.7 per cent in Cyprus." };
const geo = () => createGeo({ variant: "choropleth", rows: ROWS, breaks: [20, 30, 40] });
const schedule = () => {
  const g = geo();
  const { valid } = stageGeo({
    gestures: [
      { do: "highlight", mark: "ISL" },
      { do: "name", mark: "CYP" },
      { do: "compare", marks: ["ISL", "CYP"], note: "Iceland 46.0 % against Cyprus 14.7 %" },
      { do: "filter", marks: ["ISL", "FIN", "CYP", "HUN"] },
    ],
    geo: g,
    format: "web",
    claim,
  });
  return scheduleGeoWeb({ valid, geo: g, format: (v: number) => `${v} %` });
};

describe("a web map control that paints nothing new", () => {
  it("should drop the compare whose places the page already names", () => {
    expect(schedule().controls.map((c: { do: string }) => c.do)).toEqual(["filter"]);
  });

  it("should refuse it in a measurement", () => {
    expect(() => strictly(schedule)).toThrow(/leaves the page as it rests/);
  });
});
