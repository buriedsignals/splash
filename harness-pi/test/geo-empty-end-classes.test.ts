import { describe, expect, it } from "bun:test";
import { createGeo } from "../craft/_shared/gesture-family-geo.mjs";

// sealed2-wp-europe-map (Qwen3.5-9B on Osaurus, 2026-11-26): breaks [10, 25, 40, 55, 70] over shares from 14.7 to 46
// drew a key of six classes, three of them empty (< 10, 55 – 70, ≥ 70): half the key named tones no place wears.
const rows = [
  { key: "ISL", name: "Iceland", value: 46 },
  { key: "GBR", name: "United Kingdom", value: 40.5 },
  { key: "CHE", name: "Switzerland", value: 39 },
  { key: "UKR", name: "Ukraine", value: 21.2 },
  { key: "CYP", name: "Cyprus", value: 14.7 },
];

describe("limits past the places' own range", () => {
  it("should keep only the limits some place sits on either side of", () => {
    expect(createGeo({ variant: "choropleth", rows, breaks: [10, 25, 40, 55, 70] }).breaks).toEqual([25, 40]);
  });

  it("should keep limits that every class fills", () => {
    expect(createGeo({ variant: "choropleth", rows, breaks: [20, 30, 40] }).breaks).toEqual([20, 30, 40]);
  });

  it("should keep one limit when every limit lies past the places", () => {
    expect(createGeo({ variant: "choropleth", rows, breaks: [60, 70] }).breaks.length).toBe(1);
  });
});
