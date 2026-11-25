// "MORE THAN TWICE X'S" IS A CLAIM. Found 2026-11-25 while testing the takeaway guards of the Pi harness: "Porto
// alone carries 96 … — more than twice Lisboa's 214 million" came back `supported` (its total, 394, is the column's
// sum) although 96 is less than half of 214. The ratio between the two named entities was never read. The rows here
// are synthetic.

import { describe, expect, it } from "bun:test";
import { groundTakeaway } from "../scripts/ground-claim.mjs";

const csv = ["city,trips,year", "Alda,200,2025", "Bera,90,2025", "Cima,30,2025", "Dorn,10,2025"].join("\n");
const profile = {
  rows: 4,
  columns: [
    { name: "city", type: "text" },
    { name: "trips", type: "number", min: 10, max: 200, sum: 330 },
    { name: "year", type: "integer", min: 2025, max: 2025 },
  ],
};
const panelCsv = [
  "entity,year,rate",
  "Alda,2022,1.0",
  "Bera,2022,3.0",
  "Alda,2023,3.1",
  "Bera,2023,1.5",
].join("\n");
const panelProfile = {
  rows: 4,
  columns: [
    { name: "entity", type: "text" },
    { name: "year", type: "integer", min: 2022, max: 2023 },
    { name: "rate", type: "number", min: 1.0, max: 3.1 },
  ],
};
const ratio = (takeaway: string, rows = csv, p: object = profile) =>
  groundTakeaway(takeaway, p as never, { csv: rows }).claims.find((c: any) => /\btwice\b|\btimes\b|\bhalf\b/i.test(c.claim));

describe("a ratio between two named entities", () => {
  it("should support more than twice when the ratio exceeds two", () => {
    expect(ratio("Alda carries more than twice Bera's trips.")?.verdict).toBe("supported");
  });
  it("should contradict more than twice when the ratio is below one", () => {
    expect(ratio("Bera carries more than twice Alda's trips.")?.verdict).toBe("contradicted");
  });
  it("should contradict more than twice even with a total elsewhere in the sentence", () => {
    expect(
      groundTakeaway("Bera alone carries 90 of the 330 trips — more than twice Alda's 200.", profile as never, { csv }).claims.some(
        (c: any) => c.verdict === "contradicted",
      ),
    ).toBe(true);
  });
  it("should read N times", () => {
    expect(ratio("Cima carries three times as many trips as Dorn.")?.verdict).toBe("supported");
  });
  it("should contradict a bare N times far from the ratio", () => {
    expect(ratio("Alda carries ten times Cima's trips.")?.verdict).toBe("contradicted");
  });
  it("should read half", () => {
    expect(ratio("Bera carries less than half of Alda's trips.")?.verdict).toBe("supported");
  });
  it("should contradict less than half when the ratio is above it", () => {
    expect(ratio("Alda carries less than half of Bera's trips.")?.verdict).toBe("contradicted");
  });
  it("should read the period a panel names", () => {
    expect(ratio("In 2023 Alda's rate was more than twice Bera's.", panelCsv, panelProfile)?.verdict).toBe("supported");
  });
  it("should refuse a panel ratio with no period", () => {
    expect(ratio("Alda's rate was more than twice Bera's.", panelCsv, panelProfile)?.detail).toMatch(/name the period/);
  });
});
