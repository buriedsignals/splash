import { describe, expect, it } from "bun:test";
import { rowsInRegion } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed4-mo-europe-map (Qwen3.5-9B, 2026-11-29): the beat passed every country of the year under "the most in Europe",
// and the map drew the whole world. Reproduced on a synthetic table.
const rows = [
  { key: "MNE", name: "Montenegro", value: 207.2 },
  { key: "ALB", name: "Albania", value: 93 },
  { key: "USA", name: "United States", value: 110 },
  { key: "OWID_WRL", name: "World", value: 109 },
  { key: "BRA", name: "Brazil", value: 98 },
];

describe("rowsInRegion", () => {
  it("should keep only the region's places under a takeaway scoped to a region", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in Europe").kept.map((r) => r.key)).toEqual(["MNE", "ALB", "OWID_WRL"]);
  });

  it("should name the places outside the region", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in Europe").outside.map((r) => r.key)).toEqual(["USA", "BRA"]);
  });

  it("should keep every row under a takeaway about the world", () => {
    expect(rowsInRegion(rows, "Montenegro counted the most in the world").outside).toEqual([]);
  });

  it("should keep every row under a takeaway about a union inside a region", () => {
    const withMember = [...rows, { key: "FRA", name: "France", value: 105 }];
    expect(rowsInRegion(withMember, "France leads the European Union").outside).toEqual([]);
  });

  it("should keep every row when none of them is in the region", () => {
    expect(rowsInRegion(rows.slice(2), "the most in Europe").outside).toEqual([]);
  });
});
