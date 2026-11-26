import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped kit module
import { createGeo } from "../craft/_shared/gesture-family-geo.mjs";
// @ts-expect-error untyped kit module
import { stageGeo } from "../craft/_shared/gesture-geo-area-static.mjs";
// @ts-expect-error untyped kit module
import { scheduleGeoWeb } from "../craft/_shared/gesture-geo-area-web.mjs";

// sealed2-wp-europe-map seeded run 16 (Qwen3.5-9B on Osaurus, 2026-11-26): "Lowest performers: Cyprus and Hungary",
// a reveal, left both unlabelled on a map whose title gives their figures.
const ROWS = [
  { key: "ISL", name: "Iceland", value: 46 },
  { key: "FIN", name: "Finland", value: 45.5 },
  { key: "FRA", name: "France", value: 37 },
  { key: "ITA", name: "Italy", value: 32 },
  { key: "HUN", name: "Hungary", value: 15.6 },
  { key: "CYP", name: "Cyprus", value: 14.7 },
];
const claim = { takeaway: "In 2025 women held 46 per cent of the seats in Iceland's parliament, against 14.7 per cent in Cyprus and 15.6 per cent in Hungary." };
const resting = () => {
  const g = createGeo({ variant: "choropleth", rows: ROWS, breaks: [20, 30, 40] });
  const { valid } = stageGeo({
    gestures: [
      { do: "highlight", mark: "ISL" },
      { do: "reveal", marks: ["CYP", "HUN"], note: "Lowest: Cyprus and Hungary" },
      { do: "filter", marks: ["ISL", "FIN"] },
    ],
    geo: g,
    format: "web",
    claim,
  });
  return scheduleGeoWeb({ valid, geo: g, format: String }).resting;
};

describe("a reveal of named places on an area map", () => {
  it("should name the places it reveals", () => {
    expect([...resting().named].sort()).toEqual(["CYP", "HUN"]);
  });
});
