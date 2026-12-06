// sealed6-me-water-stress (12B, 2026-12-06): "In 2022 Kuwait withdrew 3,850.5 per cent of its renewable freshwater, …
// ahead of the United Arab Emirates at 1,509.9 per cent" came back contradicted — "Kuwait withdrew 3 … = 3850.5, not 3":
// the subject-and-figure reading took the thousands-grouped "3,850.5" as "3". Six refusals, and G1 never closed.
// The rows here are synthetic.
import { describe, expect, it } from "bun:test";
// @ts-expect-error untyped skill module
import { groundTakeaway } from "../../skills/storyboard/scripts/ground-claim.mjs";

const PLACES: [string, number][] = [["Kuwait", 3850.5], ["United Arab Emirates", 1509.9], ["Saudi Arabia", 974.2], ["Qatar", 431], ["Oman", 116.7], ["Jordan", 104.3]];
const csv = ["entity,year,water_stress_pct", ...PLACES.map(([e, v]) => `${e},2022,${v}`)].join("\n");
const profile = {
  rows: PLACES.length,
  columns: [
    { name: "entity", type: "text" },
    { name: "year", type: "integer", min: 2022, max: 2022 },
    { name: "water_stress_pct", type: "number", min: 104.3, max: 3850.5 },
  ],
};
const TAKEAWAY =
  "In 2022 Kuwait withdrew 3,850.5 per cent of its renewable freshwater, the highest water stress in the Middle East, ahead of the United Arab Emirates at 1,509.9 per cent.";

describe("a thousands-grouped figure after its subject", () => {
  it("should not be contradicted for its first digit", () => {
    const claims = groundTakeaway(TAKEAWAY, profile as never, { csv }).claims as { verdict: string; detail: string }[];
    expect(claims.filter((c) => c.verdict === "contradicted").map((c) => c.detail)).toEqual([]);
  });
});
