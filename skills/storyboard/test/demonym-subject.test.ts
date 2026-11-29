// A PEOPLE NAMES ITS PLACE. sealed5-cc-indonesia-rise (Gemma 12B, Osaurus, 2026-11-29): "The share of Indonesians
// cooking mainly with clean fuels rose from 6 per cent in 2000 to 90 per cent in 2024, passing the world average in
// 2014" was read against the row "World" — the only key written as a word — and refuted, so the storyboard cut the
// journalist's sentence. The rows here are synthetic.

import { describe, expect, it } from "bun:test";
import { groundTakeaway } from "../scripts/ground-claim.mjs";

const rows = ["entity,code,year,clean_cooking_pct"];
for (const [e, c, a, b] of [
  ["Indonesia", "IDN", 6, 90],
  ["World", "OWID_WRL", 47, 75],
  ["Haiti", "HTI", 3, 6],
  ["Mexico", "MEX", 80, 88],
] as const)
  rows.push(`${e},${c},2000,${a}`, `${e},${c},2014,${(a + b) / 2}`, `${e},${c},2024,${b}`);
const csv = rows.join("\n");
const profile = {
  rows: 12,
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "integer", min: 2000, max: 2024 },
    { name: "clean_cooking_pct", type: "number", min: 3, max: 90 },
  ],
};
const fromTo = (takeaway: string) =>
  groundTakeaway(takeaway, profile as never, { csv }).claims.find((c: any) =>
    /from \d/.test(c.claim),
  );

describe("a demonym names the place it belongs to", () => {
  it("should read Indonesians as Indonesia, not the World row named later", () => {
    expect(
      fromTo(
        "The share of Indonesians cooking mainly with clean fuels rose from 6 per cent in 2000 to 90 per cent in 2024, passing the world average in 2014.",
      )?.verdict,
    ).toBe("supported");
  });
  it("should still refute Indonesians with figures the table does not hold", () => {
    expect(
      fromTo(
        "The share of Indonesians cooking mainly with clean fuels rose from 16 per cent in 2000 to 90 per cent in 2024.",
      )?.verdict,
    ).toBe("contradicted");
  });
});
