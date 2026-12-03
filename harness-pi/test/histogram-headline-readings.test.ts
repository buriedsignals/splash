// sealed6-gr-summer-maxima run 7 (12B, 2026-12-03): a histogram of Greek summer readings under a title stating
// Kalamata's 42.6 and Larissa's median 36.4 was refused three times whatever it drew: the figures a units chart offers
// the title guard were its counts, totals and bin edges, never the readings its units carry.
import { describe, expect, it } from "bun:test";
import { headlineFigures } from "../craft/_shared/gesture-family-units.mjs";

const unit = (name: string, value: number) => ({ name, value });
const partition = {
  total: 3,
  edges: [34, 38, 42, 46],
  groups: [
    { count: 0, units: [] },
    { count: 2, units: [unit("Larissa", 36.4), unit("Elliniko", 36.4)] },
    { count: 1, units: [unit("Kalamata", 42.6)] },
  ],
};

describe("the figures a units chart offers its title", () => {
  it("should include the readings its units carry", () => {
    expect(headlineFigures(partition)).toEqual(expect.arrayContaining([42.6, 36.4]));
  });
});
