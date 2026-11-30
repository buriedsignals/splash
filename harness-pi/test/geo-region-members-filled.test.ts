import { describe, expect, it } from "bun:test";
import { regionMembersLeftOut } from "../craft/_shared/gesture-geo-area-run.mjs";

// sealed5-cc-latam-map (Qwen3.5-9B, Osaurus, 2026-11-30): the beat typed 22 codes for "Latin America and the Caribbean"
// and left out Haiti, the takeaway's own subject; the gesture marking HTI was refused until the craft gave up.
const table = {
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "number" },
    { name: "clean_cooking_pct", type: "number" },
  ],
  rows: [
    ["Haiti", "HTI", 2023, 5],
    ["Haiti", "HTI", 2024, 6],
    ["Guatemala", "GTM", 2023, 50],
    ["Guatemala", "GTM", 2024, 51],
    ["Chile", "CHL", 2024, 96],
    ["United States", "USA", 2024, 100],
  ],
};
const rows = [
  { key: "GTM", name: "Guatemala", value: 50 },
  { key: "GTM", name: "Guatemala", value: 51 },
  { key: "CHL", name: "Chile", value: 96 },
];
const takeaway = "In 2024 only 6 per cent of Haitians cooked mainly with clean fuels, the lowest share in Latin America and the Caribbean";

describe("regionMembersLeftOut", () => {
  it("should give back a member of the takeaway's region that the rows leave out, at the takeaway's year", () => {
    expect(regionMembersLeftOut(rows, table, takeaway)).toContainEqual({ key: "HTI", name: "Haiti", value: 6, year: 2024 });
  });

  it("should not give back a place outside the region", () => {
    expect(regionMembersLeftOut(rows, table, takeaway).map((p) => p.key)).not.toContain("USA");
  });

  it("should give back nothing under a takeaway that names no region", () => {
    expect(regionMembersLeftOut(rows, table, "Haiti cooked mainly with clean fuels in 2024")).toEqual([]);
  });
});
