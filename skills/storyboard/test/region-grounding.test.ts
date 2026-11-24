// A SUPERLATIVE SCOPED TO A REGION. "The lowest in Europe" used to be decided against every row of the
// period, so a true sentence came back `contradicted` (sealed2-fr-europe-lowest, 12B on Osaurus,
// 2026-11-24: Ukraine's 0.977 is Europe's lowest fertility rate in 2023; Macao's 0.662 is the world's).
// The subject here is the real OWID file: in 2023 Moldova (71.2) is Europe's shortest life expectancy
// and Nigeria (54.5) the world's.

import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { groundTakeaway } from "../scripts/ground-claim.mjs";
import { regionScopeIn } from "../scripts/regions.mjs";

const read = (file: string) =>
  readFileSync(join(import.meta.dir, "../../../stories/real-owid-life-expectancy/source", file), "utf8");
const profile = JSON.parse(read("profile.json"));
const csv = read("data.csv");
const lowest = (takeaway: string, options: { csv?: string; profile?: unknown } = {}) =>
  groundTakeaway(takeaway, (options.profile ?? profile) as never, { csv: options.csv ?? csv }).claims.find(
    (c: any) => c.claim === "the lowest",
  );

describe("a superlative scoped to a region", () => {
  it("should support the region's own extreme that is not the world's", () => {
    expect(lowest("In 2023 Moldova had the lowest life expectancy in Europe.")?.verdict).toBe("supported");
  });
  it("should contradict a country of the region that does not hold its extreme", () => {
    expect(lowest("In 2023 Ukraine had the lowest life expectancy in Europe.")?.verdict).toBe("contradicted");
  });
  it("should read the adjective as the region", () => {
    expect(lowest("In 2023 Moldova had the lowest life expectancy of any European country.")?.verdict).toBe("supported");
  });
  it("should not call a subject outside the region a contradiction", () => {
    expect(lowest("In 2023 Nigeria had the lowest life expectancy in Europe.")?.verdict).toBe("unverifiable");
  });
  it("should keep the world's extreme when the sentence names the world", () => {
    expect(lowest("In 2023 Nigeria had the lowest life expectancy in the world.")?.verdict).toBe("supported");
  });
  it("should refuse to answer a region the table has no code column for", () => {
    const noCodes = csv.split("\n").map((l) => l.split(",").filter((_, i) => i !== 1).join(",")).join("\n");
    const profileNoCodes = { ...profile, columns: profile.columns.filter((c: any) => c.name !== "code") };
    expect(lowest("In 2023 Moldova had the lowest life expectancy in Europe.", { csv: noCodes, profile: profileNoCodes })?.verdict).toBe(
      "unverifiable",
    );
  });
});

describe("regionScopeIn", () => {
  it("should read the European Union before Europe", () => {
    expect(regionScopeIn("the lowest in the European Union")?.name).toBe("European Union");
  });
  it("should not choose a reading of North America", () => {
    expect(regionScopeIn("the lowest in North America")?.ambiguous).toBeDefined();
  });
});
