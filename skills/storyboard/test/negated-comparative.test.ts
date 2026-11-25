// "NO COUNTRY WAS ABOVE X'S" IS A SUPERLATIVE. sealed2-fr-europe-lowest (Qwen on Osaurus, 2026-11-25) carried
// "… and no European country was above Montenegro's 1.80", and grounding checked only "the lowest" in it: the
// clause was never read, so Monaco's 2.11 went unseen and the takeaway stood as supported. The rows here are
// synthetic.

import { describe, expect, it } from "bun:test";
import { groundTakeaway } from "../scripts/ground-claim.mjs";

const csv = [
  "entity,code,year,fertility",
  "Ukraine,UKR,2023,0.98",
  "Malta,MLT,2023,1.10",
  "Montenegro,MNE,2023,1.80",
  "Monaco,MCO,2023,2.11",
  "France,FRA,2023,1.64",
  "Niger,NER,2023,6.1",
].join("\n");
const profile = {
  rows: 6,
  columns: [
    { name: "entity", type: "text" },
    { name: "code", type: "text" },
    { name: "year", type: "integer", min: 2023, max: 2023 },
    { name: "fertility", type: "number", min: 0.98, max: 6.1 },
  ],
};
const negated = (takeaway: string, rows = csv) =>
  groundTakeaway(takeaway, profile as never, { csv: rows }).claims.find(
    (c: any) => /\b(above|below|higher|lower)\b/.test(c.claim),
  );

describe("a negated comparative names the extreme", () => {
  it("should contradict no country above an entity that a region member exceeds", () => {
    expect(
      negated("In 2023 no European country was above Montenegro's 1.80.")
        ?.verdict,
    ).toBe("contradicted");
  });
  it("should support no country above the region's own maximum", () => {
    const withoutMonaco = csv
      .split("\n")
      .filter((l) => !l.startsWith("Monaco"))
      .join("\n");
    expect(
      negated(
        "In 2023 no European country was above Montenegro's 1.80.",
        withoutMonaco,
      )?.verdict,
    ).toBe("supported");
  });
  it("should read below as the minimum", () => {
    expect(
      negated("In 2023 no European country was below Ukraine's 0.98.")?.verdict,
    ).toBe("supported");
  });
  it("should contradict no country below an entity that is not the minimum", () => {
    expect(
      negated("In 2023 no European country was lower than Malta.")?.verdict,
    ).toBe("contradicted");
  });
});
